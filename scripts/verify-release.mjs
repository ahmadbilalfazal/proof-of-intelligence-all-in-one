import { readFile, stat } from "node:fs/promises";

const requiredFiles = [
  "Dockerfile",
  "docker-compose.yml",
  "package.json",
  "package-lock.json",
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

const lock = await readFile("package-lock.json", "utf8");
if (lock.includes("packages.applied-caas-gateway1.internal.api.openai.org")) {
  throw new Error("package-lock.json contains an internal package registry URL and cannot be installed on normal developer machines");
}

const dockerfile = await readFile("Dockerfile", "utf8");
if (!/\bnpm\s+ci\b/.test(dockerfile)) {
  throw new Error("Dockerfile must install the locked dependency set inside the Linux build container");
}
if (!dockerfile.includes("npm run build")) {
  throw new Error("Dockerfile must build the current source tree");
}
if (!dockerfile.includes("apps/web/.next/standalone")) {
  throw new Error("Dockerfile must package the current Next.js standalone build");
}

const sql = await readFile("packages/db/init.sql", "utf8");
const tableCount = (sql.match(/CREATE TABLE /g) ?? []).length;
const enumCount = (sql.match(/CREATE TYPE /g) ?? []).length;
const foreignKeyCount = (sql.match(/FOREIGN KEY /g) ?? []).length;
if (tableCount !== 43 || enumCount !== 10 || foreignKeyCount !== 58) {
  throw new Error(`Unexpected schema structure: ${tableCount} tables, ${enumCount} enums, ${foreignKeyCount} foreign keys`);
}

console.log(
  `Release inputs verified: ${tableCount} tables, ${enumCount} enums, ${foreignKeyCount} foreign keys, source-built Docker runtime enabled`,
);
