import fs from 'node:fs'
import path from 'node:path'
import type { Context } from 'hono'
import type { DatabaseSync } from 'node:sqlite'
import { getAdmin } from '../auth.ts'
import { contentMode, getBootstrapPayload, parseSettings, serializeDocument } from '../content.ts'
import { filePathForKey } from './media.ts'
import {
  cleanString,
  hashIp,
  HttpError,
  isContentType,
  nowIso,
  pageParams,
  randomId,
  type DocumentRow,
  type ServerConfig,
} from '../types.ts'

const TURNSTILE_VERIFY = 'https://challenges.cloudflare.com/turnstile/v0/siteverify'
const LEAD_LIMIT_PER_HOUR = 8
const DEFAULT_HR_EMAIL = 'bce.hr.1990@gmail.com'
const LEAD_FILE_MAX_BYTES = 8 * 1024 * 1024
const LEAD_FILE_TOTAL_BYTES = 16 * 1024 * 1024
const LEAD_FILE_MAX_COUNT = 4

const FILE_BY_MIME: Record<string, string> = {
  'application/pdf': 'pdf',
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'application/acad': 'dwg',
  'image/vnd.dwg': 'dwg',
  'application/dxf': 'dxf',
  'image/vnd.dxf': 'dxf',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': 'xlsx',
  'application/vnd.ms-excel': 'xls',
  'application/msword': 'doc',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': 'docx',
}

const FILE_BY_EXTENSION: Record<string, string> = {
  pdf: 'pdf',
  jpg: 'jpg',
  jpeg: 'jpg',
  png: 'png',
  webp: 'webp',
  dwg: 'dwg',
  dxf: 'dxf',
  xlsx: 'xlsx',
  xls: 'xls',
  doc: 'doc',
  docx: 'docx',
}

const requestIp = (c: Context) =>
  c.req.header('cf-connecting-ip') ||
  c.req.header('x-forwarded-for')?.split(',')[0]?.trim() ||
  '127.0.0.1'

const requestMode = (c: Context, config: ServerConfig) => {
  const url = new URL(c.req.url)
  const queryMode = url.searchParams.get('mode')
  if (queryMode === 'staging') return 'staging' as const
  if (queryMode === 'production') return 'production' as const
  return contentMode(url.hostname, config.environment)
}

const verifyTurnstile = async (token: string | undefined, ip: string, config: ServerConfig) => {
  if (!config.turnstileSecret) return config.environment !== 'production'
  if (!token) return false
  const body = new FormData()
  body.append('secret', config.turnstileSecret)
  body.append('response', token)
  body.append('remoteip', ip)
  const response = await fetch(TURNSTILE_VERIFY, { method: 'POST', body })
  if (!response.ok) return false
  const result = (await response.json()) as { success?: boolean }
  return result.success === true
}

const bumpRateLimit = (db: DatabaseSync, key: string, windowMs: number) => {
  const now = Date.now()
  const cutoff = now - windowMs
  const row = db
    .prepare(
      `INSERT INTO rate_limits (key, count, window_start) VALUES (?, 1, ?)
       ON CONFLICT(key) DO UPDATE SET
         count = CASE WHEN window_start < ? THEN 1 ELSE count + 1 END,
         window_start = CASE WHEN window_start < ? THEN ? ELSE window_start END
       RETURNING count`,
    )
    .get(key, now, cutoff, cutoff, now) as { count: number } | undefined
  return row?.count ?? 1
}

const hrRecipients = (config: ServerConfig) =>
  (config.hrEmail || DEFAULT_HR_EMAIL)
    .split(',')
    .map((v) => v.trim())
    .filter(Boolean)

const leadLines = (lead: Record<string, unknown>) =>
  [
    lead.kind === 'careers' ? 'New BCE job application' : `New BCE ${lead.kind ?? 'quote'} request`,
    lead.role ? `Role: ${lead.role}` : '',
    lead.name ? `Name: ${lead.name}` : '',
    lead.phone ? `Phone: ${lead.phone}` : '',
    lead.email ? `Email: ${lead.email}` : '',
    lead.company ? `Company: ${lead.company}` : '',
    lead.service ? `Service: ${lead.service}` : '',
    lead.location ? `Location: ${lead.location}` : '',
    lead.message ? `Message: ${String(lead.message).slice(0, 900)}` : '',
    Array.isArray(lead.attachments) && lead.attachments.length ? `Files: ${lead.attachments.join(', ')}` : '',
    `ID: ${lead.id}`,
  ].filter(Boolean)

