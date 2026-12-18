import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import type { Context } from 'hono'
import { getAllowedTelegramAdmins, isTelegramAuthConfigured, normalizeCambodianPhone, requireAdmin } from '../auth.ts'
import { bumpContentVersion, DEFAULT_SETTINGS, invalidateBootstrap, parseSettings } from '../content.ts'
import { mediaUrl, permanentlyDeleteMediaRow } from './media.ts'
import {
  clamp,
  cleanString,
  HttpError,
  isContentType,
  nowIso,
  pageParams,
  randomId,
  safeJson,
  slugify,
  titleFor,
  isAdminRole,
  type AdminIdentity,
  type AdminRole,
  type AdminUserRow,
  type DocumentRow,
  type ServerConfig,
} from '../types.ts'

export const audit = (
  db: DatabaseSync,
  admin: AdminIdentity,
  action: string,
  resourceType: string,
  resourceId: string,
  detail: unknown,
) => {
  db.prepare(
    `INSERT INTO audit_log (id, actor, action, resource_type, resource_id, detail, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    randomId('aud_'),
    admin.email,
    action,
    resourceType,
    resourceId,
    JSON.stringify(detail).slice(0, 4000),
    nowIso(),
  )
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const validEmail = (value: unknown): string | undefined => {
  const trimmed = typeof value === 'string' ? value.trim() : ''
  return EMAIL_RE.test(trimmed) ? trimmed : undefined
}
const replyToFor = (config: ServerConfig, admin: AdminIdentity) =>
  validEmail(admin.email) ?? validEmail(config.leadsEmailTo)

const parseBody = async <T>(c: Context): Promise<T> => {
  try {
    return (await c.req.json()) as T
  } catch {
    throw new HttpError(400, 'Expected a JSON body', 'invalid_json')
  }
}

const validateSlug = (value: unknown, fallback?: string) => {
  const raw = typeof value === 'string' && value.trim() ? value : fallback
  const slug = slugify(String(raw ?? ''))
  if (!slug || slug.length < 2) throw new HttpError(400, 'A slug of at least 2 characters is required', 'invalid_slug')
  return slug.slice(0, 80)
}

const validateData = (value: unknown) => {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new HttpError(400, 'Document data must be an object', 'invalid_data')
  }
  const text = JSON.stringify(value)
  if (text.length > 200_000) throw new HttpError(413, 'Document is too large (200 KB max)', 'too_large')
  return value as Record<string, unknown>
}

const validateKm = (value: unknown) => (value ? validateData(value) : null)

const stageStatusFor = (value: unknown): 'draft' | 'staged' => (value === 'draft' ? 'draft' : 'staged')

const slugFromData = (data: Record<string, unknown>) =>
  cleanString(data.slug, 80) ?? cleanString(data.id, 80) ?? undefined

const identifier = (type: string, slug: string) => `${type}:${slug}`

const documentColumns = `id, type, slug, status, sort, stage_sort, data, km, stage_data, stage_km, stage_status,
  stage_updated_at, stage_updated_by, created_at, updated_at, updated_by`

const displayStatus = (row: DocumentRow) =>
  row.stage_status === 'deleted' ? 'deleted' : row.stage_status ?? row.status

export const adminOverview = async (c: Context, db: DatabaseSync, config: ServerConfig) => {
  const admin = await requireAdmin(c, config)

  const byType = db
    .prepare(
      `SELECT type, status, stage_status, COUNT(*) AS n
       FROM documents WHERE archived_at IS NULL
       GROUP BY type, status, stage_status ORDER BY type`,
    )
    .all() as { type: string; status: string; stage_status: string | null; n: number }[]

  const leadStats = db
    .prepare(`SELECT status, COUNT(*) AS n FROM leads WHERE archived_at IS NULL GROUP BY status ORDER BY status`)
    .all() as { status: string; n: number }[]

  const media = db
    .prepare(`SELECT COUNT(*) AS n, COALESCE(SUM(size), 0) AS bytes FROM media WHERE archived_at IS NULL`)
    .get() as { n: number; bytes: number }

  const archivedCounts = db
    .prepare(
      `SELECT
         (SELECT COUNT(*) FROM documents WHERE archived_at IS NOT NULL) AS content,
         (SELECT COUNT(*) FROM leads WHERE archived_at IS NOT NULL) AS leads,
         (SELECT COUNT(*) FROM media WHERE archived_at IS NOT NULL) AS media`,
    )
    .get() as { content: number; leads: number; media: number }

  const recentAudit = db
    .prepare(`SELECT actor, action, resource_type, resource_id, detail, created_at FROM audit_log ORDER BY created_at DESC LIMIT 12`)
    .all()

  const versions = db
    .prepare(`SELECT key, value FROM meta WHERE key IN ('content_version','staging_version')`)
    .all() as { key: string; value: string }[]

  const leadTotal = db.prepare('SELECT COUNT(*) AS n FROM leads WHERE archived_at IS NULL').get() as { n: number }

  const pending = db
    .prepare(
      `SELECT ((SELECT COUNT(*) FROM documents WHERE archived_at IS NULL AND stage_status IN ('staged','deleted'))
        + (SELECT COUNT(*) FROM settings WHERE stage_value IS NOT NULL)) AS n`,
    )
    .get() as { n: number }

  const counts: Record<string, { published: number; staged: number; draft: number; deleted: number }> = {}
  for (const row of byType) {
    counts[row.type] ??= { published: 0, staged: 0, draft: 0, deleted: 0 }
    if (row.status === 'published') counts[row.type].published += row.n
    if (row.stage_status === 'deleted') counts[row.type].deleted += row.n
    else if (row.stage_status === 'staged') counts[row.type].staged += row.n
    else if (row.stage_status === 'draft') counts[row.type].draft += row.n
    else if (row.status === 'draft') counts[row.type].draft += row.n
  }

  const versionMap = Object.fromEntries(versions.map((row) => [row.key, row.value]))

  return c.json({
    ok: true,
    admin: { email: admin.email, source: admin.source },
    contentVersion: versionMap.content_version ?? '1',
    stagingVersion: versionMap.staging_version ?? '1',
    pendingPublish: pending?.n ?? 0,
    counts,
    leads: {
      total: leadTotal?.n ?? 0,
      byStatus: Object.fromEntries(leadStats.map((row) => [row.status, row.n])),
    },
    media: { count: media?.n ?? 0, bytes: media?.bytes ?? 0 },
    archived: {
      total: (archivedCounts?.content ?? 0) + (archivedCounts?.leads ?? 0) + (archivedCounts?.media ?? 0),
      content: archivedCounts?.content ?? 0,
      leads: archivedCounts?.leads ?? 0,
      media: archivedCounts?.media ?? 0,
    },
    recentAudit,
    services: {
      database: 'ok',
      media: 'ok',
      access: isTelegramAuthConfigured(config) ? 'telegram_oidc' : 'local',
      turnstile: config.turnstileSecret ? 'enforced' : 'optional',
    },
  })
}

export const listContent = async (c: Context, db: DatabaseSync, config: ServerConfig, type: string) => {
  await requireAdmin(c, config)
  if (!isContentType(type)) throw new HttpError(404, 'Unknown content type', 'unknown_type')
  const url = new URL(c.req.url)
  const { limit, offset } = pageParams(url)
  const status = url.searchParams.get('status')
  const q = cleanString(url.searchParams.get('q'), 120)

  const where: string[] = ['type = ?', 'archived_at IS NULL']
  const params: (string | number)[] = [type]
  if (status === 'published') {
    where.push("status = 'published' AND stage_status IS NULL")
  } else if (status === 'staged') {
    where.push("stage_status = 'staged'")
  } else if (status === 'draft') {
    where.push("(stage_status = 'draft' OR (stage_status IS NULL AND status = 'draft'))")
  } else if (status === 'deleted') {
    where.push("stage_status = 'deleted'")
  }
  if (q) {
    where.push('(slug LIKE ? OR data LIKE ? OR COALESCE(stage_data, "") LIKE ?)')
    params.push(`%${q}%`, `%${q}%`, `%${q}%`)
  }
  const clause = where.join(' AND ')

  const rows = db
    .prepare(
      `SELECT ${documentColumns} FROM documents WHERE ${clause}
       ORDER BY COALESCE(stage_sort, sort) ASC, updated_at DESC LIMIT ? OFFSET ?`,
    )
    .all(...params, limit, offset) as unknown as DocumentRow[]

  const count = db.prepare(`SELECT COUNT(*) AS n FROM documents WHERE ${clause}`).get(...params) as { n: number }

  return c.json({
    ok: true,
    type,
    total: count?.n ?? 0,
    limit,
    offset,
    items: rows.map((row) => {
      const data = safeJson<Record<string, unknown>>(row.stage_data ?? row.data, {})
      const excerpt =
        typeof data.summary === 'string'
          ? data.summary
          : typeof data.excerpt === 'string'
            ? data.excerpt
            : typeof data.tagline === 'string'
              ? data.tagline
              : typeof data.subtitle === 'string'
                ? data.subtitle
                : undefined
      const image =
        typeof data.image === 'string'
          ? data.image
          : typeof data.coverImage === 'string'
            ? data.coverImage
            : typeof data.heroImage === 'string'
              ? data.heroImage
              : undefined
      return {
        id: row.id,
        type: row.type,
        slug: row.slug,
        status: displayStatus(row),
        live: row.status === 'published',
        publishedStatus: row.status,
        stageStatus: row.stage_status,
        hasStage: row.stage_data !== null || row.stage_status !== null,
        hasKm: Boolean(row.km || row.stage_km),
        sort: row.stage_sort ?? row.sort,
        title: titleFor(data, row.slug),
        excerpt,
        image,
        updatedAt: row.stage_updated_at ?? row.updated_at,
        updatedBy: row.stage_updated_by ?? row.updated_by,
        publishedAt: row.updated_at,
        data,
      }
    }),
  })
}

export const getContent = async (c: Context, db: DatabaseSync, config: ServerConfig, type: string, slug: string) => {
  await requireAdmin(c, config)
  if (!isContentType(type)) throw new HttpError(404, 'Unknown content type', 'unknown_type')
  const row = db
    .prepare(`SELECT ${documentColumns} FROM documents WHERE type = ? AND slug = ? AND archived_at IS NULL`)
    .get(type, slug) as unknown as DocumentRow | undefined
  if (!row) throw new HttpError(404, 'Document not found', 'not_found')
  const published = safeJson<Record<string, unknown>>(row.data, {})
  const staged = row.stage_data ? safeJson<Record<string, unknown>>(row.stage_data, {}) : null
  return c.json({
    ok: true,
    id: row.id,
    type: row.type,
    slug: row.slug,
    status: displayStatus(row),
    publishedStatus: row.status,
    stageStatus: row.stage_status,
    hasStage: row.stage_data !== null || row.stage_status !== null,
    hasKm: Boolean(row.km || row.stage_km),
    sort: row.stage_sort ?? row.sort,
    publishedSort: row.sort,
    data: staged ?? published,
    km: row.km ? safeJson<Record<string, unknown>>(row.km, {}) : null,
    publishedData: published,
    stageKm: row.stage_km ? safeJson<Record<string, unknown>>(row.stage_km, {}) : null,
    stageData: staged,
    createdAt: row.created_at,
    updatedAt: row.stage_updated_at ?? row.updated_at,
    updatedBy: row.stage_updated_by ?? row.updated_by,
  })
}

export const upsertContent = async (
  c: Context,
  db: DatabaseSync,
  config: ServerConfig,
  type: string,
  existingSlug?: string,
) => {
  const admin = await requireAdmin(c, config)
  if (!isContentType(type)) throw new HttpError(404, 'Unknown content type', 'unknown_type')
  const body = await parseBody<{ slug?: string; status?: string; sort?: number; data?: unknown; km?: unknown }>(c)
  const data = validateData(body.data)
  const km = validateKm(body.km)
  const slug = validateSlug(existingSlug ?? body.slug ?? slugFromData(data) ?? titleFor(data, ''))
  const stageStatus = stageStatusFor(body.status)
  const sort = Number.isFinite(Number(body.sort)) ? clamp(Number(body.sort), -9999, 99999) : 0
  const now = nowIso()

  if (type === 'vacancies' || type === 'resources') data.id = slug
  else if (!data.slug) data.slug = slug

  const existing = db
    .prepare('SELECT id, status FROM documents WHERE type = ? AND slug = ?')
    .get(type, existingSlug ?? slug) as { id: string; status: string } | undefined

  if (existing) {
    db.prepare(
      `UPDATE documents SET slug = ?, stage_sort = ?, stage_data = ?, stage_km = ?, stage_status = ?,
         stage_updated_at = ?, stage_updated_by = ?, updated_at = ?, updated_by = ?, archived_at = NULL, archived_by = NULL
       WHERE type = ? AND slug = ?`,
    ).run(
      slug,
      sort,
      JSON.stringify(data),
      km ? JSON.stringify(km) : null,
      stageStatus,
      now,
      admin.email,
      now,
      admin.email,
      type,
      existingSlug ?? slug,
    )
  } else {
    db.prepare(
      `INSERT INTO documents
        (id, type, slug, status, sort, stage_sort, data, km, stage_data, stage_km, stage_status, stage_updated_at, stage_updated_by, created_at, updated_at, updated_by)
       VALUES (?, ?, ?, 'draft', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      identifier(type, slug),
      type,
      slug,
      sort,
      sort,
      JSON.stringify(data),
      km ? JSON.stringify(km) : null,
      JSON.stringify(data),
      km ? JSON.stringify(km) : null,
      stageStatus,
      now,
      admin.email,
      now,
      now,
      admin.email,
    )
  }

  audit(db, admin, 'stage', type, slug, { stageStatus, sort, hasKm: Boolean(km) })
  const version = bumpContentVersion(db, 'staging')
  invalidateBootstrap('staging')
  return c.json({ ok: true, id: identifier(type, slug), type, slug, status: stageStatus, version }, 201)
}

