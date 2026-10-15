import { ParticipantRole, RoomStatus, prisma } from "@poi/db";
import { env } from "../config.js";
import { randomToken, sha256 } from "../lib.js";
import { emailTemplate, sendEmail } from "./email.js";

export type InvitationKind = "COMPANY_MEMBER" | "ROOM" | "JOB";

type IssueInvitationInput = {
  kind: InvitationKind;
  email: string;
  inviterId: string;
  companyId?: string;
  roomId?: string;
  jobId?: string;
  role?: string;
  message?: string;
  expiresDays?: number;
  notifyExisting?: boolean;
};

function normalizedEmail(value: string) {
  return value.trim().toLowerCase();
}

function invitationWhere(input: IssueInvitationInput, email: string) {
  return {
    kind: input.kind,
    email,
    acceptedAt: null,
    revokedAt: null,
    ...(input.companyId ? { companyId: input.companyId } : {}),
    ...(input.roomId ? { roomId: input.roomId } : {}),
    ...(input.jobId ? { jobId: input.jobId } : {}),
  };
}

export async function issueInvitation(input: IssueInvitationInput) {
  const email = normalizedEmail(input.email);
  const token = randomToken();
  const tokenHash = sha256(token);
  const expiresAt = new Date(Date.now() + (input.expiresDays ?? 7) * 86400000);

  const invitation = await prisma.$transaction(async (tx) => {
    await tx.invitation.updateMany({
      where: invitationWhere(input, email),
      data: { revokedAt: new Date() },
    });

    const created = await tx.invitation.create({
      data: {
        kind: input.kind,
        email,
        tokenHash,
        inviterId: input.inviterId,
        companyId: input.companyId ?? null,
        roomId: input.roomId ?? null,
        jobId: input.jobId ?? null,
        role: input.role ?? null,
        message: input.message?.trim().slice(0, 1000) || null,
        expiresAt,
      },
    });

    if (input.kind === "ROOM" && input.roomId) {
      await tx.roomInvitation.upsert({
        where: { roomId_email: { roomId: input.roomId, email } },
        update: { tokenHash, expiresAt, acceptedAt: null },
        create: { roomId: input.roomId, email, tokenHash, expiresAt },
      });
    }

    return created;
  });

  const [inviter, company, room, job, target] = await Promise.all([
    prisma.user.findUnique({ where: { id: input.inviterId }, select: { name: true } }),
    input.companyId
      ? prisma.company.findUnique({ where: { id: input.companyId }, select: { name: true } })
      : null,
    input.roomId
      ? prisma.room.findUnique({ where: { id: input.roomId }, select: { title: true, startedAt: true } })
      : null,
    input.jobId
      ? prisma.job.findUnique({
          where: { id: input.jobId },
          select: { title: true, company: { select: { name: true } } },
        })
      : null,
    prisma.user.findUnique({ where: { email }, select: { id: true } }),
  ]);

  const inviterName = inviter?.name ?? "A Proof member";
  let title = "You have a professional invitation on Proof";
  let body = input.message?.trim() || `${inviterName} invited you to Proof.`;
  let notificationTitle = "New invitation";

  if (input.kind === "COMPANY_MEMBER") {
    title = `${inviterName} invited you to join ${company?.name ?? "a company"} on Proof`;
    body =
      input.message?.trim() ||
      `Join the ${company?.name ?? "company"} workspace as ${(input.role ?? "MEMBER").replaceAll("_", " ").toLowerCase()}.`;
    notificationTitle = `Invitation to ${company?.name ?? "company workspace"}`;
  } else if (input.kind === "ROOM") {
    title = `Proof Session invitation · ${room?.title ?? "Private session"}`;
    const schedule = room?.startedAt
      ? ` Scheduled for ${room.startedAt.toISOString()}.`
      : "";
    body =
      input.message?.trim() ||
      `${inviterName} invited you to a private Proof Session.${schedule}`;
    notificationTitle = `Invitation to ${room?.title ?? "Proof Session"}`;
  } else if (input.kind === "JOB") {
    title = `Opportunity at ${job?.company.name ?? "a company"} · ${job?.title ?? "Role"}`;
    body =
      input.message?.trim() ||
      `${inviterName} invited you to review the ${job?.title ?? "role"} opportunity at ${job?.company.name ?? "their company"}.`;
    notificationTitle = `Job invitation · ${job?.title ?? "Opportunity"}`;
  }

  const inviteUrl = `${env.APP_URL}/invite/${token}`;
  const delivery = await sendEmail({
    to: email,
    subject: title,
    text: `${title}\n\n${body}\n\nOpen invitation: ${inviteUrl}`,
    html: emailTemplate({ title, body, ctaLabel: "Open invitation", ctaUrl: inviteUrl }),
    metadata: {
      invitationId: invitation.id,
      kind: input.kind,
      companyId: input.companyId ?? null,
      roomId: input.roomId ?? null,
      jobId: input.jobId ?? null,
    },
  });

  if (target && input.notifyExisting !== false) {
    await prisma.notification.create({
      data: {
        userId: target.id,
        type: `${input.kind}_INVITATION`,
        title: notificationTitle,
        body,
        link: `/invite/${token}`,
      },
    });
  }

  return {
    invitation,
    token,
    delivery: {
      id: delivery.id,
      status: delivery.status,
    },
  };
}

