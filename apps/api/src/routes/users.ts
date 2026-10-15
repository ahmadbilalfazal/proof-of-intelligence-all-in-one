import { Router } from "express";
import { prisma } from "@poi/db";
import {
  achievementSchema,
  educationSchema,
  experienceSchema,
  featuredItemSchema,
  onboardingSchema,
  opportunityPreferencesSchema,
  profileSchema,
  projectSchema,
} from "@poi/shared";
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
      achievements: { orderBy: { occurredAt: "desc" } },
      featuredItems: { orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }] },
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

usersRouter.put("/me/opportunity-preferences", requireAuth, async (req, res) => {
  const input = opportunityPreferencesSchema.parse(req.body);
  const user = await prisma.user.update({
    where: { id: req.auth!.id },
    data: {
      openToWork: input.openToWork,
      opportunityPreferences: {
        desiredRoles: input.desiredRoles,
        locations: input.locations,
        workplaceTypes: input.workplaceTypes,
        employmentTypes: input.employmentTypes,
        noticePeriod: input.noticePeriod ?? null,
        salaryMin: input.salaryMin ?? null,
        salaryCurrency: input.salaryCurrency ?? null,
      },
    },
  });
  res.json({ data: user, requestId: req.requestId });
});

usersRouter.post("/me/experiences", requireAuth, async (req, res) => {
  const input = experienceSchema.parse(req.body);
  const data = await prisma.experience.create({
    data: {
      userId: req.auth!.id,
      company: input.company,
      title: input.title,
      description: input.description ?? null,
      employmentType: input.employmentType ?? null,
      location: input.location ?? null,
      startDate: new Date(input.startDate),
      endDate: input.current || !input.endDate ? null : new Date(input.endDate),
      current: input.current,
    },
  });
  res.status(201).json({ data, requestId: req.requestId });
});

usersRouter.patch("/me/experiences/:experienceId", requireAuth, async (req, res) => {
  const id = String(req.params.experienceId);
  const existing = await prisma.experience.findFirst({ where: { id, userId: req.auth!.id } });
  if (!existing) {
    return res.status(404).json({
      error: { code: "EXPERIENCE_NOT_FOUND", message: "Experience not found" },
      requestId: req.requestId,
    });
  }
  const input = experienceSchema.parse(req.body);
  const data = await prisma.experience.update({
    where: { id },
    data: {
      company: input.company,
      title: input.title,
      description: input.description ?? null,
      employmentType: input.employmentType ?? null,
      location: input.location ?? null,
      startDate: new Date(input.startDate),
      endDate: input.current || !input.endDate ? null : new Date(input.endDate),
      current: input.current,
    },
  });
  res.json({ data, requestId: req.requestId });
});

usersRouter.delete("/me/experiences/:experienceId", requireAuth, async (req, res) => {
  await prisma.experience.deleteMany({
    where: { id: String(req.params.experienceId), userId: req.auth!.id },
  });
  res.status(204).send();
});

usersRouter.post("/me/educations", requireAuth, async (req, res) => {
  const input = educationSchema.parse(req.body);
  const data = await prisma.education.create({
    data: {
      userId: req.auth!.id,
      institution: input.institution,
      degree: input.degree,
      field: input.field ?? null,
      grade: input.grade ?? null,
      activities: input.activities ?? null,
      description: input.description ?? null,
      startDate: new Date(input.startDate),
      endDate: input.endDate ? new Date(input.endDate) : null,
    },
  });
  res.status(201).json({ data, requestId: req.requestId });
});

usersRouter.patch("/me/educations/:educationId", requireAuth, async (req, res) => {
  const id = String(req.params.educationId);
  const existing = await prisma.education.findFirst({ where: { id, userId: req.auth!.id } });
  if (!existing) {
    return res.status(404).json({
      error: { code: "EDUCATION_NOT_FOUND", message: "Education not found" },
      requestId: req.requestId,
    });
  }
  const input = educationSchema.parse(req.body);
  const data = await prisma.education.update({
    where: { id },
    data: {
      institution: input.institution,
      degree: input.degree,
      field: input.field ?? null,
      grade: input.grade ?? null,
      activities: input.activities ?? null,
      description: input.description ?? null,
      startDate: new Date(input.startDate),
      endDate: input.endDate ? new Date(input.endDate) : null,
    },
  });
  res.json({ data, requestId: req.requestId });
});

usersRouter.delete("/me/educations/:educationId", requireAuth, async (req, res) => {
  await prisma.education.deleteMany({
    where: { id: String(req.params.educationId), userId: req.auth!.id },
  });
  res.status(204).send();
});

usersRouter.post("/me/projects", requireAuth, async (req, res) => {
  const input = projectSchema.parse(req.body);
  const data = await prisma.project.create({
    data: {
      userId: req.auth!.id,
      name: input.name,
      subtitle: input.subtitle ?? null,
      description: input.description,
      url: input.url ?? null,
      repoUrl: input.repoUrl ?? null,
      imageUrl: input.imageUrl ?? null,
      startDate: input.startDate ? new Date(input.startDate) : null,
      endDate: input.endDate ? new Date(input.endDate) : null,
    },
  });
  res.status(201).json({ data, requestId: req.requestId });
});