export const patchContent = async (
  c: Context,
  db: DatabaseSync,
  config: ServerConfig,
  type: string,
  slug: string,
) => {
  const admin = await requireAdmin(c, config)
  if (!isContentType(type)) throw new HttpError(404, 'Unknown content type', 'unknown_type')
  const row = db
    .prepare(`SELECT ${documentColumns} FROM documents WHERE type = ? AND slug = ? AND archived_at IS NULL`)
    .get(type, slug) as unknown as DocumentRow | undefined
  if (!row) throw new HttpError(404, 'Document not found', 'not_found')

  const body = await parseBody<{ slug?: string; status?: string; sort?: number; data?: unknown; km?: unknown }>(c)
  const current = safeJson<Record<string, unknown>>(row.stage_data ?? row.data, {})
  const nextData = body.data !== undefined ? validateData({ ...current, ...(body.data as object) }) : current
  const nextKm =
    body.km !== undefined
      ? validateKm(body.km)
      : row.stage_km
        ? safeJson<Record<string, unknown>>(row.stage_km, {})
        : row.km
          ? safeJson<Record<string, unknown>>(row.km, {})
          : null
  const nextSlug = body.slug ? validateSlug(body.slug) : row.slug
  const stageStatus = body.status !== undefined ? stageStatusFor(body.status) : row.stage_status ?? 'staged'
  const nextSort =
    body.sort !== undefined ? clamp(Number(body.sort), -9999, 99999) : row.stage_sort ?? row.sort
  const now = nowIso()

  db.prepare(
    `UPDATE documents SET slug = ?, stage_sort = ?, stage_data = ?, stage_km = ?, stage_status = ?,
       stage_updated_at = ?, stage_updated_by = ?
     WHERE type = ? AND slug = ?`,
  ).run(
    nextSlug,
    nextSort,
    JSON.stringify(nextData),
    nextKm ? JSON.stringify(nextKm) : null,
    stageStatus,
    now,
    admin.email,
    type,
    slug,
  )

  audit(db, admin, 'stage:patch', type, nextSlug, { stageStatus, sort: nextSort })
  const version = bumpContentVersion(db, 'staging')
  invalidateBootstrap('staging')
  return c.json({ ok: true, slug: nextSlug, status: stageStatus, version })
}

