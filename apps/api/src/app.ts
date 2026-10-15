import express from "express";
import cookieParser from "cookie-parser";
import cors from "cors";
import helmet from "helmet";
import { pinoHttp } from "pino-http";
import { rateLimit } from "express-rate-limit";
import { RedisStore, type RedisReply } from "rate-limit-redis";
import client from "prom-client";
import { env } from "./config.js";
import { redis } from "./lib.js";
import { errorHandler, notFound, requestContext } from "./middleware.js";
import { authRouter } from "./routes/auth.js";
import { usersRouter } from "./routes/users.js";
import { roomsRouter } from "./routes/rooms.js";
import { socialRouter } from "./routes/social.js";
import { challengesRouter } from "./routes/challenges.js";
import { companyRouter } from "./routes/company.js";
import { jobsRouter } from "./routes/jobs.js";
import { invitationsRouter } from "./routes/invitations.js";
import { emailRouter } from "./routes/email.js";
import { adminRouter } from "./routes/admin.js";
import {
  localStorageDownloadHandler,
  localStorageUploadHandler,
  storageRouter,
} from "./routes/storage.js";
import { codeRouter } from "./routes/code.js";

client.collectDefaultMetrics({ prefix: "poi_api_" });

export const app = express();
app.set("trust proxy", 1);
app.disable("x-powered-by");

const allowedOrigins = new Set([
  env.APP_URL,
  "http://localhost:3000",
  "http://127.0.0.1:3000",
]);

app.use(
  requestContext,
  pinoHttp(),
  helmet({ crossOriginResourcePolicy: { policy: "cross-origin" } }),
  cors({
    origin(origin, callback) {
      if (!origin || allowedOrigins.has(origin)) return callback(null, true);
      return callback(new Error(`Origin ${origin} is not allowed`));
    },
    credentials: true,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
  }),
);

app.put(
  "/api/storage/local-upload",
  express.raw({ type: "*/*", limit: "1gb" }),
  localStorageUploadHandler,
);
app.get("/api/storage/local-download", localStorageDownloadHandler);

app.use(
  express.json({ limit: "1mb" }),
  cookieParser(env.COOKIE_SECRET),
);

app.use(
  rateLimit({
    windowMs: 60_000,
    limit: 180,
    standardHeaders: "draft-7",
    legacyHeaders: false,
    ...(env.NODE_ENV === "test"
      ? {}
      : {
          store: new RedisStore({
            sendCommand: (command: string, ...args: string[]) =>
              redis.call(command, ...args) as Promise<RedisReply>,
          }),
        }),
  }),
);

app.get("/health", async (_req, res) => {
  res.json({ status: "ok", time: new Date().toISOString() });
});

app.get("/metrics", async (req, res) => {
  if (req.header("authorization") !== `Bearer ${env.PROMETHEUS_AUTH_TOKEN}`) {
    return res.status(401).send("unauthorized");
  }
  res.setHeader("content-type", client.register.contentType);
  res.send(await client.register.metrics());
});

app.use("/api/auth", authRouter);
app.use("/api/users", usersRouter);
app.use("/api/rooms", roomsRouter);
app.use("/api/social", socialRouter);
app.use("/api/challenges", challengesRouter);
app.use("/api/company", companyRouter);
app.use("/api/jobs", jobsRouter);
app.use("/api/invitations", invitationsRouter);
app.use("/api/email", emailRouter);
app.use("/api/admin", adminRouter);
app.use("/api/storage", storageRouter);
app.use("/api/code", codeRouter);
app.use(notFound, errorHandler);
