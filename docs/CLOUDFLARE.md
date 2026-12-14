# BCE Cloudflare Platform (legacy — read with care)

> **2026-12-11:** the API and admin moved to a Netcup VPS (Hono + SQLite) behind a
> `cloudflared` tunnel, and the public site is now Cloudflare **Workers static assets**. The
> Worker API, D1, KV, R2 and Workers AI described below are retired and their code is gone.
> Use [`ARCHITECTURE.md`](ARCHITECTURE.md) and [`NETCUP-DEPLOY.md`](NETCUP-DEPLOY.md) for the
> current system; this page is kept for Access/Turnstile/DNS history and Cloudflare housekeeping.
> The only Pages project still in use is `bce-maintenance` for maintenance mode.

The site used to run on a small, free-tier content platform on Cloudflare:

- **Cloudflare Pages** served the React/Vite site.
- **Cloudflare Worker `bce-api`** served `/api/*` for production (public content + admin API).
- **Cloudflare Worker `bce-api-staging`** served `/api/*` for `staging.bce-construction.com` and was read-only.
- **Cloudflare D1 `bce-content`** stored content, leads, media metadata, settings and audit rows (shared by both Workers).
- **Cloudflare KV `bce-sessions`** cached Access certificates and short-lived values in production.
- **Cloudflare KV `bce-sessions-staging`** did the same for staging.
- **Cloudflare R2 `bce-media`** stored uploads (one dashboard step still needed).
- **Cloudflare Access** protects `admin.bce-construction.com` and `/api/admin/*`.
- **Cloudflare Turnstile** protects the public quote form.
- **Cloudflare Web Analytics** is still auto-installed on the `bce-construction.com` zone.
- **Cloudflare Workers AI** provided optional EN↔KM translation in the admin (now `503`).
- **Cron Trigger** ran daily housekeeping at 03:17 UTC (now the VPS cron).

## BCE Operations console

Open **https://admin.bce-construction.com/**. The console uses the public site's Aeonik/mono design system: black navigation, warm off-white canvas, hairline rules and pill actions.

### Admin component library

The admin is built on **shadcn/ui**. Components live in `src/components/ui`, configured by `components.json`, with the palette mapped to the BCE tokens under `.bce-admin` in `src/admin/admin.css`. Add another component with:

```bash
npx shadcn@latest add <component>
```

The current console uses Button, Card, Input, Textarea, Label, Select, Switch, Checkbox, RadioGroup, Badge, Table, Tabs, ToggleGroup, Dialog, AlertDialog, DropdownMenu, Sheet, Breadcrumb, Command, Popover, Tooltip, Avatar, Skeleton, Progress, Separator, Collapsible, HoverCard, ContextMenu, Pagination, ScrollArea, Sonner and Chart.

1. Cloudflare Access asks for an email address.
2. Enter an address on the allowlist (`sansoeng16@gmail.com` by default).
3. Cloudflare emails a one-time code. Sessions last 24 hours.
4. The console opens on the Dashboard.

The admin is also available at `https://bce-construction.com/?admin`, but the API deliberately returns 404 there in production; use the dedicated hostname.

### Add another admin

Two places must agree:

1. **Access policy:** Cloudflare dashboard → Zero Trust → Access → Applications → **BCE Admin Console** → Policies → **BCE Admins** → add the email.
2. **Worker allowlist:** edit `ADMIN_EMAILS` in both the top-level `[vars]` and `[env.production.vars]` in `wrangler.toml`, then `npm run worker:deploy` and `npm run worker:deploy:staging`.

The Access application **BCE Admin API** (`bce-construction.com/api/admin`) has the same policy for defence in depth.

### What the admin manages

| Section | Contents |
| --- | --- |
| Homepage | Every home-page headline, paragraph, figure, photo, button and footer link (one document) |
| Projects | Portfolio records, galleries, figures, equipment, technical details |
| Journal | Article copy, sections, takeaways, author |
| Careers | Vacancies and requirements |
| Resources | Downloadable documents |
| Business pages | The five business detail pages |
| Home services | The five service cards used across the site |
| Custom pages | Optional JSON-backed landing pages |
| Leads | Quote requests with status, internal notes, CSV export |
| Media | Uploads, alt text, copy URL, delete |
| Settings | Company details, hotline numbers, SEO defaults, feature flags |
| Audit | Every admin write with the Access identity |

