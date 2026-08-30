$ErrorActionPreference = "Stop"
Set-Location (Split-Path -Parent $PSScriptRoot)

function Assert-LastExitCode([string]$Step) {
  if ($LASTEXITCODE -ne 0) {
    throw "$Step failed with exit code $LASTEXITCODE. The stack was not started."
  }
}

function Assert-File([string]$Path, [string]$Description) {
  if (-not (Test-Path $Path -PathType Leaf)) {
    throw "$Description is missing: $Path. Extract the complete release ZIP again."
  }
}


function Wait-OneShotService([string]$Service, [int]$TimeoutSeconds = 180) {
  $deadline = (Get-Date).AddSeconds($TimeoutSeconds)
  while ((Get-Date) -lt $deadline) {
    $containerId = (docker compose ps -a -q $Service).Trim()
    if ($LASTEXITCODE -ne 0) { throw "Unable to inspect $Service." }
    if ($containerId) {
      $state = (docker inspect --format '{{.State.Status}}|{{.State.ExitCode}}' $containerId).Trim()
      if ($LASTEXITCODE -ne 0) { throw "Unable to inspect the $Service container." }
      $parts = $state.Split('|')
      if ($parts[0] -eq 'exited') {
        if ([int]$parts[1] -eq 0) { return }
        docker compose logs --tail 250 $Service
        throw "$Service failed with exit code $($parts[1])."
      }
      if ($parts[0] -eq 'dead') {
        docker compose logs --tail 250 $Service
        throw "$Service entered a dead state."
      }
    }
    Start-Sleep -Seconds 2
  }
  docker compose logs --tail 250 $Service
  throw "Timed out waiting for $Service to finish."
}

function Get-ServiceState([string]$Service) {
  $containerId = (docker compose ps -a -q $Service).Trim()
  if (-not $containerId) { return $null }
  return (docker inspect --format '{{.State.Status}}|{{.State.ExitCode}}|{{.RestartCount}}' $containerId).Trim()
}

function Test-PortAvailable([int]$Port) {
  $listener = [System.Net.Sockets.TcpListener]::new([System.Net.IPAddress]::Loopback, $Port)
  try {
    $listener.Start()
    return $true
  } catch {
    return $false
  } finally {
    try { $listener.Stop() } catch {}
  }
}

if (-not (Get-Command docker -ErrorAction SilentlyContinue)) {
  throw "Docker Desktop is required. Install it, switch to Linux containers, and start it first."
}

docker info *> $null
Assert-LastExitCode "Docker Desktop check"

Assert-File "vendor/server-node_modules.tgz" "Offline Linux dependency archive"
Assert-File "vendor/server-node_modules.tgz.sha256" "Dependency archive checksum"
Assert-File "vendor/web-standalone.tgz" "Offline Next.js standalone runtime archive"
Assert-File "vendor/web-standalone.tgz.sha256" "Next.js runtime archive checksum"
Assert-File "apps/api/dist/server.js" "Compiled API"
Assert-File "apps/worker/dist/index.js" "Compiled worker"
Assert-File "apps/sandbox/dist/index.js" "Compiled sandbox"
Assert-File "packages/db/dist/bootstrap.js" "Compiled database bootstrap"
Assert-File "packages/db/init.sql" "Initial database schema"

function Read-ChecksumHash([string]$Path) {
  $checksumLine = (Get-Content $Path -Raw).Trim().ToLowerInvariant()
  $hash = ($checksumLine -split "\s+")[0]
  if ($hash -notmatch "^[0-9a-f]{64}$") {
    throw "Invalid SHA-256 checksum format in $Path."
  }
  return $hash
}

$expectedHash = Read-ChecksumHash "vendor/server-node_modules.tgz.sha256"
$actualHash = (Get-FileHash "vendor/server-node_modules.tgz" -Algorithm SHA256).Hash.ToLowerInvariant()
if ($actualHash -ne $expectedHash) {
  throw "The offline server dependency archive failed its SHA-256 integrity check. Extract a fresh copy of the release ZIP."
}

$expectedWebHash = Read-ChecksumHash "vendor/web-standalone.tgz.sha256"
$actualWebHash = (Get-FileHash "vendor/web-standalone.tgz" -Algorithm SHA256).Hash.ToLowerInvariant()
if ($actualWebHash -ne $expectedWebHash) {
  throw "The offline Next.js runtime archive failed its SHA-256 integrity check. Extract a fresh copy of the release ZIP."
}

