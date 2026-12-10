#!/bin/sh
set -eu

export BIOSTREAM_DATA_DIR="${BIOSTREAM_DATA_DIR:-/app/data}"
export BIOSTREAM_DB_PATH="${BIOSTREAM_DB_PATH:-$BIOSTREAM_DATA_DIR/biostream.db}"
export BIOSTREAM_CORS_ORIGINS="${BIOSTREAM_CORS_ORIGINS:-http://localhost:3000}"

python -m uvicorn app.main:app \
    --app-dir /app/backend \
    --host 0.0.0.0 \
    --port 8000 &
backend_pid=$!

cd /app/frontend
node /usr/local/lib/node_modules/npm/bin/npm-cli.js run start -- --hostname 0.0.0.0 --port "${PORT:-3000}" &
frontend_pid=$!

cleanup() {
    kill "$frontend_pid" "$backend_pid" 2>/dev/null || true
}
trap cleanup TERM INT EXIT

while kill -0 "$frontend_pid" 2>/dev/null && kill -0 "$backend_pid" 2>/dev/null; do
    sleep 1
done

if kill -0 "$frontend_pid" 2>/dev/null; then
    wait "$backend_pid"
    status=$?
else
    wait "$frontend_pid"
    status=$?
fi

exit "$status"