usersRouter.patch("/me/projects/:projectId", requireAuth, async (req, res) => {
  const id = String(req.params.projectId);
  const existing = await prisma.project.findFirst({ where: { id, userId: req.auth!.id } });
  if (!existing) {
    return res.status(404).json({
      error: { code: "PROJECT_NOT_FOUND", message: "Project not found" },
      requestId: req.requestId,
    });
  }
  const input = projectSchema.parse(req.body);
  const data = await prisma.project.update({
    where: { id },
    data: {
      name: input.name,
      subtitle: input.subtitle ?? null,
      description: input.description,
      url: input.url ?? null,
      repoUrl: input.repoUrl ?? null,
      imageUrl: input.imageUrl ?? null,
      startDate: input.startDate ? new Date(input.startDate) : null,
      endDate: input.endDate ? new Date(input.endDate) : null,
    },
  });
  res.json({ data, requestId: req.requestId });
});

usersRouter.delete("/me/projects/:projectId", requireAuth, async (req, res) => {
  await prisma.project.deleteMany({
    where: { id: String(req.params.projectId), userId: req.auth!.id },
  });
  res.status(204).send();
});

usersRouter.post("/me/achievements", requireAuth, async (req, res) => {
  const input = achievementSchema.parse(req.body);
  const data = await prisma.achievement.create({
    data: {
      userId: req.auth!.id,
      title: input.title,
      description: input.description ?? null,
      type: input.type,
      issuer: input.issuer ?? null,
      credentialId: input.credentialId ?? null,
      url: input.url ?? null,
      occurredAt: new Date(input.occurredAt),
      expiresAt: input.expiresAt ? new Date(input.expiresAt) : null,
    },
  });
  res.status(201).json({ data, requestId: req.requestId });
});

usersRouter.patch("/me/achievements/:achievementId", requireAuth, async (req, res) => {
  const id = String(req.params.achievementId);
  const existing = await prisma.achievement.findFirst({ where: { id, userId: req.auth!.id } });
  if (!existing) {
    return res.status(404).json({
      error: { code: "ACHIEVEMENT_NOT_FOUND", message: "Achievement not found" },
      requestId: req.requestId,
    });
  }
  const input = achievementSchema.parse(req.body);
  const data = await prisma.achievement.update({
    where: { id },
    data: {
      title: input.title,
      description: input.description ?? null,
      type: input.type,
      issuer: input.issuer ?? null,
      credentialId: input.credentialId ?? null,
      url: input.url ?? null,
      occurredAt: new Date(input.occurredAt),
      expiresAt: input.expiresAt ? new Date(input.expiresAt) : null,
    },
  });
  res.json({ data, requestId: req.requestId });
});

usersRouter.delete("/me/achievements/:achievementId", requireAuth, async (req, res) => {
  await prisma.achievement.deleteMany({
    where: { id: String(req.params.achievementId), userId: req.auth!.id },
  });
  res.status(204).send();
});

usersRouter.post("/me/featured", requireAuth, async (req, res) => {
  const input = featuredItemSchema.parse(req.body);
  const data = await prisma.featuredItem.create({
    data: { userId: req.auth!.id, ...input },
  });
  res.status(201).json({ data, requestId: req.requestId });
});

usersRouter.patch("/me/featured/:featuredId", requireAuth, async (req, res) => {
  const id = String(req.params.featuredId);
  const existing = await prisma.featuredItem.findFirst({ where: { id, userId: req.auth!.id } });
  if (!existing) {
    return res.status(404).json({
      error: { code: "FEATURED_NOT_FOUND", message: "Featured item not found" },
      requestId: req.requestId,
    });
  }
  const input = featuredItemSchema.parse(req.body);
  const data = await prisma.featuredItem.update({ where: { id }, data: input });
  res.json({ data, requestId: req.requestId });
});

usersRouter.delete("/me/featured/:featuredId", requireAuth, async (req, res) => {
  await prisma.featuredItem.deleteMany({
    where: { id: String(req.params.featuredId), userId: req.auth!.id },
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
      achievements: { orderBy: { occurredAt: "desc" } },
      featuredItems: { orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }] },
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
  const preferences =
    safe.openToWork && safe.opportunityPreferences && typeof safe.opportunityPreferences === "object"
      ? safe.opportunityPreferences as Record<string, unknown>
      : null;
  const publicPreferences = preferences
    ? {
        desiredRoles: preferences.desiredRoles ?? [],
        locations: preferences.locations ?? [],
        workplaceTypes: preferences.workplaceTypes ?? [],
        employmentTypes: preferences.employmentTypes ?? [],
        noticePeriod: preferences.noticePeriod ?? null,
      }
    : null;

  res.json({
    data: { ...safe, opportunityPreferences: publicPreferences },
    requestId: req.requestId,
  });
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
