import { createHash } from "node:crypto";
import { readFile, stat } from "node:fs/promises";

const requiredFiles = [
  "Dockerfile",
  "docker-compose.yml",
  "vendor/server-node_modules.tgz",
  "vendor/server-node_modules.tgz.sha256",
  "apps/api/src/server.ts",
  "apps/worker/src/index.ts",
  "apps/sandbox/src/index.ts",
  "apps/web/app/page.tsx",
  "packages/db/init.sql",
  "packages/db/prisma/schema.prisma",
];

for (const file of requiredFiles) {
  await stat(file).catch(() => {
    throw new Error(`Required source or release input is missing: ${file}`);
  });
}

const archive = await readFile("vendor/server-node_modules.tgz");
const expected = (await readFile("vendor/server-node_modules.tgz.sha256", "utf8"))
  .trim()
  .toLowerCase()
  .split(/\s+/)[0];
const actual = createHash("sha256").update(archive).digest("hex");
if (actual !== expected) {
  throw new Error(`Dependency archive checksum mismatch: expected ${expected}, got ${actual}`);
}

const lock = await readFile("package-lock.json", "utf8");
if (lock.includes("packages.applied-caas-gateway1.internal.api.openai.org")) {
  throw new Error("package-lock.json contains an internal package registry URL and cannot be installed on normal developer machines");
}

const dockerfile = await readFile("Dockerfile", "utf8");
if (/\bnpm\s+(?:ci|install)\b/.test(dockerfile)) {
  throw new Error("Dockerfile must remain offline and may not install dependencies during image assembly");
}
if (!dockerfile.includes("npm run build -w @poi/web")) {
  throw new Error("Dockerfile must build the current web source instead of using a stale prebuilt frontend archive");
}

const sql = await readFile("packages/db/init.sql", "utf8");
const tableCount = (sql.match(/CREATE TABLE /g) ?? []).length;
const enumCount = (sql.match(/CREATE TYPE /g) ?? []).length;
const foreignKeyCount = (sql.match(/FOREIGN KEY /g) ?? []).length;
if (tableCount !== 36 || enumCount !== 8 || foreignKeyCount !== 42) {
  throw new Error(`Unexpected schema structure: ${tableCount} tables, ${enumCount} enums, ${foreignKeyCount} foreign keys`);
}

console.log(
  `Release inputs verified: ${tableCount} tables, ${enumCount} enums, ${foreignKeyCount} foreign keys, dependency SHA-256 ${actual}`,
);
