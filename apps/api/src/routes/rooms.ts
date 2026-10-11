import { Router } from "express";
import { hashSecret, verifySecret } from "@poi/db";
import { ParticipantRole, prisma, RoomStatus, RoomType } from "@poi/db";
import { createRoomSchema, joinRoomSchema } from "@poi/shared";
import { audit, enqueueAnalysis, randomToken, sha256 } from "../lib.js";
import { requireAuth } from "../middleware.js";

export const roomsRouter = Router();

const publicRoomSelect = {
  id: true,
  title: true,
  description: true,
  type: true,
  status: true,
  capacity: true,
  allowSpectators: true,
  startedAt: true,
  endedAt: true,
  createdAt: true,
  host: { select: { id: true, name: true, avatarUrl: true, globalScore: true } },
  challenge: { select: { id: true, title: true, category: true, difficulty: true } },
  _count: { select: { participants: { where: { leftAt: null } } } },
} as const;

roomsRouter.get("/", async (req, res) => {
  const status = String(req.query.status ?? "");
  const rooms = await prisma.room.findMany({
    where: {
      type: { in: [RoomType.PUBLIC, RoomType.TOURNAMENT, RoomType.CLASSROOM, RoomType.RESEARCH] },
      ...(status && Object.values(RoomStatus).includes(status as RoomStatus) ? { status: status as RoomStatus } : {}),
    },
    select: publicRoomSelect,
    orderBy: { createdAt: "desc" },
    take: 100,
  });
  res.json({ data: rooms, requestId: req.requestId });
});

roomsRouter.post("/", requireAuth, async (req, res) => {
  const input = createRoomSchema.parse(req.body);
  const room = await prisma.room.create({
    data: {
      title: input.title,
      description: input.description,
      type: input.type as RoomType,
      capacity: input.capacity,
      allowSpectators: input.allowSpectators,
      challengeId: input.challengeId,
      hostId: req.auth!.id,
      accessCodeHash: input.accessCode ? await hashSecret(input.accessCode) : null,
      participants: { create: { userId: req.auth!.id, role: ParticipantRole.HOST, recordingConsent: false } },
    },
    select: publicRoomSelect,
  });
  await audit(req.auth!.id, "ROOM_CREATE", "Room", room.id, { type: room.type }, req.ip);
  res.status(201).json({ data: room, requestId: req.requestId });
});

roomsRouter.get("/:id", async (req, res) => {
  const room = await prisma.room.findUnique({
    where: { id: String(req.params.id) },
    select: {
      ...publicRoomSelect,
      participants: {
        where: { leftAt: null },
        select: { role: true, recordingConsent: true, user: { select: { id: true, name: true, avatarUrl: true, globalScore: true } } },
      },
      recordings: { select: { id: true, durationSeconds: true, createdAt: true } },
    },
  });
  if (!room) return res.status(404).json({ error: { code: "ROOM_NOT_FOUND", message: "Room not found" }, requestId: req.requestId });
  res.json({ data: room, requestId: req.requestId });
});

