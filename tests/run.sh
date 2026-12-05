#!/usr/bin/env bash
# Run every browser test against a local copy of the site. Works from any directory.
# Usage: tests/run.sh [extra playwright args, e.g. -g "design D"]
set -u
HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
SITE="$(dirname "$HERE")"
# Playwright lives outside site/ so it is never published.
ENVDIR="${ROB_TEST_ENV:-$(dirname "$SITE")/.test-env}"

if [ ! -d "$ENVDIR/node_modules/playwright" ]; then
  echo "Installing Playwright into $ENVDIR ..."
  mkdir -p "$ENVDIR"
  [ -f "$ENVDIR/package.json" ] || echo '{"name":"rob-site-tests","private":true}' > "$ENVDIR/package.json"
  (cd "$ENVDIR" && npm i playwright && npx playwright install chromium) || exit 1
fi

PORT="$(python3 -c 'import socket;s=socket.socket();s.bind(("127.0.0.1",0));print(s.getsockname()[1])')"
python3 -m http.server "$PORT" --bind 127.0.0.1 --directory "$SITE" >/dev/null 2>&1 &
SERVER=$!
trap 'kill "$SERVER" 2>/dev/null; wait "$SERVER" 2>/dev/null' EXIT

for _ in $(seq 1 50); do
  curl -fs "http://127.0.0.1:$PORT/robots.txt" >/dev/null 2>&1 && break
  sleep 0.1
done

export SITE_URL="http://127.0.0.1:$PORT"
export NODE_PATH="$ENVDIR/node_modules"
cd "$HERE" || exit 1
node "$ENVDIR/node_modules/playwright/cli.js" test --config "$HERE/playwright.config.js" "$@"
