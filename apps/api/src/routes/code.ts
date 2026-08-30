import { Router } from "express";
import { prisma } from "@poi/db";
import { env } from "../config.js";
import { requireAuth } from "../middleware.js";

export const codeRouter = Router();
codeRouter.post("/execute", requireAuth, async (req, res) => {
  const roomId = String(req.body.roomId ?? "");
  const participant = await prisma.roomParticipant.findUnique({ where: { roomId_userId: { roomId, userId: req.auth!.id } } });
  if (!participant || participant.leftAt) {
    return res.status(403).json({ error: { code: "ROOM_MEMBERSHIP_REQUIRED", message: "Join the room before executing code" }, requestId: req.requestId });
  }
  const response = await fetch(`${env.SANDBOX_URL}/execute`, {
    method: "POST",
    headers: { authorization: `Bearer ${env.SANDBOX_INTERNAL_TOKEN}`, "content-type": "application/json" },
    body: JSON.stringify({ language: req.body.language, files: req.body.files, stdin: req.body.stdin ?? "" }),
  });
  const payload = await response.json() as { message?: string };
  if (!response.ok) {
    return res.status(response.status).json({ error: { code: "SANDBOX_ERROR", message: payload.message ?? "Code execution failed", details: payload }, requestId: req.requestId });
  }
  return res.json({ data: payload, requestId: req.requestId });
});
