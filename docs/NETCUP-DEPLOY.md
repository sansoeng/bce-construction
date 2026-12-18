# Netcup API & admin server

The public site is static (Cloudflare Workers assets). The API, the admin console and all content
live on one Netcup VPS behind a `cloudflared` tunnel. This is the runbook for that server.

Companion docs: [`ARCHITECTURE.md`](ARCHITECTURE.md) (the snapshot) and
[`CLOUDFLARE.md`](CLOUDFLARE.md) (the legacy Cloudflare platform, kept for history).

---

## 1. What runs where

```
Internet
  ├─ bce-construction.com, www, staging ── Cloudflare Workers assets (static site)
  ├─ api.bce-construction.com  ──tunnel──▶ Caddy :8080 ──▶ 127.0.0.1:8790 (Hono)
  └─ admin.bce-construction.com ──tunnel──▶ Caddy :8080 ──┬─▶ dist/ (admin + site SPA)
                                                          └─▶ 127.0.0.1:8790 (Telegram OIDC sessions)
```

| Piece | Value |
| --- | --- |
| Host | `root@159.195.95.119` (Netcup, Debian 13) |
| Project root | `/opt/apps/bce-construction` |
| Server code | `/opt/apps/bce-construction/server` |
| Admin/site build | `/opt/apps/bce-construction/dist` |
| SQLite + uploads | `/opt/apps/bce-construction/server/data` (volume `/data` in the container) |
| Container | `bce-construction-api` (`server/docker-compose.yml`), `127.0.0.1:8790` |
| Reverse proxy | Caddy, `/etc/caddy/Caddyfile`, listens on `127.0.0.1:8080` (TLS is Cloudflare's) |
| Tunnel | `cloudflared` service, token file `/etc/cloudflared/token`, dashboard-managed ingress |
| Firewall | `ufw` allows `22/tcp` only |
| Backups | `/etc/cron.d/bce-backups` → `docker exec bce-construction-api node scripts/backup.mjs` daily at 03:35 |

The tunnel ingress maps `api.bce-construction.com` and `admin.bce-construction.com` to
`http://127.0.0.1:8080`. DNS for both is a proxied CNAME to
`10bfc40a-859a-4e61-a810-78686c757701.cfargotunnel.com`.

## 2. One-time server setup

Already done on this host; keep for a rebuild.

```bash
# Packages
apt-get update && apt-get install -y docker.io docker-compose-plugin caddy rsync
# cloudflared (service uses a token file)
cloudflared service install
# firewall
ufw allow 22/tcp && ufw --force enable

# Layout
mkdir -p /opt/apps/bce-construction/{server,dist}
```

`vite`/the site are never built on the server; `deploy:netcup` rsyncs `dist/` and `server/`.

## 3. Caddy

`/etc/caddy/Caddyfile` (project blocks; Caddy runs with `auto_https off` because Cloudflare
terminates TLS):

```caddyfile
http://api.bce-construction.com:8080 {
	bind 127.0.0.1
	encode zstd gzip
	handle /api/admin/* {
		respond "Not found" 404
	}
	reverse_proxy 127.0.0.1:8790 {
		header_up X-Forwarded-Host {host}
	}
}

http://admin.bce-construction.com:8080 {
	bind 127.0.0.1
	encode zstd gzip
	handle /api/* {
		reverse_proxy 127.0.0.1:8790 {
			header_up X-Forwarded-Host {host}
		}
	}
	handle {
		root * /opt/apps/bce-construction/dist
		try_files {path} /index.html
		file_server
	}
}
```

`header_up X-Forwarded-Host` is required: the API uses it for the admin-host guard and CORS.
Validate and reload:

```bash
caddy validate --config /etc/caddy/Caddyfile
systemctl reload caddy
```

## 4. Telegram Login OIDC

- `admin.bce-construction.com` authenticates admins with Telegram Login OIDC
  (`https://oauth.telegram.org`, Authorization Code + PKCE S256, scopes `openid profile phone`,
  ID token verified RS256 against `https://oauth.telegram.org/.well-known/jwks.json`). A
  Telegram-verified `phone_number` is required on every login; the authorization page's **Or log in
  with a phone number** option works without Telegram desktop.
- **Global whitelist:** `/opt/apps/shared/telegram-admins.json` is mounted read-only at
  `/etc/telegram-admins.json` (globally starts with `@thendLP` and phone `85570733994`; supports
  per-project `bce-construction` entries with `usernames`, `ids`, and `phones` normalized to
  international digits, plus optional `ADMIN_TELEGRAM_IDS` / `ADMIN_TELEGRAM_USERNAMES` /
  `ADMIN_TELEGRAM_PHONES` env overrides). It is cached by `mtimeMs`, so edits hot-reload without a
  restart; an empty allowlist fails closed with `503 auth_not_configured`.
- **Auth routes (admin host only):** `GET /api/admin/auth/telegram/start` (requires `?phone=` Cambodian
  number), `GET /api/admin/auth/telegram/callback`, `POST /api/admin/auth/logout`. Register
  `https://admin.bce-construction.com/api/admin/auth/telegram/callback` in `@BotFather` → Bot
  Settings → Web Login → OpenID Connect.
- **Admin Users & roles:** the login card asks for a Cambodian phone number and opens Telegram in a
  centered **popup** (falls back to full-page navigation if blocked) pointing straight at Telegram's
  QR-only authorization screen (`/auth/auth?...&force_qr=1`) — the QR code is shown immediately and
  no Telegram Desktop auto-open is attempted. The popup finishes on `/auth-popup.html`, which
  notifies the opener and closes itself. The first login for a phone
  verifies Telegram's `phone_number` claim matches it and links the Telegram ID
  (`admin_users.telegram_id`, or `admin_phone_links` for protected shared-whitelist owners); later
  logins skip the `phone` scope and only require the linked Telegram ID to match. The **Super admin**
  role (`owner` internally) can open **Admin → Admin Users** to add/edit/remove team members with
  name, Cambodian phone number and role: **Super admin** (`owner`, controls everything), **Admin**
  (`admin`, edits content and uses the console but cannot add/edit/remove users or roles) and
  **Viewer** (`viewer`, read-only content access only, no other admin sections or writes). Legacy
  `editor` rows migrate to `admin` on startup. Roles are enforced live on every request and
  stored in the `admin_users` table (per-project); shared-whitelist entries stay protected super admins.
- **Sessions:** random token stored only as its SHA-256 hash in `admin_sessions`, bound to the first
  `CF-Connecting-IP` (IPv4 exact or IPv6 `/64`), 30-day expiry, `HttpOnly; Secure; SameSite=Lax`
  `__Host-admin_session` cookie (`admin_session` on local HTTP). The whitelist is re-checked on
  every request; an IP change returns `401 ip_changed` and signs the user out.
- Remove/disable the legacy Cloudflare Access application on `admin.bce-construction.com` so
  Telegram OIDC callbacks reach the backend; keep the Cloudflare Tunnel and Caddy rules intact.
  The API host is not behind auth; `/api/admin/*` is blocked twice: Caddy returns 404, and the
  server refuses admin calls on non-admin hosts.

## 5. Server environment

`/opt/apps/bce-construction/server/.env` (excluded from rsync; never committed):

| Name | Purpose |
| --- | --- |
| `PORT`, `HOST` | `8790`, `0.0.0.0` (container) |
| `ENVIRONMENT` | `production` |
| `READ_ONLY` | `false`; set `true` only for a deliberate read-only window |
| `DATA_DIR` | `/data` (host `server/data`) |
| `PUBLIC_ORIGIN`, `STAGING_ORIGIN`, `ADMIN_ORIGIN` | CORS + canonical origins + OIDC callback origin |
| `TELEGRAM_OIDC_CLIENT_ID`, `TELEGRAM_OIDC_CLIENT_SECRET` | Telegram Login OIDC credentials from `@BotFather` → Bot Settings → Web Login |
| `TELEGRAM_WHITELIST_PATH` | Mounted global whitelist JSON path (default `/etc/telegram-admins.json`) |
| `ADMIN_TELEGRAM_IDS`, `ADMIN_TELEGRAM_USERNAMES`, `ADMIN_TELEGRAM_PHONES` | Optional comma-separated per-project overrides (`phones` accept local `070…` or international digits) |
| `TURNSTILE_SECRET` | optional locally, **required** in production (leads are refused without it) |
| `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID` | optional lead alerts |
| `RESEND_API_KEY`, `LEADS_EMAIL_TO`, `LEADS_EMAIL_FROM` | optional lead email |
| `HR_EMAIL` | careers auto-reply target |
| `API_ORIGIN` | public API origin used when building purge URLs (`https://api.bce-construction.com`) |
| `CF_ZONE_ID` | Cloudflare zone id for the BCE zone (content cache purge) |
| `CF_PURGE_TOKEN` | scoped Cloudflare API token with **Zone → Cache Purge** only; used by `server/src/cache.ts` on every content invalidation |

Apply changes with `docker-compose up -d --force-recreate` from `server/`.

## 6. Deploy

From the repo root on the Mac (needs SSH access to the VPS):

```bash
npm run deploy:netcup
```

It runs `content:export` + `build`, copies `seed/content.json` to `server/seed/`, rsyncs `server/`
and `dist/`, then `docker-compose up -d --build` and `systemctl reload caddy`. The script excludes
`node_modules`, `data` and `.env` from rsync.

Frontend-only changes still need `deploy:netcup` because the admin SPA is served from the VPS
`dist/`. The public site is published separately:

```bash
npm run deploy:staging   # staging.bce-construction.com
npm run deploy            # bce-construction.com + www
```

## 7. Seed and data

- A fresh container seeds itself from `server/seed/content.json` (or `../seed/content.json`) when
  the `documents` table is empty — see `seedIfEmpty` in `server/src/db.ts`.
- Do not seed a live database to "refresh" it: admin edits and leads would be overwritten. Take a
  backup first and treat seeding as a deliberate reset.
- Content schema changes ship inside the server image; SQLite has no separate migration step.

## 8. Backups and restore

```bash
# On demand (also available from the admin: Settings → Download backup)
docker exec bce-construction-api node scripts/backup.mjs

# List
ls -lh /opt/apps/bce-construction/server/data/backups

# Restore
docker compose -f /opt/apps/bce-construction/server/docker-compose.yml stop bce-api
cd /opt/apps/bce-construction/server/data
cp content.db "content.db.before-restore-$(date +%F-%H%M)"
cp backups/bce-YYYY-MM-DDTHH-MM-SS.db content.db
rm -f content.db-wal content.db-shm
docker compose -f /opt/apps/bce-construction/server/docker-compose.yml start bce-api
```

Backups are `VACUUM INTO` snapshots (consistent, no WAL), kept 30 days by the script and the cron
job. Copy them off the VPS periodically — they share the disk with the database.

## 9. Rollback

- **Site:** redeploy the previous commit (`git checkout <sha> && npm run deploy` / `deploy:staging`).
- **Admin + API:** check out the previous commit, run `npm run deploy:netcup`. The container is
  rebuilt from that source; the database is untouched.
- **Data:** restore the newest backup (section 8).

## 10. Troubleshooting

| Symptom | Check |
| --- | --- |
| `502` / `1033` on `api.` or `admin.` | `systemctl status cloudflared caddy`, `docker ps`, tunnel ingress rules |
| API returns HTML | The tunnel is routing to Caddy but the container is down → `docker logs bce-construction-api` |
| `/api/admin/*` = 404 on `api.` | Expected (Caddy block). Admin calls must go to `admin.` |
| Admin sign-in fails (`auth_error=...`) | Check `TELEGRAM_OIDC_CLIENT_ID/SECRET`, callback URL registered in `@BotFather`, `/etc/telegram-admins.json` whitelist, or an IP change (401 `ip_changed`) |
| Leads rejected | Turnstile secret missing/wrong, rate limit (`rate_limits`), or the origin is not in the CORS list |
| Uploads fail | Disk space (`df -h`), `sharp`/`ffmpeg` in the image (`docker exec ... which ffmpeg`), 8 MB/16 MB limits |
| Video will not seek | `/api/media/*` must answer `206`; verify with `curl -r 0-1023 -o /dev/null -w '%{http_code}'` |

## 11. Health checks

```bash
curl -s https://api.bce-construction.com/api/health
# {"ok":true,"environment":"production","runtime":"node-sqlite","services":{"sqlite":"ok","media":"local-disk","notifications":"none"}}

curl -s -o /dev/null -w '%{http_code}\n' https://api.bce-construction.com/api/admin/me   # 404
curl -s -o /dev/null -w '%{http_code}\n' https://admin.bce-construction.com/              # 302
```
