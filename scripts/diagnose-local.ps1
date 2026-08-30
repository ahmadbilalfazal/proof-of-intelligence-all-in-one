$ErrorActionPreference = "Continue"
Set-Location (Split-Path -Parent $PSScriptRoot)
$output = Join-Path $PWD "poi-diagnostics.txt"
"Proof of Intelligence diagnostics - $(Get-Date -Format o)" | Set-Content $output
"`n=== Docker version ===" | Add-Content $output
docker version 2>&1 | Add-Content $output
"`n=== Compose version ===" | Add-Content $output
docker compose version 2>&1 | Add-Content $output
"`n=== Service status ===" | Add-Content $output
docker compose ps -a 2>&1 | Add-Content $output
"`n=== Recent logs ===" | Add-Content $output
docker compose logs --tail 300 2>&1 | Add-Content $output
Write-Host "Diagnostics written to $output" -ForegroundColor Green
