# AGENTS.md — Developer & AI Agent Context Guide

This repository contains the official, high-performance bilingual corporate web application for **Battambang Construction and Engineering Co., Ltd. (BCE)** (ក្រុមហ៊ុន បាត់ដំបង ខនស្ត្រាក់សិន អេន អេនជីនារីង ខូអិលធីឌី).

> **Start here for infrastructure:** [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) is the living snapshot (environments, resources, invariants, decisions, changelog). Read it before changing deployment or Cloudflare config, and update it in the same commit when the architecture evolves.

---

## 1. Project Context & Corporate Profile

- **Official Domain**: [https://bce-construction.com/](https://bce-construction.com/) (Also [https://www.bce-construction.com/](https://www.bce-construction.com/))
- **Company Name (English)**: Battambang Construction and Engineering Co., Ltd. (BCE)
- **Company Name (Khmer)**: ក្រុមហ៊ុន បាត់ដំបង ខនស្ត្រាក់សិន អេន អេនជីនារីង ខូអិលធីឌី
- **Heritage**: Established in 1995 under Hong Huot Ly Co., Ltd. Restructured in 2015 and officially incorporated as BCE in 2020. 30+ years of operational excellence.
- **Leadership**: Ms. Loeung Chan (Chairwoman)
- **Headquarters**: Ang Village, Sangkat O’Char, Battambang City, Battambang Province, Kingdom of Cambodia.
- **Operating Hours**: Monday – Sunday, 6:30 AM – 5:30 PM (24/7 Site Pouring dispatch upon schedule).
- **Hotlines**: `012 932 700` / `017 222 205` / `012 867 475` / `070 867 475`
- **Email**: `bcebtb999@gmail.com`
- **Primary Telegram**: `@thendLP` ([https://t.me/thendLP](https://t.me/thendLP)) — *Always preserve this handle for direct chat/quote buttons.*

---

## 2. Technology Stack & Architecture

- **Framework**: React 19 (`react`, `react-dom`)
- **Build Tooling**: Vite 8 (`vite`, `@vitejs/plugin-react`)
- **Styling**: Tailwind CSS v4 (`tailwindcss`, `@tailwindcss/vite`)
- **TypeScript**: TypeScript 5.7
- **Motion & Scrolling**: Lenis (`lenis`) smooth scrolling, custom split-reveal text animations, fluid cursor physics, and a site-wide photo parallax (`src/imageParallax.ts`): every large `object-fit: cover` image inside a clipping frame drifts ±5% against the scroll (12% overscan), the same effect as olympic.no's `animation-timeline` parallax, written on `translate`/`scale` so existing `transform` animations still work.
- **Bilingual System**: English and Khmer (ខ្មែរ) dictionary in `src/i18n.ts`
- **Typography**: Self-hosted Aeonik font family in `public/fonts/`
- **Backend**: `server/` — Hono on Node 22 in Docker (`bce-construction-api`), SQLite (`node:sqlite`) plus local media, run on a Netcup VPS behind a `cloudflared` tunnel and Caddy. The site is static (Cloudflare Workers assets) and calls `https://api.bce-construction.com` directly via `src/apiBase.ts`; there is no Worker, Pages Function or D1 in the request path.

---

## 3. Directory Structure

```
BCE/
├── src/
│   ├── main.tsx                 # React entrypoint & routing controller (clean paths: /about, /projects, /project/<slug>)
│   ├── apiBase.ts               # API origin resolver (direct api.bce-construction.com; same-origin admin/local)
│   ├── routes.ts                # Path routing helpers; rewrites legacy /?flag addresses
│   ├── App.tsx                  # Homepage component & section orchestration
│   ├── AboutPage.tsx            # Corporate heritage (founded 1995, Ms. Loeung Chan)
│   ├── AboutValues.tsx          # Interactive core values & principles
│   ├── BusinessesPage.tsx       # 4 Core operating divisions (hub)
│   ├── BusinessDetailPage.tsx   # One detail page per core business (?business=<slug>)
│   ├── businessDetails.ts       # Copy, figures, solutions and photos for the five detail pages
│   ├── homepage.ts              # Every editable home-page string, figure and photo (admin-backed)
│   ├── quality.ts               # Every editable Quality, capability & HSE string, figure, certificate row and photo (admin-backed)
│   ├── about.ts                 # Every editable About BCE string, milestone and photo (admin-backed)
│   ├── QualityPage.tsx          # Quality, capability & HSE: lab, grades, certificates, HSE, fleet, engineering, documents
│   ├── PartnersPage.tsx         # /partners: the full client, partner and key-supplier register
│   ├── partners.ts              # Partner groups, names and approved logos (homepage + /partners source)
│   ├── ProjectsPage.tsx         # 30-project portfolio database with category filtering
│   ├── ProjectPage.tsx          # Single project detail view & lightbox gallery
│   ├── Coverage.tsx             # Homepage's pinned Cambodia map (also the shared coverage data)
│   ├── CoveragePage.tsx         # Coverage detail page (/?coverage): figures, map with the four zones, fleet
│   ├── cambodiaMap.ts           # Province paths and coordinates
│   ├── ContactPage.tsx          # Contact channels + lead form with a business-service picker
│   ├── i18n.ts                  # Bilingual UI dictionary (EN / KH)
│   ├── legalKm.ts               # Khmer Privacy Policy and Terms of Use copy
│   ├── km/                      # Bundled Khmer overlays: index.ts + one JSON per content type
│   │   ├── index.ts             # kmFor(type, slug) lookup for the site and admin
│   │   └── *.json               # Language-only fields for each seeded document
│   ├── admin/kmSanitize.ts      # Strips paths/hrefs/categories/counts from Khmer saves
│   ├── admin/ArchivedManager.tsx # Archived tab: restore, permanent delete, empty archive
│   └── index.css                # Tailwind CSS v4 entrypoint
├── public/
│   ├── fonts/                   # Aeonik webfonts (Regular, Medium, Bold, Mono)
│   ├── Image/ & assets/         # Photography and graphic assets
│   └── favicon.svg              # Official BCE crest monogram
├── server/                      # Netcup API + admin server (Hono, SQLite, local media, Docker)
│   ├── src/                     # index.ts, db.ts, auth.ts, content.ts, routes/{public,admin,media}.ts
│   ├── scripts/backup.mjs       # VACUUM INTO daily snapshot, 30-day retention
│   ├── Dockerfile               # node:22-bookworm-slim + ffmpeg
│   ├── docker-compose.yml       # bce-construction-api, 127.0.0.1:8790, ./data volume
│   ├── seed/content.json        # generated seed snapshot (deploy:netcup refreshes it)
│   └── package.json             # dev, start, typecheck, backup
├── scripts/
│   ├── deploy-netcup.sh         # rsync server/ + dist/, rebuild the container, reload Caddy
│   └── default-settings.ts      # defaults used when seeding a fresh SQLite database
├── docs/
│   ├── ARCHITECTURE.md          # Living system snapshot: envs, resources, invariants, changelog
│   ├── NETCUP-DEPLOY.md         # VPS runbook: Caddy, tunnel, Access, env, backups, rollback
│   ├── CLOUDFLARE.md            # Legacy Cloudflare platform (archived reference)
│   └── BASE-DESIGN-SYSTEM.md    # Admin design-system reference
├── maintenance/                 # Standalone maintenance page (bce-maintenance Pages project)
├── wrangler.jsonc               # Production static site (Workers assets, bce-construction.com + www)
├── wrangler.staging.jsonc       # Staging static site (staging.bce-construction.com)
├── .figma/make/site.json        # SEO title, description, and OpenGraph metadata
├── .github/workflows/deploy.yml # CI: typecheck + build + publish static assets on push
├── vite.config.ts               # Vite configuration
└── package.json                 # Scripts: dev, build, preview, deploy, deploy:netcup
```

---

## 4. Commands & Workflow

```bash
# Start local development server with hot-reload (vite on :8443, proxies /api → :8790)
npm run dev

# API locally on :8790 with SQLite in server/data (writes enabled)
cd server && npm run dev

# Build production bundle to dist/
npm run build

# Typecheck the site and the API
npm run typecheck
npm run typecheck:server

# Preview production build locally on port 8000
npm run preview

# Publish the static site (Workers assets)
npm run deploy:staging          # staging.bce-construction.com
npm run deploy                  # bce-construction.com + www

# Deploy the API + admin server to the Netcup VPS (rsync + rebuild + Caddy reload)
npm run deploy:netcup

# Public-site maintenance mode (admin and api stay up)
npm run maintenance:on          # 302 bce-construction.com + www → status.bce-construction.com
npm run maintenance:off         # remove the redirect and serve the real site again
npm run maintenance:status      # report the rule and check site, page and admin
npm run maintenance:deploy      # publish maintenance/ after editing the page

# Content snapshot + Khmer overlays
npm run content:export          # seed/content.json, public/content-seed.json, sitemap.xml
npm run km:prune                # keep only language-specific fields after schema changes
```

- **macOS menu bar usage tracker**: `tools/cloudflare-menubar` is a local, native Swift/AppKit menu bar app (no Xcode project) that shows Cloudflare usage (Workers, D1, Workers AI, R2 — daily and monthly) alongside OpenCode Go percentages (monthly, weekly, 5-hour) and local token usage in one menu. The default title is `CF <daily %> · OC <monthly %>`. `npm run menubar:install` builds, installs and launches it; `npm run menubar:probe` prints the same numbers in the terminal. It is a developer tool and is never part of the deployed site.
- **One place for every URL**: open `docs/quick-links.html` in a browser (production, www, Pages fallback, staging, admin, local dev, Cloudflare and GitHub dashboards). It is a local helper page and is never deployed.

---

## 5. Deployment & CI/CD

- **Branch policy**: do all work on `staging` and push every completed change to `origin staging` (website **and** admin console together). Never commit straight to `main`; `main` is production and only receives promoted staging work.
- **Static site**: Cloudflare **Workers assets** — `bce-construction` (production, branch `main`, config `wrangler.jsonc`) and `bce-construction-staging` (branch `staging`, config `wrangler.staging.jsonc`). Custom domains: `bce-construction.com`, `www.bce-construction.com`, `staging.bce-construction.com`.
- **API + admin server**: Netcup VPS (`root@159.195.95.119`), project `/opt/apps/bce-construction`, container `bce-construction-api` on `127.0.0.1:8790`, Caddy `127.0.0.1:8080`, `cloudflared` tunnel. `api.bce-construction.com` and `admin.bce-construction.com` are proxied tunnel CNAMEs; `admin.` authenticates via Telegram Login OIDC (no Cloudflare Access app).
- **CI/CD**: pushing to `staging` or `main` triggers `.github/workflows/deploy.yml`, which installs both projects, typechecks the site and server, exports content, builds and runs `wrangler deploy --config wrangler.jsonc|wrangler.staging.jsonc`. It **does not** deploy the backend: run `npm run deploy:netcup` from the Mac for API/admin changes (needs SSH + the server `.env`).
- **Never** add a Worker, Pages Function or origin rule that proxies `/api/*`; the browser calls the API host directly. See `docs/NETCUP-DEPLOY.md` for the VPS runbook.

---

## 6. Admin & Cloudflare Platform

- **Admin console**: https://admin.bce-construction.com/ (Telegram Login OIDC via `https://oauth.telegram.org`, backed by the shared `/opt/apps/shared/telegram-admins.json` whitelist mounted at `/etc/telegram-admins.json`).
- **Admin UI**: shadcn/ui components in `src/components/ui`, configured by `components.json`. The admin runs on the **Base (Uber)** design system ported from the Figma Community file `❖ Base Gallery (Community)`: tokens and `base-*` classes live in `src/admin/base.css`, the legacy `.adm-*` chrome is re-skinned in `src/admin/base-overrides.css`, and the extra Base component families (Tag, Banner, Tile, Pagination, Progress, Stepper, FileDrop, …) live in `src/components/base` and are re-exported from `src/admin/ui.tsx`. Everything is scoped to `.bce-admin` so public pages are unaffected. Add shadcn primitives with `npx shadcn@latest add <name>`, then restyle them to Base. Full reference: `docs/BASE-DESIGN-SYSTEM.md`.
- **API & admin server**: `server/` — Hono on Node 22 (`node --experimental-strip-types`), `node:sqlite` database at `server/data/content.db`, uploads in `server/data/uploads`, run in Docker as `bce-construction-api` on `127.0.0.1:8790` behind Caddy and a `cloudflared` tunnel. Deploy with `npm run deploy:netcup`; runbook in `docs/NETCUP-DEPLOY.md`.
- **API origin**: `src/apiBase.ts` resolves `https://api.bce-construction.com` on public hosts, an empty base (same origin) on `admin.` and localhost, and rewrites `/api/media/*` URLs in fetched content. `src/contentStore.ts` and `src/leads.ts` use it; admin API calls stay relative behind Caddy.
- **Telegram OIDC admin auth**: the login card requires a **Cambodian phone number** (local `0…` or `+855…`, normalized to digits like `85570733994`). Submitting opens a centered popup (`window.open`, falling back to full-page navigation if the popup is blocked) pointing at `GET /api/admin/auth/telegram/start?phone=…&popup=1`. That endpoint rejects invalid/foreign numbers (`invalid_phone`) and numbers not present in the active admin list (`not_registered`), then redirects straight to Telegram's QR-only authorization screen (`https://oauth.telegram.org/auth/auth?...&force_qr=1`), which renders the QR code immediately and does not auto-open Telegram Desktop. When the popup finishes it redirects to the same-origin `/auth-popup.html` handoff page, which posts `telegram-auth-success` / `telegram-auth-error` to the opener, closes itself, and the login screen reloads into the dashboard or shows the error. The first login for a phone requests `phone` scope: the callback verifies the RS256 ID token against `https://oauth.telegram.org/.well-known/jwks.json`, requires Telegram's verified `phone_number` to match the entered phone AND belong to an active admin, and links the Telegram ID to that phone (`admin_users.telegram_id` for managed users, `admin_phone_links` for protected shared-whitelist owners). Later logins skip the `phone` scope (no phone-sharing consent) and only check that the Telegram ID matches the linked ID; changing a user's phone clears the link. Allowlist = shared `/opt/apps/shared/telegram-admins.json` (`usernames`, `ids`, `phones`; protected owners) plus UI-managed `admin_users` rows (`name`, `phone_number`, `role`, `active`), with optional env overrides. `admin_users` is managed at **Admin → Admin Users** by the Super admin role only: `owner` (labelled **Super admin** — controls everything, including adding/editing/removing users and roles), `admin` (can edit content and use the console, but cannot add, edit or remove users/roles), `viewer` (read-only access to content only — no writes and no other admin sections). Legacy `editor` rows migrate to `admin` on startup; role checks with permission-aware UI run live on every request, and deleting/disabling a user revokes their session. Sessions live in `admin_sessions` (SHA-256 token hash, Telegram identity, verified phone, 30-day expiry), are bound to the first `CF-Connecting-IP` (IPv4 or IPv6 /64), and an IP change returns `401 ip_changed` and signs out. `api.bce-construction.com/api/admin/*` is hard-blocked with 404 (Caddy) and refused by the server's host guard. Cloudflare Access is no longer used on `admin.*`.
- **Database**: SQLite tables `documents`, `leads`, `media`, `settings`, `audit_log`, `rate_limits`, `admin_sessions`, `oauth_states`, `admin_users`, `admin_phone_links`, `meta`. One database serves production and staging; staging reads the `stage_*` columns. A fresh database seeds from `server/seed/content.json` only when it is empty.
- **Secrets**: `/opt/apps/bce-construction/server/.env` on the VPS (names in `docs/NETCUP-DEPLOY.md`); excluded from rsync and never committed.
- **Media**: local disk, not R2. Images are converted with `sharp` to WebP (≤2200 px, q82; animated GIF/WebP preserved), videos with `ffmpeg` to fast-start H.264 MP4 (≤1920 px) plus a WebP poster, and `/api/media/<key>` answers Range requests with `206`.
- **Turnstile**: protects quote/careers submissions (`src/turnstile.tsx`, `POST /api/leads`). The secret is required in production — a missing secret refuses leads.
- **Leads**: SQLite rate limits, optional Telegram or Resend alerts, and attachments stored under `leads/YYYY/MM/` on local disk, readable only through the authenticated admin API.
- **AI translation**: the admin button exists but the server returns `503 ai_not_configured`; wire a provider before advertising it.
- **Backups**: `/etc/cron.d/bce-backups` runs `VACUUM INTO` daily at 03:35 server time inside the container, keeps 30 days, and the admin can download a live snapshot from Settings.
- **Archived**: documents, leads and media soft-delete through `archived_at`/`archived_by`; the admin **Archived** tab lists them with restore, permanent delete and empty-archive actions, and every active query filters `archived_at IS NULL`.
- **Content bridge**: `src/contentStore.ts` fetches `/api/content/bootstrap` from the API host after first paint, updates the bundled arrays in place and remounts the page. The static TypeScript content remains the offline fallback.
- **Bundled Khmer copy**: `src/km/*.json` holds a Khmer overlay for every seeded document, indexed by `src/km/index.ts`. English visitors never download it; the site imports it lazily only in Khmer mode (`km-*.js`, ~29 KB gzip) and the admin chunk imports it directly. `mergeTranslation` layers the saved `km` field from SQLite over the bundled copy, and blanks fall back to English. Keep the overlays to language-specific fields only: `npm run km:prune` drops paths, hrefs, colours, categories and counts so a stale overlay can never override a newer English value. `slug`/`id` stay in the bundled JSON purely as a lookup key and are stripped before merging.
- **Staging first**: admin saves write `stage_data`/`stage_km` and `staging_version`; `staging.bce-construction.com` reads staged content, production reads published content. Publish from the Dashboard or Promote on a document.
- **Caching**: `public/_headers` keeps hashed `/assets/*`, `/fonts/*` and versioned `/video/*` immutable for a year, `/Image/*` and `/docs/*` 1 day in browsers / 1 year at the edge, HTML `no-cache`. A Cloudflare Cache Rule edge-caches `/api/content/bootstrap` + `/api/settings` (origin TTLs), and the server purges them on every content invalidation (`server/src/cache.ts`, env `CF_ZONE_ID`, `CF_PURGE_TOKEN`, `API_ORIGIN`). Public content endpoints use `Access-Control-Allow-Origin: *` with no `Vary: Origin`. Never add a Worker in front of `/api/*` for caching. Give any replaced video or hashed asset a new filename (versioned URL) instead of relying on a purge.
- **Clients & partners**: the homepage “Trusted partners & clients” grid and `/partners` read the same singleton `partners` document (`src/partners.ts`, admin → Clients & partners). It holds the 67-entry register from the Corporate Profile 2026; `/partners` filters it by group (URL-synced) and items marked “Show on home page” (17 today) appear on the homepage, the rest only on `/partners`. Approved artwork lives in `public/assets/partners/`; names without a file render as wordmarks.
- **Bilingual**: every content editor has English and ខ្មែរ tabs. The Khmer tab is prefilled from the bundled translation for existing documents, so a translator edits finished copy instead of a blank form. Khmer lives in the same document as an overlay; empty fields fall back to English. Saves are sanitised with `src/admin/kmSanitize.ts` so only language-specific fields are stored (`stage_km`); paths, hrefs, colours, categories and counts always come from the English document. `alt` text is editable in both languages.
- **Responsive admin**: below 900 px the sidebar becomes an off-canvas drawer (menu button in the top bar, scrim, Escape closes). The content list hides Slug/Updated columns on phones and lets titles wrap, so Edit and status remain visible at 390 px.
- **Seed snapshot**: `npm run content:export` regenerates `seed/content.json`, `public/content-seed.json` and `public/sitemap.xml`; `deploy:netcup` copies the snapshot to `server/seed/`. Seeding is a reset — never run it against a live database without a backup.
- **Full setup, security model and troubleshooting**: `docs/NETCUP-DEPLOY.md` (server) and `docs/CLOUDFLARE.md` (legacy Cloudflare platform, archived).
- **Architecture log**: `docs/ARCHITECTURE.md` — read before infra work; update its snapshot, ADRs and changelog whenever environments, deploy flow or content flow change.
