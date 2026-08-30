$ErrorActionPreference = "Stop"
Set-Location (Split-Path -Parent $PSScriptRoot)
Write-Host "This removes all local PoI containers and local PostgreSQL, Redis, MinIO, and Grafana data." -ForegroundColor Yellow
$answer = Read-Host "Type RESET to continue"
if ($answer -ne "RESET") { Write-Host "Reset cancelled."; exit 0 }
docker compose down -v --remove-orphans
if ($LASTEXITCODE -ne 0) { throw "Docker Compose reset failed." }
Write-Host "Local PoI data has been reset. Run .\\scripts\\start-local.ps1 to start cleanly." -ForegroundColor Green
