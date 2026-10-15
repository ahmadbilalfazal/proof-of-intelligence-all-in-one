import { Router } from "express";
import { prisma } from "@poi/db";
import {
  companyMemberInvitationSchema,
  companyProfileSchema,
} from "@poi/shared";
import { requireAuth } from "../middleware.js";
import { issueInvitation } from "../services/invitations.js";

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
      jobs: {
        where: {
          status: "OPEN",
          OR: [{ closesAt: null }, { closesAt: { gt: new Date() } }],
        },
        select: {
          id: true,
          title: true,
          location: true,
          workplaceType: true,
          employmentType: true,
          seniority: true,
          skills: true,
          publishedAt: true,
          closesAt: true,
        },
        orderBy: [{ publishedAt: "desc" }, { createdAt: "desc" }],
        take: 8,
      },
      _count: { select: { members: true, rooms: true, assessments: true, jobs: true } },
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

companyRouter.get("/companies/:id/relationship", async (req, res) => {
  const companyId = String(req.params.id);
  const [member, request] = await Promise.all([
    prisma.companyMember.findUnique({
      where: { companyId_userId: { companyId, userId: req.auth!.id } },
    }),
    prisma.companyJoinRequest.findUnique({
      where: { companyId_userId: { companyId, userId: req.auth!.id } },
    }),
  ]);

  res.json({
    data: {
      memberRole: member?.role ?? null,
      joinRequestStatus: request?.status ?? null,
      canHire: Boolean(member && hiringRoles.has(member.role)),
      canManage: Boolean(member && managingRoles.has(member.role)),
    },
    requestId: req.requestId,
  });
});

companyRouter.post("/companies/:id/join-request", async (req, res) => {
  const companyId = String(req.params.id);
  const [company, member, account] = await Promise.all([
    prisma.company.findUnique({ where: { id: companyId }, select: { id: true, name: true } }),
    prisma.companyMember.findUnique({
      where: { companyId_userId: { companyId, userId: req.auth!.id } },
    }),
    prisma.user.findUnique({
      where: { id: req.auth!.id },
      select: { onboardingCompletedAt: true },
    }),
  ]);

  if (!company) {
    return res.status(404).json({
      error: { code: "COMPANY_NOT_FOUND", message: "Company not found" },
      requestId: req.requestId,
    });
  }
  if (!account?.onboardingCompletedAt) {
    return res.status(409).json({
      error: { code: "PROFILE_REQUIRED", message: "Complete your profile before joining a company" },
      requestId: req.requestId,
    });
  }
  if (member) {
    return res.status(409).json({
      error: { code: "ALREADY_A_MEMBER", message: "You are already part of this company" },
      requestId: req.requestId,
    });
  }

  const note = String(req.body.note ?? "").trim().slice(0, 500) || null;
  const request = await prisma.companyJoinRequest.upsert({
    where: { companyId_userId: { companyId, userId: req.auth!.id } },
    update: { status: "PENDING", note, reviewedAt: null, createdAt: new Date() },
    create: { companyId, userId: req.auth!.id, note },
  });

  const managers = await prisma.companyMember.findMany({
    where: { companyId, role: { in: ["OWNER", "ADMIN"] } },
    select: { userId: true },
  });
  if (managers.length) {
    await prisma.notification.createMany({
      data: managers
        .filter((manager) => manager.userId !== req.auth!.id)
        .map((manager) => ({
          userId: manager.userId,
          type: "COMPANY_JOIN_REQUEST",
          title: "Company join request",
          body: `${req.auth!.name} requested to join ${company.name}`,
          link: "/company",
        })),
    });
  }

  res.status(201).json({ data: request, requestId: req.requestId });
});

companyRouter.get("/companies/:id/join-requests", async (req, res) => {
  const companyId = String(req.params.id);
  if (!(await canManageCompany(req.auth!.id, req.auth!.role, companyId))) {
    return res.status(403).json({
      error: { code: "FORBIDDEN", message: "Only company owners and admins can review join requests" },
      requestId: req.requestId,
    });
  }

  const data = await prisma.companyJoinRequest.findMany({
    where: { companyId, status: "PENDING" },
    include: {
      user: {
        select: {
          id: true,
          name: true,
          email: true,
          headline: true,
          avatarUrl: true,
          location: true,
        },
      },
    },
    orderBy: { createdAt: "asc" },
  });

  res.json({ data, requestId: req.requestId });
});

