import { Router } from "express";
import { prisma } from "@poi/db";
import { requireAuth } from "../middleware.js";

export const emailRouter = Router();

emailRouter.use(requireAuth);

emailRouter.get("/outbox", async (req, res) => {
  if (req.auth!.role !== "ADMIN") {
    return res.status(403).json({
      error: { code: "ADMIN_REQUIRED", message: "Only platform admins can open the email outbox" },
      requestId: req.requestId,
    });
  }

  const deliveries = await prisma.emailDelivery.findMany({
    orderBy: { createdAt: "desc" },
    take: 100,
  });
  res.json({ data: deliveries, requestId: req.requestId });
});

emailRouter.get("/outbox/:id", async (req, res) => {
  if (req.auth!.role !== "ADMIN") {
    return res.status(403).json({
      error: { code: "ADMIN_REQUIRED", message: "Only platform admins can open the email outbox" },
      requestId: req.requestId,
    });
  }

  const delivery = await prisma.emailDelivery.findUnique({
    where: { id: String(req.params.id) },
  });
  if (!delivery) {
    return res.status(404).json({
      error: { code: "EMAIL_NOT_FOUND", message: "Email delivery not found" },
      requestId: req.requestId,
    });
  }

  res.json({ data: delivery, requestId: req.requestId });
});