export const deleteContent = async (
  c: Context,
  db: DatabaseSync,
  config: ServerConfig,
  type: string,
  slug: string,
) => {
  const admin = await requireAdmin(c, config)
  if (!isContentType(type)) throw new HttpError(404, 'Unknown content type', 'unknown_type')
  const row = db
    .prepare('SELECT id, status FROM documents WHERE type = ? AND slug = ? AND archived_at IS NULL')
    .get(type, slug) as { id: string; status: string } | undefined
  if (!row) throw new HttpError(404, 'Document not found', 'not_found')

  const now = nowIso()
  db.prepare(
    `UPDATE documents SET archived_at = ?, archived_by = ?, stage_status = NULL, stage_updated_at = ?, stage_updated_by = ?
     WHERE id = ?`,
  ).run(now, admin.email, now, admin.email, row.id)

  audit(db, admin, 'content:archive', type, slug, {})
  const version = bumpContentVersion(db, 'staging')
  if (row.status === 'published') bumpContentVersion(db, 'production')
  invalidateBootstrap()
  return c.json({ ok: true, archived: true, version })
}

export const duplicateContent = async (
  c: Context,
  db: DatabaseSync,
  config: ServerConfig,
  type: string,
  slug: string,
) => {
  const admin = await requireAdmin(c, config)
  if (!isContentType(type)) throw new HttpError(404, 'Unknown content type', 'unknown_type')
  const row = db
    .prepare('SELECT data, km, stage_data, stage_km, sort, stage_sort FROM documents WHERE type = ? AND slug = ? AND archived_at IS NULL')
    .get(type, slug) as
    | { data: string; km: string | null; stage_data: string | null; stage_km: string | null; sort: number; stage_sort: number | null }
    | undefined
  if (!row) throw new HttpError(404, 'Document not found', 'not_found')

  const data = safeJson<Record<string, unknown>>(row.stage_data ?? row.data, {})
  const km = row.stage_km ?? row.km
  const copySlug = validateSlug(`${slug}-copy-${randomId('').slice(0, 4)}`)
  if (typeof data.title === 'string') data.title = `${data.title} (Copy)`
  else if (typeof data.name === 'string') data.name = `${data.name} (Copy)`
  if (type === 'vacancies' || type === 'resources') data.id = copySlug
  else data.slug = copySlug
  const sort = (row.stage_sort ?? row.sort) + 1
  const now = nowIso()

  db.prepare(
    `INSERT INTO documents
      (id, type, slug, status, sort, stage_sort, data, km, stage_data, stage_km, stage_status, stage_updated_at, stage_updated_by, created_at, updated_at, updated_by)
     VALUES (?, ?, ?, 'draft', ?, ?, ?, ?, ?, ?, 'draft', ?, ?, ?, ?, ?)`,
  ).run(
    identifier(type, copySlug),
    type,
    copySlug,
    sort,
    sort,
    JSON.stringify(data),
    km,
    JSON.stringify(data),
    km,
    now,
    admin.email,
    now,
    now,
    admin.email,
  )

  audit(db, admin, 'duplicate', type, copySlug, { source: slug })
  bumpContentVersion(db, 'staging')
  invalidateBootstrap('staging')
  return c.json({ ok: true, slug: copySlug, status: 'draft' }, 201)
}

