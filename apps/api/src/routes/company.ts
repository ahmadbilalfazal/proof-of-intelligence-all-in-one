import { Router } from "express";
import { prisma } from "@poi/db";
import { allowRoles, requireAuth } from "../middleware.js";

export const companyRouter = Router();
companyRouter.use(requireAuth, allowRoles("RECRUITER", "COMPANY_ADMIN", "ADMIN"));

async function canAccessCompany(userId: string, role: string, companyId: string) {
  if (role === "ADMIN") return true;
  const member = await prisma.companyMember.findUnique({
    where: { companyId_userId: { companyId, userId } },
    select: { companyId: true },
  });
  return Boolean(member);
}

companyRouter.get("/workspace", async (req, res) => {
  const companies = await prisma.company.findMany({
    where: req.auth!.role === "ADMIN" ? {} : { members: { some: { userId: req.auth!.id } } },
    include: {
      members: {
        include: { user: { select: { id: true, name: true, email: true, avatarUrl: true } } },
      },
      assessments: {
        orderBy: { startsAt: "desc" },
        include: {
          challenge: { select: { id: true, title: true, difficulty: true } },
          room: { select: { id: true, status: true } },
          _count: { select: { invites: true } },
        },
      },
    },
    orderBy: { createdAt: "desc" },
  });
  res.json({ data: companies, requestId: req.requestId });
});

companyRouter.get("/candidates", async (req, res) => {
  const q = String(req.query.q ?? "");
  const country = String(req.query.country ?? "");
  const skill = String(req.query.skill ?? "");
  const data = await prisma.user.findMany({
    where: {
      role: "USER",
      ...(q
        ? {
            OR: [
              { name: { contains: q, mode: "insensitive" } },
              { headline: { contains: q, mode: "insensitive" } },
              { biography: { contains: q, mode: "insensitive" } },
            ],
          }
        : {}),
      ...(country ? { country } : {}),
      ...(skill ? { skills: { some: { skill: { name: { contains: skill, mode: "insensitive" } } } } } : {}),
    },
    select: {
      id: true,
      name: true,
      headline: true,
      avatarUrl: true,
      country: true,
      university: true,
      globalScore: true,
      identityVerifiedAt: true,
      skills: { include: { skill: true } },
      metricSnapshots: { orderBy: { createdAt: "desc" }, take: 1 },
    },
    orderBy: { globalScore: "desc" },
    take: 100,
  });
  res.json({ data, requestId: req.requestId });
});

companyRouter.post("/companies", allowRoles("COMPANY_ADMIN", "ADMIN"), async (req, res) => {
  const name = String(req.body.name ?? "").trim();
  if (name.length < 2) {
    return res.status(400).json({
      error: { code: "INVALID_COMPANY", message: "Company name is required" },
      requestId: req.requestId,
    });
  }
  const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  const company = await prisma.company.create({
    data: {
      name,
      slug,
      description: String(req.body.description ?? ""),
      members: { create: { userId: req.auth!.id, role: "OWNER" } },
    },
  });
  res.status(201).json({ data: company, requestId: req.requestId });
});

companyRouter.post("/assessments", allowRoles("COMPANY_ADMIN", "ADMIN"), async (req, res) => {
  const companyId = String(req.body.companyId ?? "");
  if (!(await canAccessCompany(req.auth!.id, req.auth!.role, companyId))) {
    return res.status(403).json({
      error: { code: "FORBIDDEN", message: "You do not have access to this company" },
      requestId: req.requestId,
    });
  }

  const title = String(req.body.title ?? "").trim();
  if (title.length < 3) {
    return res.status(400).json({
      error: { code: "INVALID_ASSESSMENT", message: "Assessment title is required" },
      requestId: req.requestId,
    });
  }

  const data = await prisma.assessment.create({
    data: {
      companyId,
      challengeId: req.body.challengeId ? String(req.body.challengeId) : undefined,
      title,
      description: String(req.body.description ?? ""),
      startsAt: req.body.startsAt ? new Date(req.body.startsAt) : undefined,
      endsAt: req.body.endsAt ? new Date(req.body.endsAt) : undefined,
      status: "ACTIVE",
    },
  });
  res.status(201).json({ data, requestId: req.requestId });
});

companyRouter.post("/assessments/:id/invite", async (req, res) => {
  const assessment = await prisma.assessment.findUnique({
    where: { id: String(req.params.id) },
    select: { id: true, companyId: true, title: true },
  });
  if (!assessment || !(await canAccessCompany(req.auth!.id, req.auth!.role, assessment.companyId))) {
    return res.status(403).json({
      error: { code: "FORBIDDEN", message: "You do not have access to this assessment" },
      requestId: req.requestId,
    });
  }

  const userId = String(req.body.userId ?? "");
  const invite = await prisma.assessmentInvite.upsert({
    where: { assessmentId_userId: { assessmentId: assessment.id, userId } },
    update: { status: "INVITED" },
    create: { assessmentId: assessment.id, userId },
  });
  await prisma.notification.create({
    data: {
      userId,
      type: "ASSESSMENT_INVITE",
      title: "Assessment invitation",
      body: `You were invited to ${assessment.title}`,
      link: "/rooms",
    },
  });
  res.status(201).json({ data: invite, requestId: req.requestId });
});

companyRouter.get("/compare", async (req, res) => {
  const ids = String(req.query.ids ?? "").split(",").filter(Boolean).slice(0, 10);
  const data = await prisma.user.findMany({
    where: { id: { in: ids } },
    select: {
      id: true,
      name: true,
      headline: true,
      country: true,
      university: true,
      globalScore: true,
      metricSnapshots: { orderBy: { createdAt: "desc" }, take: 10 },
      reports: {
        where: { status: "COMPLETED" },
        orderBy: { createdAt: "desc" },
        take: 5,
        include: { room: { select: { title: true, endedAt: true } } },
      },
    },
  });
  res.json({ data, requestId: req.requestId });
});
