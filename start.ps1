# Try Carekaki on Windows with one command. From the Carekaki folder, run:
#   powershell -ExecutionPolicy Bypass -File .\start.ps1
#
# It installs what is missing (first run: a few minutes), then opens the backend and the
# web app in their own windows, and opens Ah Ma's app and the GP clinic view in your browser.
# No API keys needed: without a Gemini key the app uses built-in sample answers.
# The Telegram bot starts only if TELEGRAM_BOT_TOKEN is set in .env.
# To stop: close the windows it opened.

$ErrorActionPreference = "Stop"
$root = $PSScriptRoot
Set-Location $root

function Test-Command($name, $help) {
    if (-not (Get-Command $name -ErrorAction SilentlyContinue)) {
        Write-Host "Missing: $name. $help" -ForegroundColor Red
        exit 1
    }
}
function Test-Port($port) {
    try {
        $client = New-Object Net.Sockets.TcpClient
        $client.Connect("127.0.0.1", $port)
        $client.Close()
        return $true
    } catch { return $false }
}
# Wait until something listens on the port. (Invoke-WebRequest to "localhost" can stall on
# Windows PowerShell, so this checks the port directly.)
function Wait-Port($port, $seconds) {
    for ($i = 0; $i -lt $seconds; $i++) {
        if (Test-Port $port) { return $true }
        Start-Sleep 1
    }
    return $false
}
function Install-Python($folder) {
    $venv = Join-Path $folder ".venv"
    $done = Join-Path $venv "installed.txt"
    if (Test-Path $done) { return }
    if (-not (Test-Path $venv)) { python -m venv $venv }
    & (Join-Path $venv "Scripts\python.exe") -m pip install --disable-pip-version-check -q -r (Join-Path $folder "requirements.txt")
    if ($LASTEXITCODE -ne 0) { Write-Host "Installing $folder failed. Check your internet and run start.ps1 again." -ForegroundColor Red; exit 1 }
    Set-Content $done "ok"
}

Test-Command python "Install Python 3.11 or newer from https://www.python.org/downloads/ and tick 'Add python.exe to PATH'. Then open a new PowerShell window."
Test-Command npm "Install Node.js 20 or newer (LTS) from https://nodejs.org/. Then open a new PowerShell window."
# "python" can be the Microsoft Store shortcut, which is not a real install.
$pyVersion = (python -c "import sys; print('%d.%d' % sys.version_info[:2])" 2>$null)
if (-not $pyVersion -or [version]$pyVersion -lt [version]"3.11") {
    Write-Host "Python 3.11 or newer is needed (found: $(if ($pyVersion) { $pyVersion } else { 'none' })). Install it from https://www.python.org/downloads/ and tick 'Add python.exe to PATH'. Then open a new PowerShell window." -ForegroundColor Red
    exit 1
}
foreach ($port in 8000, 5173) {
    if (Test-Port $port) {
        Write-Host "Port $port is already in use. Close the other program (or an earlier Carekaki window) and run start.ps1 again." -ForegroundColor Red
        exit 1
    }
}

if (-not (Test-Path (Join-Path $root ".env"))) {
    Copy-Item (Join-Path $root ".env.example") (Join-Path $root ".env")
    Write-Host "Made .env from .env.example. No keys in it, so the app uses built-in sample answers." -ForegroundColor Yellow
}
$envText = Get-Content (Join-Path $root ".env") -Raw
$hasBot = $envText -match "(?m)^\s*TELEGRAM_BOT_TOKEN\s*=\s*[^\s#]+"

Write-Host "1/3 Setting up the backend (first run takes a few minutes)..." -ForegroundColor Cyan
Install-Python (Join-Path $root "backend")

Write-Host "2/3 Setting up the web app..." -ForegroundColor Cyan
if (-not (Test-Path (Join-Path $root "web\node_modules"))) {
    Push-Location (Join-Path $root "web")
    npm install --no-audit --no-fund --loglevel=error
    $ok = $LASTEXITCODE -eq 0
    Pop-Location
    if (-not $ok) { Write-Host "npm install failed. Check your internet and run start.ps1 again." -ForegroundColor Red; exit 1 }
}

Write-Host "3/3 Starting..." -ForegroundColor Cyan
Start-Process powershell -ArgumentList "-NoExit", "-Command", "`$host.UI.RawUI.WindowTitle='Carekaki backend'; Set-Location '$root\backend'; .\.venv\Scripts\python.exe -m uvicorn app.main:app --host 0.0.0.0 --port 8000"
Start-Process powershell -ArgumentList "-NoExit", "-Command", "`$host.UI.RawUI.WindowTitle='Carekaki web app'; Set-Location '$root\web'; npm run dev -- --host --port 5173 --strictPort"

if ($hasBot) {
    Install-Python (Join-Path $root "bot")
    Start-Process powershell -ArgumentList "-NoExit", "-Command", "`$host.UI.RawUI.WindowTitle='Carekaki Telegram bot'; Set-Location '$root\bot'; .\.venv\Scripts\python.exe bot.py"
} else {
    Write-Host "Telegram bot skipped: no TELEGRAM_BOT_TOKEN in .env. Everything else works without it." -ForegroundColor Yellow
}

if (-not (Wait-Port 8000 120)) {
    Write-Host "The backend did not start. Look at the 'Carekaki backend' window for the error." -ForegroundColor Red
    exit 1
}
if (-not (Wait-Port 5173 60)) {
    Write-Host "The web app did not start. Look at the 'Carekaki web app' window for the error." -ForegroundColor Red
    exit 1
}

Start-Process "http://localhost:5173"
Start-Process "http://localhost:5173/gp"
Write-Host ""
Write-Host "Carekaki is running." -ForegroundColor Green
Write-Host "  Ah Ma's app:      http://localhost:5173  (Log in with Singpass, pick Siti Aminah)"
Write-Host "  GP clinic view:   http://localhost:5173/gp"
Write-Host "  API docs:         http://localhost:8000/docs"
Write-Host "To stop, close the 'Carekaki' windows."