export const promoteContent = async (
  c: Context,
  db: DatabaseSync,
  config: ServerConfig,
  type: string,
  slug: string,
) => {
  const admin = await requireAdmin(c, config)
  if (!isContentType(type)) throw new HttpError(404, 'Unknown content type', 'unknown_type')
  const row = db
    .prepare(`SELECT ${documentColumns} FROM documents WHERE type = ? AND slug = ? AND archived_at IS NULL`)
    .get(type, slug) as unknown as DocumentRow | undefined
  if (!row) throw new HttpError(404, 'Document not found', 'not_found')

  const now = nowIso()
  db.prepare(
    `UPDATE documents
     SET data = COALESCE(stage_data, data),
         km = COALESCE(stage_km, km),
         sort = COALESCE(stage_sort, sort),
         status = 'published',
         stage_data = NULL, stage_km = NULL, stage_sort = NULL, stage_status = NULL, stage_updated_at = NULL, stage_updated_by = NULL,
         updated_at = ?, updated_by = ?
     WHERE id = ?`,
  ).run(now, admin.email, row.id)

  audit(db, admin, 'promote', type, slug, {})
  const version = bumpContentVersion(db, 'production')
  bumpContentVersion(db, 'staging')
  invalidateBootstrap()
  return c.json({ ok: true, status: 'published', version })
}

export const publishStaging = async (c: Context, db: DatabaseSync, config: ServerConfig) => {
  const admin = await requireAdmin(c, config)
  const now = nowIso()

  const pubResult = db
    .prepare(
      `UPDATE documents
       SET data = COALESCE(stage_data, data),
           km = COALESCE(stage_km, km),
           sort = COALESCE(stage_sort, sort),
           status = 'published',
           stage_data = NULL, stage_km = NULL, stage_sort = NULL, stage_status = NULL, stage_updated_at = NULL, stage_updated_by = NULL,
           updated_at = ?, updated_by = ?
       WHERE archived_at IS NULL AND stage_status = 'staged'`,
    )
    .run(now, admin.email)

  const settingsResult = db
    .prepare(
      `UPDATE settings SET value = stage_value, stage_value = NULL, updated_at = ?, updated_by = ?
       WHERE stage_value IS NOT NULL`,
    )
    .run(now, admin.email)

  audit(db, admin, 'publish:staging', 'site', 'production', {
    published: pubResult.changes,
    settings: settingsResult.changes,
  })
  const version = bumpContentVersion(db, 'production')
  bumpContentVersion(db, 'staging')
  invalidateBootstrap()
  return c.json({
    ok: true,
    published: Number(pubResult.changes ?? 0),
    deleted: 0,
    settings: Number(settingsResult.changes ?? 0),
    version,
  })
}

export const reorderContent = async (c: Context, db: DatabaseSync, config: ServerConfig) => {
  const admin = await requireAdmin(c, config)
  const body = await parseBody<{
    type?: string
    slugs?: string[]
    items?: { type: string; slug: string; sort: number }[]
  }>(c)

  const updates: { type: string; slug: string; sort: number }[] = []
  if (Array.isArray(body.items) && body.items.length) {
    for (const item of body.items) {
      if (!item?.type || !isContentType(item.type) || !item.slug) continue
      updates.push({ type: item.type, slug: item.slug, sort: Number(item.sort) || 0 })
    }
  } else if (body.type && isContentType(body.type) && Array.isArray(body.slugs) && body.slugs.length) {
    body.slugs.forEach((slug, index) => {
      updates.push({ type: body.type!, slug, sort: (index + 1) * 10 })
    })
  }
  if (!updates.length) throw new HttpError(400, 'Items or slugs array is required', 'invalid_slugs')

  const now = nowIso()
  const stmt = db.prepare(
    `UPDATE documents SET stage_sort = ?, stage_status = COALESCE(stage_status, 'staged'), stage_updated_at = ?, stage_updated_by = ?
     WHERE type = ? AND slug = ? AND archived_at IS NULL`,
  )
  db.exec('BEGIN')
  try {
    for (const item of updates) {
      stmt.run(item.sort, now, admin.email, item.type, item.slug)
    }
    db.exec('COMMIT')
  } catch (err) {
    db.exec('ROLLBACK')
    throw err
  }

  const firstType = updates[0].type
  audit(db, admin, 'reorder', firstType, firstType, { count: updates.length })
  bumpContentVersion(db, 'staging')
  invalidateBootstrap('staging')
  return c.json({ ok: true, updated: updates.length })
}

