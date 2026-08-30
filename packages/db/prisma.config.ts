import { loadEnvFile } from "node:process";
import { fileURLToPath } from "node:url";
import { PrismaPg } from "@prisma/adapter-pg";
try { loadEnvFile(fileURLToPath(new URL("../../.env", import.meta.url))); } catch {}
import { mockMigrationAwareAdapterFactory } from "@prisma/driver-adapter-utils";
import { defineConfig, env } from "prisma/config";

export default defineConfig({
  experimental: { adapter: true },
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
    seed: "tsx prisma/seed.ts",
  },
  engine: "js",
  adapter: async () =>
    process.env.PRISMA_OFFLINE_SCHEMA === "1"
      ? mockMigrationAwareAdapterFactory("postgres")
      : new PrismaPg({ connectionString: env("DATABASE_URL") }),
});