### Staging-first workflow

Admin saves never touch production directly.

- Every content save writes a staged copy (`stage_data`, `stage_km`) and bumps `staging_version`.
- **staging.bce-construction.com** reads the staged copy.
- **bce-construction.com** keeps the published copy until you publish.
- **Publish** on the Dashboard pushes every staged change to production; **Promote** on a document pushes just that one.
- Deletions, ordering and Settings follow the same rule: staged first, then published.
- Publishing copies the staged data to the live columns, clears the stage fields and bumps `content_version`.

Contact details and SEO defaults saved in Settings are applied to the public site at runtime (hotlines, address, email, Telegram, meta description).

### English & Khmer content

The content editor has **English** and **ខ្មែរ** tabs. The Khmer tab mirrors the text fields (images, slugs, enums and numbers are shared), so both languages live in the same document. Empty Khmer fields fall back to English at render time. The public site merges the Khmer overlay when the language is Khmer; the static UI dictionary in `src/i18n.ts` still handles navigation and interface copy.

## Provisioned resources

| Resource | Name / ID |
| --- | --- |
| Pages project (production) | `bce-construction` · branch `main` · `bce-construction.com`, `www`, `admin` |
| Pages project (staging) | `bce-construction-staging` · production branch `staging` · `staging.bce-construction.com` |
| Worker (production) | `bce-api` (`https://bce-api.sansoeng16.workers.dev`) |
| Worker (staging) | `bce-api-staging` (`https://bce-api-staging.sansoeng16.workers.dev`) |
| D1 database | `bce-content` · `22b54a9a-08cd-4e52-af8d-46845713e806` (shared, see below) |
| KV namespace (production) | `bce-sessions` · `55940bab43aa4c45a489a75fed1e10bc` |
| KV namespace (staging) | `bce-sessions-staging` · `7d8351fdd650496d9b3d95466ef6100e` |
| R2 bucket | `bce-media` (create after enabling R2) |
| Access team domain | `bce-construction.cloudflareaccess.com` |
| Access app (admin console) | `admin.bce-construction.com` · AUD `b1102189ed791313011c4460d8ce7aac4f6cbaad079d8377fd67e060e6954b5d` |
| Access app (admin API) | `bce-construction.com/api/admin` · AUD `4f245234c75053e39dd12ef6ea6a7e20571ff5daef900e3696dda736191e8aeb` |
| Turnstile widget | `bce-website` · public site key `0x4AAAAAAF-VzpfgSQaEPDl7` |
| Web Analytics | Auto-installed on the `bce-construction.com` zone |

Worker routes:

| Worker | Routes |
| --- | --- |
| `bce-api` (production) | `bce-construction.com/api/*` · `www.bce-construction.com/api/*` · `admin.bce-construction.com/api/*` |
| `bce-api-staging` | `staging.bce-construction.com/api/*` |

### Environments

`wrangler.toml` is deliberately inverted: the **top-level config is staging** (`bce-api-staging`) and `[env.production]` is `bce-api`. A bare `wrangler deploy` therefore publishes staging; production requires the explicit flag.

- `npm run worker:deploy` → `wrangler deploy --env production`
- `npm run worker:deploy:staging` → `wrangler deploy` (staging)
- Pages mirrors this: `main` → `bce-construction`, `staging` → `bce-construction-staging`. The staging custom domain is attached to the staging project, so it serves staging code as well as staged content.
- CI runs `wrangler deploy` on `staging` and `wrangler deploy --env production` on `main`
- Bindings, vars, routes and triggers are **not inherited**, so `[env.production]` redeclares everything it needs
- **Separate KV and secrets**: staging uses `bce-sessions-staging` and its own `wrangler secret` store. Set a staging secret with `npx wrangler secret put NAME` (no `--env`); production with `npx wrangler secret put NAME --env production`
- **Shared D1 on purpose**: pending edits live in the `stage_*` columns and `staging.bce-construction.com` is the live preview of that pending version, so both Workers read `bce-content`. The staging Worker sends `READ_ONLY=true` and the API refuses every `/api/admin/*` write and `POST /api/leads` there (HTTP 403), so a broken or compromised staging deploy cannot change production content, leads, media or settings
- **Migrations are production-only**: CI applies them from `main` only. Never run `wrangler d1 migrations apply` without `--env production` — both configs point at the same live database
- **No cron on staging**: production housekeeping already prunes the shared database
- **Local**: `npm run worker:dev` uses the staging config against a local D1; `npm run worker:dev:production` uses the production config. `DEV_ADMIN_EMAIL` is honoured on `localhost` only

