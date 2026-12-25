#!/usr/bin/env bash
set -euo pipefail

PROJECT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd -P)"
cd "$PROJECT_DIR"
PORT="${PORT:-3000}"
[[ "$PORT" =~ ^[0-9]+$ ]] && (( PORT > 0 && PORT < 65536 )) || { echo "PORT must be between 1 and 65535" >&2; exit 1; }
run_timed() { /usr/bin/time -p "$@"; }

if [[ -f package.json ]]; then
  if [[ -f package-lock.json ]]; then
    run_timed npm ci --no-audit --no-fund
  else
    run_timed npm install --no-audit --no-fund
  fi
  if run_timed node -e 'const p=require(process.argv[1]);process.exit(p.scripts?.build?0:1)' "$PROJECT_DIR/package.json"; then
    run_timed npm run build
    BUILT_DIR="$PROJECT_DIR/dist"
  else
    BUILT_DIR="$PROJECT_DIR"
  fi
else
  BUILT_DIR="$PROJECT_DIR/dist"
  run_timed mkdir -p "$BUILT_DIR"
  run_timed cp "$PROJECT_DIR/index.html" "$BUILT_DIR/index.html"
fi

[[ -f "$BUILT_DIR/index.html" ]] || { echo "Built static directory has no index.html: $BUILT_DIR" >&2; exit 1; }
OPENCODE_WEB_DIR="${OPENCODE_WEB_DIR:-${RUNNER_TEMP:-/home/runner/work/_temp}/omgithub-web}"
run_timed mkdir -p "$OPENCODE_WEB_DIR"
PROJECT_DIR="$PROJECT_DIR" BUILT_DIR="$BUILT_DIR" OPENCODE_WEB_DIR="$OPENCODE_WEB_DIR" run_timed node <<'NODE'
const fs = require('node:fs');
const path = require('node:path');
const project = path.resolve(process.env.PROJECT_DIR);
const directory = path.resolve(process.env.BUILT_DIR);
if (!directory.startsWith(project + path.sep)) throw new Error(`Built output must be inside project: ${directory}`);
fs.writeFileSync(path.join(process.env.OPENCODE_WEB_DIR, 'deployment-output.json'), JSON.stringify({ project, directory }));
NODE

run_timed python3 -m http.server "$PORT" --bind 0.0.0.0 --directory "$BUILT_DIR"
