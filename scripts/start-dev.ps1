$ErrorActionPreference = "Stop"

$Root = Split-Path -Parent $PSScriptRoot
Set-Location $Root

Write-Host "Starting Voice AI Agent services..."
Write-Host "Frontend: http://localhost:3000"
Write-Host "Backend:  http://localhost:4000/api/health"
Write-Host "FastAPI:  http://localhost:8000/health"

npm run dev
