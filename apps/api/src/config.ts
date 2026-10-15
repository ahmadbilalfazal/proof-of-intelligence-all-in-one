import { loadEnvFile } from "node:process";
import { fileURLToPath } from "node:url";
import { z } from "zod";

try {
  loadEnvFile(fileURLToPath(new URL("../../../.env", import.meta.url)));
} catch {}

const optionalUrl = z.preprocess(
  (value) => value === "" || value === undefined ? undefined : value,
  z.string().url().optional(),
);

const schema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  DATABASE_URL: z.string().min(1),
  REDIS_URL: z.string().url(),
  API_PORT: z.coerce.number().int().default(4000),
  APP_URL: z.string().url().default("http://localhost:3000"),
  API_PUBLIC_URL: z.string().url().default("http://localhost:4000"),
  JWT_ACCESS_SECRET: z.string().min(32),
  JWT_REFRESH_SECRET: z.string().min(32),
  COOKIE_SECRET: z.string().min(16),
  COOKIE_SECURE: z.enum(["true", "false"]).transform((value) => value === "true").optional(),
  GOOGLE_CLIENT_ID: z.string().optional(),
  GOOGLE_CLIENT_SECRET: z.string().optional(),
  GITHUB_CLIENT_ID: z.string().optional(),
  GITHUB_CLIENT_SECRET: z.string().optional(),
  S3_ENDPOINT: optionalUrl,
  S3_REGION: z.string().default("us-east-1"),
  S3_BUCKET: z.string().default("poi"),
  S3_ACCESS_KEY: z.string().optional(),
  S3_SECRET_KEY: z.string().optional(),
  LOCAL_STORAGE_DIR: z.string().optional(),
  EMAIL_MODE: z.enum(["capture", "resend"]).default("capture"),
  EMAIL_FROM: z.string().min(3).default("no-reply@proof.local"),
  RESEND_API_KEY: z.string().optional(),
  PROMETHEUS_AUTH_TOKEN: z.string().default("replace-me"),
  SANDBOX_INTERNAL_TOKEN: z.string().default("replace-me-too"),
  SANDBOX_URL: z.string().url().default("http://localhost:4002"),
});

export const env = schema.parse(process.env);
export const isProduction = env.NODE_ENV === "production";
