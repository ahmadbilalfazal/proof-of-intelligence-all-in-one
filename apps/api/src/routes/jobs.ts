import { Router } from "express";
import {
  ApplicationStatus,
  JobStatus,
  ParticipantRole,
  RoomStatus,
  RoomType,
  prisma,
} from "@poi/db";
import {
  applyToJobSchema,
  applicationSessionSchema,
  createJobSchema,
  jobInvitationSchema,
  updateApplicationSchema,
  updateJobSchema,
} from "@poi/shared";
import { requireAuth } from "../middleware.js";
import { emailTemplate, sendEmail } from "../services/email.js";
import { issueInvitation } from "../services/invitations.js";

export const jobsRouter = Router();
jobsRouter.use(requireAuth);

const hiringRoles = ["OWNER", "ADMIN", "RECRUITER", "HIRING_MANAGER"];

async function canHireForCompany(userId: string, platformRole: string, companyId: string) {
  if (platformRole === "ADMIN") return true;
  const member = await prisma.companyMember.findUnique({
    where: { companyId_userId: { companyId, userId } },
  });
  return Boolean(member && hiringRoles.includes(member.role));
}

async function hiringCompanyIds(userId: string, platformRole: string) {
  if (platformRole === "ADMIN") return null;
  const memberships = await prisma.companyMember.findMany({
    where: { userId, role: { in: hiringRoles } },
    select: { companyId: true },
  });
  return memberships.map((item) => item.companyId);
}

function skillList(value: unknown) {
  return Array.isArray(value)
    ? value.filter((item): item is string => typeof item === "string")
    : [];
}

const publicJobSelect = {
  id: true,
  title: true,
  description: true,
  location: true,
  country: true,
  workplaceType: true,
  employmentType: true,
  seniority: true,
  salaryMin: true,
  salaryMax: true,
  salaryCurrency: true,
  skills: true,
  status: true,
  publishedAt: true,
  closesAt: true,
  createdAt: true,
  company: {
    select: {
      id: true,
      name: true,
      slug: true,
      logoUrl: true,
      tagline: true,
      industry: true,
      headquarters: true,
      verifiedAt: true,
    },
  },
  _count: { select: { applications: true } },
} as const;

jobsRouter.get("/", async (req, res) => {
  const q = String(req.query.q ?? "").trim();
  const location = String(req.query.location ?? "").trim();
  const workplaceType = String(req.query.workplaceType ?? "").trim();
  const employmentType = String(req.query.employmentType ?? "").trim();

  const jobs = await prisma.job.findMany({
    where: {
      status: JobStatus.OPEN,
      ...(location ? { location: { contains: location, mode: "insensitive" } } : {}),
      ...(workplaceType ? { workplaceType } : {}),
      ...(employmentType ? { employmentType } : {}),
      AND: [
        ...(q
          ? [{
              OR: [
                { title: { contains: q, mode: "insensitive" as const } },
                { description: { contains: q, mode: "insensitive" as const } },
                { company: { name: { contains: q, mode: "insensitive" as const } } },
              ],
            }]
          : []),
        {
          OR: [
            { closesAt: null },
            { closesAt: { gt: new Date() } },
          ],
        },
      ],
    },
    select: {
      ...publicJobSelect,
      applications: {
        where: { userId: req.auth!.id },
        select: { id: true, status: true, appliedAt: true },
      },
      savedBy: {
        where: { userId: req.auth!.id },
        select: { userId: true },
      },
    },
    orderBy: [{ publishedAt: "desc" }, { createdAt: "desc" }],
    take: 100,
  });

  res.json({
    data: jobs.map((job) => ({
      ...job,
      skills: skillList(job.skills),
      viewer: {
        application: job.applications[0] ?? null,
        saved: job.savedBy.length > 0,
      },
      applications: undefined,
      savedBy: undefined,
    })),
    requestId: req.requestId,
  });
});

