param(
  [string]$PlatformExe = "",
  [string]$Project = "yu6oowho2sg2g",
  [string]$Environment = "main",
  [int]$Port = 30001,
  [string]$DatabaseUrl = ""
)

if (-not $PlatformExe -or $PlatformExe.Trim() -eq "") {
  if ($env:PLATFORM_EXE -and $env:PLATFORM_EXE.Trim() -ne "") {
    $PlatformExe = $env:PLATFORM_EXE
  } else {
    $repoRoot = Split-Path -Parent (Split-Path -Parent $PSScriptRoot)
    $candidate = Join-Path $repoRoot "tools\\platform.exe"
    if (Test-Path $candidate) {
      $PlatformExe = $candidate
    } else {
      $cmd = Get-Command platform.exe -ErrorAction SilentlyContinue
      if ($cmd) {
        $PlatformExe = $cmd.Source
      }
    }
  }
}

if (-not $DatabaseUrl -or $DatabaseUrl.Trim() -eq "") {
  $DatabaseUrl = "postgresql://main:main@127.0.0.1:$Port/main?schema=public"
}

if (-not (Test-Path $PlatformExe)) {
  throw "platform.exe not found at: $PlatformExe"
}

& $PlatformExe tunnel:close --all --project $Project --environment $Environment | Out-Host

$tunnelCmd = "& `"$PlatformExe`" tunnel:single --port $Port --project $Project --environment $Environment --relationship database"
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

$apiRoot = Split-Path -Parent $PSScriptRoot
Push-Location $apiRoot
try {
  npx prisma db seed
} finally {
  Pop-Location
}
