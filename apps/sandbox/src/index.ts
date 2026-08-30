import crypto from "node:crypto";
import { loadEnvFile } from "node:process";
import { fileURLToPath } from "node:url";
try { loadEnvFile(fileURLToPath(new URL("../../../.env", import.meta.url))); } catch {}
import path from "node:path";
import { PassThrough } from "node:stream";
import Docker from "dockerode";
import express from "express";
import helmet from "helmet";
import { pinoHttp } from "pino-http";
import client from "prom-client";
import tar from "tar-stream";
import { z } from "zod";
import { runtimes, safeWorkspacePath, type Language } from "./runtime.js";

const PORT = Number(process.env.SANDBOX_PORT ?? 4002);
const TOKEN = process.env.SANDBOX_INTERNAL_TOKEN ?? "replace-me-too";
const docker = new Docker({ socketPath: process.platform === "win32" ? "//./pipe/docker_engine" : "/var/run/docker.sock" });
client.collectDefaultMetrics({ prefix: "poi_sandbox_" });
const executions = new client.Counter({ name: "poi_sandbox_executions_total", help: "Sandbox executions", labelNames: ["language", "status"] });
const requestSchema = z.object({
  language: z.enum(Object.keys(runtimes) as [Language, ...Language[]]),
  files: z.array(z.object({ path: z.string().min(1).max(240), content: z.string().max(500_000) })).min(1).max(30),
  stdin: z.string().max(100_000).default(""),
});

type RunFile = z.infer<typeof requestSchema>["files"][number];

async function ensureImage(image: string) {
  try {
    await docker.getImage(image).inspect();
  } catch {
    const stream = await docker.pull(image);
    await new Promise<void>((resolve, reject) => docker.modem.followProgress(stream, (error) => error ? reject(error) : resolve()));
  }
}

async function createWorkspaceArchive(files: RunFile[]) {
  const pack = tar.pack();
  const chunks: Buffer[] = [];
  const finished = new Promise<Buffer>((resolve, reject) => {
    pack.on("data", (chunk: Buffer) => chunks.push(Buffer.from(chunk)));
    pack.on("end", () => resolve(Buffer.concat(chunks)));
    pack.on("error", reject);
  });
  for (const file of files) {
    const target = safeWorkspacePath("/workspace", file.path);
    const name = path.relative("/workspace", target).split(path.sep).join("/");
    await new Promise<void>((resolve, reject) => {
      pack.entry({ name, mode: 0o644, uid: 65534, gid: 65534, mtime: new Date(0) }, file.content, (error) => error ? reject(error) : resolve());
    });
  }
  pack.finalize();
  return finished;
}

async function createWorkspaceVolume(image: string, archive: Buffer) {
  const volumeName = `poi-exec-${crypto.randomUUID()}`;
  await docker.createVolume({ Name: volumeName, Labels: { "poi.component": "sandbox", "poi.ephemeral": "true" } });
  let writer: Docker.Container | undefined;
  try {
    // Docker refuses putArchive against any container whose root filesystem is
    // read-only, even when the destination is a writable tmpfs. Populate a
    // short-lived named volume through a network-disabled writer container,
    // then mount that volume into the locked execution container below.
    writer = await docker.createContainer({
      Image: image,
      Entrypoint: ["sh", "-lc"],
      Cmd: ["sleep 30"],
      WorkingDir: "/workspace",
      NetworkDisabled: true,
      OpenStdin: false,
      AttachStdout: false,
      AttachStderr: false,
      Tty: false,
      User: "0:0",
      Labels: { "poi.component": "sandbox-writer", "poi.ephemeral": "true" },
      HostConfig: {
        ReadonlyRootfs: false,
        Mounts: [{ Type: "volume", Source: volumeName, Target: "/workspace", ReadOnly: false }],
        Memory: 64 * 1024 * 1024,
        MemorySwap: 64 * 1024 * 1024,
        NanoCpus: 250_000_000,
        PidsLimit: 32,
        AutoRemove: false,
      },
    });
    await writer.start();
    await writer.putArchive(archive, { path: "/workspace" });
    return volumeName;
  } catch (error) {
    await docker.getVolume(volumeName).remove({ force: true }).catch(() => undefined);
    throw error;
  } finally {
    if (writer) await writer.remove({ force: true }).catch(() => undefined);
  }
}