## Free-tier design

| Service | Free allowance | How BCE stays inside it |
| --- | --- | --- |
| Workers | 100,000 requests/day, 10 ms CPU | Small JSON responses; D1/R2 I/O does not count as CPU |
| D1 | 500 MB/database, 5 GB/account, 100k rows written/day | One compact `documents` table; batched writes |
| KV | 100k reads/day, 1,000 writes/day, 1 GB | Only Access certificate cache and short-lived values |
| R2 | 10 GB storage, 1M Class A + 10M Class B/month | Browser resizes and converts images to WebP before upload |
| Pages | Unlimited requests/bandwidth; 500 builds/month | One build per push |
| Access | 50 users | Small allowlist |
| Turnstile | Free | Quote form only |
| Workers AI | Free daily neuron allowance | Short translation snippets only |
| Cron | 5 triggers/account | One daily housekeeping trigger |
| Web Analytics | Free | Automatic |

### Work offloaded to the browser

- Image resize and WebP conversion before upload (`src/admin/mediaUtils.ts`).
- Lead CSV export.
- Validation and parsing of bundled-content imports.
- JSON formatting and validation in the editor.
- Search/filter state in the admin.

The Worker only receives the final compact file or JSON and performs authentication, validation, D1 writes, R2 writes and cache invalidation.

## R2 (enabled 2026-11-15)

R2 is **on**: bucket `bce-media` (Standard storage, free tier: 10 GB-month, 1M Class A / 10M Class B
ops per month, no egress fees). The `MEDIA` binding is live in both Workers, so `/api/admin/media`
uploads and `/api/media/<key>` reads work.

The same bucket holds two different kinds of object:

| Prefix | Written by | Read by |
| --- | --- | --- |
| `media/YYYY/MM/…` | the admin media library (`/api/admin/media`) | anyone through `/api/media/<key>` |
| `leads/YYYY/MM/…` | website visitors, attached to a lead (`POST /api/leads`, multipart) | only `GET /api/admin/leads/file/<key>`, which requires Cloudflare Access |

Lead attachments are quotes' drawings/BOQs and candidates' CVs, so they are deliberately **not** under `media/`:
that prefix is public. Limits: 4 files per request, 8 MB each, 16 MB total; PDF, JPG/PNG/WebP, DWG/DXF,
XLS/XLSX and DOC/DOCX only. The lead row's `payload.files[]` carries `{ key, name, size, type }`, and the admin
lead modal links each one for download.


Enabling R2 is a per-account dashboard checkout — the API returns `10042 Please enable R2 through the
Cloudflare Dashboard` until an account owner completes it, so it cannot be scripted. For a new account:

1. Cloudflare dashboard → **Storage & databases → R2** → **Enable R2** / complete the $0 checkout.
2. `npx wrangler r2 bucket create bce-media`
3. Keep both binding blocks in `wrangler.toml` (top-level staging + `[env.production]`):

   ```toml
   [[r2_buckets]]
   binding = "MEDIA"
   bucket_name = "bce-media"
   ```

4. Deploy both Workers: `npm run worker:deploy:staging` and `npm run worker:deploy`.
5. Verify: `curl -s https://bce-construction.com/api/health` → `"r2":"bound"`.

If the binding is ever removed, the admin keeps working and Media shows an “R2 is not enabled” banner
with media endpoints returning HTTP 503 (`r2_not_enabled`).

