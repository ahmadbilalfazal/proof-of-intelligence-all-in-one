import { Router } from "express";
import { prisma } from "@poi/db";
import { onboardingSchema, profileSchema } from "@poi/shared";
import { audit } from "../lib.js";
import { requireAuth } from "../middleware.js";

export const usersRouter = Router();

const hiringRoles = new Set(["OWNER", "ADMIN", "RECRUITER", "HIRING_MANAGER"]);

function platformCanHire(role: string) {
  return ["RECRUITER", "COMPANY_ADMIN", "MODERATOR", "ADMIN"].includes(role);
}

usersRouter.get("/me", requireAuth, async (req, res) => {
  const user = await prisma.user.findUniqueOrThrow({
    where: { id: req.auth!.id },
    include: {
      skills: { include: { skill: true }, orderBy: { level: "desc" } },
      experiences: { orderBy: { startDate: "desc" } },
      educations: { orderBy: { startDate: "desc" } },
      projects: true,
      achievements: true,
      badges: { include: { badge: true } },
      companiesManaged: {
        include: {
          company: {
            select: {
              id: true,
              name: true,
              slug: true,
              logoUrl: true,
              tagline: true,
              industry: true,
              verifiedAt: true,
            },
          },
        },
      },
      metricSnapshots: { orderBy: { createdAt: "desc" }, take: 20 },
      reports: {
        where: { status: "COMPLETED" },
        orderBy: { createdAt: "desc" },
        take: 10,
        include: { room: { select: { id: true, title: true, endedAt: true } } },
      },
      roomParticipants: {
        orderBy: { joinedAt: "desc" },
        take: 10,
        include: { room: { select: { id: true, title: true, status: true, startedAt: true, endedAt: true } } },
      },
      _count: { select: { followers: true, following: true } },
    },
  });

  const { passwordHash, totpSecret, ...safe } = user;
  const canHire =
    platformCanHire(user.role) ||
    user.companiesManaged.some((membership) => hiringRoles.has(membership.role));

  res.json({
    data: {
      ...safe,
      canHire,
      onboardingComplete: Boolean(user.onboardingCompletedAt),
    },
    requestId: req.requestId,
  });
});

usersRouter.post("/me/onboarding", requireAuth, async (req, res) => {
  const input = onboardingSchema.parse(req.body);
  const intents = [...new Set(input.intents)];

  const user = await prisma.$transaction(async (tx) => {
    const updated = await tx.user.update({
      where: { id: req.auth!.id },
      data: {
        name: input.name,
        headline: input.headline,
        avatarUrl: input.avatarUrl ?? null,
        location: input.location,
        country: input.country ?? null,
        industry: input.industry,
        currentTitle: input.currentTitle ?? null,
        currentCompany: input.currentCompany ?? null,
        isStudent: input.isStudent,
        university: input.university ?? null,
        biography: input.biography ?? null,
        website: input.website ?? null,
        githubUrl: input.githubUrl ?? null,
        linkedinUrl: input.linkedinUrl ?? null,
        openToWork: intents.includes("OPEN_TO_WORK"),
        onboardingIntent: intents,
        onboardingCompletedAt: new Date(),
      },
    });

    await tx.userSkill.deleteMany({ where: { userId: req.auth!.id } });
    for (const item of input.skills) {
      const skill = await tx.skill.upsert({
        where: { name: item.name },
        update: {},
        create: { name: item.name },
      });
      await tx.userSkill.create({
        data: {
          userId: req.auth!.id,
          skillId: skill.id,
          level: item.level,
        },
      });
    }

    return updated;
  });

  await audit(
    req.auth!.id,
    "PROFILE_ONBOARDING_COMPLETE",
    "User",
    user.id,
    { industry: input.industry, intents, skillCount: input.skills.length },
    req.ip,
  );

  res.json({
    data: {
      ...user,
      onboardingComplete: true,
      shouldSetUpCompany: intents.includes("HIRE") || intents.includes("REPRESENT_COMPANY"),
    },
    requestId: req.requestId,
  });
});

usersRouter.patch("/me", requireAuth, async (req, res) => {
  const input = profileSchema.parse(req.body);
  const user = await prisma.user.update({ where: { id: req.auth!.id }, data: input });
  await audit(req.auth!.id, "PROFILE_UPDATE", "User", user.id, input, req.ip);
  res.json({ data: user, requestId: req.requestId });
});