export const importContent = async (c: Context, db: DatabaseSync, config: ServerConfig) => {
  const admin = await requireAdmin(c, config)
  const body = await parseBody<{
    documents?: { type: string; slug: string; status?: string; sort?: number; data: unknown; km?: unknown }[]
  }>(c)
  if (!Array.isArray(body.documents) || !body.documents.length) {
    throw new HttpError(400, 'documents array is required', 'invalid_import')
  }
  const now = nowIso()
  const stmt = db.prepare(
    `INSERT INTO documents
      (id, type, slug, status, sort, stage_sort, data, km, stage_data, stage_km, stage_status, stage_updated_at, stage_updated_by, created_at, updated_at, updated_by)
     VALUES (?, ?, ?, 'published', ?, NULL, ?, ?, NULL, NULL, NULL, NULL, NULL, ?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET
       stage_sort = excluded.sort,
       stage_data = excluded.data,
       stage_km = excluded.km,
       stage_status = 'staged',
       stage_updated_at = excluded.updated_at,
       stage_updated_by = excluded.updated_by`,
  )

  let imported = 0
  db.exec('BEGIN')
  try {
    for (const item of body.documents) {
      if (!isContentType(item.type)) continue
      const slug = validateSlug(item.slug)
      const data = validateData(item.data)
      const km = validateKm(item.km)
      const sort = Number.isFinite(Number(item.sort)) ? clamp(Number(item.sort), -9999, 99999) : 0
      stmt.run(
        identifier(item.type, slug),
        item.type,
        slug,
        sort,
        JSON.stringify(data),
        km ? JSON.stringify(km) : null,
        now,
        now,
        admin.email,
      )
      imported++
    }
    db.exec('COMMIT')
  } catch (err) {
    db.exec('ROLLBACK')
    throw err
  }

  audit(db, admin, 'import', 'content', 'bulk', { imported })
  const version = bumpContentVersion(db, 'staging')
  invalidateBootstrap()
  return c.json({ ok: true, imported, version })
}

export const listLeads = async (c: Context, db: DatabaseSync, config: ServerConfig) => {
  await requireAdmin(c, config)
  const url = new URL(c.req.url)
  const { limit, offset } = pageParams(url)
  const status = url.searchParams.get('status')
  const q = cleanString(url.searchParams.get('q'), 120)

  const where: string[] = ['archived_at IS NULL']
  const params: (string | number)[] = []
  if (status && ['new', 'contacted', 'quoted', 'won', 'closed', 'spam'].includes(status)) {
    where.push('status = ?')
    params.push(status)
  }
  if (q) {
    where.push('(name LIKE ? OR phone LIKE ? OR email LIKE ? OR company LIKE ? OR message LIKE ?)')
    params.push(`%${q}%`, `%${q}%`, `%${q}%`, `%${q}%`, `%${q}%`)
  }
  const clause = where.join(' AND ')

  const items = db
    .prepare(
      `SELECT id, kind, status, name, phone, email, company, service, project, location, message, source, notes, created_at, updated_at
       FROM leads WHERE ${clause} ORDER BY created_at DESC LIMIT ? OFFSET ?`,
    )
    .all(...params, limit, offset)
  const count = db.prepare(`SELECT COUNT(*) AS n FROM leads WHERE ${clause}`).get(...params) as { n: number }
  return c.json({ ok: true, total: count?.n ?? 0, limit, offset, items })
}

export const getLead = async (c: Context, db: DatabaseSync, config: ServerConfig, id: string) => {
  await requireAdmin(c, config)
  const row = db.prepare('SELECT * FROM leads WHERE id = ? AND archived_at IS NULL').get(id) as
    | (Record<string, unknown> & { payload?: string })
    | undefined
  if (!row) throw new HttpError(404, 'Enquiry not found', 'not_found')
  return c.json({ ok: true, lead: row })
}

export const patchLead = async (c: Context, db: DatabaseSync, config: ServerConfig, id: string) => {
  const admin = await requireAdmin(c, config)
  const body = await parseBody<{ status?: string; notes?: string }>(c)
  const status =
    body.status && ['new', 'contacted', 'quoted', 'won', 'closed', 'spam'].includes(body.status)
      ? body.status
      : null
  const notes = typeof body.notes === 'string' ? body.notes.slice(0, 4000) : null
  if (!status && notes === null) throw new HttpError(400, 'Nothing to update', 'empty_update')

  const now = nowIso()
  const result = db
    .prepare(
      `UPDATE leads SET status = COALESCE(?, status), notes = COALESCE(?, notes), updated_at = ?, updated_by = ?
       WHERE id = ? AND archived_at IS NULL`,
    )
    .run(status, notes, now, admin.email, id)
  if (!result.changes) throw new HttpError(404, 'Enquiry not found', 'not_found')

  audit(db, admin, 'lead:update', 'lead', id, { status, hasNotes: notes !== null })
  return c.json({ ok: true, id, status, notes })
}

export const replyLead = async (c: Context, db: DatabaseSync, config: ServerConfig, id: string) => {
  const admin = await requireAdmin(c, config)
  const lead = db.prepare('SELECT * FROM leads WHERE id = ? AND archived_at IS NULL').get(id) as
    | { id: string; email?: string; name?: string; notes?: string }
    | undefined
  if (!lead) throw new HttpError(404, 'Enquiry not found', 'not_found')
  if (!lead.email) throw new HttpError(400, 'This enquiry has no email address', 'no_email')

  const body = await parseBody<{ subject?: string; message?: string }>(c)
  const subject = cleanString(body.subject, 200) ?? `Re: Your enquiry to ${config.siteName}`
  const message = cleanString(body.message, 8000)
  if (!message) throw new HttpError(400, 'Reply message is required', 'missing_message')
  if (!config.resendApiKey) {
    throw new HttpError(503, 'Email replies are not configured (RESEND_API_KEY missing)', 'email_not_configured')
  }

  const replyTo = replyToFor(config, admin)
  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { authorization: `Bearer ${config.resendApiKey}`, 'content-type': 'application/json' },
    body: JSON.stringify({
      from: config.leadsEmailFrom || `${config.siteName} <onboarding@resend.dev>`,
      to: [lead.email],
      ...(replyTo ? { reply_to: replyTo } : {}),
      subject,
      text: message,
    }),
  })
  if (!response.ok) throw new HttpError(502, 'Email provider rejected the reply', 'email_failed')

  const now = nowIso()
  const noteLine = `[${now.slice(0, 16)}] Reply sent by ${admin.email}:\n${message}`
  const combinedNotes = [lead.notes, noteLine].filter(Boolean).join('\n\n')
  db.prepare(
    `UPDATE leads SET status = CASE WHEN status = 'new' THEN 'contacted' ELSE status END, notes = ?, updated_at = ?, updated_by = ?
     WHERE id = ?`,
  ).run(combinedNotes.slice(0, 4000), now, admin.email, id)
  audit(db, admin, 'lead:reply', 'lead', id, { to: lead.email, subject })
  return c.json({ ok: true })
}

