# One-command dev start: API server (:8787) + web dev server (:5173).
# Equivalent to `npm run dev` at the repo root (cross-platform via concurrently).
# Ctrl+C stops both processes.
$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $PSScriptRoot

$server = Start-Process -PassThru -NoNewWindow cmd.exe `
  -ArgumentList "/c", "npm run dev -w @apm/server" -WorkingDirectory $root
$web = Start-Process -PassThru -NoNewWindow cmd.exe `
  -ArgumentList "/c", "npm run dev -w @apm/web" -WorkingDirectory $root

Write-Host "server: http://localhost:8787  web: http://localhost:5173" -ForegroundColor Cyan

try {
  Wait-Process -Id $server.Id, $web.Id
} finally {
  foreach ($proc in @($server, $web)) {
    if (-not $proc.HasExited) {
      Stop-Process -Id $proc.Id -Force -ErrorAction SilentlyContinue
    }
  }
}