const notifyTelegram = async (config: ServerConfig, lines: string[]) => {
  if (!config.telegramBotToken || !config.telegramChatId) return
  await fetch(`https://api.telegram.org/bot${config.telegramBotToken}/sendMessage`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      chat_id: config.telegramChatId,
      text: lines.join('\n'),
      disable_web_page_preview: true,
    }),
  }).catch(() => undefined)
}

const escapeHtml = (value: string) =>
  value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

const notifyEmail = async (config: ServerConfig, lead: Record<string, unknown>, lines: string[]) => {
  if (!config.resendApiKey) return
  const to =
    lead.kind === 'careers'
      ? hrRecipients(config)
      : (config.leadsEmailTo ?? '')
          .split(',')
          .map((v) => v.trim())
          .filter(Boolean)
  if (!to.length) return
  const who = String(lead.name ?? lead.phone ?? lead.email ?? 'website visitor')
  const subject =
    lead.kind === 'careers'
      ? `New BCE job application${lead.role ? ` — ${String(lead.role)}` : ''} — ${who}`
      : `New BCE ${String(lead.kind ?? 'quote')} request — ${who}`
  await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { authorization: `Bearer ${config.resendApiKey}`, 'content-type': 'application/json' },
    body: JSON.stringify({
      from: config.leadsEmailFrom || 'BCE Website <onboarding@resend.dev>',
      to,
      subject,
      text: lines.join('\n'),
      html: `<pre style="font:14px/1.65 ui-monospace,SFMono-Regular,Menlo,monospace;white-space:pre-wrap">${escapeHtml(lines.join('\n'))}</pre>`,
      ...(lead.email ? { reply_to: String(lead.email) } : {}),
    }),
  }).catch(() => undefined)
}

const acknowledgeApplicant = async (config: ServerConfig, name: string, to: string, role: string) => {
  if (!config.resendApiKey) return
  const hr = hrRecipients(config)[0]
  await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { authorization: `Bearer ${config.resendApiKey}`, 'content-type': 'application/json' },
    body: JSON.stringify({
      from: config.leadsEmailFrom || 'BCE HR <onboarding@resend.dev>',
      to: [to],
      ...(hr ? { reply_to: hr } : {}),
      subject: `BCE received your application${role ? ` — ${role}` : ''}`,
      text: `Dear ${name || 'applicant'},\n\nThank you for applying to BCE., Ltd.${role ? ` for the ${role} role` : ''}. Our HR team has received your application and will contact you if your experience matches the role.\n\nBCE., Ltd.\nAng Village, Sangkat O'Char, Battambang\n012 932 700`,
    }),
  }).catch(() => undefined)
}

export const notifyChannels = (config: ServerConfig) => {
  const channels: string[] = []
  if (config.telegramBotToken && config.telegramChatId) channels.push('telegram')
  if (config.resendApiKey && config.leadsEmailTo) channels.push('email')
  return channels.length ? channels.join('+') : 'none'
}

const attachmentExtension = (file: File) => {
  const byMime = FILE_BY_MIME[file.type.toLowerCase()]
  if (byMime) return byMime
  const extension = (file.name.split('.').pop() ?? '').toLowerCase()
  return FILE_BY_EXTENSION[extension] ?? ''
}

const attachmentKey = (leadId: string, index: number, file: File, extension: string) => {
  const now = new Date()
  const folder = `leads/${now.getUTCFullYear()}/${String(now.getUTCMonth() + 1).padStart(2, '0')}`
  const base =
    (file.name || 'file')
      .replace(/\.[^.]+$/, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 60) || 'file'
  return `${folder}/${leadId}-${index}-${base}.${extension}`
}

export const health = (db: DatabaseSync, config: ServerConfig) => {
  let dbOk = false
  try {
    db.prepare('SELECT 1').get()
    dbOk = true
  } catch {
    dbOk = false
  }
  return {
    ok: dbOk,
    environment: config.environment,
    runtime: 'node-sqlite',
    services: {
      sqlite: dbOk ? 'ok' : 'error',
      media: 'local-disk',
      notifications: notifyChannels(config),
    },
    time: nowIso(),
  }
}

const PUBLIC_CACHE = 'public, max-age=30, s-maxage=120, stale-while-revalidate=600'

