import { Router } from "express";
import { ParticipantRole, prisma, RoomStatus, RoomType } from "@poi/db";
import { createRoomSchema, joinRoomSchema } from "@poi/shared";
import { audit, enqueueAnalysis, randomToken, sha256 } from "../lib.js";
import { requireAuth } from "../middleware.js";

export const roomsRouter = Router();

const sessionFields = {
  id: true,
  title: true,
  description: true,
  type: true,
  status: true,
  industry: true,
  workspacePreset: true,
  enabledTools: true,
  capacity: true,
  allowSpectators: true,
  startedAt: true,
  endedAt: true,
  createdAt: true,
  host: { select: { id: true, name: true, avatarUrl: true, globalScore: true } },
  challenge: { select: { id: true, title: true, category: true, difficulty: true } },
  company: { select: { id: true, name: true, slug: true, logoUrl: true } },
  _count: { select: { participants: { where: { leftAt: null } } } },
} as const;

function enabledTools(value: unknown) {
  if (Array.isArray(value)) return value.filter((item): item is string => typeof item === "string");
  return ["VIDEO", "CHAT", "NOTES", "WHITEBOARD", "CODE"];
}

async function canCreateSession(userId: string, platformRole: string, companyId?: string) {
  if (["ADMIN", "MODERATOR"].includes(platformRole)) return true;
  if (!companyId) return false;
  const membership = await prisma.companyMember.findUnique({
    where: { companyId_userId: { companyId, userId } },
  });
  return Boolean(
    membership &&
      ["OWNER", "ADMIN", "RECRUITER", "HIRING_MANAGER"].includes(membership.role),
  );
}

roomsRouter.get("/", requireAuth, async (req, res) => {
  const now = new Date();
  const rooms = await prisma.room.findMany({
    where: {
      OR: [
        { hostId: req.auth!.id },
        { participants: { some: { userId: req.auth!.id } } },
        { invitations: { some: { email: req.auth!.email, expiresAt: { gt: now } } } },
      ],
    },
    select: {
      ...sessionFields,
      participants: {
        where: { userId: req.auth!.id },
        select: { role: true, leftAt: true },
      },
      invitations: {
        where: { email: req.auth!.email, expiresAt: { gt: now } },
        select: { id: true, acceptedAt: true, expiresAt: true },
      },
    },
    orderBy: [{ status: "asc" }, { createdAt: "desc" }],
    take: 100,
  });

  res.json({
    data: rooms.map((room) => ({
      ...room,
      enabledTools: enabledTools(room.enabledTools),
      viewer: {
        participantRole: room.participants[0]?.role ?? null,
        invited: room.invitations.length > 0 && !room.invitations[0]?.acceptedAt,
        invitationExpiresAt: room.invitations[0]?.expiresAt ?? null,
      },
      participants: undefined,
      invitations: undefined,
    })),
    requestId: req.requestId,
  });
});

roomsRouter.post(
  "/",
  requireAuth,
  async (req, res) => {
    const input = createRoomSchema.parse(req.body);

    if (!(await canCreateSession(req.auth!.id, req.auth!.role, input.companyId))) {
      return res.status(403).json({
        error: {
          code: "HIRING_ACCESS_REQUIRED",
          message: input.companyId
            ? "You do not have hiring access for this company"
            : "Choose a company workspace before creating a hiring session",
        },
        requestId: req.requestId,
      });
    }
    const inviteEmails = [...new Set(input.invitedEmails.map((email) => email.toLowerCase()))]
      .filter((email) => email !== req.auth!.email);

    if (!inviteEmails.length) {
      return res.status(400).json({
        error: {
          code: "INVITE_REQUIRED",
          message: "A session must be created for at least one other person",
        },
        requestId: req.requestId,
      });
    }

    const capacity = Math.max(input.capacity, inviteEmails.length + 1);
    const room = await prisma.room.create({
      data: {
        title: input.title,
        description: input.description,
        type: input.type as RoomType,
        industry: input.industry,
        workspacePreset: input.workspacePreset,
        enabledTools: input.enabledTools,
        capacity,
        allowSpectators: input.allowSpectators,
        challengeId: input.challengeId,
        companyId: input.companyId,
        hostId: req.auth!.id,
        participants: {
          create: {
            userId: req.auth!.id,
            role: ParticipantRole.HOST,
            recordingConsent: false,
          },
        },
      },
      select: sessionFields,
    });

    for (const email of inviteEmails) {
      const token = randomToken();
      await prisma.roomInvitation.upsert({
        where: { roomId_email: { roomId: room.id, email } },
        update: {
          tokenHash: sha256(token),
          expiresAt: new Date(Date.now() + 7 * 86400000),
          acceptedAt: null,
        },
        create: {
          roomId: room.id,
          email,
          tokenHash: sha256(token),
          expiresAt: new Date(Date.now() + 7 * 86400000),
        },
      });

      const target = await prisma.user.findUnique({
        where: { email },
        select: { id: true },
      });
      if (target) {
        await prisma.notification.create({
          data: {
            userId: target.id,
            type: "ROOM_INVITATION",
            title: `Invitation to ${room.title}`,
            body: `${req.auth!.name} invited you to a private Proof Session`,
            link: `/rooms/${room.id}`,
          },
        });
      }
    }

    await audit(
      req.auth!.id,
      "ROOM_CREATE",
      "Room",
      room.id,
      {
        type: room.type,
        industry: room.industry,
        workspacePreset: room.workspacePreset,
        enabledTools: input.enabledTools,
        companyId: input.companyId ?? null,
        invitedEmails: inviteEmails,
      },
      req.ip,
    );

    res.status(201).json({
      data: {
        ...room,
        enabledTools: enabledTools(room.enabledTools),
        invitedEmails: inviteEmails,
      },
      requestId: req.requestId,
    });
  },
);

