#!/bin/sh
set -e
cd /app

# Bind-mount hides image node_modules; install when missing or incomplete.
if [ ! -d node_modules/next ]; then
  echo "[docker] Installing dependencies..."
  npm ci
fi

exec "$@"
