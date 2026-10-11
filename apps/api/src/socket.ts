import type { Server as HttpServer } from "node:http";
import { Server } from "socket.io";
import { createAdapter } from "@socket.io/redis-adapter";
import { Redis } from "ioredis";
import { ParticipantRole, prisma } from "@poi/db";
import { roomEventSchema } from "@poi/shared";
import { env } from "./config.js";
import { redis, toAuthUser, verifyAccess } from "./lib.js";

type Ack = (response: { ok: true; data?: unknown } | { ok: false; error: string }) => void;

export function configureSocket(server: HttpServer) {
  const allowedOrigins = new Set([env.APP_URL, "http://localhost:3000", "http://127.0.0.1:3000"]);
  const io = new Server(server, {
    cors: {
      origin(origin, callback) {
        if (!origin || allowedOrigins.has(origin)) return callback(null, true);
        callback(new Error("Origin is not allowed"));
      },
      credentials: true,
    },
    maxHttpBufferSize: 120_000,
    pingTimeout: 20_000,
    pingInterval: 25_000,
  });
  const pub = new Redis(env.REDIS_URL);
  const sub = pub.duplicate();
  io.adapter(createAdapter(pub, sub));

  io.use(async (socket, next) => {
    try {
      const token = String(socket.handshake.auth.token ?? "");
      const payload = verifyAccess(token);
      const session = await prisma.authSession.findFirst({
        where: { id: payload.sessionId, userId: payload.sub, revokedAt: null, expiresAt: { gt: new Date() } },
        include: { user: true },
      });
      if (!session) return next(new Error("Unauthorized"));
      socket.data.auth = { ...toAuthUser(session.user), sessionId: session.id };
      socket.data.joinedRooms = new Set<string>();
      next();
    } catch {
      next(new Error("Unauthorized"));
    }
  });

  io.on("connection", (socket) => {
    const user = socket.data.auth as ReturnType<typeof toAuthUser> & { sessionId: string };
    const joinedRooms = socket.data.joinedRooms as Set<string>;
    socket.join(`user:${user.id}`);

    socket.on("room:join", async (payload: { roomId: string }, ack: Ack) => {
      try {
        const participant = await prisma.roomParticipant.findUnique({
          where: { roomId_userId: { roomId: payload.roomId, userId: user.id } },
          include: { room: true },
        });
        if (!participant || participant.leftAt) return ack({ ok: false, error: "Join the room through the API before opening the live connection" });
        await socket.join(`room:${payload.roomId}`);
        joinedRooms.add(payload.roomId);
        await redis.sadd(`presence:${payload.roomId}:${user.id}`, socket.id);
        const sequenceKey = `room:${payload.roomId}:sequence`;
        if (!(await redis.exists(sequenceKey))) {
          const latest = await prisma.roomEvent.findFirst({ where: { roomId: payload.roomId }, orderBy: { sequence: "desc" }, select: { sequence: true } });
          await redis.setnx(sequenceKey, (latest?.sequence ?? 0n).toString());
        }
        io.to(`room:${payload.roomId}`).emit("presence:update", {
          user: { id: user.id, name: user.name, avatarUrl: user.avatarUrl },
          role: participant.role,
          online: true,
        });
        ack({ ok: true, data: { role: participant.role, status: participant.room.status } });
      } catch {
        ack({ ok: false, error: "Unable to join room" });
      }
    });

    socket.on("room:event", async (raw: unknown, ack: Ack) => {
      const roomId = String((raw as { roomId?: string })?.roomId ?? "");
      const parsed = roomEventSchema.safeParse(raw);
      if (!roomId || !parsed.success) return ack({ ok: false, error: "Invalid room event" });
      const participant = await prisma.roomParticipant.findUnique({
        where: { roomId_userId: { roomId, userId: user.id } },
        include: { room: { select: { status: true, enabledTools: true } } },
      });
      if (!participant || participant.leftAt || !joinedRooms.has(roomId)) return ack({ ok: false, error: "You are not an active session participant" });
      if (participant.room.status !== "LIVE") return ack({ ok: false, error: "Session evidence can only be changed while the session is live" });

      const tools = Array.isArray(participant.room.enabledTools)
        ? participant.room.enabledTools.filter((item): item is string => typeof item === "string")
        : ["VIDEO", "CHAT", "NOTES", "WHITEBOARD", "CODE"];
      const requiredTool: Record<string, string | undefined> = {
        CHAT: "CHAT",
        CODE_UPDATE: "CODE",
        NOTES_UPDATE: "NOTES",
        WHITEBOARD: "WHITEBOARD",
      };
      const tool = requiredTool[parsed.data.type];
      if (tool && !tools.includes(tool)) return ack({ ok: false, error: `${tool.toLowerCase()} is not enabled for this session` });

      if (participant.role === ParticipantRole.SPECTATOR && !["CHAT", "REACTION", "CURSOR"].includes(parsed.data.type)) {
        return ack({ ok: false, error: "Spectators cannot modify collaborative artifacts" });
      }
      const existing = await prisma.roomEvent.findUnique({ where: { roomId_operationId: { roomId, operationId: parsed.data.operationId } } });
      if (existing) return ack({ ok: true, data: { sequence: existing.sequence.toString(), duplicate: true } });
      try {
        const sequence = BigInt(await redis.incr(`room:${roomId}:sequence`));
        const event = await prisma.roomEvent.create({
          data: { roomId, userId: user.id, operationId: parsed.data.operationId, sequence, type: parsed.data.type, payload: parsed.data.payload as object },
        });
        socket.to(`room:${roomId}`).emit("room:event", {
          ...event,
          sequence: event.sequence.toString(),
          user: { id: user.id, name: user.name, avatarUrl: user.avatarUrl },
        });
        ack({ ok: true, data: { sequence: event.sequence.toString() } });
      } catch (error) {
        const duplicate = await prisma.roomEvent.findUnique({ where: { roomId_operationId: { roomId, operationId: parsed.data.operationId } } });
        if (duplicate) return ack({ ok: true, data: { sequence: duplicate.sequence.toString(), duplicate: true } });
        console.error(error);
        ack({ ok: false, error: "Unable to persist room event" });
      }
    });

    socket.on("media:signal", async (payload: { roomId: string; targetUserId: string; description?: unknown; candidate?: unknown }, ack?: Ack) => {
      const [sender, target] = await Promise.all([
        prisma.roomParticipant.findUnique({
          where: { roomId_userId: { roomId: payload.roomId, userId: user.id } },
          include: { room: { select: { status: true, enabledTools: true } } },
        }),
        prisma.roomParticipant.findUnique({ where: { roomId_userId: { roomId: payload.roomId, userId: payload.targetUserId } } }),
      ]);
      if (!sender || !target || sender.leftAt || target.leftAt || !joinedRooms.has(payload.roomId)) return ack?.({ ok: false, error: "Both users must be active in the same session" });
      if (sender.room.status !== "LIVE") return ack?.({ ok: false, error: "Live media is only available while the session is running" });
      const mediaTools = Array.isArray(sender.room.enabledTools)
        ? sender.room.enabledTools.filter((item): item is string => typeof item === "string")
        : ["VIDEO", "CHAT", "NOTES", "WHITEBOARD", "CODE"];
      if (!mediaTools.includes("VIDEO")) return ack?.({ ok: false, error: "Video is not enabled for this session" });
      io.to(`user:${payload.targetUserId}`).emit("media:signal", {
        roomId: payload.roomId,
        fromUserId: user.id,
        description: payload.description,
        candidate: payload.candidate,
      });
      ack?.({ ok: true });
    });

    socket.on("message:send", async (payload: { conversationId: string; content: string }, ack: Ack) => {
      const content = String(payload.content ?? "").trim();
      if (!content || content.length > 5000) return ack({ ok: false, error: "Message must contain 1 to 5000 characters" });
      const member = await prisma.conversationMember.findUnique({ where: { conversationId_userId: { conversationId: payload.conversationId, userId: user.id } } });
      if (!member) return ack({ ok: false, error: "You are not a conversation member" });
      const message = await prisma.message.create({
        data: { conversationId: payload.conversationId, senderId: user.id, content },
        include: { sender: { select: { id: true, name: true, avatarUrl: true } } },
      });
      const members = await prisma.conversationMember.findMany({ where: { conversationId: payload.conversationId } });
      for (const memberRecord of members) io.to(`user:${memberRecord.userId}`).emit("message:new", message);
      ack({ ok: true, data: message });
    });

    socket.on("disconnect", async () => {
      for (const roomId of joinedRooms) {
        const key = `presence:${roomId}:${user.id}`;
        await redis.srem(key, socket.id);
        if ((await redis.scard(key)) === 0) {
          io.to(`room:${roomId}`).emit("presence:update", { user: { id: user.id, name: user.name, avatarUrl: user.avatarUrl }, online: false });
          await redis.del(key);
        }
      }
    });
  });
  return io;
}