roomsRouter.get("/:id", requireAuth, async (req, res) => {
  const now = new Date();
  const room = await prisma.room.findUnique({
    where: { id: String(req.params.id) },
    select: {
      ...sessionFields,
      participants: {
        select: {
          role: true,
          recordingConsent: true,
          leftAt: true,
          user: {
            select: {
              id: true,
              name: true,
              avatarUrl: true,
              globalScore: true,
            },
          },
        },
      },
      invitations: {
        where: { email: req.auth!.email, expiresAt: { gt: now } },
        select: { id: true, acceptedAt: true, expiresAt: true },
      },
      recordings: {
        select: { id: true, durationSeconds: true, createdAt: true },
      },
    },
  });

  if (!room) {
    return res.status(404).json({
      error: { code: "ROOM_NOT_FOUND", message: "Session not found" },
      requestId: req.requestId,
    });
  }

  const participant = room.participants.find((item) => item.user.id === req.auth!.id);
  const invited = room.invitations.length > 0;
  if (!participant && !invited && req.auth!.role !== "ADMIN") {
    return res.status(404).json({
      error: { code: "ROOM_NOT_FOUND", message: "Session not found" },
      requestId: req.requestId,
    });
  }

  res.json({
    data: {
      ...room,
      enabledTools: enabledTools(room.enabledTools),
      participants: room.participants.filter((item) => !item.leftAt),
      invitations: undefined,
      viewer: {
        participantRole: participant?.role ?? null,
        invited: invited && !room.invitations[0]?.acceptedAt,
      },
    },
    requestId: req.requestId,
  });
});

roomsRouter.post("/:id/join", requireAuth, async (req, res) => {
  const input = joinRoomSchema.parse(req.body);
  const now = new Date();
  const room = await prisma.room.findUnique({
    where: { id: String(req.params.id) },
    include: {
      participants: {
        select: { id: true, userId: true, role: true, leftAt: true },
      },
      invitations: {
        where: {
          email: req.auth!.email,
          expiresAt: { gt: now },
        },
      },
    },
  });

  if (!room) {
    return res.status(404).json({
      error: { code: "ROOM_NOT_FOUND", message: "Session not found" },
      requestId: req.requestId,
    });
  }

  if (room.status === RoomStatus.COMPLETED || room.status === RoomStatus.CANCELLED) {
    return res.status(409).json({
      error: { code: "ROOM_CLOSED", message: "This session is closed" },
      requestId: req.requestId,
    });
  }

  const existing = room.participants.find((participant) => participant.userId === req.auth!.id);
  const invitation = room.invitations[0];

  const invitationRequired =
    room.type === RoomType.INVITE_ONLY || room.type === RoomType.COMPANY_ASSESSMENT;
  if (
    invitationRequired &&
    !existing &&
    !invitation &&
    req.auth!.role !== "ADMIN"
  ) {
    return res.status(403).json({
      error: {
        code: "INVITATION_REQUIRED",
        message: "This Proof Session is available only to invited participants",
      },
      requestId: req.requestId,
    });
  }

  if (input.inviteToken && invitation && sha256(input.inviteToken) !== invitation.tokenHash) {
    return res.status(403).json({
      error: { code: "INVALID_INVITATION", message: "This invitation link is invalid or expired" },
      requestId: req.requestId,
    });
  }

  const activeParticipants = room.participants.filter(
    (participant) => !participant.leftAt && participant.role !== ParticipantRole.SPECTATOR,
  ).length;
  if (activeParticipants >= room.capacity && !input.asSpectator) {
    return res.status(409).json({
      error: { code: "ROOM_FULL", message: "The session has reached participant capacity" },
      requestId: req.requestId,
    });
  }

  if (input.asSpectator && !room.allowSpectators) {
    return res.status(403).json({
      error: { code: "SPECTATORS_DISABLED", message: "This session does not allow spectators" },
      requestId: req.requestId,
    });
  }

  const requestedRole = input.asSpectator ? ParticipantRole.SPECTATOR : ParticipantRole.PARTICIPANT;
  const role =
    existing &&
    (existing.role === ParticipantRole.HOST || existing.role === ParticipantRole.MODERATOR)
      ? existing.role
      : requestedRole;

  const participant = await prisma.roomParticipant.upsert({
    where: { roomId_userId: { roomId: room.id, userId: req.auth!.id } },
    update: { leftAt: null, role },
    create: { roomId: room.id, userId: req.auth!.id, role },
  });

  if (invitation && !invitation.acceptedAt) {
    await prisma.roomInvitation.update({
      where: { id: invitation.id },
      data: { acceptedAt: new Date() },
    });
  }

  res.json({ data: participant, requestId: req.requestId });
});

