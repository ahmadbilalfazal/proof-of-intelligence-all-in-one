$ErrorActionPreference = "Stop"
Set-Location (Split-Path -Parent $PSScriptRoot)
if (-not (Test-Path ".env")) { Copy-Item ".env.example" ".env" }
$env:DATABASE_URL = "postgresql://poi:poi@127.0.0.1:5432/poi?schema=public"
$env:REDIS_URL = "redis://127.0.0.1:6379"
$env:NODE_ENV = "test"
npm ci
npm run typecheck
npm run lint
npm test
npm audit --omit=dev
Write-Host "Static checks, tests, and production dependency audit passed." -ForegroundColor Green