jobsRouter.get("/mine/applications", async (req, res) => {
  const data = await prisma.jobApplication.findMany({
    where: { userId: req.auth!.id },
    include: {
      job: {
        include: {
          company: {
            select: {
              id: true,
              name: true,
              slug: true,
              logoUrl: true,
              industry: true,
            },
          },
        },
      },
      room: {
        select: { id: true, title: true, status: true, startedAt: true, endedAt: true },
      },
    },
    orderBy: { appliedAt: "desc" },
  });

  res.json({
    data: data.map((application) => ({
      ...application,
      job: { ...application.job, skills: skillList(application.job.skills) },
    })),
    requestId: req.requestId,
  });
});

jobsRouter.get("/mine/saved", async (req, res) => {
  const data = await prisma.savedJob.findMany({
    where: { userId: req.auth!.id },
    include: {
      job: {
        include: {
          company: {
            select: { id: true, name: true, slug: true, logoUrl: true, industry: true },
          },
          _count: { select: { applications: true } },
        },
      },
    },
    orderBy: { createdAt: "desc" },
  });

  res.json({
    data: data.map((item) => ({
      ...item,
      job: { ...item.job, skills: skillList(item.job.skills) },
    })),
    requestId: req.requestId,
  });
});

jobsRouter.get("/company", async (req, res) => {
  const companyIds = await hiringCompanyIds(req.auth!.id, req.auth!.role);
  if (companyIds && !companyIds.length) {
    return res.json({ data: [], requestId: req.requestId });
  }

  const jobs = await prisma.job.findMany({
    where: companyIds ? { companyId: { in: companyIds } } : {},
    include: {
      company: {
        select: { id: true, name: true, slug: true, logoUrl: true },
      },
      applications: {
        include: {
          user: {
            select: {
              id: true,
              name: true,
              email: true,
              headline: true,
              avatarUrl: true,
              location: true,
              country: true,
              currentTitle: true,
              currentCompany: true,
              openToWork: true,
              globalScore: true,
              identityVerifiedAt: true,
              skills: {
                include: { skill: true },
                orderBy: { level: "desc" },
                take: 8,
              },
            },
          },
          room: {
            select: { id: true, title: true, status: true, startedAt: true, endedAt: true },
          },
        },
        orderBy: { appliedAt: "desc" },
      },
    },
    orderBy: { createdAt: "desc" },
  });

  res.json({
    data: jobs.map((job) => ({ ...job, skills: skillList(job.skills) })),
    requestId: req.requestId,
  });
});

jobsRouter.post("/", async (req, res) => {
  const input = createJobSchema.parse(req.body);
  if (!(await canHireForCompany(req.auth!.id, req.auth!.role, input.companyId))) {
    return res.status(403).json({
      error: { code: "HIRING_ACCESS_REQUIRED", message: "You do not have hiring access for this company" },
      requestId: req.requestId,
    });
  }

  const job = await prisma.job.create({
    data: {
      companyId: input.companyId,
      createdById: req.auth!.id,
      title: input.title,
      description: input.description,
      location: input.location,
      country: input.country ?? null,
      workplaceType: input.workplaceType,
      employmentType: input.employmentType,
      seniority: input.seniority ?? null,
      salaryMin: input.salaryMin ?? null,
      salaryMax: input.salaryMax ?? null,
      salaryCurrency: input.salaryCurrency ?? null,
      skills: input.skills,
      closesAt: input.closesAt ? new Date(input.closesAt) : null,
      status: input.status as JobStatus,
      publishedAt: input.status === "OPEN" ? new Date() : null,
    },
    select: publicJobSelect,
  });

  res.status(201).json({
    data: { ...job, skills: skillList(job.skills) },
    requestId: req.requestId,
  });
});

