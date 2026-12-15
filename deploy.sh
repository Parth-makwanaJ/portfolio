#!/usr/bin/env bash
# Deploys the site on the server (run by .github/workflows/deploy.yml over SSH, or by hand):
#   git pull --ff-only  ->  npm ci  ->  build into .next-new  ->  swap it in (the old build is
#   kept as .next-prev)  ->  pm2 reload  ->  curl the port; if it does not answer 200, put
#   .next-prev back and reload again.
# A failed build never touches the running site: it is still served from .next throughout.
set -euo pipefail

cd "$(dirname "$0")"
PORT="${PORT:-3001}"
APP_NAME="grafana"   # the pm2 app name in ecosystem.config.js (the server's existing process)
APP_URL="http://127.0.0.1:${PORT}/"

log() { printf '\n[deploy] %s\n' "$*"; }

log "pulling"
git pull --ff-only

log "installing"
npm ci --no-audit --no-fund

log "building into .next-new"
# .next/types and .next/dev/types hold route types generated for the live build, which import
# pages from where they were then: once a route moves they no longer compile, and stale copies
# failed the server build twice. The build into .next-new type-checks with tsconfig.next-new.json
# (see next.config.ts), which never includes .next; these are removed as well, as none of them is
# needed to serve the live site.
rm -rf .next/types .next/dev .next-new
if ! NEXT_DIST_DIR=.next-new npm run build; then
  log "build failed; the live site is untouched"
  rm -rf .next-new
  exit 1
fi
# Next rewrites a tsconfig whose include list lacks the dist dir; keep the tree clean.
git checkout -- tsconfig.json tsconfig.next-new.json

log "swapping the build in"
rm -rf .next-prev
[ -d .next ] && mv .next .next-prev
mv .next-new .next

reload() { pm2 reload ecosystem.config.js --only "$APP_NAME" --update-env; }
healthy() {
  for _ in 1 2 3 4 5 6 7 8 9 10; do
    sleep 2
    if [ "$(curl -s -o /dev/null -w '%{http_code}' "$APP_URL")" = "200" ]; then return 0; fi
  done
  return 1
}

log "reloading pm2"
reload

if healthy; then
  log "ok: ${APP_URL} answers 200"
  exit 0
fi

log "the new build does not answer 200; rolling back to .next-prev"
if [ -d .next-prev ]; then
  rm -rf .next-failed
  mv .next .next-failed
  mv .next-prev .next
  reload
  if healthy; then
    log "rolled back; the previous build is live again (the failed one is in .next-failed)"
  else
    log "rollback did not come up either; check pm2 logs"
  fi
fi
exit 1
