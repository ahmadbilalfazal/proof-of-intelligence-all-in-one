import { createHash } from "node:crypto";
import { readFile, stat } from "node:fs/promises";

const requiredFiles = [
  "Dockerfile",
  "docker-compose.yml",
  "vendor/server-node_modules.tgz",
  "vendor/server-node_modules.tgz.sha256",
  "vendor/web-standalone.tgz",
  "vendor/web-standalone.tgz.sha256",
  "apps/api/dist/server.js",
  "apps/worker/dist/index.js",
  "apps/sandbox/dist/index.js",
  "packages/db/dist/bootstrap.js",
  "packages/db/init.sql",
  "packages/shared/dist/index.js",
  "apps/web/.next/standalone/apps/web/server.js",
  "apps/web/.next/static",
];

for (const file of requiredFiles) {
  await stat(file).catch(() => {
    throw new Error(`Required release artifact is missing: ${file}`);
  });
}

const archive = await readFile("vendor/server-node_modules.tgz");
const expected = (await readFile("vendor/server-node_modules.tgz.sha256", "utf8")).trim().toLowerCase();
const actual = createHash("sha256").update(archive).digest("hex");
if (actual !== expected) throw new Error(`Dependency archive checksum mismatch: expected ${expected}, got ${actual}`);

const webArchive = await readFile("vendor/web-standalone.tgz");
const expectedWeb = (await readFile("vendor/web-standalone.tgz.sha256", "utf8")).trim().toLowerCase();
const actualWeb = createHash("sha256").update(webArchive).digest("hex");
if (actualWeb !== expectedWeb) throw new Error(`Web runtime archive checksum mismatch: expected ${expectedWeb}, got ${actualWeb}`);

const dockerfile = await readFile("Dockerfile", "utf8");
if (/\bnpm\s+(?:ci|install)\b/.test(dockerfile)) {
  throw new Error("Dockerfile must remain offline and may not install dependencies during image assembly");
}

const sql = await readFile("packages/db/init.sql", "utf8");
const tableCount = (sql.match(/CREATE TABLE /g) ?? []).length;
const enumCount = (sql.match(/CREATE TYPE /g) ?? []).length;
const foreignKeyCount = (sql.match(/FOREIGN KEY /g) ?? []).length;
if (tableCount !== 36 || enumCount !== 8 || foreignKeyCount !== 42) {
  throw new Error(`Unexpected schema structure: ${tableCount} tables, ${enumCount} enums, ${foreignKeyCount} foreign keys`);
}

console.log(`Release verified: ${tableCount} tables, ${enumCount} enums, ${foreignKeyCount} foreign keys, server SHA-256 ${actual}, web SHA-256 ${actualWeb}`);
