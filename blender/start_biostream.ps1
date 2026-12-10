$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $MyInvocation.MyCommand.Path
$nodeDir = Join-Path $env:LOCALAPPDATA "Programs\nodejs"
if (Test-Path $nodeDir) {
    $env:PATH = "$nodeDir;$env:PATH"
}

Write-Host "Starting BIOSTREAM FastAPI Backend (http://127.0.0.1:8000)..." -ForegroundColor Cyan
$venvPython = Join-Path $root "backend\.venv\Scripts\python.exe"
$pythonExe = if (Test-Path $venvPython) { $venvPython } else { "python" }
$backend = Start-Process -FilePath $pythonExe -ArgumentList "-m uvicorn app.main:app --host 127.0.0.1 --port 8000" -WorkingDirectory (Join-Path $root "backend") -PassThru

Write-Host "Starting BIOSTREAM Next.js Frontend (http://localhost:3000)..." -ForegroundColor Cyan
$frontend = Start-Process -FilePath "npm.cmd" -ArgumentList "run start" -WorkingDirectory (Join-Path $root "frontend") -PassThru

Write-Host "BIOSTREAM is running:" -ForegroundColor Green
Write-Host "  Frontend: http://localhost:3000"
Write-Host "  API Docs: http://127.0.0.1:8000/docs"
Write-Host "Press Enter to stop both servers..."
Read-Host | Out-Null

Stop-Process -Id $backend.Id -ErrorAction SilentlyContinue
Stop-Process -Id $frontend.Id -ErrorAction SilentlyContinue