/** If-None-Match uses weak comparison; Cloudflare weakens ETags when it compresses. */
const ifNoneMatchMatches = (header: string | undefined, etag: string) => {
  if (!header) return false
  return header.split(',').some((tag) => {
    const candidate = tag.trim()
    return candidate === '*' || candidate.replace(/^W\//, '') === etag
  })
}

export const bootstrap = (c: Context, db: DatabaseSync, config: ServerConfig) => {
  const mode = requestMode(c, config)
  const payload = getBootstrapPayload(db, config, mode)
  if (ifNoneMatchMatches(c.req.header('if-none-match'), payload.etag)) {
    return c.body(null, 304, { etag: payload.etag, 'cache-control': PUBLIC_CACHE })
  }
  return new Response(payload.body, {
    status: 200,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      etag: payload.etag,
      'cache-control': PUBLIC_CACHE,
    },
  })
}

const documentColumns = `id, type, slug, status, sort, stage_sort, data, km, stage_data, stage_km, stage_status,
  stage_updated_at, stage_updated_by, created_at, updated_at, updated_by`

const publishedWhere = (mode: 'production' | 'staging') =>
  mode === 'staging'
    ? `archived_at IS NULL AND (status = 'published' OR stage_status IS NOT NULL) AND (stage_status IS NULL OR stage_status != 'deleted')`
    : `archived_at IS NULL AND status = 'published'`

export const listPublished = (c: Context, db: DatabaseSync, config: ServerConfig, type: string) => {
  if (!isContentType(type)) throw new HttpError(404, 'Unknown content type', 'unknown_type')
  const mode = requestMode(c, config)
  const { limit, offset } = pageParams(new URL(c.req.url))
  const where = publishedWhere(mode)
  const rows = db
    .prepare(
      `SELECT ${documentColumns} FROM documents WHERE type = ? AND ${where}
       ORDER BY ${mode === 'staging' ? 'COALESCE(stage_sort, sort)' : 'sort'} ASC, updated_at DESC LIMIT ? OFFSET ?`,
    )
    .all(type, limit, offset) as unknown as DocumentRow[]
  const count = db.prepare(`SELECT COUNT(*) AS n FROM documents WHERE type = ? AND ${where}`).get(type) as {
    n: number
  }
  return c.json(
    {
      ok: true,
      type,
      mode,
      total: count?.n ?? 0,
      limit,
      offset,
      items: rows.map((row) => serializeDocument(row, mode)),
    },
    200,
    { 'cache-control': PUBLIC_CACHE },
  )
}

export const getPublished = (c: Context, db: DatabaseSync, config: ServerConfig, type: string, slug: string) => {
  if (!isContentType(type)) throw new HttpError(404, 'Unknown content type', 'unknown_type')
  const mode = requestMode(c, config)
  const where = publishedWhere(mode)
  const row = db
    .prepare(`SELECT ${documentColumns} FROM documents WHERE type = ? AND slug = ? AND ${where}`)
    .get(type, slug) as unknown as DocumentRow | undefined
  if (!row) throw new HttpError(404, 'Not found', 'not_found')
  return c.json({ ok: true, item: serializeDocument(row, mode) })
}

export const publicSettings = (c: Context, db: DatabaseSync, config: ServerConfig) => {
  const mode = requestMode(c, config)
  const rows = db.prepare('SELECT key, value, stage_value FROM settings ORDER BY key').all() as {
    key: string
    value: string
    stage_value: string | null
  }[]
  return c.json({ ok: true, mode, settings: parseSettings(rows, mode) }, 200, { 'cache-control': PUBLIC_CACHE })
}

export const adminMe = async (c: Context, config: ServerConfig) => {
  const admin = await getAdmin(c, config)
  if (!admin) {
    return c.json(
      {
        ok: false,
        authenticated: false,
        loginUrl: '/api/admin/auth/telegram/start',
        error: { code: 'unauthenticated', message: 'Sign in with Telegram to continue' },
      },
      401,
    )
  }
  return c.json({
    ok: true,
    authenticated: true,
    email: admin.email,
    telegramId: admin.telegramId,
    username: admin.username,
    phoneNumber: admin.phoneNumber,
    name: admin.name,
    picture: admin.picture,
    source: admin.source,
    role: admin.role,
    permissions: ['content:read', 'content:write', 'leads:read', 'leads:write', 'media:write', 'settings:write'],
    admin,
  })
}