jobsRouter.patch("/:id", async (req, res) => {
  const job = await prisma.job.findUnique({
    where: { id: String(req.params.id) },
  });
  if (!job || !(await canHireForCompany(req.auth!.id, req.auth!.role, job.companyId))) {
    return res.status(404).json({
      error: { code: "JOB_NOT_FOUND", message: "Job not found" },
      requestId: req.requestId,
    });
  }

  const input = updateJobSchema.parse(req.body);
  const nextStatus = input.status as JobStatus | undefined;
  const updated = await prisma.job.update({
    where: { id: job.id },
    data: {
      ...input,
      country: input.country === undefined ? undefined : input.country,
      seniority: input.seniority === undefined ? undefined : input.seniority,
      salaryMin: input.salaryMin === undefined ? undefined : input.salaryMin,
      salaryMax: input.salaryMax === undefined ? undefined : input.salaryMax,
      salaryCurrency: input.salaryCurrency === undefined ? undefined : input.salaryCurrency,
      skills: input.skills === undefined ? undefined : input.skills,
      closesAt:
        input.closesAt === undefined
          ? undefined
          : input.closesAt
            ? new Date(input.closesAt)
            : null,
      status: nextStatus,
      publishedAt:
        nextStatus === JobStatus.OPEN && !job.publishedAt
          ? new Date()
          : undefined,
    },
    select: publicJobSelect,
  });

  res.json({
    data: { ...updated, skills: skillList(updated.skills) },
    requestId: req.requestId,
  });
});

jobsRouter.post("/:id/apply", async (req, res) => {
  const input = applyToJobSchema.parse(req.body);
  const job = await prisma.job.findUnique({
    where: { id: String(req.params.id) },
    include: { company: { select: { id: true, name: true } } },
  });
  if (
    !job ||
    job.status !== JobStatus.OPEN ||
    (job.closesAt && job.closesAt <= new Date())
  ) {
    return res.status(409).json({
      error: { code: "JOB_NOT_OPEN", message: "This job is no longer accepting applications" },
      requestId: req.requestId,
    });
  }

  const account = await prisma.user.findUnique({
    where: { id: req.auth!.id },
    select: { onboardingCompletedAt: true },
  });
  if (!account?.onboardingCompletedAt) {
    return res.status(409).json({
      error: { code: "PROFILE_REQUIRED", message: "Complete your Proof profile before applying" },
      requestId: req.requestId,
    });
  }

  const existing = await prisma.jobApplication.findUnique({
    where: { jobId_userId: { jobId: job.id, userId: req.auth!.id } },
  });
  if (existing) {
    return res.status(409).json({
      error: { code: "ALREADY_APPLIED", message: "You have already applied to this job" },
      requestId: req.requestId,
    });
  }

  const application = await prisma.jobApplication.create({
    data: {
      jobId: job.id,
      userId: req.auth!.id,
      coverNote: input.coverNote ?? null,
    },
  });

  const hiringTeam = await prisma.companyMember.findMany({
    where: { companyId: job.companyId, role: { in: hiringRoles } },
    select: { userId: true },
  });
  if (hiringTeam.length) {
    await prisma.notification.createMany({
      data: hiringTeam
        .filter((member) => member.userId !== req.auth!.id)
        .map((member) => ({
          userId: member.userId,
          type: "JOB_APPLICATION",
          title: "New job application",
          body: `${req.auth!.name} applied for ${job.title}`,
          link: "/company",
        })),
    });
  }

  res.status(201).json({ data: application, requestId: req.requestId });
});

jobsRouter.post("/:id/save", async (req, res) => {
  const job = await prisma.job.findUnique({
    where: { id: String(req.params.id) },
    select: { id: true, status: true },
  });
  if (!job || job.status === JobStatus.ARCHIVED) {
    return res.status(404).json({
      error: { code: "JOB_NOT_FOUND", message: "Job not found" },
      requestId: req.requestId,
    });
  }

  await prisma.savedJob.upsert({
    where: { userId_jobId: { userId: req.auth!.id, jobId: job.id } },
    update: {},
    create: { userId: req.auth!.id, jobId: job.id },
  });
  res.status(204).send();
});

jobsRouter.delete("/:id/save", async (req, res) => {
  await prisma.savedJob.deleteMany({
    where: { userId: req.auth!.id, jobId: String(req.params.id) },
  });
  res.status(204).send();
});