roomsRouter.post("/:id/leave", requireAuth, async (req, res) => {
  const roomId = String(req.params.id);
  const participant = await prisma.roomParticipant.findUnique({
    where: { roomId_userId: { roomId, userId: req.auth!.id } },
  });

  if (!participant) {
    return res.status(404).json({
      error: { code: "NOT_IN_ROOM", message: "You are not a participant in this session" },
      requestId: req.requestId,
    });
  }
  if (participant.role === ParticipantRole.HOST) {
    return res.status(409).json({
      error: {
        code: "HOST_CANNOT_LEAVE",
        message: "End the session or transfer host responsibility before leaving",
      },
      requestId: req.requestId,
    });
  }

  await prisma.roomParticipant.update({
    where: { id: participant.id },
    data: { leftAt: new Date() },
  });
  res.status(204).send();
});

roomsRouter.post("/:id/invitations", requireAuth, async (req, res) => {
  const room = await prisma.room.findUnique({
    where: { id: String(req.params.id) },
    include: {
      participants: {
        where: { userId: req.auth!.id, leftAt: null },
      },
    },
  });

  const canInvite =
    room?.participants.some(
      (participant) =>
        participant.role === ParticipantRole.HOST ||
        participant.role === ParticipantRole.MODERATOR,
    ) || req.auth!.role === "ADMIN";

  if (!room || !canInvite) {
    return res.status(403).json({
      error: {
        code: "FORBIDDEN",
        message: "Only the session host and moderators can invite participants",
      },
      requestId: req.requestId,
    });
  }

  const email = String(req.body.email ?? "").trim().toLowerCase();
  if (!/^\S+@\S+\.\S+$/.test(email)) {
    return res.status(400).json({
      error: { code: "INVALID_EMAIL", message: "A valid email is required" },
      requestId: req.requestId,
    });
  }

  if (email === req.auth!.email) {
    return res.status(400).json({
      error: { code: "SELF_INVITE", message: "You are already in this session" },
      requestId: req.requestId,
    });
  }

  const token = randomToken();
  const invitation = await prisma.roomInvitation.upsert({
    where: { roomId_email: { roomId: room.id, email } },
    update: {
      tokenHash: sha256(token),
      expiresAt: new Date(Date.now() + 7 * 86400000),
      acceptedAt: null,
    },
    create: {
      roomId: room.id,
      email,
      tokenHash: sha256(token),
      expiresAt: new Date(Date.now() + 7 * 86400000),
    },
  });

  const target = await prisma.user.findUnique({
    where: { email },
    select: { id: true },
  });
  if (target) {
    await prisma.notification.create({
      data: {
        userId: target.id,
        type: "ROOM_INVITATION",
        title: `Invitation to ${room.title}`,
        body: `${req.auth!.name} invited you to a private Proof Session`,
        link: `/rooms/${room.id}`,
      },
    });
  }

  res.status(201).json({
    data: {
      id: invitation.id,
      email,
      expiresAt: invitation.expiresAt,
    },
    requestId: req.requestId,
  });
});

