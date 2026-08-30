import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import pg from "pg";
import { prisma } from "./index.js";
import { seedDatabase } from "./seed.js";

const connectionString = process.env.DATABASE_URL;
if (!connectionString) throw new Error("DATABASE_URL is required");

const pool = new pg.Pool({ connectionString, max: 1 });
try {
  const existing = await pool.query(`SELECT to_regclass('public."User"')::text AS table_name`);
  if (!existing.rows[0]?.table_name) {
    const schemaPath = fileURLToPath(new URL("../init.sql", import.meta.url));
    const sql = await readFile(schemaPath, "utf8");
    console.log("Applying initial PostgreSQL schema...");
    await pool.query(sql);
  } else {
    console.log("Database schema already exists; skipping initial schema creation.");
  }
} finally {
  await pool.end();
}

try {
  await seedDatabase();
} finally {
  await prisma.$disconnect();
}