export const deleteLead = async (c: Context, db: DatabaseSync, config: ServerConfig, id: string) => {
  const admin = await requireAdmin(c, config)
  const now = nowIso()
  const result = db
    .prepare('UPDATE leads SET archived_at = ?, archived_by = ? WHERE id = ? AND archived_at IS NULL')
    .run(now, admin.email, id)
  if (!result.changes) throw new HttpError(404, 'Enquiry not found', 'not_found')
  audit(db, admin, 'lead:archive', 'lead', id, {})
  return c.json({ ok: true, archived: true })
}

export const listArchived = async (c: Context, db: DatabaseSync, config: ServerConfig) => {
  await requireAdmin(c, config)
  const url = new URL(c.req.url)
  const kindFilter = url.searchParams.get('kind') || 'all'
  const q = (cleanString(url.searchParams.get('q'), 120) ?? '').toLowerCase()

  type ArchivedEntry = {
    kind: 'content' | 'lead' | 'media'
    id: string
    type?: string
    slug?: string
    title: string
    subtitle: string
    preview?: string | null
    contentType?: string
    archivedAt: string
    archivedBy: string | null
  }

  const items: ArchivedEntry[] = []

  const docRows = db
    .prepare(`SELECT ${documentColumns}, archived_at, archived_by FROM documents WHERE archived_at IS NOT NULL ORDER BY archived_at DESC`)
    .all() as unknown as (DocumentRow & { archived_at: string; archived_by: string | null })[]

  const leadRows = db
    .prepare(`SELECT id, kind, status, name, email, service, message, archived_at, archived_by FROM leads WHERE archived_at IS NOT NULL ORDER BY archived_at DESC`)
    .all() as {
    id: string
    kind: string
    status: string
    name: string | null
    email: string | null
    service: string | null
    message: string | null
    archived_at: string
    archived_by: string | null
  }[]

  const mediaRows = db
    .prepare(`SELECT key, name, content_type, size, poster_key, archived_at, archived_by FROM media WHERE archived_at IS NOT NULL ORDER BY archived_at DESC`)
    .all() as {
    key: string
    name: string
    content_type: string
    size: number
    poster_key: string | null
    archived_at: string
    archived_by: string | null
  }[]

  for (const row of docRows) {
    const active = safeJson<Record<string, unknown>>(row.stage_data ?? row.data, {})
    items.push({
      kind: 'content',
      id: row.id,
      type: row.type,
      slug: row.slug,
      title: titleFor(active, row.slug),
      subtitle: row.type,
      preview: cleanString(active.image ?? active.hero ?? active.img, 400) ?? null,
      archivedAt: row.archived_at,
      archivedBy: row.archived_by,
    })
  }

  for (const row of leadRows) {
    items.push({
      kind: 'lead',
      id: row.id,
      title: row.name || row.email || 'Enquiry',
      subtitle: [row.service, row.email].filter(Boolean).join(' · ') || row.kind,
      archivedAt: row.archived_at,
      archivedBy: row.archived_by,
    })
  }

  for (const row of mediaRows) {
    items.push({
      kind: 'media',
      id: row.key,
      title: row.name,
      subtitle: row.content_type,
      preview: row.poster_key ? mediaUrl(row.poster_key) : row.content_type.startsWith('image/') ? mediaUrl(row.key) : null,
      contentType: row.content_type,
      archivedAt: row.archived_at,
      archivedBy: row.archived_by,
    })
  }

  const counts = {
    all: items.length,
    content: docRows.length,
    lead: leadRows.length,
    media: mediaRows.length,
  }

  const filtered = items
    .filter((item) => (kindFilter === 'all' ? true : item.kind === kindFilter))
    .filter((item) => (q ? `${item.title} ${item.subtitle} ${item.slug ?? ''}`.toLowerCase().includes(q) : true))
    .sort((a, b) => b.archivedAt.localeCompare(a.archivedAt))

  return c.json({ ok: true, counts, total: filtered.length, items: filtered })
}

export const restoreArchived = async (c: Context, db: DatabaseSync, config: ServerConfig) => {
  const admin = await requireAdmin(c, config)
  const body = await parseBody<{ kind?: string; id?: string; type?: string; slug?: string }>(c)
  const now = nowIso()

  if (body.kind === 'content') {
    const id = body.id || (body.type && body.slug ? `${body.type}:${body.slug}` : '')
    const row = db
      .prepare('SELECT id, type, slug, status FROM documents WHERE id = ? AND archived_at IS NOT NULL')
      .get(id) as { id: string; type: string; slug: string; status: string } | undefined
    if (!row) throw new HttpError(404, 'Archived item not found', 'not_found')
    db.prepare('UPDATE documents SET archived_at = NULL, archived_by = NULL, updated_at = ?, updated_by = ? WHERE id = ?').run(
      now,
      admin.email,
      row.id,
    )
    audit(db, admin, 'restore', row.type, row.slug, {})
    bumpContentVersion(db, 'staging')
    if (row.status === 'published') bumpContentVersion(db, 'production')
    invalidateBootstrap()
    return c.json({ ok: true, restored: true })
  }

  if (body.kind === 'lead' && body.id) {
    const result = db
      .prepare('UPDATE leads SET archived_at = NULL, archived_by = NULL, updated_at = ?, updated_by = ? WHERE id = ? AND archived_at IS NOT NULL')
      .run(now, admin.email, body.id)
    if (!result.changes) throw new HttpError(404, 'Archived enquiry not found', 'not_found')
    audit(db, admin, 'lead:restore', 'lead', body.id, {})
    return c.json({ ok: true, restored: true })
  }

  if (body.kind === 'media' && body.id) {
    const result = db
      .prepare('UPDATE media SET archived_at = NULL, archived_by = NULL WHERE key = ? AND archived_at IS NOT NULL')
      .run(body.id)
    if (!result.changes) throw new HttpError(404, 'Archived file not found', 'not_found')
    audit(db, admin, 'media:restore', 'media', body.id, {})
    return c.json({ ok: true, restored: true })
  }

  throw new HttpError(400, 'Invalid restore request', 'invalid_request')
}

