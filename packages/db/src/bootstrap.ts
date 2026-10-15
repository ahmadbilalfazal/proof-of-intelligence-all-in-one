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
    console.log("Database schema already exists; applying additive schema upgrades.");
    await pool.query(`
      ALTER TABLE "User"
        ADD COLUMN IF NOT EXISTS "location" TEXT,
        ADD COLUMN IF NOT EXISTS "industry" TEXT,
        ADD COLUMN IF NOT EXISTS "currentTitle" TEXT,
        ADD COLUMN IF NOT EXISTS "currentCompany" TEXT,
        ADD COLUMN IF NOT EXISTS "isStudent" BOOLEAN NOT NULL DEFAULT FALSE,
        ADD COLUMN IF NOT EXISTS "openToWork" BOOLEAN NOT NULL DEFAULT FALSE,
        ADD COLUMN IF NOT EXISTS "opportunityPreferences" JSONB,
        ADD COLUMN IF NOT EXISTS "onboardingIntent" JSONB,
        ADD COLUMN IF NOT EXISTS "onboardingCompletedAt" TIMESTAMP(3);

      ALTER TABLE "Experience"
        ADD COLUMN IF NOT EXISTS "employmentType" TEXT,
        ADD COLUMN IF NOT EXISTS "location" TEXT,
        ADD COLUMN IF NOT EXISTS "current" BOOLEAN NOT NULL DEFAULT FALSE;

      ALTER TABLE "Education"
        ADD COLUMN IF NOT EXISTS "grade" TEXT,
        ADD COLUMN IF NOT EXISTS "activities" TEXT,
        ADD COLUMN IF NOT EXISTS "description" TEXT;

      ALTER TABLE "Project"
        ADD COLUMN IF NOT EXISTS "subtitle" TEXT,
        ADD COLUMN IF NOT EXISTS "repoUrl" TEXT,
        ADD COLUMN IF NOT EXISTS "imageUrl" TEXT,
        ADD COLUMN IF NOT EXISTS "startDate" TIMESTAMP(3),
        ADD COLUMN IF NOT EXISTS "endDate" TIMESTAMP(3);

      ALTER TABLE "Achievement"
        ADD COLUMN IF NOT EXISTS "type" TEXT NOT NULL DEFAULT 'ACHIEVEMENT',
        ADD COLUMN IF NOT EXISTS "issuer" TEXT,
        ADD COLUMN IF NOT EXISTS "credentialId" TEXT,
        ADD COLUMN IF NOT EXISTS "url" TEXT,
        ADD COLUMN IF NOT EXISTS "expiresAt" TIMESTAMP(3);

      CREATE TABLE IF NOT EXISTS "FeaturedItem" (
        "id" TEXT NOT NULL,
        "userId" TEXT NOT NULL,
        "type" TEXT NOT NULL,
        "title" TEXT NOT NULL,
        "description" TEXT,
        "url" TEXT,
        "referenceId" TEXT,
        "sortOrder" INTEGER NOT NULL DEFAULT 0,
        "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT "FeaturedItem_pkey" PRIMARY KEY ("id")
      );

      CREATE INDEX IF NOT EXISTS "Experience_userId_startDate_idx" ON "Experience" ("userId", "startDate");
      CREATE INDEX IF NOT EXISTS "Education_userId_startDate_idx" ON "Education" ("userId", "startDate");
      CREATE INDEX IF NOT EXISTS "Project_userId_startDate_idx" ON "Project" ("userId", "startDate");
      CREATE INDEX IF NOT EXISTS "Achievement_userId_occurredAt_idx" ON "Achievement" ("userId", "occurredAt");
      CREATE INDEX IF NOT EXISTS "FeaturedItem_userId_sortOrder_idx" ON "FeaturedItem" ("userId", "sortOrder");

      DO $$
      BEGIN
        IF NOT EXISTS (
          SELECT 1 FROM pg_constraint WHERE conname = 'FeaturedItem_userId_fkey'
        ) THEN
          ALTER TABLE "FeaturedItem"
            ADD CONSTRAINT "FeaturedItem_userId_fkey"
            FOREIGN KEY ("userId") REFERENCES "User"("id")
            ON DELETE CASCADE ON UPDATE CASCADE;
        END IF;
      END $$;

      ALTER TABLE "Company"
        ADD COLUMN IF NOT EXISTS "tagline" TEXT,
        ADD COLUMN IF NOT EXISTS "logoUrl" TEXT,
        ADD COLUMN IF NOT EXISTS "coverUrl" TEXT,
        ADD COLUMN IF NOT EXISTS "website" TEXT,
        ADD COLUMN IF NOT EXISTS "industry" TEXT,
        ADD COLUMN IF NOT EXISTS "headquarters" TEXT,
        ADD COLUMN IF NOT EXISTS "companySize" TEXT,
        ADD COLUMN IF NOT EXISTS "foundedYear" INTEGER,
        ADD COLUMN IF NOT EXISTS "verifiedAt" TIMESTAMP(3),
        ADD COLUMN IF NOT EXISTS "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;

      ALTER TABLE "Room"
        ADD COLUMN IF NOT EXISTS "industry" TEXT NOT NULL DEFAULT 'General',
        ADD COLUMN IF NOT EXISTS "workspacePreset" TEXT NOT NULL DEFAULT 'GENERAL',
        ADD COLUMN IF NOT EXISTS "enabledTools" JSONB,
        ADD COLUMN IF NOT EXISTS "companyId" TEXT;

      DO $$
      BEGIN
        IF NOT EXISTS (
          SELECT 1 FROM pg_constraint WHERE conname = 'Room_companyId_fkey'
        ) THEN
          ALTER TABLE "Room"
            ADD CONSTRAINT "Room_companyId_fkey"
            FOREIGN KEY ("companyId") REFERENCES "Company"("id")
            ON DELETE SET NULL ON UPDATE CASCADE;
        END IF;
      END $$;

      DELETE FROM "RoomInvitation" older
      USING "RoomInvitation" newer
      WHERE older."roomId" = newer."roomId"
        AND lower(older."email") = lower(newer."email")
        AND older.ctid < newer.ctid;

      CREATE UNIQUE INDEX IF NOT EXISTS "RoomInvitation_roomId_email_key"
        ON "RoomInvitation" ("roomId", "email");

      CREATE TABLE IF NOT EXISTS "CompanyJoinRequest" (
        "id" TEXT NOT NULL,
        "companyId" TEXT NOT NULL,
        "userId" TEXT NOT NULL,
        "status" TEXT NOT NULL DEFAULT 'PENDING',
        "note" TEXT,
        "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "reviewedAt" TIMESTAMP(3),
        CONSTRAINT "CompanyJoinRequest_pkey" PRIMARY KEY ("id")
      );

      CREATE UNIQUE INDEX IF NOT EXISTS "CompanyJoinRequest_companyId_userId_key"
        ON "CompanyJoinRequest" ("companyId", "userId");

      CREATE INDEX IF NOT EXISTS "CompanyJoinRequest_companyId_status_createdAt_idx"
        ON "CompanyJoinRequest" ("companyId", "status", "createdAt");

      DO $$
      BEGIN
        IF NOT EXISTS (
          SELECT 1 FROM pg_constraint WHERE conname = 'CompanyJoinRequest_companyId_fkey'
        ) THEN
          ALTER TABLE "CompanyJoinRequest"
            ADD CONSTRAINT "CompanyJoinRequest_companyId_fkey"
            FOREIGN KEY ("companyId") REFERENCES "Company"("id")
            ON DELETE CASCADE ON UPDATE CASCADE;
        END IF;
        IF NOT EXISTS (
          SELECT 1 FROM pg_constraint WHERE conname = 'CompanyJoinRequest_userId_fkey'
        ) THEN
          ALTER TABLE "CompanyJoinRequest"
            ADD CONSTRAINT "CompanyJoinRequest_userId_fkey"
            FOREIGN KEY ("userId") REFERENCES "User"("id")
            ON DELETE CASCADE ON UPDATE CASCADE;
        END IF;
      END $$;

      DO $$
      BEGIN
        IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'JobStatus') THEN
          CREATE TYPE "JobStatus" AS ENUM ('DRAFT', 'OPEN', 'CLOSED', 'ARCHIVED');
        END IF;
        IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'ApplicationStatus') THEN
          CREATE TYPE "ApplicationStatus" AS ENUM ('APPLIED', 'REVIEWING', 'PROOF_SESSION', 'FINAL_REVIEW', 'OFFER', 'HIRED', 'REJECTED', 'WITHDRAWN');
        END IF;
      END $$;

      CREATE TABLE IF NOT EXISTS "Job" (
        "id" TEXT NOT NULL,
        "companyId" TEXT NOT NULL,
        "createdById" TEXT NOT NULL,
        "title" TEXT NOT NULL,
        "description" TEXT NOT NULL,
        "location" TEXT NOT NULL,
        "country" TEXT,
        "workplaceType" TEXT NOT NULL,
        "employmentType" TEXT NOT NULL,
        "seniority" TEXT,
        "salaryMin" INTEGER,
        "salaryMax" INTEGER,
        "salaryCurrency" TEXT,
        "skills" JSONB,
        "status" "JobStatus" NOT NULL DEFAULT 'DRAFT',
        "publishedAt" TIMESTAMP(3),
        "closesAt" TIMESTAMP(3),
        "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT "Job_pkey" PRIMARY KEY ("id"),
        CONSTRAINT "Job_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE CASCADE,
        CONSTRAINT "Job_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE
      );

      CREATE TABLE IF NOT EXISTS "JobApplication" (
        "id" TEXT NOT NULL,
        "jobId" TEXT NOT NULL,
        "userId" TEXT NOT NULL,
        "status" "ApplicationStatus" NOT NULL DEFAULT 'APPLIED',
        "coverNote" TEXT,
        "companyNotes" TEXT,
        "roomId" TEXT,
        "appliedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "reviewedAt" TIMESTAMP(3),
        "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT "JobApplication_pkey" PRIMARY KEY ("id"),
        CONSTRAINT "JobApplication_jobId_fkey" FOREIGN KEY ("jobId") REFERENCES "Job"("id") ON DELETE CASCADE ON UPDATE CASCADE,
        CONSTRAINT "JobApplication_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE,
        CONSTRAINT "JobApplication_roomId_fkey" FOREIGN KEY ("roomId") REFERENCES "Room"("id") ON DELETE SET NULL ON UPDATE CASCADE
      );

      CREATE TABLE IF NOT EXISTS "SavedJob" (
        "userId" TEXT NOT NULL,
        "jobId" TEXT NOT NULL,
        "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT "SavedJob_pkey" PRIMARY KEY ("userId", "jobId"),
        CONSTRAINT "SavedJob_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE,
        CONSTRAINT "SavedJob_jobId_fkey" FOREIGN KEY ("jobId") REFERENCES "Job"("id") ON DELETE CASCADE ON UPDATE CASCADE
      );

      CREATE UNIQUE INDEX IF NOT EXISTS "JobApplication_roomId_key" ON "JobApplication" ("roomId");
      CREATE UNIQUE INDEX IF NOT EXISTS "JobApplication_jobId_userId_key" ON "JobApplication" ("jobId", "userId");
      CREATE INDEX IF NOT EXISTS "Job_status_publishedAt_idx" ON "Job" ("status", "publishedAt");
      CREATE INDEX IF NOT EXISTS "Job_companyId_status_createdAt_idx" ON "Job" ("companyId", "status", "createdAt");
      CREATE INDEX IF NOT EXISTS "JobApplication_jobId_status_updatedAt_idx" ON "JobApplication" ("jobId", "status", "updatedAt");
      CREATE INDEX IF NOT EXISTS "JobApplication_userId_status_appliedAt_idx" ON "JobApplication" ("userId", "status", "appliedAt");
      CREATE INDEX IF NOT EXISTS "SavedJob_userId_createdAt_idx" ON "SavedJob" ("userId", "createdAt");

      CREATE TABLE IF NOT EXISTS "Invitation" (
        "id" TEXT NOT NULL,
        "kind" TEXT NOT NULL,
        "email" TEXT NOT NULL,
        "tokenHash" TEXT NOT NULL,
        "inviterId" TEXT NOT NULL,
        "acceptedById" TEXT,
        "companyId" TEXT,
        "roomId" TEXT,
        "jobId" TEXT,
        "role" TEXT,
        "message" TEXT,
        "expiresAt" TIMESTAMP(3) NOT NULL,
        "acceptedAt" TIMESTAMP(3),
        "revokedAt" TIMESTAMP(3),
        "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT "Invitation_pkey" PRIMARY KEY ("id")
      );

      CREATE TABLE IF NOT EXISTS "EmailDelivery" (
        "id" TEXT NOT NULL,
        "to" TEXT NOT NULL,
        "subject" TEXT NOT NULL,
        "text" TEXT NOT NULL,
        "html" TEXT,
        "status" TEXT NOT NULL DEFAULT 'CAPTURED',
        "provider" TEXT NOT NULL,
        "externalId" TEXT,
        "error" TEXT,
        "metadata" JSONB,
        "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "sentAt" TIMESTAMP(3),
        CONSTRAINT "EmailDelivery_pkey" PRIMARY KEY ("id")
      );

      CREATE UNIQUE INDEX IF NOT EXISTS "Invitation_tokenHash_key" ON "Invitation" ("tokenHash");
      CREATE INDEX IF NOT EXISTS "Invitation_email_expiresAt_idx" ON "Invitation" ("email", "expiresAt");
      CREATE INDEX IF NOT EXISTS "Invitation_companyId_kind_createdAt_idx" ON "Invitation" ("companyId", "kind", "createdAt");
      CREATE INDEX IF NOT EXISTS "Invitation_roomId_kind_createdAt_idx" ON "Invitation" ("roomId", "kind", "createdAt");
      CREATE INDEX IF NOT EXISTS "Invitation_jobId_kind_createdAt_idx" ON "Invitation" ("jobId", "kind", "createdAt");
      CREATE INDEX IF NOT EXISTS "EmailDelivery_createdAt_idx" ON "EmailDelivery" ("createdAt");
      CREATE INDEX IF NOT EXISTS "EmailDelivery_to_createdAt_idx" ON "EmailDelivery" ("to", "createdAt");

      DO $$
      BEGIN
        IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'Invitation_inviterId_fkey') THEN
          ALTER TABLE "Invitation"
            ADD CONSTRAINT "Invitation_inviterId_fkey"
            FOREIGN KEY ("inviterId") REFERENCES "User"("id")
            ON DELETE CASCADE ON UPDATE CASCADE;
        END IF;
        IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'Invitation_acceptedById_fkey') THEN
          ALTER TABLE "Invitation"
            ADD CONSTRAINT "Invitation_acceptedById_fkey"
            FOREIGN KEY ("acceptedById") REFERENCES "User"("id")
            ON DELETE SET NULL ON UPDATE CASCADE;
        END IF;
        IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'Invitation_companyId_fkey') THEN
          ALTER TABLE "Invitation"
            ADD CONSTRAINT "Invitation_companyId_fkey"
            FOREIGN KEY ("companyId") REFERENCES "Company"("id")
            ON DELETE CASCADE ON UPDATE CASCADE;
        END IF;
        IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'Invitation_roomId_fkey') THEN
          ALTER TABLE "Invitation"
            ADD CONSTRAINT "Invitation_roomId_fkey"
            FOREIGN KEY ("roomId") REFERENCES "Room"("id")
            ON DELETE CASCADE ON UPDATE CASCADE;
        END IF;
        IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'Invitation_jobId_fkey') THEN
          ALTER TABLE "Invitation"
            ADD CONSTRAINT "Invitation_jobId_fkey"
            FOREIGN KEY ("jobId") REFERENCES "Job"("id")
            ON DELETE CASCADE ON UPDATE CASCADE;
        END IF;
      END $$;
    `);
  }
} finally {
  await pool.end();
}

try {
  await seedDatabase();
} finally {
  await prisma.$disconnect();
}
