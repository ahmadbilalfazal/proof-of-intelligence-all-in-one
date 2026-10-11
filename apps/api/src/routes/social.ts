import { Router } from "express";
import { prisma } from "@poi/db";
import { createCommentSchema, createPostSchema } from "@poi/shared";
import { requireAuth } from "../middleware.js";

export const socialRouter = Router();

socialRouter.get("/feed", requireAuth, async (req, res) => {
  const following = await prisma.follow.findMany({
    where: { followerId: req.auth!.id },
    select: { followingId: true },
  });
  const ids = [req.auth!.id, ...following.map((follow) => follow.followingId)];

  const posts = await prisma.post.findMany({
    where: { authorId: { in: ids } },
    include: {
      author: { select: { id: true, name: true, avatarUrl: true, headline: true } },
      comments: {
        include: { author: { select: { id: true, name: true, avatarUrl: true } } },
        orderBy: { createdAt: "asc" },
        take: 20,
      },
      bookmarks: {
        where: { userId: req.auth!.id },
        select: { postId: true },
      },
      _count: { select: { bookmarks: true, comments: true } },
    },
    orderBy: { createdAt: "desc" },
    take: 50,
  });

  res.json({ data: posts, requestId: req.requestId });
});

socialRouter.post("/posts", requireAuth, async (req, res) => {
  const input = createPostSchema.parse(req.body);
  const post = await prisma.post.create({
    data: { authorId: req.auth!.id, content: input.content },
    include: { author: { select: { id: true, name: true, avatarUrl: true, headline: true } } },
  });

  const mentions = [...input.content.matchAll(/@([a-zA-Z0-9._-]+)/g)]
    .map((match) => match[1]?.toLowerCase())
    .filter(Boolean) as string[];

  if (mentions.length) {
    const users = await prisma.user.findMany({
      where: {
        OR: mentions.map((value) => ({ email: { startsWith: value, mode: "insensitive" } })),
      },
      select: { id: true },
    });
    await prisma.notification.createMany({
      data: users
        .filter((user) => user.id !== req.auth!.id)
        .map((user) => ({
          userId: user.id,
          type: "MENTION",
          title: "You were mentioned",
          body: `${req.auth!.name} mentioned you in a post`,
          link: `/feed#${post.id}`,
        })),
      skipDuplicates: true,
    });
  }

  res.status(201).json({ data: post, requestId: req.requestId });
});

socialRouter.post("/posts/:id/comments", requireAuth, async (req, res) => {
  const input = createCommentSchema.parse(req.body);
  const comment = await prisma.comment.create({
    data: {
      postId: String(req.params.id),
      authorId: req.auth!.id,
      content: input.content,
    },
    include: { author: { select: { id: true, name: true, avatarUrl: true } } },
  });
  res.status(201).json({ data: comment, requestId: req.requestId });
});

socialRouter.post("/posts/:id/bookmark", requireAuth, async (req, res) => {
  await prisma.bookmark.upsert({
    where: { userId_postId: { userId: req.auth!.id, postId: String(req.params.id) } },
    update: {},
    create: { userId: req.auth!.id, postId: String(req.params.id) },
  });
  res.status(204).send();
});

socialRouter.delete("/posts/:id/bookmark", requireAuth, async (req, res) => {
  await prisma.bookmark.deleteMany({
    where: { userId: req.auth!.id, postId: String(req.params.id) },
  });
  res.status(204).send();
});

socialRouter.post("/conversations", requireAuth, async (req, res) => {
  const participantId = String(req.body.participantId ?? "");
  if (!participantId || participantId === req.auth!.id) {
    return res.status(400).json({
      error: { code: "INVALID_PARTICIPANT", message: "Choose another member to start a conversation" },
      requestId: req.requestId,
    });
  }

  const participant = await prisma.user.findUnique({ where: { id: participantId }, select: { id: true } });
  if (!participant) {
    return res.status(404).json({
      error: { code: "USER_NOT_FOUND", message: "The selected member no longer exists" },
      requestId: req.requestId,
    });
  }

  const existing = await prisma.conversation.findFirst({
    where: {
      AND: [
        { members: { some: { userId: req.auth!.id } } },
        { members: { some: { userId: participantId } } },
        { members: { every: { userId: { in: [req.auth!.id, participantId] } } } },
      ],
    },
    include: { members: true },
  });

  if (existing) return res.json({ data: existing, requestId: req.requestId });

  const conversation = await prisma.conversation.create({
    data: {
      members: {
        create: [{ userId: req.auth!.id }, { userId: participantId }],
      },
    },
    include: { members: true },
  });

  res.status(201).json({ data: conversation, requestId: req.requestId });
});

socialRouter.get("/conversations", requireAuth, async (req, res) => {
  const data = await prisma.conversation.findMany({
    where: { members: { some: { userId: req.auth!.id } } },
    include: {
      members: { include: { user: { select: { id: true, name: true, avatarUrl: true } } } },
      messages: { orderBy: { createdAt: "desc" }, take: 1 },
    },
    orderBy: { createdAt: "desc" },
  });
  res.json({ data, requestId: req.requestId });
});

socialRouter.get("/conversations/:id/messages", requireAuth, async (req, res) => {
  const member = await prisma.conversationMember.findUnique({
    where: {
      conversationId_userId: {
        conversationId: String(req.params.id),
        userId: req.auth!.id,
      },
    },
  });

  if (!member) {
    return res.status(403).json({
      error: { code: "FORBIDDEN", message: "You are not a member of this conversation" },
      requestId: req.requestId,
    });
  }

  const data = await prisma.message.findMany({
    where: { conversationId: member.conversationId },
    include: { sender: { select: { id: true, name: true, avatarUrl: true } } },
    orderBy: { createdAt: "asc" },
    take: 500,
  });
  res.json({ data, requestId: req.requestId });
});