export const deleteArchivedPermanent = async (c: Context, db: DatabaseSync, config: ServerConfig) => {
  const admin = await requireAdmin(c, config)
  const body = await parseBody<{ kind?: string; id?: string }>(c)
  if (!body.kind || !body.id) throw new HttpError(400, 'kind and id are required', 'invalid_request')

  if (body.kind === 'content') {
    const result = db.prepare('DELETE FROM documents WHERE id = ? AND archived_at IS NOT NULL').run(body.id)
    if (!result.changes) throw new HttpError(404, 'Archived item not found', 'not_found')
    audit(db, admin, 'content:purge', 'content', body.id, {})
    return c.json({ ok: true, deleted: true })
  }

  if (body.kind === 'lead') {
    const result = db.prepare('DELETE FROM leads WHERE id = ? AND archived_at IS NOT NULL').run(body.id)
    if (!result.changes) throw new HttpError(404, 'Archived enquiry not found', 'not_found')
    audit(db, admin, 'lead:purge', 'lead', body.id, {})
    return c.json({ ok: true, deleted: true })
  }

  if (body.kind === 'media') {
    const row = db.prepare('SELECT key FROM media WHERE key = ? AND archived_at IS NOT NULL').get(body.id) as
      | { key: string }
      | undefined
    if (!row) throw new HttpError(404, 'Archived file not found', 'not_found')
    permanentlyDeleteMediaRow(db, config, row.key)
    audit(db, admin, 'media:purge', 'media', row.key, {})
    return c.json({ ok: true, deleted: true })
  }

  throw new HttpError(400, 'Invalid kind', 'invalid_request')
}

export const emptyArchived = async (c: Context, db: DatabaseSync, config: ServerConfig) => {
  const admin = await requireAdmin(c, config)
  const mediaRows = db.prepare('SELECT key FROM media WHERE archived_at IS NOT NULL').all() as { key: string }[]
  for (const row of mediaRows) {
    permanentlyDeleteMediaRow(db, config, row.key)
  }
  const docs = db.prepare('DELETE FROM documents WHERE archived_at IS NOT NULL').run()
  const leads = db.prepare('DELETE FROM leads WHERE archived_at IS NOT NULL').run()
  const total = Number(docs.changes ?? 0) + Number(leads.changes ?? 0) + mediaRows.length
  audit(db, admin, 'archive:empty', 'archive', 'all', { total })
  return c.json({ ok: true, deleted: total })
}

export const getSettings = async (c: Context, db: DatabaseSync, config: ServerConfig) => {
  await requireAdmin(c, config)
  const rows = db.prepare('SELECT key, value, stage_value FROM settings ORDER BY key').all() as {
    key: string
    value: string
    stage_value: string | null
  }[]
  return c.json({
    ok: true,
    settings: parseSettings(rows, 'staging'),
    publishedSettings: parseSettings(rows, 'production'),
    hasStage: rows.some((row) => row.stage_value !== null),
    defaults: DEFAULT_SETTINGS,
  })
}

export const putSettings = async (c: Context, db: DatabaseSync, config: ServerConfig) => {
  const admin = await requireAdmin(c, config)
  const body = await parseBody<Record<string, unknown>>(c)
  const entries = Object.entries(body).filter(([key]) => /^[a-z0-9_-]{2,40}$/i.test(key))
  if (!entries.length) throw new HttpError(400, 'No valid settings keys supplied', 'invalid_settings')

  const now = nowIso()
  const stmt = db.prepare(
    `INSERT INTO settings (key, value, stage_value, updated_at, updated_by)
     VALUES (?, ?, ?, ?, ?)
     ON CONFLICT(key) DO UPDATE SET stage_value = excluded.stage_value, updated_at = excluded.updated_at, updated_by = excluded.updated_by`,
  )
  db.exec('BEGIN')
  try {
    for (const [key, value] of entries) {
      const jsonVal = JSON.stringify(value)
      stmt.run(key, jsonVal, jsonVal, now, admin.email)
    }
    db.exec('COMMIT')
  } catch (err) {
    db.exec('ROLLBACK')
    throw err
  }

  audit(db, admin, 'settings:stage', 'settings', entries.map(([k]) => k).join(','), { count: entries.length })
  const version = bumpContentVersion(db, 'staging')
  invalidateBootstrap('staging')
  return c.json({ ok: true, updated: entries.length, version })
}

export const listAudit = async (c: Context, db: DatabaseSync, config: ServerConfig) => {
  await requireAdmin(c, config)
  const { limit, offset } = pageParams(new URL(c.req.url))
  const items = db.prepare('SELECT * FROM audit_log ORDER BY created_at DESC LIMIT ? OFFSET ?').all(limit, offset)
  const count = db.prepare('SELECT COUNT(*) AS n FROM audit_log').get() as { n: number }
  return c.json({ ok: true, total: count?.n ?? 0, limit, offset, items })
}

export const revalidate = async (c: Context, db: DatabaseSync, config: ServerConfig) => {
  const admin = await requireAdmin(c, config)
  const version = bumpContentVersion(db, 'production')
  const stagingVersion = bumpContentVersion(db, 'staging')
  invalidateBootstrap()
  audit(db, admin, 'revalidate', 'cache', 'bootstrap', { version, stagingVersion })
  return c.json({ ok: true, version, stagingVersion })
}

export const aiTranslate = async (c: Context, config: ServerConfig) => {
  await requireAdmin(c, config)
  throw new HttpError(503, 'AI translation is not configured on this server', 'ai_not_configured')
}

export const downloadBackup = async (c: Context, db: DatabaseSync, config: ServerConfig) => {
  const admin = await requireAdmin(c, config)
  const tmpFile = path.join(os.tmpdir(), `bce-backup-${Date.now()}.db`)
  db.exec(`VACUUM INTO '${tmpFile.replace(/'/g, "''")}'`)
  const bytes = fs.readFileSync(tmpFile)
  fs.unlinkSync(tmpFile)
  audit(db, admin, 'backup:download', 'database', 'content.db', { bytes: bytes.byteLength })
  const stamp = new Date().toISOString().slice(0, 10)
  return new Response(bytes, {
    status: 200,
    headers: {
      'content-type': 'application/vnd.sqlite3',
      'content-disposition': `attachment; filename="bce-backup-${stamp}.db"`,
      'cache-control': 'no-store',
    },
  })
}