companyRouter.post("/companies/:id/join-requests/:requestId/review", async (req, res) => {
  const companyId = String(req.params.id);
  if (!(await canManageCompany(req.auth!.id, req.auth!.role, companyId))) {
    return res.status(403).json({
      error: { code: "FORBIDDEN", message: "Only company owners and admins can review join requests" },
      requestId: req.requestId,
    });
  }

  const request = await prisma.companyJoinRequest.findFirst({
    where: { id: String(req.params.requestId), companyId, status: "PENDING" },
    include: { company: { select: { name: true, slug: true } } },
  });
  if (!request) {
    return res.status(404).json({
      error: { code: "REQUEST_NOT_FOUND", message: "Join request not found" },
      requestId: req.requestId,
    });
  }

  const approved = Boolean(req.body.approved);
  await prisma.$transaction(async (tx) => {
    await tx.companyJoinRequest.update({
      where: { id: request.id },
      data: {
        status: approved ? "APPROVED" : "REJECTED",
        reviewedAt: new Date(),
      },
    });

    if (approved) {
      await tx.companyMember.upsert({
        where: { companyId_userId: { companyId, userId: request.userId } },
        update: {},
        create: { companyId, userId: request.userId, role: "MEMBER" },
      });
    }

    await tx.notification.create({
      data: {
        userId: request.userId,
        type: "COMPANY_JOIN_REVIEW",
        title: approved ? "Company request approved" : "Company request reviewed",
        body: approved
          ? `You are now a member of ${request.company.name} on Proof`
          : `Your request to join ${request.company.name} was not approved`,
        link: approved ? "/company" : `/companies/${request.company.slug}`,
      },
    });
  });

  res.status(204).send();
});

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
      invitations: {
        where: {
          kind: "COMPANY_MEMBER",
          acceptedAt: null,
          revokedAt: null,
          expiresAt: { gt: new Date() },
        },
        select: {
          id: true,
          email: true,
          role: true,
          message: true,
          expiresAt: true,
          createdAt: true,
          inviter: { select: { id: true, name: true } },
        },
        orderBy: { createdAt: "desc" },
      },
      joinRequests: {
        where: { status: "PENDING" },
        include: {
          user: {
            select: {
              id: true,
              name: true,
              email: true,
              headline: true,
              avatarUrl: true,
              location: true,
            },
          },
        },
        orderBy: { createdAt: "asc" },
      },
    },
    orderBy: { createdAt: "desc" },
  });

  res.json({
    data: companies.map((company) => {
      const canHire =
        req.auth!.role === "ADMIN" ||
        company.members.some(
          (item) => item.userId === req.auth!.id && hiringRoles.has(item.role),
        );
      const canManage =
        req.auth!.role === "ADMIN" ||
        company.members.some(
          (item) => item.userId === req.auth!.id && managingRoles.has(item.role),
        );

      return {
        ...company,
        joinRequests: canManage ? company.joinRequests : [],
        invitations: canManage ? company.invitations : [],
        viewerRole:
          company.members.find((item) => item.userId === req.auth!.id)?.role ??
          (req.auth!.role === "ADMIN" ? "PLATFORM_ADMIN" : null),
        canHire,
        canManage,
      };
    }),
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

  const input = companyMemberInvitationSchema.parse(req.body);
  if (input.role === "OWNER") {
    return res.status(400).json({
      error: { code: "OWNER_TRANSFER_REQUIRED", message: "Ownership must be transferred separately" },
      requestId: req.requestId,
    });
  }

  const company = await prisma.company.findUnique({
    where: { id: companyId },
    select: { id: true, name: true },
  });
  if (!company) {
    return res.status(404).json({
      error: { code: "COMPANY_NOT_FOUND", message: "Company not found" },
      requestId: req.requestId,
    });
  }

  const existingUser = await prisma.user.findUnique({
    where: { email: input.email },
    select: { id: true },
  });
  const existingMember = existingUser
    ? await prisma.companyMember.findUnique({
        where: { companyId_userId: { companyId, userId: existingUser.id } },
      })
    : null;

  if (existingMember) {
    const member = await prisma.companyMember.update({
      where: { companyId_userId: { companyId, userId: existingUser!.id } },
      data: { role: input.role },
    });
    return res.json({ data: { member, updated: true }, requestId: req.requestId });
  }

  const issued = await issueInvitation({
    kind: "COMPANY_MEMBER",
    email: input.email,
    inviterId: req.auth!.id,
    companyId,
    role: input.role,
    message: input.message ?? undefined,
  });

  res.status(201).json({
    data: {
      invitationId: issued.invitation.id,
      email: issued.invitation.email,
      role: issued.invitation.role,
      expiresAt: issued.invitation.expiresAt,
      deliveryStatus: issued.delivery.status,
    },
    requestId: req.requestId,
  });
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