roomsRouter.post("/:id/moderators/:userId", requireAuth, async (req, res) => {
  const room = await prisma.room.findUnique({
    where: { id: String(req.params.id) },
  });
  if (!room || (room.hostId !== req.auth!.id && req.auth!.role !== "ADMIN")) {
    return res.status(403).json({
      error: {
        code: "FORBIDDEN",
        message: "Only the session host can manage moderators",
      },
      requestId: req.requestId,
    });
  }

  const participant = await prisma.roomParticipant.update({
    where: {
      roomId_userId: {
        roomId: room.id,
        userId: String(req.params.userId),
      },
    },
    data: { role: ParticipantRole.MODERATOR },
  });
  res.json({ data: participant, requestId: req.requestId });
});

roomsRouter.post("/:id/start", requireAuth, async (req, res) => {
  const room = await prisma.room.findUnique({
    where: { id: String(req.params.id) },
  });
  if (!room || room.hostId !== req.auth!.id) {
    return res.status(403).json({
      error: { code: "FORBIDDEN", message: "Only the host can start this session" },
      requestId: req.requestId,
    });
  }
  if (room.status !== RoomStatus.SCHEDULED) {
    return res.status(409).json({
      error: { code: "INVALID_ROOM_STATE", message: "Only scheduled sessions can be started" },
      requestId: req.requestId,
    });
  }

  const updated = await prisma.room.update({
    where: { id: room.id },
    data: { status: RoomStatus.LIVE, startedAt: new Date() },
  });
  res.json({ data: updated, requestId: req.requestId });
});

roomsRouter.post("/:id/end", requireAuth, async (req, res) => {
  const room = await prisma.room.findUnique({
    where: { id: String(req.params.id) },
  });
  if (!room || room.hostId !== req.auth!.id) {
    return res.status(403).json({
      error: { code: "FORBIDDEN", message: "Only the host can end this session" },
      requestId: req.requestId,
    });
  }
  if (room.status !== RoomStatus.LIVE) {
    return res.status(409).json({
      error: { code: "INVALID_ROOM_STATE", message: "Only live sessions can be ended" },
      requestId: req.requestId,
    });
  }

  const updated = await prisma.room.update({
    where: { id: room.id },
    data: { status: RoomStatus.COMPLETED, endedAt: new Date() },
  });

  const participants = await prisma.roomParticipant.findMany({
    where: {
      roomId: room.id,
      role: { not: ParticipantRole.SPECTATOR },
    },
  });

  for (const participant of participants) {
    await prisma.performanceReport.upsert({
      where: {
        roomId_userId: {
          roomId: room.id,
          userId: participant.userId,
        },
      },
      update: { status: "QUEUED", error: null },
      create: {
        roomId: room.id,
        userId: participant.userId,
        status: "QUEUED",
      },
    });
    await enqueueAnalysis(
      "analyze-participant",
      { roomId: room.id, userId: participant.userId },
      {
        jobId: `${room.id}:${participant.userId}`,
        attempts: 3,
        backoff: { type: "exponential", delay: 5000 },
        removeOnComplete: 500,
        removeOnFail: 1000,
      },
    );
  }

  res.json({ data: updated, requestId: req.requestId });
});

roomsRouter.get("/:id/replay", requireAuth, async (req, res) => {
  const roomId = String(req.params.id);
  const participant = await prisma.roomParticipant.findUnique({
    where: {
      roomId_userId: {
        roomId,
        userId: req.auth!.id,
      },
    },
  });

  if (!participant && req.auth!.role !== "ADMIN") {
    return res.status(404).json({
      error: { code: "ROOM_NOT_FOUND", message: "Session not found" },
      requestId: req.requestId,
    });
  }

  const events = await prisma.roomEvent.findMany({
    where: { roomId },
    orderBy: { sequence: "asc" },
    take: 10000,
    include: {
      user: {
        select: { id: true, name: true, avatarUrl: true },
      },
    },
  });

  res.json({
    data: events.map((event) => ({
      ...event,
      sequence: event.sequence.toString(),
    })),
    requestId: req.requestId,
  });
});

roomsRouter.post("/:id/consent", requireAuth, async (req, res) => {
  const participant = await prisma.roomParticipant.update({
    where: {
      roomId_userId: {
        roomId: String(req.params.id),
        userId: req.auth!.id,
      },
    },
    data: { recordingConsent: Boolean(req.body.consent) },
  });
  res.json({ data: participant, requestId: req.requestId });
});
