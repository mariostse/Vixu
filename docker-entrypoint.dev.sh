#!/bin/sh
set -e
cd /app

# Bind-mount + named volume for node_modules: first boot is empty; later boots can be
# STALE when package-lock.json gains new deps (e.g. native @napi-rs/canvas). Do not only
# check for `next` — reinstall when the lockfile changes.
LOCK_SHA=""
if [ -f package-lock.json ]; then
  LOCK_SHA=$(sha256sum package-lock.json | awk '{print $1}')
fi

STAMP_FILE="node_modules/.vixu_lock_sha"
STAMP=""
if [ -f "$STAMP_FILE" ]; then
  STAMP=$(cat "$STAMP_FILE" 2>/dev/null || true)
fi

NEED=0
if [ ! -d node_modules/next ]; then
  NEED=1
elif [ -n "$LOCK_SHA" ] && [ "$STAMP" != "$LOCK_SHA" ]; then
  NEED=1
fi

if [ "$NEED" = "1" ]; then
  echo "[docker] Installing / syncing dependencies (node_modules volume)..."
  npm ci
  if [ -n "$LOCK_SHA" ]; then
    mkdir -p node_modules
    printf '%s\n' "$LOCK_SHA" > "$STAMP_FILE"
  fi
fi

exec "$@"