async function waitForExec(exec: Docker.Exec, container: Docker.Container) {
  const deadline = Date.now() + 10_000;
  while (Date.now() < deadline) {
    const status = await exec.inspect();
    if (!status.Running) return { exitCode: status.ExitCode ?? 1, timedOut: false };
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
  await container.kill().catch(() => undefined);
  return { exitCode: 124, timedOut: true };
}

const app = express();
app.disable("x-powered-by");
app.use(helmet(), pinoHttp(), express.json({ limit: "12mb" }));
app.use((req, res, next) => {
  if (req.path === "/health") return next();
  if (req.header("authorization") !== `Bearer ${TOKEN}`) return res.status(401).json({ error: "unauthorized" });
  next();
});
app.get("/health", async (_req, res) => {
  try {
    await docker.ping();
    res.json({ status: "ok" });
  } catch {
    res.status(503).json({ status: "docker-unavailable" });
  }
});
app.get("/metrics", async (_req, res) => {
  res.setHeader("content-type", client.register.contentType);
  res.send(await client.register.metrics());
});
app.post("/execute", async (req, res) => {
  const parsed = requestSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "invalid_request", message: "Execution request is invalid", details: parsed.error.flatten() });
  const run = parsed.data;
  const runtime = runtimes[run.language];
  let container: Docker.Container | undefined;
  let volumeName: string | undefined;
  const started = Date.now();
  try {
    const entryExists = run.files.some((file) => path.relative("/workspace", safeWorkspacePath("/workspace", file.path)).split(path.sep).join("/") === runtime.filename);
    if (!entryExists) return res.status(400).json({ error: "entry_file_missing", message: `Expected entry file ${runtime.filename}` });

    await ensureImage(runtime.image);
    const archive = await createWorkspaceArchive(run.files);
    volumeName = await createWorkspaceVolume(runtime.image, archive);

    container = await docker.createContainer({
      Image: runtime.image,
      Entrypoint: ["sh", "-lc"],
      Cmd: ["sleep 30"],
      WorkingDir: "/workspace",
      Env: ["HOME=/tmp", "NO_COLOR=1", "GOCACHE=/tmp/go-cache", "CARGO_HOME=/tmp/cargo"],
      NetworkDisabled: true,
      OpenStdin: false,
      AttachStdout: false,
      AttachStderr: false,
      Tty: false,
      User: "65534:65534",
      Labels: { "poi.component": "sandbox-execution", "poi.ephemeral": "true" },
      HostConfig: {
        ReadonlyRootfs: true,
        Mounts: [{ Type: "volume", Source: volumeName, Target: "/workspace", ReadOnly: false }],
        Tmpfs: { "/tmp": "rw,nosuid,nodev,size=192m,mode=1777" },
        Memory: 256 * 1024 * 1024,
        MemorySwap: 256 * 1024 * 1024,
        NanoCpus: 1_000_000_000,
        PidsLimit: 64,
        CapDrop: ["ALL"],
        SecurityOpt: ["no-new-privileges:true"],
        AutoRemove: false,
      },
    });
    await container.start();

    const execution = await container.exec({
      Cmd: [...runtime.command],
      WorkingDir: "/workspace",
      AttachStdin: true,
      AttachStdout: true,
      AttachStderr: true,
      Tty: false,
    });
    const stream = await execution.start({ hijack: true, stdin: true });
    const stdoutStream = new PassThrough();
    const stderrStream = new PassThrough();
    const output: Buffer[] = [];
    const errorOutput: Buffer[] = [];
    stdoutStream.on("data", (chunk: Buffer) => output.push(Buffer.from(chunk)));
    stderrStream.on("data", (chunk: Buffer) => errorOutput.push(Buffer.from(chunk)));
    container.modem.demuxStream(stream, stdoutStream, stderrStream);
    stream.end(run.stdin);

    const result = await waitForExec(execution, container);
    await new Promise((resolve) => setTimeout(resolve, 30));
    const stdout = Buffer.concat(output).toString("utf8").slice(0, 200_000);
    const stderr = Buffer.concat(errorOutput).toString("utf8").slice(0, 200_000);
    executions.inc({ language: run.language, status: result.exitCode === 0 ? "success" : "failure" });
    res.json({ executionId: crypto.randomUUID(), exitCode: result.exitCode, stdout, stderr, durationMs: Date.now() - started, timedOut: result.timedOut });
  } catch (error) {
    executions.inc({ language: run.language, status: "error" });
    console.error(error);
    res.status(500).json({ error: "execution_failed", message: error instanceof Error ? error.message : "Unknown execution error" });
  } finally {
    if (container) await container.remove({ force: true }).catch(() => undefined);
    if (volumeName) await docker.getVolume(volumeName).remove({ force: true }).catch(() => undefined);
  }
});
app.listen(PORT, () => console.log(`PoI sandbox listening on ${PORT}`));
