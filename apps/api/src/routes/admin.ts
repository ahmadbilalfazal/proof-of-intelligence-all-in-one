import { Router } from "express";
import { prisma } from "@poi/db";
import { allowRoles, requireAuth } from "../middleware.js";

export const adminRouter = Router();
adminRouter.use(requireAuth, allowRoles("ADMIN"));

adminRouter.get("/analytics", async (req, res) => {
  const [users, rooms, reports, pendingVerifications, aiCost, revenue] = await Promise.all([
    prisma.user.count(),
    prisma.room.count(),
    prisma.performanceReport.count(),
    prisma.verificationRequest.count({ where: { status: "PENDING" } }),
    prisma.aiCostRecord.aggregate({ _sum: { costUsd: true } }),
    prisma.revenueEvent.aggregate({ _sum: { amountUsd: true } }),
  ]);
  res.json({
    data: {
      users,
      rooms,
      reports,
      pendingVerifications,
      aiCostUsd: Number(aiCost._sum.costUsd ?? 0),
      revenueUsd: Number(revenue._sum.amountUsd ?? 0),
    },
    requestId: req.requestId,
  });
});

adminRouter.get("/users", async (req, res) => {
  const data = await prisma.user.findMany({
    select: {
      id: true,
      email: true,
      name: true,
      role: true,
      globalScore: true,
      identityVerifiedAt: true,
      createdAt: true,
    },
    orderBy: { createdAt: "desc" },
    take: 200,
  });
  res.json({ data, requestId: req.requestId });
});

adminRouter.patch("/users/:id/role", async (req, res) => {
  const role = String(req.body.role);
  if (!["USER", "RECRUITER", "COMPANY_ADMIN", "MODERATOR", "ADMIN"].includes(role)) {
    return res.status(400).json({
      error: { code: "INVALID_ROLE", message: "Invalid role" },
      requestId: req.requestId,
    });
  }
  const data = await prisma.user.update({
    where: { id: String(req.params.id) },
    data: { role: role as never },
  });
  res.json({ data, requestId: req.requestId });
});

adminRouter.get("/verifications", async (req, res) => {
  const data = await prisma.verificationRequest.findMany({
    where: { status: "PENDING" },
    include: { user: { select: { id: true, email: true, name: true } } },
    orderBy: { createdAt: "asc" },
  });
  res.json({ data, requestId: req.requestId });
});

adminRouter.post("/verifications/:id/review", async (req, res) => {
  const approved = Boolean(req.body.approved);
  const verification = await prisma.verificationRequest.update({
    where: { id: String(req.params.id) },
    data: {
      status: approved ? "APPROVED" : "REJECTED",
      reviewerNotes: String(req.body.notes ?? ""),
      reviewedAt: new Date(),
    },
  });
  if (approved) {
    await prisma.user.update({
      where: { id: verification.userId },
      data: { identityVerifiedAt: new Date() },
    });
  }
  res.json({ data: verification, requestId: req.requestId });
});

adminRouter.get("/feature-flags", async (req, res) => {
  const data = await prisma.featureFlag.findMany({ orderBy: { key: "asc" } });
  res.json({ data, requestId: req.requestId });
});

adminRouter.put("/feature-flags/:key", async (req, res) => {
  const data = await prisma.featureFlag.upsert({
    where: { key: String(req.params.key) },
    update: {
      enabled: Boolean(req.body.enabled),
      description: String(req.body.description ?? ""),
    },
    create: {
      key: String(req.params.key),
      enabled: Boolean(req.body.enabled),
      description: String(req.body.description ?? ""),
    },
  });
  res.json({ data, requestId: req.requestId });
});

adminRouter.get("/audit-logs", async (req, res) => {
  const data = await prisma.auditLog.findMany({
    orderBy: { createdAt: "desc" },
    take: 500,
    include: { actor: { select: { id: true, name: true, email: true } } },
  });
  res.json({ data, requestId: req.requestId });
});