jobsRouter.post("/applications/:applicationId/withdraw", async (req, res) => {
  const application = await prisma.jobApplication.findUnique({
    where: { id: String(req.params.applicationId) },
  });
  if (!application || application.userId !== req.auth!.id) {
    return res.status(404).json({
      error: { code: "APPLICATION_NOT_FOUND", message: "Application not found" },
      requestId: req.requestId,
    });
  }
  if (
    application.status === ApplicationStatus.HIRED ||
    application.status === ApplicationStatus.REJECTED
  ) {
    return res.status(409).json({
      error: { code: "APPLICATION_CLOSED", message: "This application can no longer be withdrawn" },
      requestId: req.requestId,
    });
  }

  const updated = await prisma.jobApplication.update({
    where: { id: application.id },
    data: { status: ApplicationStatus.WITHDRAWN },
  });
  res.json({ data: updated, requestId: req.requestId });
});

jobsRouter.post("/:id/invitations", async (req, res) => {
  const jobId = String(req.params.id);
  const input = jobInvitationSchema.parse(req.body);
  const job = await prisma.job.findUnique({
    where: { id: jobId },
    include: { company: { select: { id: true, name: true } } },
  });

  if (
    !job ||
    !(await canHireForCompany(req.auth!.id, req.auth!.role, job.companyId))
  ) {
    return res.status(404).json({
      error: { code: "JOB_NOT_FOUND", message: "Job not found" },
      requestId: req.requestId,
    });
  }
  if (job.status !== JobStatus.OPEN) {
    return res.status(409).json({
      error: { code: "JOB_NOT_OPEN", message: "Publish the job before inviting candidates" },
      requestId: req.requestId,
    });
  }

  const issued = await issueInvitation({
    kind: "JOB",
    email: input.email,
    inviterId: req.auth!.id,
    companyId: job.companyId,
    jobId: job.id,
    message: input.message ?? undefined,
  });

  res.status(201).json({
    data: {
      invitationId: issued.invitation.id,
      email: issued.invitation.email,
      expiresAt: issued.invitation.expiresAt,
      deliveryStatus: issued.delivery.status,
    },
    requestId: req.requestId,
  });
});

jobsRouter.patch("/applications/:applicationId", async (req, res) => {
  const input = updateApplicationSchema.parse(req.body);
  const application = await prisma.jobApplication.findUnique({
    where: { id: String(req.params.applicationId) },
    include: {
      job: {
        select: {
          id: true,
          title: true,
          companyId: true,
          company: { select: { name: true } },
        },
      },
      user: { select: { email: true } },
    },
  });

  if (
    !application ||
    !(await canHireForCompany(req.auth!.id, req.auth!.role, application.job.companyId))
  ) {
    return res.status(404).json({
      error: { code: "APPLICATION_NOT_FOUND", message: "Application not found" },
      requestId: req.requestId,
    });
  }

  const updated = await prisma.jobApplication.update({
    where: { id: application.id },
    data: {
      status: input.status as ApplicationStatus,
      companyNotes: input.companyNotes === undefined ? undefined : input.companyNotes,
      reviewedAt: input.status === "APPLIED" ? application.reviewedAt : new Date(),
    },
  });

  await prisma.notification.create({
    data: {
      userId: application.userId,
      type: "JOB_APPLICATION_STATUS",
      title: `Application update · ${application.job.title}`,
      body: `Your application is now ${input.status.replaceAll("_", " ").toLowerCase()}`,
      link: "/jobs?tab=applications",
    },
  });

  const statusLabel = input.status.replaceAll("_", " ").toLowerCase();
  const applicationUrl = `${process.env.APP_URL ?? "http://localhost:3000"}/jobs?tab=applications`;
  await sendEmail({
    to: application.user.email,
    subject: `Application update · ${application.job.title}`,
    text: `Your application for ${application.job.title} at ${application.job.company.name} is now ${statusLabel}.\n\nTrack your application: ${applicationUrl}`,
    html: emailTemplate({
      title: `Application update · ${application.job.title}`,
      body: `Your application at ${application.job.company.name} is now ${statusLabel}.`,
      ctaLabel: "Track application",
      ctaUrl: applicationUrl,
    }),
    metadata: {
      type: "JOB_APPLICATION_STATUS",
      applicationId: application.id,
      jobId: application.job.id,
      status: input.status,
    },
  });

  res.json({ data: updated, requestId: req.requestId });
});