roomsRouter.post("/:id/join", requireAuth, async (req, res) => {
  const input = joinRoomSchema.parse(req.body);
  const tokenHash = input.inviteToken ? sha256(input.inviteToken) : "no-token";
  const room = await prisma.room.findUnique({
    where: { id: String(req.params.id) },
    include: {
      participants: { where: { leftAt: null }, select: { id: true, userId: true, role: true } },
      invitations: { where: { tokenHash, email: req.auth!.email, acceptedAt: null, expiresAt: { gt: new Date() } } },
    },
  });
  if (!room) return res.status(404).json({ error: { code: "ROOM_NOT_FOUND", message: "Room not found" }, requestId: req.requestId });
  if (room.status === RoomStatus.COMPLETED || room.status === RoomStatus.CANCELLED) {
    return res.status(409).json({
      error: { code: "ROOM_CLOSED", message: "This room is closed and cannot accept new participants" },
      requestId: req.requestId,
    });
  }
  const activeParticipants = room.participants.filter((participant) => participant.role !== ParticipantRole.SPECTATOR).length;
  if (activeParticipants >= room.capacity && !input.asSpectator) {
    return res.status(409).json({ error: { code: "ROOM_FULL", message: "The room has reached participant capacity" }, requestId: req.requestId });
  }
  if (input.asSpectator && !room.allowSpectators) {
    return res.status(403).json({ error: { code: "SPECTATORS_DISABLED", message: "This room does not allow spectators" }, requestId: req.requestId });
  }
  if (room.type === RoomType.PRIVATE && (!input.accessCode || !room.accessCodeHash || !(await verifySecret(room.accessCodeHash, input.accessCode)))) {
    return res.status(403).json({ error: { code: "INVALID_ACCESS_CODE", message: "The room access code is incorrect" }, requestId: req.requestId });
  }
  if (room.type === RoomType.INVITE_ONLY && room.invitations.length === 0) {
    return res.status(403).json({ error: { code: "INVITATION_REQUIRED", message: "A valid invitation for this account is required" }, requestId: req.requestId });
  }
  const existing = room.participants.find((participant) => participant.userId === req.auth!.id);
  const requestedRole = input.asSpectator ? ParticipantRole.SPECTATOR : ParticipantRole.PARTICIPANT;
  const role = existing && (existing.role === ParticipantRole.HOST || existing.role === ParticipantRole.MODERATOR) ? existing.role : requestedRole;
  const participant = await prisma.roomParticipant.upsert({
    where: { roomId_userId: { roomId: room.id, userId: req.auth!.id } },
    update: { leftAt: null, role },
    create: { roomId: room.id, userId: req.auth!.id, role },
  });
  if (room.invitations[0]) await prisma.roomInvitation.update({ where: { id: room.invitations[0].id }, data: { acceptedAt: new Date() } });
  res.json({ data: participant, requestId: req.requestId });
});

roomsRouter.post("/:id/leave", requireAuth, async (req, res) => {
  const roomId = String(req.params.id);
  const participant = await prisma.roomParticipant.findUnique({ where: { roomId_userId: { roomId, userId: req.auth!.id } } });
  if (!participant) return res.status(404).json({ error: { code: "NOT_IN_ROOM", message: "You are not a member of this room" }, requestId: req.requestId });
  if (participant.role === ParticipantRole.HOST) return res.status(409).json({ error: { code: "HOST_CANNOT_LEAVE", message: "End the room or transfer host responsibility before leaving" }, requestId: req.requestId });
  await prisma.roomParticipant.update({ where: { id: participant.id }, data: { leftAt: new Date() } });
  res.status(204).send();
});

roomsRouter.post("/:id/invitations", requireAuth, async (req, res) => {
  const room = await prisma.room.findUnique({
    where: { id: String(req.params.id) },
    include: { participants: { where: { userId: req.auth!.id, leftAt: null } } },
  });
  const canInvite = room?.participants.some((participant) => (participant.role === ParticipantRole.HOST || participant.role === ParticipantRole.MODERATOR)) || req.auth!.role === "ADMIN";
  if (!room || !canInvite) return res.status(403).json({ error: { code: "FORBIDDEN", message: "Only room hosts and moderators can invite participants" }, requestId: req.requestId });
  const email = String(req.body.email ?? "").trim().toLowerCase();
  if (!/^\S+@\S+\.\S+$/.test(email)) return res.status(400).json({ error: { code: "INVALID_EMAIL", message: "A valid email is required" }, requestId: req.requestId });
  const token = randomToken();
  const invitation = await prisma.roomInvitation.create({ data: { roomId: room.id, email, tokenHash: sha256(token), expiresAt: new Date(Date.now() + 7 * 86400000) } });
  const target = await prisma.user.findUnique({ where: { email } });
  if (target) await prisma.notification.create({ data: { userId: target.id, type: "ROOM_INVITATION", title: `Invitation to ${room.title}`, body: `${req.auth!.name} invited you to a live room`, link: `/rooms/${room.id}?invite=${encodeURIComponent(token)}` } });
  res.status(201).json({ data: { id: invitation.id, token, expiresAt: invitation.expiresAt }, requestId: req.requestId });
});