if (-not (Test-Path ".env")) {
  Copy-Item ".env.example" ".env"

  function New-Secret {
    $bytes = New-Object byte[] 48
    [System.Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($bytes)
    return [Convert]::ToBase64String($bytes)
  }

  $content = Get-Content ".env" -Raw
  $content = $content.Replace("replace-with-at-least-32-random-characters", (New-Secret))
  $content = $content.Replace("replace-with-another-at-least-32-random-secret", (New-Secret))
  $content = $content.Replace("replace-with-cookie-secret", (New-Secret))
  $content = $content.Replace("replace-with-32-byte-base64-key", (New-Secret))
  $content = $content.Replace("replace-me-too", (New-Secret))
  $content = $content.Replace("replace-me", (New-Secret))
  Set-Content ".env" $content -NoNewline
}

Write-Host "Stopping any older PoI containers..." -ForegroundColor Cyan
docker compose down --remove-orphans
Assert-LastExitCode "Cleanup of older PoI containers"
Start-Sleep -Seconds 1

$requiredPorts = @(3000, 3001, 4000, 4002, 9000, 9001, 9090)
$busyPorts = @($requiredPorts | Where-Object { -not (Test-PortAvailable $_) })
if ($busyPorts.Count -gt 0) {
  throw "These required local ports are already in use: $($busyPorts -join ', '). Stop the applications using them, then run this script again."
}

Write-Host "Validating Docker Compose configuration..." -ForegroundColor Cyan
docker compose config --quiet
Assert-LastExitCode "Docker Compose validation"

Write-Host "Building PoI images (no npm, pnpm, or JavaScript package registry access is used)..." -ForegroundColor Cyan
docker compose --parallel 1 build --pull api worker sandbox web
Assert-LastExitCode "Offline Docker image build"

Write-Host "Starting infrastructure and application services..." -ForegroundColor Cyan
docker compose up -d --no-build
Assert-LastExitCode "Docker Compose startup"

Write-Host "Waiting for database initialization..." -ForegroundColor Cyan
Wait-OneShotService "db-init" 240
Wait-OneShotService "minio-init" 180

function Get-ContainerHealth([string]$Service) {
  $containerId = (docker compose ps -a -q $Service).Trim()
  if (-not $containerId) { return "missing|missing|0" }
  $result = (docker inspect --format '{{.State.Status}}|{{if .State.Health}}{{.State.Health.Status}}{{else}}none{{end}}|{{.RestartCount}}' $containerId).Trim()
  if ($LASTEXITCODE -ne 0) { return "inspect-error|inspect-error|0" }
  return $result
}

function Test-LocalHttp([string]$Url) {
  if (Get-Command curl.exe -ErrorAction SilentlyContinue) {
    & curl.exe --noproxy "*" --silent --show-error --fail --max-time 5 --output NUL $Url
    return $LASTEXITCODE -eq 0
  }
  try {
    $response = Invoke-WebRequest -UseBasicParsing -Uri $Url -TimeoutSec 5 -Proxy $null
    return $response.StatusCode -ge 200 -and $response.StatusCode -lt 500
  } catch {
    return $false
  }
}

Write-Host "Waiting for API and web container health checks..." -ForegroundColor Cyan
$apiHealthy = $false
$webHealthy = $false
for ($i = 0; $i -lt 90; $i++) {
  $apiState = (Get-ContainerHealth "api").Split('|')
  $webState = (Get-ContainerHealth "web").Split('|')

  if ($apiState[0] -in @('exited', 'dead') -or [int]$apiState[2] -ge 2) {
    docker compose logs --tail 180 api
    throw "The api service failed during startup. Its logs are printed above."
  }
  if ($webState[0] -in @('exited', 'dead') -or [int]$webState[2] -ge 2) {
    docker compose logs --tail 180 web
    throw "The web service failed during startup. Its logs are printed above."
  }

  $apiHealthy = $apiState[0] -eq 'running' -and $apiState[1] -eq 'healthy'
  $webHealthy = $webState[0] -eq 'running' -and $webState[1] -eq 'healthy'
  if ($apiHealthy -and $webHealthy) { break }
  Start-Sleep -Seconds 2
}

if (-not ($apiHealthy -and $webHealthy)) {
  docker compose ps -a
  docker compose logs --tail 250 db-init minio-init postgres redis minio sandbox api worker web
  throw "Docker did not report both the API and web containers healthy."
}

Write-Host "Verifying Windows can reach the published application ports..." -ForegroundColor Cyan
$apiReachable = Test-LocalHttp "http://127.0.0.1:4000/health"
$webReachable = Test-LocalHttp "http://127.0.0.1:3000"
if (-not ($apiReachable -and $webReachable)) {
  docker compose ps -a
  if (-not $apiReachable) { Write-Host "Windows could not reach http://127.0.0.1:4000/health" -ForegroundColor Yellow }
  if (-not $webReachable) { Write-Host "Windows could not reach http://127.0.0.1:3000" -ForegroundColor Yellow }
  throw "Docker services are healthy, but their published ports are not reachable from Windows. Check VPN, proxy, firewall, or security software."
}

Write-Host "Verifying authentication through the web application..." -ForegroundColor Cyan
$loginRequestFile = Join-Path $env:TEMP "poi-login-smoke-request.json"
$loginResponseFile = Join-Path $env:TEMP "poi-login-smoke-response.json"
try {
  $adminEmail = "admin@poi.local"
  $adminPassword = "AdminPass123!"
  if (Test-Path ".env") {
    foreach ($line in Get-Content ".env") {
      if ($line -match '^ADMIN_EMAIL=(.*)$') { $adminEmail = $Matches[1].Trim() }
      if ($line -match '^ADMIN_PASSWORD=(.*)$') { $adminPassword = $Matches[1].Trim() }
    }
  }
  @{ email = $adminEmail; password = $adminPassword } | ConvertTo-Json -Compress | Set-Content $loginRequestFile -NoNewline
  $loginStatus = & curl.exe --noproxy "*" --silent --show-error --max-time 20 --output $loginResponseFile --write-out "%{http_code}" --header "Content-Type: application/json" --data-binary "@$loginRequestFile" "http://127.0.0.1:3000/api/auth/login"
  if ($LASTEXITCODE -ne 0 -or $loginStatus -ne "200") {
    Write-Host "Authentication smoke test returned HTTP $loginStatus" -ForegroundColor Yellow
    if (Test-Path $loginResponseFile) { Get-Content $loginResponseFile }
    docker compose logs --tail 180 web api postgres redis
    throw "The application is reachable, but login through the web/API path failed."
  }
  $loginPayload = Get-Content $loginResponseFile -Raw | ConvertFrom-Json
  if (-not $loginPayload.data.accessToken) {
    throw "The login endpoint returned HTTP 200 without an access token."
  }
} finally {
  Remove-Item $loginRequestFile,$loginResponseFile -Force -ErrorAction SilentlyContinue
}

Write-Host "Verifying isolated code execution (the first run may download the Python runtime image)..." -ForegroundColor Cyan
$sandboxRequestFile = Join-Path $env:TEMP "poi-sandbox-smoke-request.json"
$sandboxResponseFile = Join-Path $env:TEMP "poi-sandbox-smoke-response.json"
try {
  @{
    language = "python"
    files = @(@{ path = "main.py"; content = "print('POI_SANDBOX_OK')" })
    stdin = ""
  } | ConvertTo-Json -Depth 5 -Compress | Set-Content $sandboxRequestFile -NoNewline

  $sandboxStatus = & curl.exe --noproxy "*" --silent --show-error --max-time 420 --output $sandboxResponseFile --write-out "%{http_code}" --header "Authorization: Bearer local-sandbox-token" --header "Content-Type: application/json" --data-binary "@$sandboxRequestFile" "http://127.0.0.1:4002/execute"
  if ($LASTEXITCODE -ne 0 -or $sandboxStatus -ne "200") {
    Write-Host "Sandbox smoke test returned HTTP $sandboxStatus" -ForegroundColor Yellow
    if (Test-Path $sandboxResponseFile) { Get-Content $sandboxResponseFile }
    docker compose logs --tail 220 sandbox
    throw "The stack is reachable, but isolated code execution failed."
  }
  $sandboxPayload = Get-Content $sandboxResponseFile -Raw | ConvertFrom-Json
  if ($sandboxPayload.exitCode -ne 0 -or $sandboxPayload.stdout -notmatch 'POI_SANDBOX_OK') {
    Get-Content $sandboxResponseFile
    docker compose logs --tail 220 sandbox
    throw "The sandbox responded, but the Python execution smoke test did not complete successfully."
  }
} finally {
  Remove-Item $sandboxRequestFile,$sandboxResponseFile -Force -ErrorAction SilentlyContinue
}

Write-Host "" 
Write-Host "Proof of Intelligence is running." -ForegroundColor Green
Write-Host "App:          http://localhost:3000"
Write-Host "API health:   http://localhost:4000/health"
Write-Host "MinIO:        http://localhost:9001"
Write-Host "Grafana:      http://localhost:3001"
Write-Host "Prometheus:   http://localhost:9090"
Write-Host "Admin email:  admin@poi.local"
Write-Host "Admin pass:   AdminPass123!"
Write-Host "Demo members: any @poi.demo account / DemoPass123!"
Write-Host ""
Write-Host "The command has finished successfully. Use 'docker compose logs -f' in another window only when you want live logs." -ForegroundColor DarkGray
Start-Process "http://localhost:3000"