export async function invitationPreview(token: string) {
  const invitation = await prisma.invitation.findUnique({
    where: { tokenHash: sha256(token) },
    include: {
      inviter: { select: { name: true, avatarUrl: true } },
      company: { select: { id: true, name: true, slug: true, logoUrl: true, industry: true } },
      room: { select: { id: true, title: true, description: true, startedAt: true, status: true, workspacePreset: true } },
      job: { select: { id: true, title: true, location: true, workplaceType: true, company: { select: { name: true, slug: true } } } },
    },
  });

  if (!invitation) return null;

  const state = invitation.revokedAt
    ? "REVOKED"
    : invitation.acceptedAt
      ? "ACCEPTED"
      : invitation.expiresAt <= new Date()
        ? "EXPIRED"
        : "ACTIVE";

  return {
    id: invitation.id,
    kind: invitation.kind,
    email: invitation.email,
    role: invitation.role,
    message: invitation.message,
    expiresAt: invitation.expiresAt,
    state,
    inviter: invitation.inviter,
    company: invitation.company,
    room: invitation.room,
    job: invitation.job,
  };
}

export async function claimInvitation(token: string, user: { id: string; email: string; name: string }) {
  const invitation = await prisma.invitation.findUnique({
    where: { tokenHash: sha256(token) },
    include: {
      company: { select: { id: true, name: true, slug: true } },
      room: { select: { id: true, title: true, status: true, capacity: true } },
      job: { select: { id: true, title: true, company: { select: { name: true } } } },
    },
  });

  if (
    !invitation ||
    invitation.revokedAt ||
    invitation.acceptedAt ||
    invitation.expiresAt <= new Date()
  ) {
    return { ok: false as const, code: "INVITATION_UNAVAILABLE" as const };
  }

  if (normalizedEmail(user.email) !== normalizedEmail(invitation.email)) {
    return { ok: false as const, code: "INVITATION_EMAIL_MISMATCH" as const };
  }

  let redirectTo = "/dashboard";
  await prisma.$transaction(async (tx) => {
    if (invitation.kind === "COMPANY_MEMBER" && invitation.companyId) {
      await tx.companyMember.upsert({
        where: {
          companyId_userId: { companyId: invitation.companyId, userId: user.id },
        },
        update: { role: invitation.role || "MEMBER" },
        create: {
          companyId: invitation.companyId,
          userId: user.id,
          role: invitation.role || "MEMBER",
        },
      });
      redirectTo = "/company";
    } else if (invitation.kind === "ROOM" && invitation.roomId) {
      if (
        invitation.room?.status === RoomStatus.COMPLETED ||
        invitation.room?.status === RoomStatus.CANCELLED
      ) {
        throw new Error("SESSION_CLOSED");
      }

      const existingParticipant = await tx.roomParticipant.findUnique({
        where: { roomId_userId: { roomId: invitation.roomId, userId: user.id } },
      });
      if (!existingParticipant) {
        const activeParticipants = await tx.roomParticipant.count({
          where: {
            roomId: invitation.roomId,
            leftAt: null,
            role: { not: ParticipantRole.SPECTATOR },
          },
        });
        if (activeParticipants >= (invitation.room?.capacity ?? 0)) {
          throw new Error("SESSION_FULL");
        }
      }

      await tx.roomParticipant.upsert({
        where: { roomId_userId: { roomId: invitation.roomId, userId: user.id } },
        update: { leftAt: null, role: ParticipantRole.PARTICIPANT },
        create: {
          roomId: invitation.roomId,
          userId: user.id,
          role: ParticipantRole.PARTICIPANT,
        },
      });
      await tx.roomInvitation.updateMany({
        where: { roomId: invitation.roomId, email: invitation.email },
        data: { acceptedAt: new Date() },
      });
      redirectTo = `/rooms/${invitation.roomId}`;
    } else if (invitation.kind === "JOB" && invitation.jobId) {
      redirectTo = `/jobs/${invitation.jobId}`;
    }

    await tx.invitation.update({
      where: { id: invitation.id },
      data: { acceptedAt: new Date(), acceptedById: user.id },
    });

    if (invitation.inviterId !== user.id) {
      await tx.notification.create({
        data: {
          userId: invitation.inviterId,
          type: "INVITATION_ACCEPTED",
          title: "Invitation accepted",
          body: `${user.name} accepted your Proof invitation`,
          link: redirectTo,
        },
      });
    }
  });

  return {
    ok: true as const,
    redirectTo,
    kind: invitation.kind,
  };
}