roomsRouter.post("/:id/moderators/:userId", requireAuth, async (req, res) => {
  const room = await prisma.room.findUnique({ where: { id: String(req.params.id) } });
  if (!room || (room.hostId !== req.auth!.id && req.auth!.role !== "ADMIN")) return res.status(403).json({ error: { code: "FORBIDDEN", message: "Only the room host can manage moderators" }, requestId: req.requestId });
  const participant = await prisma.roomParticipant.update({ where: { roomId_userId: { roomId: room.id, userId: String(req.params.userId) } }, data: { role: ParticipantRole.MODERATOR } });
  res.json({ data: participant, requestId: req.requestId });
});

roomsRouter.post("/:id/start", requireAuth, async (req, res) => {
  const room = await prisma.room.findUnique({ where: { id: String(req.params.id) } });
  if (!room || room.hostId !== req.auth!.id) return res.status(403).json({ error: { code: "FORBIDDEN", message: "Only the host can start this room" }, requestId: req.requestId });
  if (room.status !== RoomStatus.SCHEDULED) {
    return res.status(409).json({
      error: { code: "INVALID_ROOM_STATE", message: "Only scheduled rooms can be started" },
      requestId: req.requestId,
    });
  }
  const updated = await prisma.room.update({ where: { id: room.id }, data: { status: RoomStatus.LIVE, startedAt: new Date() } });
  res.json({ data: updated, requestId: req.requestId });
});

roomsRouter.post("/:id/end", requireAuth, async (req, res) => {
  const room = await prisma.room.findUnique({ where: { id: String(req.params.id) } });
  if (!room || room.hostId !== req.auth!.id) return res.status(403).json({ error: { code: "FORBIDDEN", message: "Only the host can end this room" }, requestId: req.requestId });
  if (room.status !== RoomStatus.LIVE) {
    return res.status(409).json({
      error: { code: "INVALID_ROOM_STATE", message: "Only live rooms can be ended" },
      requestId: req.requestId,
    });
  }
  const updated = await prisma.room.update({ where: { id: room.id }, data: { status: RoomStatus.COMPLETED, endedAt: new Date() } });
  const participants = await prisma.roomParticipant.findMany({ where: { roomId: room.id, role: { not: ParticipantRole.SPECTATOR } } });
  for (const participant of participants) {
    await prisma.performanceReport.upsert({ where: { roomId_userId: { roomId: room.id, userId: participant.userId } }, update: { status: "QUEUED", error: null }, create: { roomId: room.id, userId: participant.userId, status: "QUEUED" } });
    await enqueueAnalysis("analyze-participant", { roomId: room.id, userId: participant.userId }, { jobId: `${room.id}:${participant.userId}`, attempts: 3, backoff: { type: "exponential", delay: 5000 }, removeOnComplete: 500, removeOnFail: 1000 });
  }
  res.json({ data: updated, requestId: req.requestId });
});

roomsRouter.get("/:id/replay", requireAuth, async (req, res) => {
  const participant = await prisma.roomParticipant.findUnique({ where: { roomId_userId: { roomId: String(req.params.id), userId: req.auth!.id } } });
  if (!participant && !["RECRUITER", "COMPANY_ADMIN", "MODERATOR", "ADMIN"].includes(req.auth!.role)) return res.status(403).json({ error: { code: "FORBIDDEN", message: "You cannot view this room replay" }, requestId: req.requestId });
  const events = await prisma.roomEvent.findMany({
    where: { roomId: String(req.params.id) },
    orderBy: { sequence: "asc" },
    take: 10000,
    include: { user: { select: { id: true, name: true, avatarUrl: true } } },
  });
  res.json({
    data: events.map((event) => ({ ...event, sequence: event.sequence.toString() })),
    requestId: req.requestId,
  });
});

roomsRouter.post("/:id/consent", requireAuth, async (req, res) => {
  const participant = await prisma.roomParticipant.update({ where: { roomId_userId: { roomId: String(req.params.id), userId: req.auth!.id } }, data: { recordingConsent: Boolean(req.body.consent) } });
  res.json({ data: participant, requestId: req.requestId });
});
