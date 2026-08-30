#!/usr/bin/env python3
from __future__ import annotations
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SCHEMA = ROOT / "packages/db/prisma/schema.prisma"
OUTPUT = ROOT / "packages/db/init.sql"
text = SCHEMA.read_text()

def blocks(kind: str):
    pattern = re.compile(rf"{kind}\s+(\w+)\s*\{{(.*?)\n\}}", re.S)
    return [(m.group(1), m.group(2)) for m in pattern.finditer(text)]

enums = {name: [line.strip() for line in body.splitlines() if line.strip() and not line.strip().startswith("//")] for name, body in blocks("enum")}
models_raw = blocks("model")
model_names = {name for name, _ in models_raw}
scalar_types = {"String", "Int", "BigInt", "Float", "Boolean", "DateTime", "Json", "Decimal", "Bytes"}

def q(name: str) -> str:
    return '"' + name.replace('"', '""') + '"'

def pg_type(base: str, attrs: str) -> str:
    if base == "String": return "TEXT"
    if base == "Int": return "INTEGER"
    if base == "BigInt": return "BIGINT"
    if base == "Float": return "DOUBLE PRECISION"
    if base == "Boolean": return "BOOLEAN"
    if base == "DateTime": return "TIMESTAMP(3)"
    if base == "Json": return "JSONB"
    if base == "Bytes": return "BYTEA"
    if base == "Decimal":
        m = re.search(r"@db\.Decimal\((\d+)\s*,\s*(\d+)\)", attrs)
        return f"DECIMAL({m.group(1)},{m.group(2)})" if m else "DECIMAL(65,30)"
    if base in enums: return q(base)
    raise ValueError(f"Unsupported scalar type {base}")

def default_sql(base: str, attrs: str) -> str | None:
    if "@default(cuid())" in attrs or "@default(uuid())" in attrs or "@default(autoincrement())" in attrs:
        return None
    if "@default(now())" in attrs:
        return "CURRENT_TIMESTAMP"
    m = re.search(r'@default\("((?:\\.|[^"\\])*)"\)', attrs)
    if m:
        value = bytes(m.group(1), "utf8").decode("unicode_escape")
        return "'" + value.replace("'", "''") + "'"
    m = re.search(r"@default\((true|false)\)", attrs)
    if m:
        return m.group(1).upper()
    m = re.search(r"@default\((-?\d+(?:\.\d+)?)\)", attrs)
    if m:
        return m.group(1)
    m = re.search(r"@default\((\w+)\)", attrs)
    if m and base in enums:
        return "'" + m.group(1) + "'"
    if "@default(" in attrs:
        raise ValueError(f"Unsupported default in {attrs} for {base}")
    return None


models = {}
for model_name, body in models_raw:
    fields = []
    attrs = []
    for raw in body.splitlines():
        line = raw.strip()
        if not line or line.startswith("//"): continue
        if line.startswith("@@"):
            attrs.append(line)
            continue
        parts = line.split()
        if len(parts) < 2: continue
        field_name, type_token = parts[0], parts[1]
        field_attrs = " ".join(parts[2:])
        is_list = type_token.endswith("[]")
        is_optional = type_token.endswith("?")
        base = type_token[:-2] if is_list else type_token[:-1] if is_optional else type_token
        fields.append({"name": field_name, "base": base, "optional": is_optional, "list": is_list, "attrs": field_attrs})
    models[model_name] = {"fields": fields, "attrs": attrs}

statements = ["-- Generated from packages/db/prisma/schema.prisma. Do not edit manually.", "BEGIN;"]
for enum_name, values in enums.items():
    values_sql = ", ".join("'" + value.replace("'", "''") + "'" for value in values)
    statements.append(f"CREATE TYPE {q(enum_name)} AS ENUM ({values_sql});")

foreign_keys = []
indexes = []
for model_name, model in models.items():
    scalar_fields = [f for f in model["fields"] if not f["list"] and (f["base"] in scalar_types or f["base"] in enums)]
    columns = []
    inline_pk = []
    inline_unique = []
    for field in scalar_fields:
        attrs = field["attrs"]
        col = f"  {q(field['name'])} {pg_type(field['base'], attrs)}"
        if not field["optional"]: col += " NOT NULL"
        default = default_sql(field["base"], attrs)
        if default is not None: col += f" DEFAULT {default}"
        columns.append(col)
        if re.search(r"(?:^|\s)@id(?:\s|$)", attrs): inline_pk.append(field["name"])
        if re.search(r"(?:^|\s)@unique(?:\s|$)", attrs): inline_unique.append(field["name"])
    compound_pk = None
    compound_uniques = []
    compound_indexes = []
    for attr in model["attrs"]:
        m = re.match(r"@@(id|unique|index)\(\[([^\]]+)\]", attr)
        if not m: continue
        kind, fields_value = m.group(1), [x.strip() for x in m.group(2).split(",")]
        if kind == "id": compound_pk = fields_value
        elif kind == "unique": compound_uniques.append(fields_value)
        else: compound_indexes.append(fields_value)
    constraints = []
    pk = compound_pk or inline_pk
    if pk:
        constraints.append(f"  CONSTRAINT {q(model_name + '_pkey')} PRIMARY KEY ({', '.join(q(x) for x in pk)})")
    for field_name in inline_unique:
        constraints.append(f"  CONSTRAINT {q(model_name + '_' + field_name + '_key')} UNIQUE ({q(field_name)})")
    for fields_value in compound_uniques:
        constraints.append(f"  CONSTRAINT {q(model_name + '_' + '_'.join(fields_value) + '_key')} UNIQUE ({', '.join(q(x) for x in fields_value)})")
    statements.append(f"CREATE TABLE {q(model_name)} (\n" + ",\n".join(columns + constraints) + "\n);")
    for fields_value in compound_indexes:
        indexes.append(f"CREATE INDEX {q(model_name + '_' + '_'.join(fields_value) + '_idx')} ON {q(model_name)}({', '.join(q(x) for x in fields_value)});")
    for field in model["fields"]:
        rel = re.search(r"@relation\([^)]*fields:\s*\[([^\]]+)\][^)]*references:\s*\[([^\]]+)\]([^)]*)\)", field["attrs"])
        if not rel: continue
        local_fields = [x.strip() for x in rel.group(1).split(",")]
        ref_fields = [x.strip() for x in rel.group(2).split(",")]
        tail = rel.group(3)
        delete_match = re.search(r"onDelete:\s*(\w+)", tail)
        delete_map = {"Cascade": "CASCADE", "Restrict": "RESTRICT", "SetNull": "SET NULL", "NoAction": "NO ACTION"}
        on_delete = delete_map.get(delete_match.group(1), "NO ACTION") if delete_match else "NO ACTION"
        target = field["base"]
        if target not in model_names: continue
        name = model_name + "_" + "_".join(local_fields) + "_fkey"
        foreign_keys.append(
            f"ALTER TABLE {q(model_name)} ADD CONSTRAINT {q(name)} FOREIGN KEY ({', '.join(q(x) for x in local_fields)}) "
            f"REFERENCES {q(target)}({', '.join(q(x) for x in ref_fields)}) ON DELETE {on_delete} ON UPDATE CASCADE;"
        )

statements.extend(indexes)
statements.extend(foreign_keys)
statements.append("COMMIT;")
OUTPUT.write_text("\n\n".join(statements) + "\n")
print(f"Generated {OUTPUT} with {len(models)} tables, {len(enums)} enums, {len(foreign_keys)} foreign keys, and {len(indexes)} indexes")