export const createLead = async (c: Context, db: DatabaseSync, config: ServerConfig) => {
  if (config.readOnly) {
    throw new HttpError(403, 'Staging is read-only. Submit requests on the live site.', 'read_only')
  }

  const contentType = c.req.header('content-type') ?? ''
  let body: Record<string, unknown> = {}
  const files: File[] = []

  if (contentType.includes('multipart/form-data')) {
    const form = await c.req.formData()
    for (const [key, value] of form.entries()) {
      if (value instanceof File) {
        if (value.size > 0) files.push(value)
      } else {
        body[key] = value
      }
    }
  } else {
    body = (await c.req.json().catch(() => {
      throw new HttpError(400, 'Expected a JSON body', 'invalid_json')
    })) as Record<string, unknown>
  }

  if (files.length > LEAD_FILE_MAX_COUNT) {
    throw new HttpError(413, `Please attach at most ${LEAD_FILE_MAX_COUNT} files`, 'too_many_files')
  }
  let totalBytes = 0
  for (const file of files) {
    if (file.size > LEAD_FILE_MAX_BYTES) {
      throw new HttpError(413, `“${file.name}” is larger than 8 MB`, 'file_too_large')
    }
    totalBytes += file.size
    if (!attachmentExtension(file)) {
      throw new HttpError(415, `Unsupported file type: ${file.name}`, 'unsupported_file_type')
    }
  }
  if (totalBytes > LEAD_FILE_TOTAL_BYTES) {
    throw new HttpError(413, 'Attachments are larger than 16 MB in total', 'files_too_large')
  }

  if (typeof body.website === 'string' && body.website.trim()) {
    return c.json({ ok: true, id: 'accepted' }, 201)
  }

  const ip = requestIp(c)
  const ipHash = hashIp(ip)
  const count = bumpRateLimit(db, `lead:${ipHash}`, 60 * 60 * 1000)
  if (count > LEAD_LIMIT_PER_HOUR) {
    throw new HttpError(429, 'Too many requests from this network. Please call or try again later.', 'rate_limited')
  }

  const token = cleanString(body.turnstileToken ?? body['cf-turnstile-response'], 4000)
  const verified = await verifyTurnstile(token, ip, config)
  if (!verified) {
    throw new HttpError(400, 'Please complete the human verification check.', 'turnstile_failed')
  }

  const kind = cleanString(body.kind, 40) ?? 'quote'
  const name = cleanString(body.name, 160) ?? null
  const phone = cleanString(body.phone, 80) ?? null
  const email = cleanString(body.email, 160) ?? null
  const company = cleanString(body.company, 160) ?? null
  const service = cleanString(body.service, 160) ?? null
  const project = cleanString(body.project, 160) ?? null
  const location = cleanString(body.location, 160) ?? null
  const message = cleanString(body.message, 4000) ?? null
  const source = cleanString(body.source, 200) ?? c.req.header('referer') ?? null
  const role = cleanString(body.role, 160) ?? null

  if (!name && !phone && !email) {
    throw new HttpError(400, 'Please provide your name and a phone number or email address.', 'missing_contact')
  }

  const id = randomId('lead_')
  const savedFiles: { key: string; name: string; size: number; type: string }[] = []
  for (const [index, file] of files.entries()) {
    const ext = attachmentExtension(file)
    const key = attachmentKey(id, index, file, ext)
    const dest = filePathForKey(config, key)
    fs.mkdirSync(path.dirname(dest), { recursive: true })
    fs.writeFileSync(dest, Buffer.from(await file.arrayBuffer()))
    savedFiles.push({ key, name: file.name, size: file.size, type: file.type || ext })
  }

  const now = nowIso()
  const payload = {
    ...body,
    turnstileToken: undefined,
    'cf-turnstile-response': undefined,
    website: undefined,
    ...(savedFiles.length ? { files: savedFiles } : {}),
  }

  db.prepare(
    `INSERT INTO leads
      (id, kind, status, name, phone, email, company, service, project, location, message, payload, source, ip_hash, user_agent, created_at, updated_at)
     VALUES (?, ?, 'new', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    id,
    kind,
    name,
    phone,
    email,
    company,
    service,
    project,
    location,
    message,
    JSON.stringify(payload),
    source,
    ipHash,
    cleanString(c.req.header('user-agent'), 300) ?? null,
    now,
    now,
  )

  const lines = leadLines({
    id,
    kind,
    role,
    name,
    phone,
    email,
    company,
    service,
    location,
    message,
    attachments: savedFiles.map((f) => `${f.name} (${Math.round(f.size / 1024)} KB)`),
  })
  Promise.all([
    notifyTelegram(config, lines),
    notifyEmail(config, { id, kind, role, name, phone, email }, lines),
    kind === 'careers' && email ? acknowledgeApplicant(config, name ?? '', email, role ?? '') : Promise.resolve(),
  ]).catch(() => undefined)

  return c.json({ ok: true, id, files: savedFiles.length }, 201)
}