jobsRouter.post("/applications/:applicationId/session", async (req, res) => {
  const input = applicationSessionSchema.parse(req.body);
  const application = await prisma.jobApplication.findUnique({
    where: { id: String(req.params.applicationId) },
    include: {
      job: {
        include: { company: { select: { id: true, name: true } } },
      },
      user: { select: { id: true, name: true, email: true } },
    },
  });

  if (
    !application ||
    !(await canHireForCompany(req.auth!.id, req.auth!.role, application.job.companyId))
  ) {
    return res.status(404).json({
      error: { code: "APPLICATION_NOT_FOUND", message: "Application not found" },
      requestId: req.requestId,
    });
  }
  if (application.roomId) {
    return res.status(409).json({
      error: { code: "SESSION_EXISTS", message: "This application already has a Proof Session" },
      requestId: req.requestId,
    });
  }

  const room = await prisma.$transaction(async (tx) => {
    const created = await tx.room.create({
      data: {
        title: input.title ?? `${application.job.title} · ${application.user.name}`,
        description:
          input.description ||
          `Private Proof Session for the ${application.job.title} opportunity at ${application.job.company.name}.`,
        type: RoomType.COMPANY_ASSESSMENT,
        status: RoomStatus.SCHEDULED,
        startedAt: input.scheduledFor ? new Date(input.scheduledFor) : null,
        hostId: req.auth!.id,
        companyId: application.job.companyId,
        industry: input.industry,
        workspacePreset: input.workspacePreset,
        enabledTools: input.enabledTools,
        capacity: 2,
        allowSpectators: false,
        participants: {
          create: {
            userId: req.auth!.id,
            role: ParticipantRole.HOST,
            recordingConsent: false,
          },
        },
      },
    });

    await tx.jobApplication.update({
      where: { id: application.id },
      data: {
        status: ApplicationStatus.PROOF_SESSION,
        roomId: created.id,
        reviewedAt: new Date(),
      },
    });

    await tx.notification.create({
      data: {
        userId: application.userId,
        type: "JOB_PROOF_SESSION",
        title: `Proof Session · ${application.job.title}`,
        body: `${application.job.company.name} invited you to the next stage`,
        link: `/rooms/${created.id}`,
      },
    });

    return created;
  });

  const scheduleText = room.startedAt
    ? ` The session is scheduled for ${room.startedAt.toISOString()}.`
    : "";
  await issueInvitation({
    kind: "ROOM",
    email: application.user.email,
    inviterId: req.auth!.id,
    companyId: application.job.companyId,
    roomId: room.id,
    message: `${application.job.company.name} invited you to the next stage for ${application.job.title}.${scheduleText}`,
    notifyExisting: false,
  });

  res.status(201).json({ data: room, requestId: req.requestId });
});

jobsRouter.get("/:id", async (req, res) => {
  const job = await prisma.job.findUnique({
    where: { id: String(req.params.id) },
    select: {
      ...publicJobSelect,
      createdById: true,
      applications: {
        where: { userId: req.auth!.id },
        select: {
          id: true,
          status: true,
          coverNote: true,
          appliedAt: true,
          roomId: true,
        },
      },
      savedBy: {
        where: { userId: req.auth!.id },
        select: { userId: true },
      },
    },
  });

  if (!job) {
    return res.status(404).json({
      error: { code: "JOB_NOT_FOUND", message: "Job not found" },
      requestId: req.requestId,
    });
  }

  const hiringAccess = await canHireForCompany(req.auth!.id, req.auth!.role, job.company.id);
  if (job.status === JobStatus.DRAFT && !hiringAccess) {
    return res.status(404).json({
      error: { code: "JOB_NOT_FOUND", message: "Job not found" },
      requestId: req.requestId,
    });
  }

  res.json({
    data: {
      ...job,
      skills: skillList(job.skills),
      viewer: {
        application: job.applications[0] ?? null,
        saved: job.savedBy.length > 0,
        canManage: hiringAccess,
      },
      applications: undefined,
      savedBy: undefined,
    },
    requestId: req.requestId,
  });
});