Note: `wrangler r2 object put|get|list` operate on local Miniflare storage unless you pass `--remote`,
so a local object will 404 through the deployed Worker.

## Email notifications (optional)

Cloudflare Email Routing is free and can create `admin@bce-construction.com`.

1. Dashboard → the `bce-construction.com` zone → **Email → Email Routing**.
2. Add a destination address and verify it.
3. Create a custom address such as `admin@bce-construction.com` forwarding to the destination.

Sending email from the Worker needs an `send_email` binding and a verified destination. It is intentionally not enabled by default; the built-in Telegram path is simpler:

## Telegram notifications (optional)

1. Create a bot with @BotFather and copy the token.
2. Send a message to the bot, then read `https://api.telegram.org/bot<token>/getUpdates` to find the chat ID.
3. Store both as Worker secrets:

   ```bash
   npx wrangler secret put TELEGRAM_BOT_TOKEN
   npx wrangler secret put TELEGRAM_CHAT_ID
   ```

New leads then send a short Telegram message via `ctx.waitUntil`, after the HTTP response.

## Lead email alerts (optional, Resend)

Telegram is the primary channel; email is a second one for whoever watches the inbox. Both run from the same
`notifyLead()` call and both are skipped silently when unconfigured, so check `services.notifications` in
`/api/health` to see which channels are live (`telegram`, `email`, `telegram+email` or `none`).

1. Create a Resend account and verify `bce-construction.com` (DNS records in the Cloudflare zone).
2. Store the key and recipients as Worker secrets (per environment, as above):

   ```bash
   npx wrangler secret put RESEND_API_KEY          # --env production for the live Worker
   npx wrangler secret put LEADS_EMAIL_TO          # comma-separated inboxes
   npx wrangler secret put LEADS_EMAIL_FROM        # optional, e.g. "BCE Website <leads@bce-construction.com>"
   ```

`LEADS_EMAIL_FROM` defaults to Resend's `onboarding@resend.dev`, which only delivers to the account owner — set it
once the domain is verified. Without a Resend key the Telegram path is the only alert, and with neither configured
new enquiries are stored in D1 and visible in the admin Leads screen, but nobody is notified.


## Local development

```bash
# Terminal 1 — Worker API on http://localhost:8787
npm run db:migrate:local
npm run content:seed:local
npm run worker:dev

# Terminal 2 — site on http://localhost:8443
npm run dev
```

Open `http://localhost:8443/?admin`. Local development uses `DEV_ADMIN_EMAIL` from `.dev.vars` and bypasses Access. Never set `DEV_ADMIN_EMAIL` in production.

Regenerate the bundled seed and sitemap after changing the TypeScript content:

```bash
npm run content:export
```

This writes `seed/content.json`, `seed/seed.sql`, `public/content-seed.json` and `public/sitemap.xml`.

## Deployment

Push to `main` (or run the workflow manually). `.github/workflows/deploy.yml`:

1. installs dependencies,
2. applies D1 migrations (**`main` only**, never staging),
3. deploys the matching Worker (`--env production` on `main`, bare `wrangler deploy` on `staging`),
4. exports the content snapshot,
5. builds the site,
6. deploys Pages to the matching project and branch (`bce-construction`/`main` or `bce-construction-staging`/`staging`).

Manual production deploy:

```bash
npm run db:migrate
npm run worker:deploy       # wrangler deploy --env production
npm run content:export
npm run build
npx wrangler pages deploy dist --project-name bce-construction --branch=main --commit-dirty=true
```

Manual staging deploy:

```bash
npm run deploy:staging      # wrangler deploy + Pages bce-construction-staging --branch=staging
```

**Do not run `content:seed` on every deploy.** It overwrites live rows. The Dashboard's **Stage bundled content** button is the intentional reset path and stays on staging until you publish. The staging Worker is read-only, so staging cannot publish either — publish from **https://admin.bce-construction.com/**.

## Security model

