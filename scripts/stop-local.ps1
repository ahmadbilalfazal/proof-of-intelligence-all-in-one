$ErrorActionPreference = "Stop"
Set-Location (Split-Path -Parent $PSScriptRoot)
docker compose down --remove-orphans
if ($LASTEXITCODE -ne 0) { throw "Docker Compose stop failed." }
Write-Host "Proof of Intelligence has been stopped. Data volumes were preserved." -ForegroundColor Green
