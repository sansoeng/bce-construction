# BCE Architecture — living reference

**Last verified:** 2026-12-15 · **Verified by:** agent (typecheck + build, live API/admin probes, VPS + Caddy inspection, staging browser QA)
**Audience:** humans and AI agents working in this repo.

> This file is a snapshot of how the system is wired **today**, plus the decisions behind it.
> Read it before touching infrastructure. Update it in the same commit whenever the
> architecture changes (see [Updating this file](#updating-this-file)).
> Secrets never belong here — names only.

---

## 1. Snapshot

| Piece | Production | Staging |
| --- | --- | --- |
| Public site | https://bce-construction.com (also `www`) | https://staging.bce-construction.com |
| Frontend host | Cloudflare Workers assets `bce-construction` | Cloudflare Workers assets `bce-construction-staging` |
| Frontend config | `wrangler.jsonc` | `wrangler.staging.jsonc` |
| Admin | https://admin.bce-construction.com (Telegram Login OIDC) | same console, previews staged content |
| API | https://api.bce-construction.com | same API |
| Backend | Netcup VPS `159.195.95.119` → `cloudflared` tunnel → Caddy → `bce-construction-api` (Hono on Node 22 in Docker) | same |
| Database | `/opt/apps/bce-construction/server/data/content.db` (SQLite, WAL) | same file, `stage_*` columns |
| Media | `/opt/apps/bce-construction/server/data/uploads` (local disk) | same |
| Content view | published rows (`data`, `km`) | staged overlay (`stage_data`, `stage_km`) |
| Writes | Telegram OIDC session cookie + whitelist + IP-bound session | same backend, same guards |
| Backups | daily `VACUUM INTO` at 03:35 server time, 30-day retention (`/etc/cron.d/bce-backups`) | same |

Also provisioned: Turnstile widget `bce-website` (public
site key only; secret is a server env var); Web Analytics on the zone; the `bce-maintenance`
Pages project behind `status.bce-construction.com`. The `api.` and `admin.` hostnames are proxied
CNAMEs to the tunnel `10bfc40a-859a-4e61-a810-78686c757701.cfargotunnel.com`.
A zone Cache Rule (`http_request_cache_settings`) caches only `api.bce-construction.com/api/content/bootstrap`
and `/api/settings` at the edge using origin TTLs; a scoped Cache Purge token lets the API clear them on
content changes.

**Retired on 2026-12-11:** Cloudflare Workers `bce-api` / `bce-api-staging`, D1 `bce-content`,
KV `bce-sessions*`, R2 `bce-media` and the Workers AI binding. The code was removed from the repo;
the Cloudflare resources still exist with their data until they are deleted. Nothing at runtime
references them.

Other environments: local dev (`vite` on 8443 + `server` on 8790, local `server/data`). It is not a
managed environment. The legacy `bce-construction` / `bce-construction-staging` Pages projects were
deleted on 2026-12-14; `bce-maintenance` is the only Pages project left.

## 2. Environment matrix (runtime)

| Behaviour | Production | Staging |
| --- | --- | --- |
| Site deploy | `npm run deploy` → `wrangler deploy --config wrangler.jsonc` | `npm run deploy:staging` → `--config wrangler.staging.jsonc` |
| CI branch | `main` | `staging` |
| CI job | typecheck + build + publish static assets | same |
| API host | `api.bce-construction.com` | same |
| API `ENVIRONMENT` | `production` | same (single server) |
| API `READ_ONLY` | `false` | same |
| Content mode | published | staged (`?mode=staging`, sent by the staging host) |
| Admin writes | admin host only | admin host only |
| Leads | Turnstile + SQLite rate limit + optional Telegram/Resend alert | same |
| Backend deploy | manual `npm run deploy:netcup` | same |

**Two deploy targets, one backend.** Frontend changes ship from git (CI or the npm scripts); API
and admin-server changes ship with `npm run deploy:netcup` (rsync `server/` + `dist/`, then
`docker-compose up -d --build` and a Caddy reload), because that needs SSH and the server `.env`.

**Safe defaults.** Every wrangler command must pass `--config`; the npm scripts do. Do not run a
bare `wrangler deploy` and do not publish the site with `wrangler pages deploy` — Pages is legacy
and only `bce-maintenance` still uses it.

## 3. Request flow

```
Visitor
  bce-construction.com, www ──Workers assets──▶ static React bundle (dist/)
  staging.bce-construction.com ──Workers assets──▶ static React bundle (dist/)
        │
        └─ fetch https://api.bce-construction.com/api/*      (src/apiBase.ts)
                └─ cloudflared tunnel ──▶ Caddy 127.0.0.1:8080
                        ├─ /api/admin/*  → 404 (hard block)
                        └─ /api/*        → bce-construction-api 127.0.0.1:8790
                                              ├─▶ SQLite content.db
                                              └─▶ uploads/ (media, lead files)

Editor
  admin.bce-construction.com ──Tunnel──▶ Caddy
        ├─ /       static SPA from /opt/apps/bce-construction/dist
        └─ /api/*  reverse_proxy → 8790 (same origin, no CORS)
                     ├─▶ Telegram Login OIDC (oauth.telegram.org, PKCE S256, RS256 JWKS)
                     ├─▶ /etc/telegram-admins.json whitelist (hot-reloaded)
                     └─▶ SQLite: admin_sessions, oauth_states, stage_data/stage_km, audit_log, staging_version++
```

`src/contentStore.ts` renders the bundled TypeScript content first, then fetches
`/api/content/bootstrap` and remounts. The bundled content is the offline fallback, so the site
never blanks if the API is down.

Admin API calls stay relative (`/api/admin/*`) because the console is served same-origin by Caddy.
Local dev (`vite` :8443) proxies `/api` → `127.0.0.1:8790`; run the API with `npm run dev` inside
`server/`.

## 4. Content lifecycle

1. Editor saves in the admin → the document row gets `stage_data` / `stage_km`, `stage_status`, an
   audit entry, and `staging_version` increments. Khmer saves are sanitised by
   `src/admin/kmSanitize.ts` so only language-specific fields are written.
2. `staging.bce-construction.com` requests the bootstrap with `mode=staging`; the API also detects
   the `staging.` hostname. Both read the `stage_*` overlay.
3. Production is untouched and keeps serving published rows.
4. **Publish** (Dashboard) or **Promote** (document) copies stage → published and bumps
   `content_version`; `invalidateBootstrap` also purges the Cloudflare-cached bootstrap/settings
   URLs (best-effort, via `server/src/cache.ts`), so the edge picks up the change immediately.
5. The admin leave-guard confirms with the API that nothing is unsaved before closing an editor.

## 5. Invariants (do not break these)

- **Public frontends are 100% static.** Never add a Worker, Pages Function, service binding or
  origin rule that proxies `/api/*`. The browser calls `api.bce-construction.com` directly.
- **`api.bce-construction.com` hard-blocks `/api/admin/*`** with a Caddy `404`, and the server keeps
  its admin-host guard (`404` on non-admin hosts in production). The two must agree.
- **Admin auth fails closed in production:** Telegram Login OIDC (`oauth.telegram.org`, PKCE S256,
  RS256 ID token verified against JWKS), shared global + per-project whitelist
  (`/opt/apps/shared/telegram-admins.json` mounted read-only at `/etc/telegram-admins.json`, cached
  by mtimeMs), 30-day session cookie stored as a SHA-256 hash in `admin_sessions` and bound to the
  first `CF-Connecting-IP` (IPv4 or IPv6 /64). The whitelist is re-checked on every request; an
  empty allowlist returns `503 auth_not_configured`; an IP change returns `401 ip_changed` and the
  UI signs out. Cloudflare Access is not in the admin path.
- **Three admin roles:** **Super admin** (`owner` internally; shared-whitelist entries included)
  controls everything and is the only role that can open **Admin Users** to add/edit/remove users
  and roles. **Admin** edits content and uses the console but is denied every `/api/admin/users*`
  route. **Viewer** is read-only content access only (`GET /api/admin/content*`); all writes and
  every other admin area are refused by the server and hidden in the UI. The API returns the
  role's permission list from `/api/admin/me`; legacy `editor` rows migrate to `admin` on startup.
  Role checks run live on every request and deleting/disabling a user revokes their session.
- **One host, one origin.** `api.` and `admin.` point at the tunnel; `bce-construction.com`, `www`
  and `staging` stay bound to their own Workers assets.
- **Always pass `--config`:** `wrangler.jsonc` = production, `wrangler.staging.jsonc` = staging.
- **`server/data/` is runtime state** (SQLite DB, WAL, uploads, backups). Never commit it; restore
  from a `VACUUM INTO` snapshot.
- **Staging shares the production database.** Only `stage_*` columns change from the admin; a
  schema change needs a backup, a rebuilt server and a migration note.
- **Backend secrets live in `/opt/apps/bce-construction/server/.env`.** Only names are documented
  here; `npm run deploy:netcup` excludes `.env` from rsync.
- **Public content renders from the bundled fallback** if the API fails, in both languages:
  `src/km` is the bundled Khmer overlay and `src/contentStore.ts` merges it lazily only in Khmer mode.
- **Khmer overlays contain language-specific fields only.** `slug`/`id` is a lookup key and is
  stripped before merging; admin saves are sanitised so paths, hrefs, colours, categories and counts
  always come from the English document. Run `npm run km:prune` after changing a content schema.
- **Media stays on local disk.** `sharp` converts images to WebP (≤2200 px, q82), `ffmpeg` makes a
  fast-start H.264 MP4 (≤1920 px) plus a WebP poster, and `/api/media/<key>` answers Range requests
  with `206`.

## 6. Decisions

| ID | Decision | Why | Revisit when |
| --- | --- | --- | --- |
| 2026-12-18 | Admin authentication moved from Cloudflare Access to Telegram Login OIDC (`oauth.telegram.org`, Authorization Code + PKCE S256, RS256 ID token verified against `/.well-known/jwks.json`) backed by the shared `/opt/apps/shared/telegram-admins.json` whitelist mounted read-only at `/etc/telegram-admins.json` (cached by mtimeMs, env overrides, fail-closed `503 auth_not_configured`). Sessions are 30-day SHA-256 token hashes in `admin_sessions` bound to `CF-Connecting-IP`, with live whitelist re-checks and a `reply_to` email guard for Resend replies. `ACCESS_TEAM_DOMAIN` / `ACCESS_AUD` / `ADMIN_EMAILS` retired | `server/src/auth.ts`, `server/src/db.ts`, `server/src/index.ts`, `server/src/types.ts`, `server/src/routes/admin.ts`, `server/src/routes/public.ts`, `server/docker-compose.yml`, `server/.env.example`, `src/admin/AdminApp.tsx`, `src/admin/adminApi.ts`, `docs/NETCUP-DEPLOY.md`, `AGENTS.md` | typecheck + server typecheck + build clean; live endpoint and sign-in checks recorded in the rollout log |
| 2026-12-14 | Fleet figures reconciled to one inventory: 8 categories summing 88 (lifts 7). `/coverage` shows an 8-photo slider beside the full list, each row now carrying its own photo (admin field). The homepage map card lists all 8 groups; `/fleet` gallery order matches; a lift close-up replaces the wide site shot. Removed the dead “Workers AI assist” toggle and deleted the legacy `bce-construction` / `bce-construction-staging` Pages projects | `src/quality.ts`, `src/Coverage.tsx`, `src/CoveragePage.tsx`, `src/coverage-map.css`, `src/admin/SettingsManager.tsx`, `src/admin/adminSchemas.ts`, `src/FleetPage.tsx`, `public/Image/bce/site/fleet-lift-close.jpg`, `docs/*`, `AGENTS.md` | typecheck + build clean; staging EN/KM: 8 slider images, 8 list rows, 88 everywhere; desktop 1440 px QA of `/coverage` and `/fleet`; CI green |
| 2026-12-14 | Deleted the retired Cloudflare resources: Workers `bce-api` / `bce-api-staging`, D1 `bce-content`, KV `bce-sessions` / `bce-sessions-staging`, R2 `bce-media` and the unused “BCE Operations API” Access app. Media was verified identical on the VPS (19 files) and an off-box copy was kept before the bucket was removed; the zone has no Worker routes and `api.`/`admin.` stay on the tunnel CNAME | Cloudflare account, `docs/ARCHITECTURE.md` | API health ok, admin still 302 to Access, staging 200, `/api/media/...` 200 from local disk, production still behind maintenance |
| 2026-12-14 | Retired the Request-a-Quote page into Contact: `/quote` and `/?quote` rewrite to `/contact` (keeping `?service=`), the header CTA is now “Contact us”, every quote button, footer link and closing band points at the form, and Contact gains a required **Business service** dropdown that is stored on the lead and included in alerts. Also fixed the admin content-type allowlist (`homepage`, `about`, `quality`, `partners` had been dropped in the Worker port) and applied the 12 Dec client copy updates + six-slide hero | `src/ContactPage.tsx`, `src/SiteHeader.tsx`, `src/routes.ts`, `src/main.tsx`, `src/company.ts`, `src/homepage.ts`, `src/quality.ts`, `src/seo.ts`, `scripts/export-content.mjs`, `server/src/types.ts`, `server/src/routes/media.ts`, `src/admin/*`, `docs/*` | site typecheck + build clean, server `tsc --noEmit` clean; staging and production bundles deployed; `/contact?service=piling` preselects Foundation Piling; `/quote?service=piling` lands on `/contact?service=piling`; live API stores `service` on the lead; admin content screens return 200 for homepage/about/quality/partners |
| ADR-001 | ~~Two Pages projects for prod and staging~~ **Superseded by ADR-007** | Pages custom domains always served a project's production deployment | — |
| ADR-002 | ~~Shared D1, staging read-only~~ **Superseded by ADR-008** | Pending edits needed a preview without a second database | — |
| ADR-003 | ~~Inverted Wrangler config (default = staging)~~ **Superseded by ADR-007** | Made the dangerous command the deliberate one | — |
| ADR-004 | ~~D1 migrations only from `main`~~ **Superseded by ADR-006** | Staging shared production's schema | — |
| ADR-005 | Staging site is public, writes blocked | Preview needs no Access app; writes are the real risk | Stakeholders need a private preview → add an Access app on the staging host |
| ADR-006 | API + admin on one Netcup VPS behind `cloudflared` → Caddy, SQLite + local media | Removes Worker/Pages Function requests, D1/KV/R2 limits and cold starts; all state and media in one restorable per-project directory | The VPS is down for long periods, or traffic outgrows one node → add a replica and serve `/api/media` from a CDN |
| ADR-007 | Static site on Cloudflare Workers assets (Pages retired) | Same edge, one `wrangler deploy --config`, no Functions, custom domains stay on the zone | Cloudflare changes assets-only hosting, or the admin needs edge rendering |
| ADR-008 | One backend serves production and staging content (`mode=staging`) | One schema, one backup, one tunnel; staging previews staged rows without a second writeable database | Staging needs destructive schema tests → separate database and server |
| ADR-009 | API/admin deploys are manual (`deploy:netcup`) | Needs SSH and the server `.env`; CI should not hold a root key | CI gets a dedicated deploy user with sealed secrets |
| ADR-010 | Edge cache policy: hashed `/assets/*` + `/fonts/*` 1-year immutable; versioned `/video/*` immutable; `/Image/*` + `/docs/*` 1-day browser / 1-year edge with `stale-while-revalidate`; HTML no-cache. A Cloudflare Cache Rule edge-caches `/api/content/bootstrap` and `/api/settings` (honoring origin TTLs), and the server purges those URLs on every content invalidation via `CF_ZONE_ID` + `CF_PURGE_TOKEN` (`server/src/cache.ts`). Public content CORS is `*` with no `Vary: Origin`; ETag comparison accepts Cloudflare's weakened `W/` form. No extra Worker is added | Static assets are served by Workers assets and the browser calls the API directly; unversioned media must refresh in a day while still living long at the edge, and CMS publishes must not wait out the 120 s edge TTL | Images get content-hashed filenames at build time, or the site moves off Workers assets |

## 7. Command cheat-sheet

```bash
# Site (static assets)
npm run dev                      # vite site on :8443 (proxies /api → :8790)
npm run build                    # dist/
npm run typecheck                # site tsc
npm run deploy                   # export + build + wrangler deploy --config wrangler.jsonc
npm run deploy:staging           # export + build + wrangler deploy --config wrangler.staging.jsonc

# API + admin server (Netcup)
npm run typecheck:server         # tsc in server/
npm run deploy:netcup            # export + build + rsync server/ and dist/ + rebuild container
cd server && npm run dev          # API on :8790 with local ./data (writes enabled)
cd server && npm run backup       # VACUUM INTO data/backups, prune > 30 days
docker compose -f server/docker-compose.yml up -d --build   # on the VPS

# Inspect (read-only)
curl -s https://api.bce-construction.com/api/health
ssh root@159.195.95.119 'docker ps; tail -20 /var/log/caddy/*.log'
npx wrangler deployments list --config wrangler.jsonc
npx wrangler deployments list --config wrangler.staging.jsonc

# Maintenance mode (public site only; admin and api stay up)
npm run maintenance:status       # is the redirect live? check site, page and admin
npm run maintenance:on           # 302 bce-construction.com + www → status.bce-construction.com
npm run maintenance:off          # remove the redirect and serve the real site again
npm run maintenance:deploy       # publish maintenance/ to the bce-maintenance Pages project

# Content
npm run content:export           # seed/content.json + public/content-seed.json + sitemap
npm run km:prune                 # keep Khmer overlays language-only
```

### Maintenance mode

The public site can be put behind a branded maintenance page without touching the site
deployment. `npm run maintenance:on` writes one rule into the zone's dynamic-redirect ruleset
(`http_request_dynamic_redirect`, `scripts/maintenance.mjs`): document requests on
`bce-construction.com` and `www.bce-construction.com` answer **302** to
`https://status.bce-construction.com`, while `admin.bce-construction.com` (Telegram OIDC),
`api.bce-construction.com` and every other host are untouched. `off` clears the rule; the Workers
assets deployment is never replaced, so turning it off restores the exact build that was live.

The maintenance page is its own static Pages project, `bce-maintenance` (repo folder
`maintenance/`, self-contained fonts + logo, `noindex`, `no-store`, auto-refresh every 2 minutes).
Edit `maintenance/index.html`, run `npm run maintenance:deploy`, and the redirect picks the new page
up on the next request. The custom domain `status.bce-construction.com` is a CNAME to
`bce-maintenance.pages.dev` (proxied). This is the only Pages project still in use.

## 8. Verification recipe

```bash
# 1. API up, right environment and runtime
curl -s https://api.bce-construction.com/api/health
# → {"ok":true,"environment":"production","runtime":"node-sqlite",...}

# 2. Admin API is blocked on the public API host (expect 404)
curl -s -o /dev/null -w '%{http_code}\n' https://api.bce-construction.com/api/admin/me

# 3. Admin API requires a Telegram OIDC session (expect 401) and start redirects to oauth.telegram.org
curl -s -o /dev/null -w '%{http_code}\n' https://admin.bce-construction.com/api/admin/me
curl -s -o /dev/null -w '%{http_code} %{redirect_url}\n' https://admin.bce-construction.com/api/admin/auth/telegram/start

# 4. Content modes differ (x-content-mode or the document bodies)
curl -s 'https://api.bce-construction.com/api/content/bootstrap?mode=staging&ts=1' | head -c 120
curl -s 'https://api.bce-construction.com/api/content/bootstrap?ts=1' | head -c 120

# 5. Sites are static assets, not Pages Functions
curl -s https://bce-construction.com/ | grep -o '/assets/index-[^"]*\.js' | head -1
curl -s https://staging.bce-construction.com/ | grep -o '/assets/index-[^"]*\.js' | head -1

# 6. VPS container and backups
ssh root@159.195.95.119 'docker ps --format "{{.Names}} {{.Status}}"; ls -lh /opt/apps/bce-construction/server/data/backups | tail -2'
```

## 9. Known gaps

- The retired Cloudflare resources (Workers `bce-api` / `bce-api-staging`, D1 `bce-content`, KV
  `bce-sessions*`, R2 `bce-media`, the “BCE Operations API” Access app) were deleted on 2026-12-14,
  and the admin `admin.bce-construction.com` Access app was retired in the 2026-12-18 Telegram OIDC
  cutover. Only the assets Workers, `bce-maintenance` and unrelated projects remain.
- Admin AI translation returns `503 ai_not_configured`; the button is visible but inert.
- There is no separate staging backend: staged previews and production share one SQLite file.
- The VPS is a single node (API + admin SPA); the static site plus `/api/content/bootstrap` and
  `/api/settings` are edge-cached, while the rest of `/api/*` is dynamic.
- `server/seed/content.json` is a generated copy of `seed/content.json`; `deploy:netcup` refreshes it,
  so expect it to change after a deploy that includes content edits.
- Backups sit on the same disk as the database; copy them off-box for disaster recovery.

## 10. Updating this file

When architecture changes, in the same commit:

1. Update [Snapshot](#1-snapshot) / [Environment matrix](#2-environment-matrix-runtime) values.
2. Add or revise an [ADR](#6-decisions) if a real trade-off was made.
3. Append a row to the changelog below (newest first).
4. Re-run [Verification](#8-verification-recipe) and bump **Last verified**.
5. Keep `docs/NETCUP-DEPLOY.md` (VPS runbook), `docs/CLOUDFLARE.md` (legacy reference) and `AGENTS.md` (agent rules) consistent.
6. Never paste secret values; use variable names only.

## 11. Changelog

| Date | Change | Files | Verified |
| --- | --- | --- | --- |
| 2026-12-18 | Admin roles tightened to three: **Super admin** (`owner`, everything + Admin Users), **Admin** (edits content and uses the console, no user/role management), **Viewer** (read-only content only — no writes or other sections). `/api/admin/me` now returns per-role permissions, server guards enforce viewer content-only and super-admin-only user management, UI hides/falls back forbidden routes and renders content read-only for viewers, legacy `editor` rows migrate to `admin` | `server/src/types.ts`, `server/src/db.ts`, `server/src/auth.ts`, `server/src/routes/public.ts`, `server/src/routes/admin.ts`, `server/src/index.ts`, `src/admin/adminApi.ts`, `src/admin/AdminApp.tsx`, `src/admin/ContentManager.tsx`, `src/admin/FieldEditor.tsx`, `src/admin/ui.tsx`, `src/admin/AdminUsersManager.tsx`, `AGENTS.md`, `docs/NETCUP-DEPLOY.md`, `docs/ARCHITECTURE.md` | typecheck + server typecheck + build clean; role probes (viewer content GET allowed, viewer other areas/writes 403, admin users 403, super admin users 200) |
| 2026-12-16 | Reverted the blurred-backdrop "full-photo framing" pass (`fit-bg`/`fit-fg` contain layers) — photos again fill their frames edge to edge with `object-fit: cover` (no pillarboxed image with blurred left/right bars) across home hero slides, inner page heroes, sliders, cards, galleries, project/blog/about/fleet/business pages | `src/index.css`, `src/HeroSlides.tsx`, `src/ServiceBlocks.tsx`, `src/App.tsx`, `src/BusinessDetailPage.tsx`, `src/FleetPage.tsx`, `src/StickyValues.tsx`, `src/AboutValues.tsx`, `src/AboutPage.tsx`, `src/AboutZoom.tsx`, `src/BlogPage.tsx`, `src/ProjectsPage.tsx`, `src/ProjectPage.tsx`, `docs/ARCHITECTURE.md` | typecheck + build clean |
| 2026-12-15 | Removed remaining Corporate Profile page scans and old lab photos from the UI: Quality cover → new BCE lab photo, materials/engineering slider fallbacks no longer use `cert_mix_design.webp` / `project_page_17.webp`, HSE five-item imagery replaced (old uploads included non-BCE stock) with real BCE site photos, About 2023 milestone + Quality tile and both lab blog covers → new BCE lab photos; deleted 26 obsolete profile/lab assets; bundle TS, Khmer `alt` overlays, live DB (`quality`, `about`, `posts` docs; backup `bce-2026-12-15T08-24-49.db`) and seed snapshot updated, edge cache purged | `src/quality.ts`, `src/QualityPage.tsx`, `src/about.ts`, `src/blogData.ts`, `src/km/{quality,about,posts}.json`, `public/Image/bce/*` (deleted profile scans + old lab photos), `seed/*`, `public/content-seed.json` | live bootstrap v50 has zero references to old profile/lab assets; `/quality`, `/about`, `/blog` loaded images contain only real BCE photos/new lab photos; staging QA: new lab cover, HSE road-crew photo, engineering rebar photo render cleanly; production still 302 maintenance |
| 2026-12-15 | Hero video v3 adds the 2 s province drone shot (Battambang roundabout) at the start of the muted 30 s montage (`hero_highlight-2026-12-15-v3.mp4` + poster v3), same 16 operation shots re-trimmed to keep 30.00 s. Replaced site imagery from `Downloads/BCE/New pictures/` (12 high-res HEIC photos, converted to WebP ≤2200 px q82, versioned filenames): hero slides 2–3, piling business hero + pressed-pile solution, rental piling solution, ready-mix/piling business cards, about 2015 milestone, lab slider (3 new BCE lab photos), fleet rows/gallery (batching, pump, piling) and Businesses/BusinessesPage lab images; Khmer `alt` overlays updated; live DB documents patched (backup `bce-2026-12-15T08-03-49.db`, `08-07-36.db`) and edge cache purged | `public/video/hero_highlight-2026-12-15-v3.mp4`, `public/video/hero_highlight-poster-2026-12-15-v3.webp`, `public/Image/bce/site/*-2026.webp`, `src/homepage.ts`, `src/company.ts`, `src/businessDetails.ts`, `src/about.ts`, `src/quality.ts`, `src/QualityPage.tsx`, `src/FleetPage.tsx`, `src/CoveragePage.tsx`, `src/BusinessesPage.tsx`, `src/AboutZoom.tsx`, `src/RecruitmentPage.tsx`, `src/km/{homepage,businesses,quality,about}.json`, `seed/*`, `public/content-seed.json`, `.ai/HANDOFF.md` | live bootstrap v48 returns the v3 video/poster and new image paths; all new WebP assets 200 on staging; staging browser QA: hero opens on the province drone shot and plays muted (7.8 MB, 0 audio tracks), piling hero, quality lab slider (3 slides), fleet gallery (new batching/pump/piling tiles) and businesses hub render cleanly; production still 302 maintenance |
| 2026-12-15 | Edge caching + CMS purge: `public/_headers` sets 1y immutable for hashed `/assets` and `/fonts` plus versioned `/video/*`, and 1-day browser / 1y edge (+ `stale-while-revalidate`) for `/Image/*` and `/docs/*`; corporate profile moved to `/docs/` with 301 redirects from `/assets/`; hero video replaced with a 30 s muted business montage (`hero_highlight-2026-12-15-v2.mp4`, poster `…-v2.webp`) cut from `IMG_8028.MOV` with a 4K→720p crop removing the corner logo and captions; Cloudflare Cache Rule caches `/api/content/bootstrap` and `/api/settings` with origin TTLs; server purges those URLs on `invalidateBootstrap` (`server/src/cache.ts`, env `CF_ZONE_ID`, `CF_PURGE_TOKEN`, `API_ORIGIN`); public endpoints emit `Access-Control-Allow-Origin: *` with no `Vary: Origin`; weak-ETag 304 fixed; client bootstrap uses ETag revalidation (`cache: "no-cache"`, no `ts` busting) | `public/_headers`, `public/_redirects`, `public/video/*`, `public/docs/BCE_Corporate_Profile_2026_web.pdf`, `src/contentStore.ts`, `src/homepage.ts`, `src/about.ts`, `src/quality.ts`, `src/PartnersPage.tsx`, `src/resourcesData.ts`, `server/src/cache.ts`, `server/src/content.ts`, `server/src/index.ts`, `server/src/routes/public.ts`, `server/src/types.ts`, `docs/ARCHITECTURE.md`, `docs/NETCUP-DEPLOY.md`, `AGENTS.md`, `seed/*`, `public/content-seed.json` | edge Cache Rule live: bootstrap/settings MISS→HIT with `access-control-allow-origin: *`; conditional `If-None-Match: W/"…"` returns 304; real `createCachePurger` run clears all three endpoints to MISS then HIT; `/Image/*`, `/video/*`, `/docs/*`, hashed JS headers verified on staging; staging browser QA shows the new 30 s video playing (`paused:false`, 7.6 MB, 0 audio tracks), poster and bootstrap 200; production still 302 maintenance |
| 2026-12-11 | API and admin moved off Cloudflare Workers/D1/R2 to one Netcup VPS (Hono + Node 22 + SQLite + local media) behind a `cloudflared` tunnel and Caddy; the public site is now Workers static assets and calls `https://api.bce-construction.com` directly. The Worker API, `wrangler.toml`, D1 migrations, `seed/seed.sql` and the KV/R2/AI bindings are retired from the repo; CI publishes static assets only; API/admin ship with `deploy:netcup`. Added the Archived tab, API-origin resolver, VPS deploy script and `docs/NETCUP-DEPLOY.md` | `server/*`, `scripts/deploy-netcup.sh`, `scripts/default-settings.ts`, `scripts/export-content.mjs`, `src/apiBase.ts`, `src/contentStore.ts`, `src/leads.ts`, `src/admin/ArchivedManager.tsx`, `src/admin/AdminApp.tsx`, `src/admin/adminApi.ts`, `src/*.tsx` media helpers, `wrangler.jsonc`, `wrangler.staging.jsonc`, `.github/workflows/deploy.yml`, `package.json`, `.gitignore`, `docs/*` | site `npm run typecheck` + `npm run build` clean; server `tsc --noEmit` clean; `api.bce-construction.com/api/health` → `node-sqlite`, production; `/api/admin/me` → 404 on the API host; `admin.` → 302 to Access with 720 h + binding cookie; container healthy and daily backup present; staging build matches the live bundle hash |
| 2026-11-23 | 404 pages: the React fallback (invalid detail slugs) and the static Pages `404.html` now use the maintenance page's layout — BCE lockup, spinning gear mark, orange Error 404 kicker, uppercase title — while keeping every escape route (Home, Projects, Our businesses, Quality & HSE, Resources, Contact us). Both are noindex; the React copy follows the active language | `src/NotFoundPage.tsx`, `src/notfound.css`, `src/main.tsx`, `public/404.html`, `src/i18n.ts`, `docs/ARCHITECTURE.md` | `npm run typecheck` + `npm run build` clean; `/nope` and `/404.html` at 1440 × 900 and 390 × 844 render the lockup, gear and all six CTAs with no horizontal overflow; robots = noindex on both; `/nope?lang=km` shows the Khmer kicker/title/CTAs |
| 2026-11-23 | Clients & partners page: `/partners` carries the full register from the Corporate Profile 2026 — 67 entries (16 government, 36 contractors/clients, 15 suppliers; the profile itself skips number 17) — with the profile PDF download. The page uses the existing system only: `ParallaxHero` cover, `LabelCopy` introduction, the Projects/Resources `FilterBar` (one Group facet, multi-select, URL-synced), the homepage's `glance` layout — each group's orange all-caps section tag and sticky title on the left, its logo grid on the right — and the shared quote band and footer. The filter shows only its tags, not a total result count. `filter.css` now keeps a single-facet panel on screen on phones. The list is a new singleton `partners` content type so the homepage “Trusted partners & clients” grid now renders its 17 featured entries from the same document (fourteen have approved artwork under `public/assets/partners/`; the rest stay wordmarks), with a link and count to the register. Khmer copy and ministry names ship in `src/km/partners.json`. The profile's “Cemicals” typo is corrected to “Chemicals”. The intro hairline (`qx-intro`) is removed from the shared page pattern, so Partners, Quality, Coverage and Fleet no longer draw a separate line under the introduction. Production remains behind maintenance mode | `src/partners.ts`, `src/PartnersPage.tsx`, `src/Glance.tsx`, `src/homepage.ts`, `src/routes.ts`, `src/main.tsx`, `src/seo.ts`, `src/i18n.ts`, `src/index.css`, `src/filter.css`, `src/FilterBar.tsx`, `src/contentStore.ts`, `src/admin/adminSchemas.ts`, `src/admin/ContentPreview.tsx`, `src/km/partners.json`, `src/km/index.ts`, `scripts/content-entry.ts`, `scripts/export-content.mjs`, `worker/src/types.ts`, `public/assets/partners/*`, `public/_redirects`, `seed/*`, `public/content-seed.json`, `public/sitemap.xml` | `npm run typecheck` + `npm run build` clean; `/partners` renders the cover, introduction, Group filter and 3 group sections in the homepage's two-column layout (each section's sticky title left / logos right at ≥1024, stacked below), with 67 name cells and 14 logos and 0 broken images; at 1440 the sticky title changes Government → Contractors, partners & corporate clients → Key suppliers as each section scrolls, in EN and KM, each preceded by its orange all-caps section tag; the total “67 partners” line is removed while the per-section count stays; the facet filters to 16 government / 36 clients / 15 suppliers (multi-select gives 52), writes `?group=` to the URL and clears back to 67; the single-facet panel fits a 390 px screen; homepage shows 17 featured entries, the register link and “67 organisations & individuals”; EN and KM checked at 1000 px and 390 px; `seed/content.json` carries the `partners:home` document (67 entries, 14 logos, 17 featured) and `public/sitemap.xml` includes `/partners` |
| 2026-11-22 | Production release of the search metadata pass, then maintenance lifted: homepage title kept (`BCE — Battambang Construction and Engineering Co., Ltd.`) and `BCE., Ltd.` declared as the site name through a `WebSite` schema node plus `og:site_name`; inner pages got unique place-led titles (≤60 chars), place/proof descriptions, self-referential `?lang=km` canonicals, and the `GeneralContractor` graph gained `geo`, `areaServed` (15), `hasOfferCatalog` (5 services), slogan and languages. `maintenance:off` now writes an empty ruleset instead of DELETE (the global key gets 10405). Deployed to Pages from a `main` worktree carrying only these commits; the coverage redesign stays on staging | `src/seo.ts`, `src/i18n.ts`, `src/siteSettings.ts`, `.figma/make/site.json`, `src/*Page.tsx`, `src/main.tsx`, `scripts/maintenance.mjs`, `docs/ARCHITECTURE.md` | Deployment `301365af` live; `/`, `/contact`, `/coverage` → 200 after the redirect rule was cleared; home title unchanged, `og:site_name` and `WebSite.name` = `BCE., Ltd.`; `/contact` → “Contact BCE — Construction Company in Battambang”, `/contact?lang=km` canonical stays `?lang=km` with the Khmer title; admin still 302 to Access; `/api/health` 200; staging 200 |
| 2026-11-22 | Production maintenance mode: the public site is gated by one dynamic-redirect rule while `admin` and `/api/*` stay up. The page is a standalone Pages project (`bce-maintenance`) at `status.bce-construction.com`, self-contained (fonts, logo, `noindex`, `no-store`, 2-minute refresh), and the toggle is `scripts/maintenance.mjs` (`npm run maintenance:on/off/status`). The production Pages deployment is never replaced, so `off` restores the exact live build | `maintenance/index.html`, `maintenance/_headers`, `maintenance/robots.txt`, `maintenance/fonts/*`, `maintenance/assets/*`, `scripts/maintenance.mjs`, `package.json`, `docs/ARCHITECTURE.md`, `AGENTS.md` | `status.bce-construction.com` 200 with `x-robots-tag: noindex` and `cache-control: no-store`; rule live: `bce-construction.com/`, `/projects`, `/coverage` and www → 302 to the maintenance page; `/api/health` → 200; `admin.bce-construction.com/` → 302 to Cloudflare Access (unchanged); page checked at 1440 × 900 and 390 × 844 |
| 2026-11-20 | Full Khmer edition: every seeded document (homepage, About, Quality/HSE, projects, journal, careers, resources, business pages, services) now has a bundled Khmer overlay in `src/km`; the site merges saved D1 Khmer over it (lazily in Khmer mode, ~29 KB gzip) and falls back to it when the API is unavailable; the admin's ខ្មែរ tab is prefilled for existing documents and saves only language-specific fields (`src/admin/kmSanitize.ts`). Translated the Privacy/Terms pages, filled remaining UI strings, translated province `<title>`s, and fixed Khmer display bugs (coverage intro clipping, About statement size, "Why BCE" words collapsing to one glyph). The admin sidebar is now a drawer below 900 px, the dashboard/list/editor no longer overflow at 390 px, and the content table keeps Edit/status visible on phones. `DEV_ADMIN_EMAIL`'s local bypass now also accepts `ENVIRONMENT=development`, because `wrangler dev` rewrites the request host to the configured route | `src/km/*`, `src/km/index.ts`, `src/legalKm.ts`, `src/contentStore.ts`, `src/i18n.ts`, `src/LegalPage.tsx`, `src/admin/ContentManager.tsx`, `src/admin/AdminApp.tsx`, `src/admin/adminSchemas.ts`, `src/admin/kmSanitize.ts`, `src/admin/admin.css`, `src/admin/Dashboard.tsx`, `src/Coverage.tsx`, `src/CoveragePage.tsx`, `src/index.css`, `src/coverage-map.css`, `scripts/content-entry.ts`, `scripts/export-content.mjs`, `scripts/prune-km*`, `package.json`, `seed/*`, `public/content-seed.json`, `AGENTS.md`, `docs/ARCHITECTURE.md` | `npm run typecheck` + `npm run build` clean (km chunk 189 KB / 28.8 KB gzip); all 14 public routes 0 horizontal overflow at 390, 768, 1024 and 1440; English and Khmer both render with no cross-language leakage; admin Khmer prefill checked on all 9 content types; a staged save on a project stores only name/owner/location/period/summary/scope/gallery/highlights/equipment/technical/outcome, with no slug, category, image or count; admin dashboard, list and editor fit 390 px; legal pages render 13 privacy + 10 terms sections in Khmer with no overflow |
| 2026-11-17 | Fixed the About page stalling at the Milestones rail: the rail carried `data-lenis-prevent`, and `lenis/dist/lenis.css` styles that attribute with `overscroll-behavior: contain`, so a wheel (or a touch swipe) over the full-width rail moved neither the rail nor the page and the section was a dead end. The rail now reads the wheel itself through a native `passive: false` listener and splits it by intent — vertical is left to Lenis and the page, horizontal (trackpad swipe, shift+wheel) moves the rail — so the page scrolls through the section on desktop and touch | `src/AboutPage.tsx`, `docs/ARCHITECTURE.md` | `npm run build` clean and no new `tsc` errors in `AboutPage.tsx`; Playwright at 1512 × 1100: staging (old build) stayed at y = 6800 inside `#milestones` and never reached the 15163 px end, while the fixed build moved 500 px over the rail, reached the end with no stall anywhere on the page, moved the rail 300 px on a horizontal wheel and 240 px on shift+wheel with the page stationary; a touch swipe at 390 × 844 moved the page 185 px (staging: 0); with reduced motion (no Lenis) the page still scrolls 400 px over the rail |
| 2026-11-17 | Design-system correction on the new sections: all section labels use the site's own `.ol-label` (mono 14, uppercase, brand orange — never a grey line with a dot), so About's Leadership and Milestones, the Quality HSE block, the homepage evidence bands and the Fleet page match Contact/Quality/Business; the leadership portrait loads eagerly so the open row never shows an empty frame | `src/AboutPage.tsx`, `src/index.css`, `src/QualityPage.tsx`, `src/HomeEvidence.tsx`, `src/FleetPage.tsx`, `docs/ARCHITECTURE.md` | `npm run typecheck` + `npm run build` clean; grep finds no `ab-dot` / grey label rules left; About renders `LEADERSHIP` and `MILESTONES` as brand-orange `.ol-label` (dark section uses `var(--brand)`), the leader row is open with an orange name and a 418 px panel, and the portrait is in the same paint |
| 2026-11-17 | About redesign after dalco.ch/meet-dalco: leadership is now the reference's ruled accordion — the statement on the left, one row per person (name, role, orange open state, +/− toggle) expanding to a 228 px portrait and their text; the milestones sit directly beneath it as the reference's axis rail (cards alternating above and below the axis, grayscale photos, orange dot and year), still draggable with prev/next, progress bar and snap. The old Chairwoman's-message / Our story block (quote, history paragraph and two photos) is removed. Layout follows DALCO; type, labels and colours use BCE's system (mono 12 labels, #FB290E accent, ink #111, dark #191919) | `src/AboutPage.tsx`, `src/index.css`, `src/admin/adminSchemas.ts`, `docs/ARCHITECTURE.md` | `npm run typecheck` + `npm run build` clean; page order is Who we are → Leadership → Milestones → Vision & mission → Explore; the quote and "Our story" text are gone; leader renders orange with an open 228 × 228 portrait and 418 px panel; 8 milestone cards alternate around the axis (first card's bottom sits on the axis, the second starts below it), images `grayscale(1)`, section `rgb(25,25,25)`; rail scroll and progress still work; no console errors beyond the local 502 |
| 2026-11-17 | Recommendation pass: a standalone Equipment & Fleet page (`/fleet`) with the full inventory, four machine profiles and a how-hiring-works list; About now has a Leadership profile (Ms. Loeung Chan, portrait, statement, admin-editable) and an eight-point milestones rail on the ink ground, draggable and snap-aligned, replacing the three-row list; Quality gained "HSE in practice" (six test methods/standards, PPE, inspections); the homepage has a jump bar and shorter pinned tracks (400vh → 320vh, 560vh → 440vh); the site now opens in English and remembers Khmer once chosen | `src/FleetPage.tsx`, `src/AboutPage.tsx`, `src/about.ts`, `src/quality.ts`, `src/QualityPage.tsx`, `src/App.tsx`, `src/HomeEvidence.tsx`, `src/SiteHeader.tsx`, `src/routes.ts`, `src/main.tsx`, `src/seo.ts`, `src/i18n.ts`, `src/index.css`, `src/admin/adminSchemas.ts`, `src/admin/SettingsManager.tsx`, `src/siteSettings.ts`, `src/Footer.tsx`, `src/HeroSlides.tsx`, `public/_redirects`, `scripts/export-content.mjs`, `public/sitemap.xml`, `index.html`, `.figma/make/site.json`, `seed/*` | `npm run typecheck` + `npm run build` clean; `/fleet` renders 8 inventory rows and 4 machine cards; About renders the leader (`Ms. Loeung Chan`, portrait) and 8 milestones 1995–2026, the rail scrolls 32 → 602 px with the progress bar moving; Quality's HSE practice shows 6 methods and 5 PPE items; the homepage jump bar exposes 7 anchors; a first visit now lands in English (`lang="en"`) and `?lang=km` still renders the Khmer labels; no page errors beyond the local 502 |
| 2026-11-17 | P1 pass (part 4): clean URLs. Every page now has a real path (`/about`, `/projects`, `/quality`, `/coverage`, `/quote`, `/careers`, `/resources`, `/contact`, `/privacy`, `/terms`, `/blog`, `/business/<slug>`, `/project/<slug>`); `src/routes.ts` matches paths, rewrites old `/?flag` addresses with `history.replaceState` before render, and normalises any legacy href still stored in the admin content. Pages rewrites the known paths to the app shell in `public/_redirects`, so unknown paths still get `public/404.html`. Sitemap, canonicals, hreflang and OG URLs follow. Cloudflare Web Analytics is wired for the production hosts only (site `bce-construction.com`, beacon guarded by hostname) | `src/routes.ts`, `src/main.tsx`, `src/seo.ts`, `src/QualityPage.tsx`, `src/SiteHeader.tsx`, `src/Footer.tsx`, `src/*` links, `public/_redirects`, `scripts/export-content.mjs`, `public/sitemap.xml`, `index.html` | `npm run typecheck` + `npm run build` clean; `/about`, `/business/piling`, `/project/kampong-thom-bridge-foundations`, `/quality`, `/careers?job=…`, `/blog?post=…` render with their own canonical; `/?about` → `/about`, `/?project=…` → `/project/…`, `/?quote&service=piling` → `/quote?service=piling`; `/capabilities#mix-designs` → `/quality#grades`; an in-app click from `/about` to `/projects` swaps pages in 1.6 s; `/nope` renders the not-found page; 0 console errors |
| 2026-11-17 | Accessibility and delivery polish: a skip-to-content link (first focusable element, jumps to `#root`), the footer's social icons now come from Settings — Facebook and YouTube appear only once their URLs are entered in the admin, so the dead `facebook.com` link is gone — and the hero reel is no longer fetched on Save-Data, 2G/3G or reduced-motion, where the poster is shown and `preload` dropped to `metadata` (the reel is 3.7 MB) | `index.html`, `src/index.css`, `src/Footer.tsx`, `src/HeroSlides.tsx`, `src/siteSettings.ts`, `src/admin/SettingsManager.tsx`, `worker/src/content.ts`, `docs/ARCHITECTURE.md` | `npm run typecheck` + `npm run build` clean; built HTML carries the skip link and `#root` tabindex; the footer social row renders Telegram, phone and email only while both new settings are blank; `<video preload="metadata">` with `poster` fallback; no console errors (local 502 only) |
| 2026-11-17 | P1 pass (part 3): the homepage hero card now features the newest journal post (category, photo, title, link to the article) instead of the profile download, and two evidence bands sit between "Why BCE" and the closing quotation block — a quality-assurance band (own laboratory, the four checks) and an equipment/fleet band (batching plants, mixer trucks, pump trucks, piling rigs) with links to `/?quality#laboratory`, `/?quality#equipment-fleet` and the pre-filled equipment quote. Both bands read `src/quality.ts`, so the numbers cannot drift from the Quality page | `src/App.tsx`, `src/HomeEvidence.tsx`, `src/i18n.ts`, `docs/ARCHITECTURE.md` | `npm run typecheck` + `npm run build` clean; EN hero card shows "CONCRETE TECHNOLOGY · High-Strength Mix Design…" linking to `/?blog&post=aci-211-high-strength-mix-designs`; quality band renders 4 checks, fleet band renders 04/41/08/07 with the plant capacity as a note; KM headings resolve (`ត្រួតពិនិត្យគ្រប់ដំណាក់កាល`, `គ្រឿងចក្រ និងកងយានយន្ត`); no page console errors beyond the local 502 |
| 2026-11-17 | P1 pass (part 2): the quote form accepts drawings and BOQs and each vacancy has an in-page application with a CV, both sent as multipart to `POST /api/leads` and stored under `leads/YYYY/MM/` in R2; only the Access-protected `GET /api/admin/leads/file/<key>` can read them, and the lead modal lists downloads. Limits are 4 files, 8 MB each, 16 MB total (PDF, JPG/PNG/WebP, DWG/DXF, XLS/XLSX, DOC/DOCX). Careers applications can also send a courtesy reply through Resend when it is configured | `worker/src/routes/public.ts`, `worker/src/routes/media.ts`, `worker/src/index.ts`, `worker/src/types.ts`, `src/leads.ts`, `src/QuotePage.tsx`, `src/ApplyForm.tsx`, `src/RecruitmentPage.tsx`, `src/admin/LeadsManager.tsx`, `src/index.css`, `src/i18n.ts`, `docs/CLOUDFLARE.md` | `npm run typecheck` + `npm run build` clean; local Worker end-to-end: multipart lead with a PDF → 201 with the attachment, payload holds the R2 key, admin download → 200 with `cache-control: private, no-store` and identical bytes; `/api/admin/leads/file/../../etc/passwd` → 400; 9 MB file → 413 `file_too_large`; `.exe` → 415 `unsupported_file_type`; unauthenticated download → 401; `/?quote` renders the file field and `/?recruitment&job=sales-quotations-engineer` renders the application form, 0 console errors |
| 2026-11-17 | P1 pass (part 1): every route now sets its own title, description, canonical, Open Graph/Twitter tags and EN/KM `hreflang`, plus one `GeneralContractor` JSON-LD block; a static `404.html` replaces the homepage fallback for unknown paths; `/?projects` gained category filters with counts; Contact labels the hotlines "Sales & Quotations" and routes job seekers to Careers; lead alerts now go to Telegram **or** Resend email with a `notifications` field in `/api/health`; the "14 provinces" claim is replaced by "13 provinces + Phnom Penh" in the site metadata and defaults | `src/seo.ts`, `src/usePageSetup.ts`, `src/main.tsx`, `src/ProjectPage.tsx`, `src/RecruitmentPage.tsx`, `src/ProjectsPage.tsx`, `src/ContactPage.tsx`, `src/index.css`, `src/i18n.ts`, `src/siteSettings.ts`, `worker/src/routes/public.ts`, `worker/src/types.ts`, `worker/src/content.ts`, `public/404.html`, `.figma/make/site.json`, `docs/CLOUDFLARE.md` | `npm run typecheck` + `npm run build` clean; browser pass over 15 routes showed a unique title, canonical and description on each and one JSON-LD block; `/?projects` filters 6 → 2 for Piling; `/?contact` shows the Sales & Quotations label and the Careers link in EN and KM; `/404.html` renders with six working links and `noindex`; production still reports `services.notifications: none` until the Telegram or Resend secrets are set |
| 2026-11-17 | Promoted `staging` to production (36 commits, P0 included) and re-seeded live D1 so stored documents match the deployed bundle: singleton pages now keep the admin's canonical slug `home` (`about:home`, `quality:home`) instead of the seed's `about:about` / `quality:quality`, which had been creating a duplicate document per type; deleted the retired `capabilities:home` row after taking a backup | `scripts/content-entry.ts`, `src/admin/adminSchemas.ts`, `seed/content.json`, `seed/seed.sql`, `public/content-seed.json`, `docs/ARCHITECTURE.md` | Pages deployments `84057d1` (promotion) and `576fb30` (slug alignment, now `index-DusRzar0.js`), Worker `8c03796f`, both healthy; production serves the same bundle as staging, `/?privacy` and `/?terms` render, profile PDF 200 (8.8 MB) and the old path 301s; D1 documents = 41 rows over 9 types, bootstrap v31 includes `about`, `homepage` and `quality`; browser pass over 8 KM + 7 EN pages (home, resources, projects, blog, quality, about, coverage, recruitment, privacy, terms) reported 0 console errors and 0 broken images; resources show the 8.4 MB profile plus request cards, projects/blog show the sample label, recruitment lists the one open Sales & Quotations Engineer role |
| 2026-11-17 | Replaced the full-bleed photo quote band above the footer with Olympic's `fullwidth-copy` treatment: an off-white band, mono kicker, one centred statement whose words fade in with scroll, and **Contact us** + **Request a quotation** actions. The old background photo is no longer rendered; the quote remains editable in the admin console | `src/QuoteCta.tsx`, `src/index.css`, `src/homepage.ts`, `src/admin/adminSchemas.ts`, `src/admin/ContentPreview.tsx`, `src/i18n.ts` | `tsc` + `npm run build` clean; EN statement 47 words, KM statement 15 chunks; `--p` moves 0 → 1 and word opacity .16 → 1; buttons resolve to `/?contact` and `/?quote&service=piling` on a business page; no console errors (dev API 502 only) |
| 2026-11-17 | Added the Coverage detail page (`/?coverage`), the homepage map's information as a page of its own: cover, key figures (14 locations, 30+ years, 128 projects, 53 machines), an explorable province map with chips and a live detail card, the four zones, a 14-province register, the 11 mobilisation-ready provinces and the fleet. It reads the homepage map's shared data (`src/Coverage.tsx`) so the two cannot disagree, and is linked from the header (More, About, Quality), footer, sitemap and the Quality engineering button. Quality's Equipment & fleet photo now sits left (`reverse`). Fixed the inner-page loader gate so `?coverage` skips the homepage intro | `src/CoveragePage.tsx`, `src/Coverage.tsx`, `src/homepage.ts`, `src/main.tsx`, `src/SiteHeader.tsx`, `src/QualityPage.tsx`, `src/admin/adminSchemas.ts`, `src/i18n.ts`, `src/index.css`, `index.html`, `scripts/export-content.mjs`, `seed/*`, `public/sitemap.xml`, `AGENTS.md` | `npm run typecheck` + `npm run build` clean; `/?coverage` renders 14 pins / 25 provinces / 4 zones / 14 register cards / 11 ready provinces; province selection updates the card; EN and KM labels render; no page console errors |
| 2026-11-17 | P0 credibility pass: replaced the 3.6 KB placeholder company-profile PDF with an 8.4 MB web edition (old path 301s), added Privacy policy and Terms of use pages with footer links and form consent, labelled sample portfolio and journal records, replaced the journal's reference-site covers with BCE photography and removed unverified claims, removed placeholder partner logos and invented per-province equipment/counts, closed vacancies past their deadline (with one example Sales & Quotations Engineer role left open to 31 December 2026), and turned resource cards without a file into "request this document" | `src/LegalPage.tsx`, `src/contentFlags.ts`, `src/resourcesData.ts`, `src/ResourcesPage.tsx`, `src/homepage.ts`, `src/projects.ts`, `src/blogData.ts`, `src/BlogPage.tsx`, `src/ProjectPage.tsx`, `src/ProjectsPage.tsx`, `src/RecruitmentPage.tsx`, `src/Coverage.tsx`, `src/CoveragePage.tsx`, `src/quality.ts`, `src/Footer.tsx`, `src/contentStore.ts`, `src/main.tsx`, `src/index.css`, `src/i18n.ts`, `public/assets/BCE_Corporate_Profile_2026_web.pdf`, `public/_redirects`, `scripts/export-content.mjs`, `seed/*`, `public/sitemap.xml`, `docs/ARCHITECTURE.md` | `npm run typecheck` + `npm run build` clean; `/?resources` shows the 8.4 MB profile plus 7 request cards, `/?privacy` and `/?terms` render with legal footer links, `/?recruitment` lists 0 rows and the empty state, `/?projects` shows the sample note and detail tag, homepage partners render 17 wordmarks and 0 placeholder images, `/?coverage` shows 14 / 30+ / 128 / 53; no page console errors (dev API 502 only because the local Worker was not running) |
| 2026-11-16 | Quality page order is Calibration → HSE → Equipment & fleet → Engineering, so the HSE sequence and the full fleet inventory both sit above "People behind every project". On-page index and admin section cards follow the same order | `src/QualityPage.tsx`, `src/admin/adminSchemas.ts`, `AGENTS.md` | `tsc` + `npm run build` clean; offsets calibration 6025 → HSE 6900 → fleet 11265 → engineering 12416 → documents 13327; 8 fleet rows; no console errors |
| 2026-11-16 | Quality page order is Engineering → HSE → Equipment & fleet: the HSE sticky sequence keeps its ink ground and now sits above the fleet, while the fleet panel moved onto the light ground and lists the full inventory (batching plants, mixer trucks, pump trucks, wheel loaders, piling rigs, crane trucks, tower cranes, lifts — laboratory equipment excluded). Fleet and engineering copy moved from the retired `capabilities` document into `quality.ts`, so one admin document now owns the page; the D1 `capabilities` row is orphaned | `src/QualityPage.tsx`, `src/quality.ts`, `src/capabilities.ts` (deleted), `src/StickyValues.tsx`, `src/index.css`, `src/admin/adminSchemas.ts`, `src/admin/AdminApp.tsx`, `scripts/content-entry.ts`, `src/i18n.ts`, `seed/*`, `AGENTS.md` | `tsc` + `npm run build` clean; order offsets calibration 6025 → engineering 6831 → HSE 7901 → fleet 12266 → documents 13327; eight fleet rows render, fleet background transparent; no console errors |
| 2026-11-16 | Quality page order is now Engineering → Equipment & fleet → HSE; the HSE sticky sequence moved onto the ink ground and sits flush with the fleet band, so the two read as one dark block. `StickyValues` takes a `dark` flag; the band gets `.ol-dk--flush` | `src/QualityPage.tsx`, `src/StickyValues.tsx`, `src/index.css` | `tsc` + `npm run build` clean; section offsets engineering 6831 → fleet 7873 → HSE 9056; HSE background `rgb(17,17,17)`, copy `rgba(255,255,255,.68)`; band bottom equals HSE top at 1440 and 390 px; no console errors |
| 2026-11-16 | Merged the Technical Capabilities page into Quality & HSE (`/?quality`), which is now "Quality, capability & HSE". Removed the duplicated quality-assurance, laboratory and materials panels; kept fleet and engineering as the "Capacity" document. `/?capabilities` rewrites to `/?quality` and maps its old anchors (`#mix-designs` → `#grades`, `#materials-certificates` → `#raw-materials`, `#quality-assurance` → `#laboratory`). Footer, nav, sitemap and the Businesses "Explore more" button updated | `src/QualityPage.tsx`, `src/CapabilitiesPage.tsx` (deleted), `src/capabilities.ts`, `src/quality.ts`, `src/main.tsx`, `src/SiteHeader.tsx`, `src/homepage.ts`, `src/BusinessesPage.tsx`, `src/usePageSetup.ts`, `src/admin/adminSchemas.ts`, `src/i18n.ts`, `scripts/content-entry.ts`, `scripts/export-content.mjs`, `seed/*`, `public/sitemap.xml`, `AGENTS.md` | `npm run build` clean; `/?capabilities` and its anchors land on the mapped sections (3250 / 4510 / 1273 px); Khmer labels render; no console errors |
| 2026-11-15 | Enabled R2 on the BCE account; created bucket `bce-media` (Standard, free tier) and uncommented the `MEDIA` binding in both Workers, so admin uploads and `/api/media/<key>` reads work | `wrangler.toml`, `docs/CLOUDFLARE.md`, `AGENTS.md` | `wrangler r2 bucket list` shows `bce-media`; both deploys log `env.MEDIA (bce-media)`; `/api/health` → `"r2":"bound"` on prod and staging; a test object uploaded with `--remote` served 200 through both hosts, then deleted |
| 2026-11-14 | Split Pages into two projects; moved `staging.bce-construction.com` to `bce-construction-staging` so the branded staging host serves staging code (it previously CNAME'd to production). CI and `deploy:staging` target the staging project | `.github/workflows/deploy.yml`, `package.json`, `docs/CLOUDFLARE.md`, `AGENTS.md` | staging serves `index-DWR1_jSx.js` with new careers copy; prod still serves `index-KIyKaZoX.js`; staging API reports `staging`, bootstrap mode `staging`; domain status `active` |
| 2026-11-14 | Split staging and production Workers; added `bce-api-staging` + `bce-sessions-staging`; staging made read-only (`READ_ONLY`); inverted Wrangler default to staging; CI is env-aware and migrates only on `main`; local dev admin bypass restricted to localhost | `wrangler.toml`, `worker/src/index.ts`, `worker/src/auth.ts`, `worker/src/types.ts`, `.github/workflows/deploy.yml`, `package.json`, `docs/CLOUDFLARE.md`, `AGENTS.md` | `/api/health` per host, bootstrap `x-content-mode`, 403 read-only probes, 401 staging admin, 302 prod Access |
