$ErrorActionPreference = "Stop"
Set-Location (Join-Path (Split-Path -Parent $PSScriptRoot) "ai-services")
uvicorn main:app --reload --host 0.0.0.0 --port 8000
