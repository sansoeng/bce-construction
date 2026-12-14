#!/usr/bin/env bash
set -euo pipefail

NETCUP_HOST="${NETCUP_HOST:-root@159.195.95.119}"
REMOTE_DIR="/opt/apps/bce-construction"

npm run content:export
npm run build

mkdir -p server/seed
cp -f seed/content.json server/seed/content.json

rsync -az --delete --exclude node_modules --exclude data --exclude .env \
  ./server/ "${NETCUP_HOST}:${REMOTE_DIR}/server/"
rsync -az --delete \
  ./dist/ "${NETCUP_HOST}:${REMOTE_DIR}/dist/"

ssh -o BatchMode=yes "${NETCUP_HOST}" "cd ${REMOTE_DIR}/server && docker-compose up -d --build && systemctl reload caddy"
echo "[deploy-netcup] bce-construction backend + admin UI deployed."
