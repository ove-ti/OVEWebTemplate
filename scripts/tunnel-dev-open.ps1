param(
  [string]$PlatformExe = "",
  [string]$Project = "yu6oowho2sg2g",
  [string]$Environment = "main",
  [string]$App = "api",
  [int]$Port = 30001,
  [string]$DatabaseUrl = ""
)

if (-not $PlatformExe -or $PlatformExe.Trim() -eq "") {
  $repoRoot = Split-Path -Parent $PSScriptRoot
  $PlatformExe = Join-Path $repoRoot "tools\\platform.exe"
}

if (-not $DatabaseUrl -or $DatabaseUrl.Trim() -eq "") {
  $DatabaseUrl = "postgresql://main:main@127.0.0.1:$Port/main?schema=public"
}

if (-not (Test-Path $PlatformExe)) {
  throw "platform.exe not found at: $PlatformExe"
}

$env:PLATFORMSH_CLI_NO_INTERACTION = "1"
& $PlatformExe tunnel:close --all --project $Project --environment $Environment --yes --no-interaction | Out-Host
if ($LASTEXITCODE -ne 0) {
  Write-Host "No existing tunnels to close (continuing)."
  $global:LASTEXITCODE = 0
}

$tunnelCmd = "& `"$PlatformExe`" tunnel:single --port $Port --project $Project --environment $Environment --app $App --relationship database --yes --no-interaction"
Start-Process powershell -ArgumentList "-NoExit", "-Command", $tunnelCmd | Out-Null

$ready = $false
for ($i = 0; $i -lt 30; $i++) {
  $probe = Test-NetConnection 127.0.0.1 -Port $Port -WarningAction SilentlyContinue
  if ($probe.TcpTestSucceeded) {
    $ready = $true
    break
  }
  Start-Sleep -Seconds 1
}

if (-not $ready) {
  throw "Tunnel did not become ready on port $Port."
}

$env:DATABASE_URL = $DatabaseUrl
Write-Host "DATABASE_URL set to $DatabaseUrl"

$repoRoot = Split-Path -Parent $PSScriptRoot

$devCmd = "Set-Location `"$repoRoot`"; `$env:DATABASE_URL='$DatabaseUrl'; npm run dev"
Start-Process powershell -ArgumentList "-NoExit", "-Command", $devCmd | Out-Null

$studioCmd = "Set-Location `"$repoRoot\\apps\\api`"; `$env:DATABASE_URL='$DatabaseUrl'; npx prisma studio"
Start-Process powershell -ArgumentList "-NoExit", "-Command", $studioCmd | Out-Null

Start-Process "http://localhost:5173" | Out-Null