usersRouter.put("/me/skills", requireAuth, async (req, res) => {
  const skills = Array.isArray(req.body.skills) ? req.body.skills : [];
  if (skills.length > 40) {
    return res.status(400).json({
      error: { code: "TOO_MANY_SKILLS", message: "A maximum of 40 skills is allowed" },
      requestId: req.requestId,
    });
  }

  await prisma.$transaction(async (tx) => {
    await tx.userSkill.deleteMany({ where: { userId: req.auth!.id } });
    for (const item of skills) {
      const name = String(item.name ?? "").trim();
      const level = Math.max(1, Math.min(5, Number(item.level ?? 1)));
      if (!name) continue;
      const skill = await tx.skill.upsert({ where: { name }, update: {}, create: { name } });
      await tx.userSkill.create({ data: { userId: req.auth!.id, skillId: skill.id, level } });
    }
  });

  res.status(204).send();
});

usersRouter.get("/me/notifications", requireAuth, async (req, res) => {
  const data = await prisma.notification.findMany({
    where: { userId: req.auth!.id },
    orderBy: { createdAt: "desc" },
    take: 100,
  });
  res.json({ data, requestId: req.requestId });
});

usersRouter.post("/me/notifications/read", requireAuth, async (req, res) => {
  await prisma.notification.updateMany({
    where: { userId: req.auth!.id, readAt: null },
    data: { readAt: new Date() },
  });
  res.status(204).send();
});

usersRouter.get("/", async (req, res) => {
  const q = String(req.query.q ?? "").trim();
  const skill = String(req.query.skill ?? "").trim();
  const country = String(req.query.country ?? "").trim();
  const requestedLimit = Number(req.query.limit ?? 50);
  const take = Number.isFinite(requestedLimit) ? Math.max(1, Math.min(100, requestedLimit)) : 50;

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
              { university: { contains: q, mode: "insensitive" } },
              { skills: { some: { skill: { name: { contains: q, mode: "insensitive" } } } } },
            ],
          }
        : {}),
      ...(skill ? { skills: { some: { skill: { name: { contains: skill, mode: "insensitive" } } } } } : {}),
      ...(country ? { country: { contains: country, mode: "insensitive" } } : {}),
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
      skills: { include: { skill: true }, orderBy: { level: "desc" }, take: 6 },
      _count: { select: { followers: true } },
    },
    orderBy: [{ globalScore: "desc" }, { name: "asc" }],
    take,
  });

  res.json({ data, requestId: req.requestId });
});

usersRouter.get("/:id/relationship", requireAuth, async (req, res) => {
  const followingId = String(req.params.id);
  const follow = await prisma.follow.findUnique({
    where: { followerId_followingId: { followerId: req.auth!.id, followingId } },
    select: { followingId: true },
  });
  res.json({ data: { following: Boolean(follow) }, requestId: req.requestId });
});

usersRouter.get("/:id", async (req, res) => {
  const user = await prisma.user.findUnique({
    where: { id: String(req.params.id) },
    include: {
      skills: { include: { skill: true } },
      experiences: { orderBy: { startDate: "desc" } },
      educations: { orderBy: { startDate: "desc" } },
      projects: true,
      achievements: true,
      badges: { include: { badge: true } },
      companiesManaged: {
        include: {
          company: {
            select: {
              id: true,
              name: true,
              slug: true,
              logoUrl: true,
              tagline: true,
              industry: true,
              verifiedAt: true,
            },
          },
        },
      },
      metricSnapshots: { orderBy: { createdAt: "desc" }, take: 12 },
      reports: {
        where: { status: "COMPLETED" },
        orderBy: { createdAt: "desc" },
        take: 8,
        include: { room: { select: { id: true, title: true, endedAt: true } } },
      },
      _count: { select: { followers: true, following: true } },
    },
  });

  if (!user) {
    return res.status(404).json({
      error: { code: "USER_NOT_FOUND", message: "User not found" },
      requestId: req.requestId,
    });
  }

  const { email, passwordHash, totpSecret, totpEnabled, ...safe } = user;
  res.json({ data: safe, requestId: req.requestId });
});

usersRouter.post("/:id/follow", requireAuth, async (req, res) => {
  const followingId = String(req.params.id);
  if (followingId === req.auth!.id) {
    return res.status(400).json({
      error: { code: "SELF_FOLLOW", message: "You cannot follow yourself" },
      requestId: req.requestId,
    });
  }

  await prisma.follow.upsert({
    where: { followerId_followingId: { followerId: req.auth!.id, followingId } },
    update: {},
    create: { followerId: req.auth!.id, followingId },
  });

  await prisma.notification.create({
    data: {
      userId: followingId,
      type: "FOLLOW",
      title: "New follower",
      body: `${req.auth!.name} followed you`,
      link: `/profile/${req.auth!.id}`,
    },
  });

  res.status(204).send();
});

usersRouter.delete("/:id/follow", requireAuth, async (req, res) => {
  await prisma.follow.deleteMany({
    where: { followerId: req.auth!.id, followingId: String(req.params.id) },
  });
  res.status(204).send();
});