const serializeAdminUser = (row: AdminUserRow) => ({
  id: row.id,
  name: row.name,
  phoneNumber: row.phone_number,
  role: row.role,
  active: Boolean(row.active),
  telegramId: row.telegram_id,
  username: row.username,
  createdAt: row.created_at,
  createdBy: row.created_by,
  updatedAt: row.updated_at,
  updatedBy: row.updated_by,
})

const ADMIN_USER_SELECT = `SELECT id, name, phone_number, role, active, telegram_id, username, created_at, created_by, updated_at, updated_by FROM admin_users`

const parseAdminUserRole = (value: unknown): AdminRole => {
  if (!isAdminRole(value)) throw new HttpError(400, 'Role must be owner, admin, editor, or viewer', 'invalid_role')
  return value
}

const assertPhoneAvailable = (db: DatabaseSync, config: ServerConfig, phone: string, excludeId?: string) => {
  const { phones } = getAllowedTelegramAdmins(config)
  if (phones.has(phone)) {
    throw new HttpError(409, 'This phone number already has protected shared-whitelist access', 'phone_exists')
  }
  const existing = excludeId
    ? (db.prepare('SELECT id FROM admin_users WHERE phone_number = ? AND id <> ?').get(phone, excludeId) as
        | { id: string }
        | undefined)
    : (db.prepare('SELECT id FROM admin_users WHERE phone_number = ?').get(phone) as { id: string } | undefined)
  if (existing) throw new HttpError(409, 'An admin user already exists for this phone number', 'phone_exists')
}

export const listAdminUsers = async (c: Context, db: DatabaseSync, config: ServerConfig) => {
  await requireAdmin(c, config)
  const rows = db.prepare(`${ADMIN_USER_SELECT} ORDER BY created_at DESC`).all() as unknown as AdminUserRow[]
  return c.json({ ok: true, users: rows.map(serializeAdminUser) })
}

export const createAdminUser = async (c: Context, db: DatabaseSync, config: ServerConfig) => {
  const admin = await requireAdmin(c, config)
  const body = await parseBody<{ name?: unknown; phoneNumber?: unknown; phone?: unknown; role?: unknown; active?: unknown }>(c)
  const name = cleanString(body.name, 120)
  if (!name) throw new HttpError(400, 'Name is required', 'missing_name')
  const phone = normalizeCambodianPhone(body.phoneNumber ?? body.phone)
  if (!phone) throw new HttpError(400, 'Enter a valid Cambodian phone number', 'invalid_phone')
  const role = parseAdminUserRole(body.role)
  const active = body.active === undefined ? 1 : body.active ? 1 : 0
  assertPhoneAvailable(db, config, phone)
  const id = randomId('au_')
  const now = nowIso()
  db.prepare(
    `INSERT INTO admin_users (id, name, phone_number, role, active, created_at, created_by, updated_at, updated_by)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(id, name, phone, role, active, now, admin.email, now, admin.email)
  audit(db, admin, 'admin_user:create', 'admin_user', id, { name, phoneNumber: phone, role, active: Boolean(active) })
  const row = db.prepare(`${ADMIN_USER_SELECT} WHERE id = ?`).get(id) as unknown as AdminUserRow
  return c.json({ ok: true, user: serializeAdminUser(row) }, 201)
}

export const patchAdminUser = async (c: Context, db: DatabaseSync, config: ServerConfig, id: string) => {
  const admin = await requireAdmin(c, config)
  const existing = db.prepare(`${ADMIN_USER_SELECT} WHERE id = ?`).get(id) as unknown as AdminUserRow | undefined
  if (!existing) throw new HttpError(404, 'Admin user not found', 'not_found')
  const body = await parseBody<{ name?: unknown; phoneNumber?: unknown; phone?: unknown; role?: unknown; active?: unknown }>(c)
  const name = body.name !== undefined ? cleanString(body.name, 120) : existing.name
  if (!name) throw new HttpError(400, 'Name is required', 'missing_name')
  let phone = existing.phone_number
  if (body.phoneNumber !== undefined || body.phone !== undefined) {
    const normalized = normalizeCambodianPhone(body.phoneNumber ?? body.phone)
    if (!normalized) throw new HttpError(400, 'Enter a valid Cambodian phone number', 'invalid_phone')
    phone = normalized
  }
  const role = body.role !== undefined ? parseAdminUserRole(body.role) : existing.role
  const active = body.active !== undefined ? (body.active ? 1 : 0) : existing.active
  const phoneChanged = phone !== existing.phone_number
  if (phoneChanged) assertPhoneAvailable(db, config, phone, id)
  const now = nowIso()
  if (phoneChanged) {
    db.prepare('DELETE FROM admin_phone_links WHERE phone_number IN (?, ?)').run(existing.phone_number, phone)
    db.prepare(
      `UPDATE admin_users SET name = ?, phone_number = ?, role = ?, active = ?, telegram_id = NULL, username = NULL, updated_at = ?, updated_by = ? WHERE id = ?`,
    ).run(name, phone, role, active, now, admin.email, id)
  } else {
    db.prepare(
      `UPDATE admin_users SET name = ?, phone_number = ?, role = ?, active = ?, updated_at = ?, updated_by = ? WHERE id = ?`,
    ).run(name, phone, role, active, now, admin.email, id)
  }
  audit(db, admin, 'admin_user:update', 'admin_user', id, {
    name,
    phoneNumber: phone,
    role,
    active: Boolean(active),
  })
  const row = db.prepare(`${ADMIN_USER_SELECT} WHERE id = ?`).get(id) as unknown as AdminUserRow
  return c.json({ ok: true, user: serializeAdminUser(row) })
}

export const deleteAdminUser = async (c: Context, db: DatabaseSync, config: ServerConfig, id: string) => {
  const admin = await requireAdmin(c, config)
  const existing = db.prepare('SELECT id, name, phone_number FROM admin_users WHERE id = ?').get(id) as
    | { id: string; name: string; phone_number: string }
    | undefined
  if (!existing) throw new HttpError(404, 'Admin user not found', 'not_found')
  db.prepare('DELETE FROM admin_users WHERE id = ?').run(id)
  db.prepare('DELETE FROM admin_phone_links WHERE phone_number = ?').run(existing.phone_number)
  audit(db, admin, 'admin_user:delete', 'admin_user', id, { name: existing.name, phoneNumber: existing.phone_number })
  return c.json({ ok: true })
}
