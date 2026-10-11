import { createHmac, timingSafeEqual } from "node:crypto";
import { createReadStream } from "node:fs";
import { mkdir, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { Router, type RequestHandler } from "express";
import {
  GetObjectCommand,
  HeadObjectCommand,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { prisma } from "@poi/db";
import { env } from "../config.js";
import { requireAuth } from "../middleware.js";

const localRoot = env.LOCAL_STORAGE_DIR ? path.resolve(env.LOCAL_STORAGE_DIR) : null;

function localPath(objectKey: string) {
  if (!localRoot) throw new Error("Local storage is not enabled");
  const resolved = path.resolve(localRoot, objectKey);
  const prefix = localRoot.endsWith(path.sep) ? localRoot : `${localRoot}${path.sep}`;
  if (resolved !== localRoot && !resolved.startsWith(prefix)) {
    throw new Error("Invalid local storage key");
  }
  return resolved;
}

function localSignature(method: "PUT" | "GET", objectKey: string, expires: number) {
  return createHmac("sha256", env.COOKIE_SECRET)
    .update(`${method}:${objectKey}:${expires}`)
    .digest("hex");
}

function verifyLocalSignature(method: "PUT" | "GET", objectKey: string, expires: number, signature: string) {
  if (!Number.isFinite(expires) || expires < Math.floor(Date.now() / 1000)) return false;
  const expected = localSignature(method, objectKey, expires);
  if (signature.length !== expected.length) return false;
  return timingSafeEqual(Buffer.from(signature), Buffer.from(expected));
}

function localSignedUrl(method: "PUT" | "GET", objectKey: string, expiresIn: number) {
  const expires = Math.floor(Date.now() / 1000) + expiresIn;
  const sig = localSignature(method, objectKey, expires);
  const route = method === "PUT" ? "local-upload" : "local-download";
  return `${env.API_PUBLIC_URL}/api/storage/${route}?key=${encodeURIComponent(objectKey)}&expires=${expires}&sig=${sig}`;
}

export const localStorageUploadHandler: RequestHandler = async (req, res, next) => {
  try {
    if (!localRoot) return res.status(404).end();

    const objectKey = String(req.query.key ?? "");
    const expires = Number(req.query.expires ?? 0);
    const sig = String(req.query.sig ?? "");
    if (!objectKey || !verifyLocalSignature("PUT", objectKey, expires, sig)) {
      return res.status(403).json({ error: { code: "INVALID_UPLOAD_SIGNATURE", message: "Upload URL is invalid or expired" } });
    }

    const filePath = localPath(objectKey);
    await mkdir(path.dirname(filePath), { recursive: true });
    const body = Buffer.isBuffer(req.body) ? req.body : Buffer.from(req.body ?? "");
    await writeFile(filePath, body);
    res.status(204).end();
  } catch (error) {
    next(error);
  }
};

export const localStorageDownloadHandler: RequestHandler = async (req, res, next) => {
  try {
    if (!localRoot) return res.status(404).end();

    const objectKey = String(req.query.key ?? "");
    const expires = Number(req.query.expires ?? 0);
    const sig = String(req.query.sig ?? "");
    if (!objectKey || !verifyLocalSignature("GET", objectKey, expires, sig)) {
      return res.status(403).json({ error: { code: "INVALID_DOWNLOAD_SIGNATURE", message: "Download URL is invalid or expired" } });
    }

    const filePath = localPath(objectKey);
    const info = await stat(filePath);
    res.setHeader("content-length", String(info.size));
    res.setHeader("content-type", "application/octet-stream");
    createReadStream(filePath).pipe(res);
  } catch (error) {
    next(error);
  }
};

const s3 = new S3Client({
  region: env.S3_REGION,
  endpoint: env.S3_ENDPOINT,
  forcePathStyle: Boolean(env.S3_ENDPOINT),
  credentials:
    env.S3_ACCESS_KEY && env.S3_SECRET_KEY
      ? { accessKeyId: env.S3_ACCESS_KEY, secretAccessKey: env.S3_SECRET_KEY }
      : undefined,
});

async function objectSize(objectKey: string) {
  if (localRoot) return (await stat(localPath(objectKey))).size;
  const head = await s3.send(new HeadObjectCommand({ Bucket: env.S3_BUCKET, Key: objectKey }));
  return Number(head.ContentLength ?? 0);
}

async function uploadUrl(objectKey: string, contentType: string) {
  if (localRoot) return localSignedUrl("PUT", objectKey, 600);
  return getSignedUrl(
    s3,
    new PutObjectCommand({
      Bucket: env.S3_BUCKET,
      Key: objectKey,
      ContentType: contentType,
    }),
    { expiresIn: 600 },
  );
}

async function downloadUrl(objectKey: string) {
  if (localRoot) return localSignedUrl("GET", objectKey, 300);
  return getSignedUrl(
    s3,
    new GetObjectCommand({ Bucket: env.S3_BUCKET, Key: objectKey }),
    { expiresIn: 300 },
  );
}

const safeName = (name: string) => name.replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 120);

export const storageRouter = Router();
storageRouter.use(requireAuth);

storageRouter.post("/upload-url", async (req, res) => {
  const purpose = String(req.body.purpose ?? "");
  if (!["verification", "recording"].includes(purpose)) {
    return res.status(400).json({
      error: { code: "INVALID_PURPOSE", message: "Upload purpose must be verification or recording" },
      requestId: req.requestId,
    });
  }

  const filename = safeName(String(req.body.filename ?? "file.bin"));
  const contentType = String(req.body.contentType ?? "application/octet-stream");
  const roomId = req.body.roomId ? String(req.body.roomId) : undefined;

  if (purpose === "recording") {
    const participant = await prisma.roomParticipant.findUnique({
      where: { roomId_userId: { roomId: roomId ?? "", userId: req.auth!.id } },
    });
    if (!participant || !participant.recordingConsent) {
      return res.status(403).json({
        error: { code: "RECORDING_CONSENT_REQUIRED", message: "Recording consent and room membership are required" },
        requestId: req.requestId,
      });
    }
  }

  const objectKey = `${purpose}/${req.auth!.id}/${roomId ? `${roomId}/` : ""}${crypto.randomUUID()}-${filename}`;
  const url = await uploadUrl(objectKey, contentType);
  res.json({ data: { objectKey, url, expiresIn: 600 }, requestId: req.requestId });
});

storageRouter.post("/verification", async (req, res) => {
  const objectKey = String(req.body.objectKey ?? "");
  if (!objectKey.startsWith(`verification/${req.auth!.id}/`)) {
    return res.status(403).json({
      error: { code: "INVALID_OBJECT", message: "The verification object does not belong to this account" },
      requestId: req.requestId,
    });
  }

  await objectSize(objectKey);
  const data = await prisma.verificationRequest.create({
    data: { userId: req.auth!.id, evidenceObjectKey: objectKey },
  });
  res.status(201).json({ data, requestId: req.requestId });
});

storageRouter.post("/recordings", async (req, res) => {
  const roomId = String(req.body.roomId ?? "");
  const objectKey = String(req.body.objectKey ?? "");
  const checksum = String(req.body.checksum ?? "");

  if (
    !objectKey.startsWith(`recording/${req.auth!.id}/${roomId}/`) ||
    !/^[a-f0-9]{64}$/i.test(checksum)
  ) {
    return res.status(400).json({
      error: { code: "INVALID_RECORDING", message: "Recording ownership or checksum is invalid" },
      requestId: req.requestId,
    });
  }

  const active = await prisma.roomParticipant.findMany({
    where: { roomId, leftAt: null, role: { not: "SPECTATOR" } },
    select: { userId: true, recordingConsent: true },
  });

  if (
    !active.some((participant) => participant.userId === req.auth!.id) ||
    active.some((participant) => !participant.recordingConsent)
  ) {
    return res.status(403).json({
      error: { code: "RECORDING_CONSENT_REQUIRED", message: "Every active participant must consent before a recording can be registered" },
      requestId: req.requestId,
    });
  }

  const sizeBytes = await objectSize(objectKey);
  const data = await prisma.recording.create({
    data: {
      roomId,
      objectKey,
      checksum,
      sizeBytes: BigInt(sizeBytes),
      durationSeconds: req.body.durationSeconds ? Number(req.body.durationSeconds) : undefined,
    },
  });

  res.status(201).json({
    data: { ...data, sizeBytes: data.sizeBytes.toString() },
    requestId: req.requestId,
  });
});

storageRouter.get("/recordings/:id", async (req, res) => {
  const recording = await prisma.recording.findUnique({
    where: { id: String(req.params.id) },
    include: { room: { include: { participants: { where: { userId: req.auth!.id } } } } },
  });

  if (
    !recording ||
    (!recording.room.participants.length &&
      !["RECRUITER", "COMPANY_ADMIN", "MODERATOR", "ADMIN"].includes(req.auth!.role))
  ) {
    return res.status(403).json({
      error: { code: "FORBIDDEN", message: "You cannot access this recording" },
      requestId: req.requestId,
    });
  }

  const url = await downloadUrl(recording.objectKey);
  res.json({ data: { url, expiresIn: 300 }, requestId: req.requestId });
});