- `admin.bce-construction.com` is fully behind Cloudflare Access.
- The Worker verifies the `Cf-Access-Jwt-Assertion` signature against the Access JWKS, checks `iss`, `aud` and expiry, then checks the email against `ADMIN_EMAILS`.
- The admin API returns 404 on public hostnames in production.
- The staging Worker is read-only: admin mutations and lead submissions return 403, so staging cannot write to the shared content database.
- The local `DEV_ADMIN_EMAIL` bypass only applies on `localhost`/`127.0.0.1`, never on a deployed host.
- Quote submissions require a Turnstile token, use a honeypot field and are rate-limited per hashed IP (8/hour) in D1.
- Raw IPs are never stored; only a truncated SHA-256 hash.
- Uploads are restricted to JPEG, PNG, WebP, AVIF, GIF and PDF, max 25 MB, with random keys.
- All admin writes are audited for 180 days.
- `.env` contains a **Global API Key** with full account access. Create a scoped API token for CI and rotate/remove the global key. Never commit `.env` or `.dev.vars`.

## API quick reference

Public:

- `GET /api/health`
- `GET /api/content/bootstrap`
- `GET /api/content/:type`
- `GET /api/content/:type/:slug`
- `GET /api/settings`
- `GET /api/media/:key`
- `POST /api/leads`

Admin (Access required):

- `GET /api/admin/me`
- `GET /api/admin/overview`
- `GET|POST /api/admin/content/:type`
- `GET|PATCH|PUT|DELETE /api/admin/content/:type/:slug`
- `POST /api/admin/content/:type/:slug/duplicate`
- `POST /api/admin/content/:type/:slug/promote`
- `POST /api/admin/publish-staging`
- `POST /api/admin/content/reorder`
- `GET /api/admin/leads`, `GET|PATCH|DELETE /api/admin/leads/:id`
- `GET|POST /api/admin/media`, `PATCH|DELETE /api/admin/media/:key`
- `GET|PUT /api/admin/settings`
- `GET /api/admin/audit`
- `POST /api/admin/import`
- `POST /api/admin/revalidate`
- `POST /api/admin/ai/translate`

## Services intentionally not used

These are not on the free plan, so the platform avoids them: Cloudflare Images, Stream, Queues, Vectorize, Workers Paid CPU limits, Logpush, and paid D1/R2 overages. Image resizing is done in the browser and files live in R2 instead; long-running work is chunked in the browser instead of a Queue.

## Troubleshooting

| Symptom | Fix |
| --- | --- |
| Admin redirects to Access forever | Confirm the email is in both the Access policy and `ADMIN_EMAILS`; redeploy after editing. |
| `401` from `/api/admin/me` on the admin host | The Access app must cover `admin.bce-construction.com`; check Zero Trust → Access → Applications. |
| `invalid_audience` after recreating Access apps | Copy the new app AUD tags into `ACCESS_AUD` in `wrangler.toml` and redeploy. |
| Media upload returns 503 | Enable R2 and add the binding, then redeploy. |
| Public site shows old content | Check **Publish** on the Dashboard, then **Clear cache**; the bootstrap cache also expires in 60 seconds. |
| Staging host shows production code / old build | Confirm `staging.bce-construction.com` is attached to `bce-construction-staging` (not `bce-construction`) and its CNAME points to `bce-construction-staging.pages.dev`; then redeploy staging. |
| Staging host returns 522 after moving the domain | The Pages domain is still initializing or the CNAME still targets the old project. Wait for the domain status to become `active`. |
| Quote form says “security check failed” | Check the Turnstile site key/secret and that the hostname is listed on the widget. |
| Worker deploy fails on R2 | The bucket does not exist yet; keep the binding commented out until R2 is enabled. |
| `wrangler pages deploy` goes to staging | Pass `--project-name=bce-construction --branch=main` explicitly. |
| Staging API returns `403 read_only` | Expected: `bce-api-staging` refuses admin/lead writes. Publish from `admin.bce-construction.com`. |
| Staging API 404s after the split | Deploy production first (`wrangler deploy --env production`, which releases the route), then `wrangler deploy` for staging. |
| A secret works in production but staging says missing | Secrets are per environment: `npx wrangler secret put NAME` (staging) vs `npx wrangler secret put NAME --env production`. |
