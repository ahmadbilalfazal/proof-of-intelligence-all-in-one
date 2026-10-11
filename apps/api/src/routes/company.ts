import { Router } from "express";
import { prisma } from "@poi/db";
import { companyProfileSchema, COMPANY_MEMBER_ROLES } from "@poi/shared";
import { requireAuth } from "../middleware.js";

export const companyRouter = Router();

const hiringRoles = new Set(["OWNER", "ADMIN", "RECRUITER", "HIRING_MANAGER"]);
const managingRoles = new Set(["OWNER", "ADMIN"]);

async function membership(userId: string, companyId: string) {
  return prisma.companyMember.findUnique({
    where: { companyId_userId: { companyId, userId } },
  });
}

async function canHireForCompany(userId: string, platformRole: string, companyId: string) {
  if (platformRole === "ADMIN") return true;
  const member = await membership(userId, companyId);
  return Boolean(member && hiringRoles.has(member.role));
}

async function canManageCompany(userId: string, platformRole: string, companyId: string) {
  if (platformRole === "ADMIN") return true;
  const member = await membership(userId, companyId);
  return Boolean(member && managingRoles.has(member.role));
}

async function hasAnyHiringAccess(userId: string, platformRole: string) {
  if (["ADMIN", "MODERATOR", "RECRUITER", "COMPANY_ADMIN"].includes(platformRole)) return true;
  const member = await prisma.companyMember.findFirst({
    where: {
      userId,
      role: { in: [...hiringRoles] },
    },
    select: { companyId: true },
  });
  return Boolean(member);
}

async function uniqueSlug(name: string) {
  const base =
    name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 70) || "company";

  let slug = base;
  let suffix = 2;
  while (await prisma.company.findUnique({ where: { slug }, select: { id: true } })) {
    slug = `${base}-${suffix}`;
    suffix += 1;
  }
  return slug;
}

companyRouter.get("/", async (req, res) => {
  const q = String(req.query.q ?? "").trim();
  const industry = String(req.query.industry ?? "").trim();

  const data = await prisma.company.findMany({
    where: {
      ...(q
        ? {
            OR: [
              { name: { contains: q, mode: "insensitive" } },
              { tagline: { contains: q, mode: "insensitive" } },
              { description: { contains: q, mode: "insensitive" } },
            ],
          }
        : {}),
      ...(industry ? { industry: { contains: industry, mode: "insensitive" } } : {}),
    },
    select: {
      id: true,
      name: true,
      slug: true,
      tagline: true,
      logoUrl: true,
      industry: true,
      headquarters: true,
      companySize: true,
      verifiedAt: true,
      _count: { select: { members: true } },
    },
    orderBy: [{ verifiedAt: "desc" }, { name: "asc" }],
    take: 100,
  });

  res.json({ data, requestId: req.requestId });
});

companyRouter.get("/profile/:slug", async (req, res) => {
  const company = await prisma.company.findUnique({
    where: { slug: String(req.params.slug) },
    include: {
      members: {
        include: {
          user: {
            select: {
              id: true,
              name: true,
              headline: true,
              avatarUrl: true,
              currentTitle: true,
              location: true,
              identityVerifiedAt: true,
            },
          },
        },
        orderBy: { role: "asc" },
      },
      _count: { select: { members: true, rooms: true, assessments: true } },
    },
  });

  if (!company) {
    return res.status(404).json({
      error: { code: "COMPANY_NOT_FOUND", message: "Company not found" },
      requestId: req.requestId,
    });
  }

  res.json({ data: company, requestId: req.requestId });
});

companyRouter.use(requireAuth);

companyRouter.get("/workspace", async (req, res) => {
  const companies = await prisma.company.findMany({
    where: req.auth!.role === "ADMIN" ? {} : { members: { some: { userId: req.auth!.id } } },
    include: {
      members: {
        include: {
          user: {
            select: {
              id: true,
              name: true,
              email: true,
              headline: true,
              avatarUrl: true,
            },
          },
        },
      },
      assessments: {
        orderBy: { startsAt: "desc" },
        include: {
          challenge: { select: { id: true, title: true, difficulty: true } },
          room: { select: { id: true, status: true } },
          _count: { select: { invites: true } },
        },
      },
      rooms: {
        orderBy: { createdAt: "desc" },
        take: 10,
        select: { id: true, title: true, status: true, workspacePreset: true, createdAt: true },
      },
    },
    orderBy: { createdAt: "desc" },
  });

  res.json({
    data: companies.map((company) => ({
      ...company,
      viewerRole:
        company.members.find((item) => item.userId === req.auth!.id)?.role ??
        (req.auth!.role === "ADMIN" ? "PLATFORM_ADMIN" : null),
      canHire:
        req.auth!.role === "ADMIN" ||
        company.members.some(
          (item) => item.userId === req.auth!.id && hiringRoles.has(item.role),
        ),
      canManage:
        req.auth!.role === "ADMIN" ||
        company.members.some(
          (item) => item.userId === req.auth!.id && managingRoles.has(item.role),
        ),
    })),
    requestId: req.requestId,
  });
});

companyRouter.post("/companies", async (req, res) => {
  const input = companyProfileSchema.parse(req.body);
  const account = await prisma.user.findUnique({
    where: { id: req.auth!.id },
    select: { onboardingCompletedAt: true },
  });

  if (!account?.onboardingCompletedAt) {
    return res.status(409).json({
      error: { code: "PROFILE_REQUIRED", message: "Complete your personal profile before creating a company" },
      requestId: req.requestId,
    });
  }

  const slug = await uniqueSlug(input.name);
  const company = await prisma.company.create({
    data: {
      ...input,
      slug,
      members: { create: { userId: req.auth!.id, role: "OWNER" } },
    },
  });

  res.status(201).json({ data: company, requestId: req.requestId });
});

