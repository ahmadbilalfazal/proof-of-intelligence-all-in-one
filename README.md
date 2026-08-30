# Proof of Intelligence — All-in-One Source Release

This package contains the PoI monorepo, compiled local runtime artifacts, and an offline Linux dependency layer. Docker image assembly does **not** run `npm install`, `npm ci`, Corepack, or another JavaScript package manager.

## Run on Windows

Requirements:

- Windows 10 or 11
- Docker Desktop using Linux containers
- Approximately 8 GB available RAM and 12 GB free disk space

Open Windows PowerShell in the extracted folder and run:

```powershell
Set-ExecutionPolicy -Scope Process Bypass
.\scripts\start-local.ps1
```

The startup script validates the release checksum, required ports, Docker Compose file, image builds, database initialization, object storage initialization, API health, and web health. It exits after success instead of remaining attached to logs.

Local services:

- Web: `http://localhost:3000`
- API health: `http://localhost:4000/health`
- MinIO: `http://localhost:9001`
- Grafana: `http://localhost:3001`
- Prometheus: `http://localhost:9090`

Seeded administrator:

- Email: `admin@poi.local`
- Password: `AdminPass123!`

## Local management

```powershell
.\scripts\stop-local.ps1
.\scripts\diagnose-local.ps1
.\scripts\reset-local.ps1
```

Use live logs only when needed:

```powershell
docker compose logs -f
```

## Main code

- `apps/web` — Next.js and React application
- `apps/api` — Express API and Socket.IO gateway
- `apps/worker` — BullMQ evidence-analysis worker
- `apps/sandbox` — isolated code-execution service
- `packages/db` — Prisma client, schema, direct PostgreSQL bootstrap, and seed logic
- `packages/shared` — shared validation and TypeScript contracts
- `Dockerfile` — offline multi-target application image
- `docker-compose.yml` — complete local stack
- `vendor/server-node_modules.tgz` — checksummed Linux runtime dependencies used only for image assembly

## Source development

Node.js 22 is required when changing and rebuilding source code.

```powershell
Copy-Item .env.example .env
npm ci
npm run db:generate
npm run typecheck
npm test
npm run lint
npm run build
```

The local Docker release uses the checked-in `packages/db/init.sql` and compiled bootstrap instead of downloading Prisma migration engines during container startup.

## External credentials

Google and GitHub authentication require OAuth credentials in `.env`. OpenAI analysis is optional; without an API key, the worker uses deterministic evidence scoring. Public WebRTC deployment requires HTTPS and production TURN/SFU infrastructure.

## Production boundary

The repository is runnable locally and structured for deployment, but a public high-scale service still requires managed infrastructure, secrets management, backups, reviewed migrations, TURN/SFU media, hardened microVM or gVisor execution, billing, email delivery, identity-verification integration, legal/compliance review, penetration testing, and load testing.
