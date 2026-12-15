import type { DatabaseSync } from 'node:sqlite'
import { safeJson, type DocumentRow, type ServerConfig } from './types.ts'

export type ContentMode = 'production' | 'staging'

export const contentMode = (hostname: string, environment = 'production'): ContentMode =>
  environment !== 'production' ||
  hostname.startsWith('staging.') ||
  hostname === 'localhost' ||
  hostname === '127.0.0.1' ||
  hostname.endsWith('.pages.dev') ||
  hostname.endsWith('.workers.dev')
    ? 'staging'
    : 'production'

export const DEFAULT_SETTINGS: Record<string, unknown> = {
  site: {
    nameEn: 'Battambang Construction and Engineering Co., Ltd.',
    nameKm: 'ក្រុមហ៊ុន បាត់ដំបង ខនស្ត្រាក់សិន អេន អេនជីនារីង ខូអិលធីឌី',
    shortName: 'BCE',
    founded: 1995,
    tagline: "Building Cambodia's foundations since 1995",
  },
  contact: {
    phones: ['012 932 700', '017 222 205', '012 867 475', '070 867 475'],
    email: 'bcebtb999@gmail.com',
    telegram: '@thendLP',
    facebook: '',
    youtube: '',
    address: "Ang Village, Sangkat O'Char, Battambang City, Battambang Province, Kingdom of Cambodia",
    hours: 'Monday – Sunday, 6:30 AM – 5:30 PM',
  },
  seo: {
    title: 'BCE — Battambang Construction and Engineering Co., Ltd.',
    description:
      'Ready-mix concrete, piling, civil construction, concrete slab works and fleet hire across Cambodia, building from Battambang since 1995 — 13 provinces and Phnom Penh.',
    ogImage: '/Image/bce/hero_batching_plant.webp',
  },
  features: {
    leadsEnabled: true,
    aiAssistEnabled: false,
    mediaEnabled: true,
  },
}

export const parseSettings = (
  rows: { key: string; value: string; stage_value?: string | null }[],
  mode: ContentMode = 'production',
) => {
  const settings: Record<string, unknown> = { ...DEFAULT_SETTINGS }
  for (const row of rows) {
    const raw = mode === 'staging' && row.stage_value ? row.stage_value : row.value
    settings[row.key] = safeJson(raw, raw)
  }
  return settings
}

export const serializeDocument = (row: DocumentRow, mode: ContentMode = 'production') => {
  const useStage = mode === 'staging' && row.stage_data !== null
  const data = safeJson<Record<string, unknown>>(useStage ? row.stage_data! : row.data, {})
  const kmRaw = useStage ? row.stage_km ?? row.km : row.km
  const km = kmRaw ? safeJson<Record<string, unknown>>(kmRaw, {}) : null

  if (row.type === 'vacancies' || row.type === 'resources') {
    if (!data.id) data.id = row.slug
  } else if (!data.slug) {
    data.slug = row.slug
  }

  return {
    ...data,
    __km: km,
    _meta: {
      type: row.type,
      slug: row.slug,
      status: mode === 'staging' ? row.stage_status ?? row.status : row.status,
      stageStatus: row.stage_status,
      hasStage: row.stage_data !== null,
      sort: mode === 'staging' ? row.stage_sort ?? row.sort : row.sort,
      createdAt: row.created_at,
      updatedAt: row.stage_updated_at ?? row.updated_at,
      mode,
    },
  }
}

const versionKey = (mode: ContentMode) => (mode === 'staging' ? 'staging_version' : 'content_version')

export const getContentVersion = (db: DatabaseSync, mode: ContentMode = 'production') => {
  const row = db.prepare('SELECT value FROM meta WHERE key = ?').get(versionKey(mode)) as
    | { value: string }
    | undefined
  return row?.value ?? '1'
}

export const bumpContentVersion = (db: DatabaseSync, mode: ContentMode = 'production') => {
  const now = new Date().toISOString()
  const key = versionKey(mode)
  db.prepare(
    `INSERT INTO meta (key, value, updated_at) VALUES (?, '2', ?)
     ON CONFLICT(key) DO UPDATE SET value = CAST(CAST(meta.value AS INTEGER) + 1 AS TEXT), updated_at = excluded.updated_at`,
  ).run(key, now)
  return getContentVersion(db, mode)
}

const documentColumns = `id, type, slug, status, sort, stage_sort, data, km, stage_data, stage_km, stage_status,
  stage_updated_at, stage_updated_by, created_at, updated_at, updated_by`

const bootstrapCache = new Map<string, { etag: string; body: string }>()
let cachePurger: ((mode: ContentMode) => void) | null = null

export const setCachePurger = (purger: (mode: ContentMode) => void) => {
  cachePurger = purger
}

export const invalidateBootstrap = (mode?: ContentMode) => {
  if (mode) bootstrapCache.delete(mode)
  else bootstrapCache.clear()
  if (!cachePurger) return
  if (mode) cachePurger(mode)
  else {
    cachePurger('production')
    cachePurger('staging')
  }
}

export const getBootstrapPayload = (
  db: DatabaseSync,
  config: ServerConfig,
  mode: ContentMode = 'production',
) => {
  const version = getContentVersion(db, mode)
  const etag = `"${mode}-v${version}"`
  const cached = bootstrapCache.get(mode)
  if (cached && cached.etag === etag) return cached

  const where =
    mode === 'staging'
      ? `archived_at IS NULL AND (status = 'published' OR stage_status IS NOT NULL) AND (stage_status IS NULL OR stage_status != 'deleted')`
      : `archived_at IS NULL AND status = 'published'`

  const docs = db
    .prepare(
      `SELECT ${documentColumns} FROM documents WHERE ${where}
       ORDER BY type ASC, ${mode === 'staging' ? 'COALESCE(stage_sort, sort)' : 'sort'} ASC, updated_at DESC`,
    )
    .all() as unknown as DocumentRow[]

  const settingRows = db
    .prepare('SELECT key, value, stage_value FROM settings ORDER BY key')
    .all() as { key: string; value: string; stage_value: string | null }[]

  const content: Record<string, unknown[]> = {}
  for (const row of docs) {
    if (!content[row.type]) content[row.type] = []
    content[row.type].push(serializeDocument(row, mode))
  }

  const payload = {
    version,
    mode,
    generatedAt: new Date().toISOString(),
    content,
    settings: parseSettings(settingRows, mode),
  }

  const entry = { etag, body: JSON.stringify(payload) }
  bootstrapCache.set(mode, entry)
  return entry
}