companyRouter.patch("/companies/:id", async (req, res) => {
  const companyId = String(req.params.id);
  if (!(await canManageCompany(req.auth!.id, req.auth!.role, companyId))) {
    return res.status(403).json({
      error: { code: "FORBIDDEN", message: "Only company owners and admins can edit this profile" },
      requestId: req.requestId,
    });
  }

  const input = companyProfileSchema.parse(req.body);
  const company = await prisma.company.update({
    where: { id: companyId },
    data: input,
  });
  res.json({ data: company, requestId: req.requestId });
});

companyRouter.post("/companies/:id/members", async (req, res) => {
  const companyId = String(req.params.id);
  if (!(await canManageCompany(req.auth!.id, req.auth!.role, companyId))) {
    return res.status(403).json({
      error: { code: "FORBIDDEN", message: "Only company owners and admins can manage members" },
      requestId: req.requestId,
    });
  }

  const email = String(req.body.email ?? "").trim().toLowerCase();
  const role = String(req.body.role ?? "MEMBER").toUpperCase();
  if (!(COMPANY_MEMBER_ROLES as readonly string[]).includes(role)) {
    return res.status(400).json({
      error: { code: "INVALID_COMPANY_ROLE", message: "Choose a valid company role" },
      requestId: req.requestId,
    });
  }

  const user = await prisma.user.findUnique({
    where: { email },
    select: { id: true, name: true, email: true },
  });
  if (!user) {
    return res.status(404).json({
      error: { code: "USER_NOT_FOUND", message: "That person needs a Proof account before they can be added" },
      requestId: req.requestId,
    });
  }

  const member = await prisma.companyMember.upsert({
    where: { companyId_userId: { companyId, userId: user.id } },
    update: { role },
    create: { companyId, userId: user.id, role },
  });

  await prisma.notification.create({
    data: {
      userId: user.id,
      type: "COMPANY_MEMBERSHIP",
      title: "Company workspace access",
      body: "You were added to a company workspace on Proof",
      link: "/company",
    },
  });

  res.status(201).json({ data: member, requestId: req.requestId });
});

companyRouter.delete("/companies/:id/members/:userId", async (req, res) => {
  const companyId = String(req.params.id);
  if (!(await canManageCompany(req.auth!.id, req.auth!.role, companyId))) {
    return res.status(403).json({
      error: { code: "FORBIDDEN", message: "Only company owners and admins can manage members" },
      requestId: req.requestId,
    });
  }

  const targetUserId = String(req.params.userId);
  const target = await prisma.companyMember.findUnique({
    where: { companyId_userId: { companyId, userId: targetUserId } },
  });
  if (target?.role === "OWNER") {
    return res.status(409).json({
      error: { code: "OWNER_REQUIRED", message: "Transfer ownership before removing the company owner" },
      requestId: req.requestId,
    });
  }

  await prisma.companyMember.deleteMany({ where: { companyId, userId: targetUserId } });
  res.status(204).send();
});

companyRouter.get("/candidates", async (req, res) => {
  if (!(await hasAnyHiringAccess(req.auth!.id, req.auth!.role))) {
    return res.status(403).json({
      error: { code: "HIRING_ACCESS_REQUIRED", message: "Join a company hiring team to use talent search" },
      requestId: req.requestId,
    });
  }

  const q = String(req.query.q ?? "");
  const country = String(req.query.country ?? "");
  const skill = String(req.query.skill ?? "");
  const data = await prisma.user.findMany({
    where: {
      role: { not: "ADMIN" },
      onboardingCompletedAt: { not: null },
      ...(q
        ? {
            OR: [
              { name: { contains: q, mode: "insensitive" } },
              { headline: { contains: q, mode: "insensitive" } },
              { biography: { contains: q, mode: "insensitive" } },
              { currentTitle: { contains: q, mode: "insensitive" } },
              { currentCompany: { contains: q, mode: "insensitive" } },
            ],
          }
        : {}),
      ...(country ? { country: { contains: country, mode: "insensitive" } } : {}),
      ...(skill ? { skills: { some: { skill: { name: { contains: skill, mode: "insensitive" } } } } } : {}),
    },
    select: {
      id: true,
      name: true,
      headline: true,
      avatarUrl: true,
      location: true,
      country: true,
      industry: true,
      currentTitle: true,
      currentCompany: true,
      university: true,
      openToWork: true,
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

companyRouter.post("/assessments", async (req, res) => {
  const companyId = String(req.body.companyId ?? "");
  if (!(await canHireForCompany(req.auth!.id, req.auth!.role, companyId))) {
    return res.status(403).json({
      error: { code: "FORBIDDEN", message: "You do not have hiring access for this company" },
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

  if (
    !assessment ||
    !(await canHireForCompany(req.auth!.id, req.auth!.role, assessment.companyId))
  ) {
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
  if (!(await hasAnyHiringAccess(req.auth!.id, req.auth!.role))) {
    return res.status(403).json({
      error: { code: "HIRING_ACCESS_REQUIRED", message: "Join a company hiring team to compare candidates" },
      requestId: req.requestId,
    });
  }

  const ids = String(req.query.ids ?? "").split(",").filter(Boolean).slice(0, 10);
  const data = await prisma.user.findMany({
    where: { id: { in: ids } },
    select: {
      id: true,
      name: true,
      headline: true,
      location: true,
      country: true,
      currentTitle: true,
      currentCompany: true,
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
