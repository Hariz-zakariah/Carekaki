#!/usr/bin/env bash
# Try Carekaki on macOS or Linux with one command. From the Carekaki folder, run:
#   bash start.sh
#
# It installs what is missing (first run: a few minutes), starts the backend and the web app,
# and opens Ah Ma's app and the GP clinic view in your browser.
# No API keys needed: without a Gemini key the app uses built-in sample answers.
# The Telegram bot starts only if TELEGRAM_BOT_TOKEN is set in .env.
# To stop: press Ctrl+C in this window.
set -euo pipefail
cd "$(dirname "$0")"
ROOT="$(pwd)"

need() { command -v "$1" >/dev/null 2>&1 || { echo "Missing: $1. $2"; exit 1; }; }
need python3 "Install Python 3.11 or newer from https://www.python.org/downloads/"
need npm "Install Node.js 20 or newer (LTS) from https://nodejs.org/"
python3 -c 'import sys; sys.exit(0 if sys.version_info >= (3, 11) else 1)' \
  || { echo "Python 3.11 or newer is needed (found $(python3 --version))."; exit 1; }
for port in 8000 5173; do
  if (echo >"/dev/tcp/127.0.0.1/$port") 2>/dev/null; then
    echo "Port $port is already in use. Stop the other program and run start.sh again."; exit 1
  fi
done

if [ ! -f .env ]; then
  cp .env.example .env
  echo "Made .env from .env.example. No keys in it, so the app uses built-in sample answers."
fi

install_python() {  # $1 = backend or bot
  if [ ! -f "$1/.venv/installed.txt" ]; then
    python3 -m venv "$1/.venv"
    "$1/.venv/bin/python" -m pip install --disable-pip-version-check -q -r "$1/requirements.txt"
    echo ok > "$1/.venv/installed.txt"
  fi
}

echo "1/3 Setting up the backend (first run takes a few minutes)..."
install_python backend
echo "2/3 Setting up the web app..."
[ -d web/node_modules ] || (cd web && npm install --no-audit --no-fund --loglevel=error)

echo "3/3 Starting..."
PIDS=()
trap 'kill "${PIDS[@]}" 2>/dev/null; exit 0' INT TERM EXIT
(cd backend && exec .venv/bin/python -m uvicorn app.main:app --host 0.0.0.0 --port 8000) > backend.log 2>&1 &
PIDS+=($!)
(cd web && exec npm run dev -- --host --port 5173 --strictPort) > web.log 2>&1 &
PIDS+=($!)
if grep -Eq '^[[:space:]]*TELEGRAM_BOT_TOKEN[[:space:]]*=[[:space:]]*[^[:space:]#]+' .env; then
  install_python bot
  (cd bot && exec .venv/bin/python bot.py) > bot.log 2>&1 &
  PIDS+=($!)
else
  echo "Telegram bot skipped: no TELEGRAM_BOT_TOKEN in .env. Everything else works without it."
fi

wait_for() { for _ in $(seq 1 "$2"); do curl -fs "$1" >/dev/null 2>&1 && return 0; sleep 1; done; return 1; }
wait_for http://localhost:8000/health 90 || { echo "The backend did not start. See backend.log."; exit 1; }
wait_for http://localhost:5173 60 || { echo "The web app did not start. See web.log."; exit 1; }

open_url() { (command -v open >/dev/null && open "$1") || (command -v xdg-open >/dev/null && xdg-open "$1") || true; }
open_url http://localhost:5173
open_url http://localhost:5173/gp
echo
echo "Carekaki is running."
echo "  Ah Ma's app:      http://localhost:5173  (Log in with Singpass, pick Siti Aminah)"
echo "  GP clinic view:   http://localhost:5173/gp"
echo "  API docs:         http://localhost:8000/docs"
echo "Press Ctrl+C to stop."
wait
