import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import type { DatabaseSync } from 'node:sqlite'
import type { Context } from 'hono'
import { deleteCookie, getCookie, setCookie } from 'hono/cookie'
import { base64UrlDecode, HttpError, nowIso, type AdminIdentity, type ServerConfig } from './types.ts'

const TELEGRAM_ISSUER = 'https://oauth.telegram.org'
const TELEGRAM_AUTH_URL = 'https://oauth.telegram.org/auth'
const TELEGRAM_TOKEN_URL = 'https://oauth.telegram.org/token'
const TELEGRAM_JWKS_URL = 'https://oauth.telegram.org/.well-known/jwks.json'

const JWKS_TTL_MS = 60 * 60 * 1000
const STATE_TTL_MS = 10 * 60 * 1000
const SESSION_TTL_SECONDS = 30 * 24 * 60 * 60
const PROD_COOKIE_NAME = '__Host-admin_session'
const DEV_COOKIE_NAME = 'admin_session'

let authDb: DatabaseSync | null = null

export const setAuthDb = (db: DatabaseSync) => {
  authDb = db
}

type TelegramJwk = JsonWebKey & { kid?: string; alg?: string }
let jwksCache: { keys: TelegramJwk[]; expires: number } | null = null

type TelegramIdTokenPayload = {
  iss?: string
  aud?: string | string[]
  sub?: string
  id?: number | string
  name?: string
  preferred_username?: string
  picture?: string
  phone_number?: string
  phone_number_verified?: boolean
  nonce?: string
  exp?: number
  iat?: number
}

type WhitelistSection = {
  ids?: Array<string | number>
  usernames?: string[]
  phones?: Array<string | number>
}

type WhitelistFile = {
  global?: WhitelistSection
  projects?: Record<string, WhitelistSection>
}

let whitelistCache: { path: string; mtimeMs: number; data: WhitelistFile } | null = null

const normalizeUsername = (raw: string) => raw.trim().replace(/^@+/, '').toLowerCase()
const normalizeId = (raw: string | number) => String(raw).trim()
/**
 * Normalize phone numbers to international digits (no "+"):
 * - "+855 70 733 994" / "85570733994" → "85570733994"
 * - local Cambodia format "070 733 994" → "85570733994"
 */
const normalizePhone = (raw: string | number) => {
  let digits = String(raw).replace(/\D+/g, '')
  if (digits.startsWith('00')) digits = digits.slice(2)
  if (digits.startsWith('0')) digits = `855${digits.slice(1)}`
  return digits
}

const resolveWhitelistFile = (config: ServerConfig): WhitelistFile | null => {
  const candidates = [
    config.telegramWhitelistPath,
    '/etc/telegram-admins.json',
    path.resolve(process.cwd(), '../../telegram-admins.json'),
  ].filter(Boolean) as string[]

  const found = candidates.find((p) => fs.existsSync(p))
  if (!found) return null

  try {
    const stat = fs.statSync(found)
    if (whitelistCache && whitelistCache.path === found && whitelistCache.mtimeMs === stat.mtimeMs) {
      return whitelistCache.data
    }
    const parsed = JSON.parse(fs.readFileSync(found, 'utf8')) as WhitelistFile
    whitelistCache = { path: found, mtimeMs: stat.mtimeMs, data: parsed }
    return parsed
  } catch (err) {
    console.error('[auth] failed to parse Telegram whitelist file:', found, err)
    return null
  }
}

export const getAllowedTelegramAdmins = (
  config: ServerConfig,
): { ids: Set<string>; usernames: Set<string>; phones: Set<string> } => {
  const ids = new Set<string>()
  const usernames = new Set<string>()
  const phones = new Set<string>()

  const file = resolveWhitelistFile(config)
  const addSection = (section?: WhitelistSection) => {
    if (!section) return
    for (const id of section.ids ?? []) {
      const normalized = normalizeId(id)
      if (normalized) ids.add(normalized)
    }
    for (const username of section.usernames ?? []) {
      const normalized = normalizeUsername(username)
      if (normalized) usernames.add(normalized)
    }
    for (const phone of section.phones ?? []) {
      const normalized = normalizePhone(phone)
      if (normalized) phones.add(normalized)
    }
  }

  if (file) {
    addSection(file.global)
    if (config.projectKey && file.projects?.[config.projectKey]) {
      addSection(file.projects[config.projectKey])
    }
  }

  for (const id of (config.adminTelegramIds || '').split(',')) {
    const normalized = normalizeId(id)
    if (normalized) ids.add(normalized)
  }
  for (const username of (config.adminTelegramUsernames || '').split(',')) {
    const normalized = normalizeUsername(username)
    if (normalized) usernames.add(normalized)
  }
  for (const phone of (config.adminTelegramPhones || '').split(',')) {
    const normalized = normalizePhone(phone)
    if (normalized) phones.add(normalized)
  }

  return { ids, usernames, phones }
}

const isTelegramUserAllowed = (
  config: ServerConfig,
  telegramId: string,
  username?: string,
  phoneNumber?: string,
): boolean => {
  const { ids, usernames, phones } = getAllowedTelegramAdmins(config)
  if (!ids.size && !usernames.size && !phones.size) {
    throw new HttpError(
      503,
      'Telegram admin whitelist is not configured (mount /etc/telegram-admins.json or set ADMIN_TELEGRAM_IDS / ADMIN_TELEGRAM_USERNAMES / ADMIN_TELEGRAM_PHONES)',
      'auth_not_configured',
    )
  }
  if (telegramId && ids.has(normalizeId(telegramId))) return true
  if (username && usernames.has(normalizeUsername(username))) return true
  if (phoneNumber && phones.has(normalizePhone(phoneNumber))) return true
  return false
}

export const isTelegramAuthConfigured = (config: ServerConfig): boolean =>
  Boolean(config.telegramOidcClientId && config.telegramOidcClientSecret)

/**
 * Normalize client IP for session binding:
 * - IPv4: exact address
 * - IPv6: /64 network prefix (tolerant of OS privacy interface-ID rotation on the same Wi-Fi)
 */
const normalizeClientIp = (raw: string): string => {
  const ip = raw.trim().toLowerCase()
  if (!ip) return ''
  if (!ip.includes(':')) return ip
  const [leftRaw, rightRaw] = ip.split('::')
  const left = leftRaw ? leftRaw.split(':').filter(Boolean) : []
  const right = rightRaw ? rightRaw.split(':').filter(Boolean) : []
  const missing = rightRaw !== undefined ? Math.max(0, 8 - left.length - right.length) : 0
  const groups = [...left, ...Array(missing).fill('0'), ...right].slice(0, 8).map((g) => g.padStart(4, '0'))
  return `${groups.slice(0, 4).join(':')}::/64`
}

const requestHostname = (c: Context): string => {
  const host = c.req.header('x-forwarded-host') || c.req.header('host') || new URL(c.req.url).hostname
  return host.split(':')[0].toLowerCase()
}

const isLocalHost = (hostname: string) => hostname === 'localhost' || hostname === '127.0.0.1'

const isHttpsRequest = (c: Context, config: ServerConfig): boolean => {
  const proto = c.req.header('x-forwarded-proto')?.split(',')[0]?.trim().toLowerCase()
  if (proto === 'https') return true
  if (config.environment === 'production' && !isLocalHost(requestHostname(c))) return true
  return c.req.url.startsWith('https://')
}

const cookieNameFor = (c: Context, config: ServerConfig) =>
  isHttpsRequest(c, config) ? PROD_COOKIE_NAME : DEV_COOKIE_NAME

const readSessionToken = (c: Context): string | undefined =>
  getCookie(c, PROD_COOKIE_NAME) || getCookie(c, DEV_COOKIE_NAME)

const hashSessionToken = (token: string) =>
  crypto.createHash('sha256').update(token).digest('hex')

const setSessionCookie = (c: Context, config: ServerConfig, token: string) => {
  const secure = isHttpsRequest(c, config)
  setCookie(c, secure ? PROD_COOKIE_NAME : DEV_COOKIE_NAME, token, {
    httpOnly: true,
    secure,
    sameSite: 'Lax',
    path: '/',
    maxAge: SESSION_TTL_SECONDS,
  })
}

const clearSessionCookie = (c: Context, config: ServerConfig) => {
  const secure = isHttpsRequest(c, config)
  deleteCookie(c, PROD_COOKIE_NAME, { path: '/', secure: true })
  deleteCookie(c, DEV_COOKIE_NAME, { path: '/', secure })
}

const callbackUriFor = (c: Context, config: ServerConfig): string => {
  const host = requestHostname(c)
  if (isLocalHost(host)) {
    const url = new URL(c.req.url)
    return `${url.origin}/api/admin/auth/telegram/callback`
  }
  return `${config.adminOrigin.replace(/\/$/, '')}/api/admin/auth/telegram/callback`
}

const jsonPart = <T>(part: string): T =>
  JSON.parse(new TextDecoder().decode(base64UrlDecode(part))) as T

const fetchTelegramJwks = async (forceRefresh = false): Promise<TelegramJwk[]> => {
  if (!forceRefresh && jwksCache && jwksCache.expires > Date.now()) {
    return jwksCache.keys
  }
  let response: Response
  try {
    response = await fetch(TELEGRAM_JWKS_URL, { headers: { accept: 'application/json' } })
  } catch {
    throw new HttpError(503, 'Could not reach Telegram OIDC keys', 'telegram_unavailable')
  }
  if (!response.ok) {
    throw new HttpError(503, 'Could not load Telegram OIDC keys', 'telegram_keys_unavailable')
  }
  const payload = (await response.json()) as { keys?: TelegramJwk[] }
  if (!payload?.keys?.length) {
    throw new HttpError(503, 'Telegram OIDC returned no signing keys', 'telegram_keys_empty')
  }
  jwksCache = { keys: payload.keys, expires: Date.now() + JWKS_TTL_MS }
  return payload.keys
}

const importRsaKey = (jwk: TelegramJwk) =>
  crypto.subtle.importKey(
    'jwk',
    { ...jwk, alg: 'RS256', ext: true },
    { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
    false,
    ['verify'],
  )

const verifyTelegramIdToken = async (
  token: string,
  config: ServerConfig,
  expectedNonce: string,
): Promise<TelegramIdTokenPayload> => {
  const parts = token.split('.')
  if (parts.length !== 3) throw new HttpError(401, 'Malformed Telegram ID token', 'invalid_token')

  let header: { alg?: string; kid?: string }
  let payload: TelegramIdTokenPayload
  try {
    header = jsonPart<{ alg?: string; kid?: string }>(parts[0])
    payload = jsonPart<TelegramIdTokenPayload>(parts[1])
  } catch {
    throw new HttpError(401, 'Malformed Telegram ID token', 'invalid_token')
  }

  if (header.alg !== 'RS256' || !header.kid) {
    throw new HttpError(401, 'Unsupported Telegram ID token algorithm', 'invalid_token')
  }
  if (!payload.exp || payload.exp * 1000 < Date.now()) {
    throw new HttpError(401, 'Telegram ID token expired', 'token_expired')
  }
  if (payload.iss !== TELEGRAM_ISSUER) {
    throw new HttpError(401, 'Telegram ID token issuer mismatch', 'invalid_issuer')
  }

  const audiences = (Array.isArray(payload.aud) ? payload.aud : [payload.aud]).filter(Boolean).map(String)
  if (!config.telegramOidcClientId || !audiences.includes(String(config.telegramOidcClientId))) {
    throw new HttpError(401, 'Telegram ID token audience mismatch', 'invalid_audience')
  }
  if (payload.nonce && payload.nonce !== expectedNonce) {
    throw new HttpError(401, 'Telegram login nonce mismatch', 'invalid_nonce')
  }

  let keys = await fetchTelegramJwks(false)
  let jwk = keys.find((k) => k.kid === header.kid)
  if (!jwk) {
    keys = await fetchTelegramJwks(true)
    jwk = keys.find((k) => k.kid === header.kid)
  }
  if (!jwk) throw new HttpError(401, 'Unknown Telegram signing key', 'unknown_key')

  const key = await importRsaKey(jwk).catch(() => {
    throw new HttpError(401, 'Telegram signing key could not be used', 'unknown_key')
  })
  const signed = new TextEncoder().encode(`${parts[0]}.${parts[1]}`)
  const valid = await crypto.subtle
    .verify({ name: 'RSASSA-PKCS1-v1_5' }, key, base64UrlDecode(parts[2]), signed)
    .catch(() => false)
  if (!valid) throw new HttpError(401, 'Telegram ID token signature invalid', 'invalid_signature')

  return payload
}

const sanitizeRedirectTarget = (raw: string | undefined): string => {
  if (!raw) return '/#/dashboard'
  if (raw.startsWith('/') && !raw.startsWith('//')) return raw
  return '/#/dashboard'
}

const redirectWithError = (c: Context, code: string) =>
  c.redirect(`/?auth_error=${encodeURIComponent(code)}`, 302)

export const startTelegramLogin = (c: Context, config: ServerConfig) => {
  if (!authDb) throw new HttpError(503, 'Auth database unavailable', 'auth_unavailable')
  if (!isTelegramAuthConfigured(config)) {
    return redirectWithError(c, 'not_configured')
  }

  const state = crypto.randomBytes(32).toString('base64url')
  const nonce = crypto.randomBytes(32).toString('base64url')
  const codeVerifier = crypto.randomBytes(32).toString('base64url')
  const codeChallenge = crypto.createHash('sha256').update(codeVerifier).digest('base64url')
  const redirectTo = sanitizeRedirectTarget(c.req.query('redirect_to'))
  const expiresAt = Date.now() + STATE_TTL_MS

  authDb.prepare('DELETE FROM oauth_states WHERE expires_at < ?').run(Date.now())
  authDb
    .prepare('INSERT INTO oauth_states (state, code_verifier, nonce, redirect_to, expires_at) VALUES (?, ?, ?, ?, ?)')
    .run(state, codeVerifier, nonce, redirectTo, expiresAt)

  const authUrl = new URL(TELEGRAM_AUTH_URL)
  authUrl.searchParams.set('client_id', config.telegramOidcClientId)
  authUrl.searchParams.set('redirect_uri', callbackUriFor(c, config))
  authUrl.searchParams.set('response_type', 'code')
  authUrl.searchParams.set('scope', 'openid profile phone')
  authUrl.searchParams.set('state', state)
  authUrl.searchParams.set('nonce', nonce)
  authUrl.searchParams.set('code_challenge', codeChallenge)
  authUrl.searchParams.set('code_challenge_method', 'S256')

  return c.redirect(authUrl.toString(), 302)
}

export const handleTelegramCallback = async (c: Context, config: ServerConfig) => {
  if (!authDb) throw new HttpError(503, 'Auth database unavailable', 'auth_unavailable')
  if (!isTelegramAuthConfigured(config)) {
    return redirectWithError(c, 'not_configured')
  }

  const errParam = c.req.query('error')
  if (errParam) {
    return redirectWithError(c, errParam === 'access_denied' ? 'cancelled' : 'oauth_error')
  }

  const code = c.req.query('code')
  const state = c.req.query('state')
  if (!code || !state) {
    return redirectWithError(c, 'missing_params')
  }

  const stored = authDb
    .prepare('SELECT state, code_verifier, nonce, redirect_to, expires_at FROM oauth_states WHERE state = ?')
    .get(state) as
    | { state: string; code_verifier: string; nonce: string; redirect_to: string; expires_at: number }
    | undefined
  authDb.prepare('DELETE FROM oauth_states WHERE state = ?').run(state)

  if (!stored || stored.expires_at < Date.now()) {
    return redirectWithError(c, 'state_expired')
  }

  const basicAuth = Buffer.from(`${config.telegramOidcClientId}:${config.telegramOidcClientSecret}`).toString('base64')
  const tokenBody = new URLSearchParams({
    grant_type: 'authorization_code',
    code,
    redirect_uri: callbackUriFor(c, config),
    client_id: config.telegramOidcClientId,
    code_verifier: stored.code_verifier,
  })

  let tokenResponse: Response
  try {
    tokenResponse = await fetch(TELEGRAM_TOKEN_URL, {
      method: 'POST',
      headers: {
        authorization: `Basic ${basicAuth}`,
        'content-type': 'application/x-www-form-urlencoded',
        accept: 'application/json',
      },
      body: tokenBody.toString(),
    })
  } catch {
    return redirectWithError(c, 'token_exchange_failed')
  }

  if (!tokenResponse.ok) {
    return redirectWithError(c, 'token_exchange_failed')
  }

  const tokenPayload = (await tokenResponse.json().catch(() => null)) as { id_token?: string } | null
  if (!tokenPayload?.id_token) {
    return redirectWithError(c, 'missing_id_token')
  }

  let claims: TelegramIdTokenPayload
  try {
    claims = await verifyTelegramIdToken(tokenPayload.id_token, config, stored.nonce)
  } catch {
    return redirectWithError(c, 'invalid_token')
  }

  const telegramId = normalizeId(claims.id ?? claims.sub ?? '')
  const username = claims.preferred_username ? normalizeUsername(claims.preferred_username) : undefined
  const displayName = (claims.name || (username ? `@${username}` : `tg:${telegramId}`)).slice(0, 120)
  const avatarUrl = typeof claims.picture === 'string' ? claims.picture.slice(0, 500) : null
  const phoneNumber =
    typeof claims.phone_number === 'string' && claims.phone_number_verified !== false
      ? normalizePhone(claims.phone_number)
      : ''

  if (!phoneNumber) {
    return redirectWithError(c, 'phone_required')
  }

  try {
    if (!isTelegramUserAllowed(config, telegramId, username, phoneNumber)) {
      return redirectWithError(c, 'not_allowed')
    }
  } catch {
    return redirectWithError(c, 'not_configured')
  }

  const actor = username ? `@${username}` : phoneNumber ? `+${phoneNumber}` : `tg:${telegramId}`
  const rawToken = crypto.randomBytes(32).toString('base64url')
  const sessionKey = hashSessionToken(rawToken)
  const cfIp = c.req.header('cf-connecting-ip')
  const ipKey = cfIp ? normalizeClientIp(cfIp) : ''
  const now = nowIso()
  const expiresAt = new Date(Date.now() + SESSION_TTL_SECONDS * 1000).toISOString()

  authDb
    .prepare(
      `INSERT INTO admin_sessions
        (session_key, email, ip_key, created_at, last_seen_at, telegram_id, username, phone_number, display_name, avatar_url, expires_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(sessionKey, actor, ipKey, now, now, telegramId, username ?? null, phoneNumber, displayName, avatarUrl, expiresAt)

  authDb
    .prepare("DELETE FROM admin_sessions WHERE (expires_at IS NOT NULL AND expires_at < ?) OR last_seen_at < datetime('now', '-35 days')")
    .run(now)

  setSessionCookie(c, config, rawToken)
  return c.redirect(sanitizeRedirectTarget(stored.redirect_to), 302)
}

export const logoutTelegram = (c: Context, config: ServerConfig) => {
  const token = readSessionToken(c)
  if (token && authDb) {
    authDb.prepare('DELETE FROM admin_sessions WHERE session_key = ?').run(hashSessionToken(token))
  }
  clearSessionCookie(c, config)
  return c.json({ ok: true })
}

export const getAdmin = async (c: Context, config: ServerConfig): Promise<AdminIdentity | null> => {
  const hostname = requestHostname(c)
  const token = readSessionToken(c)

  if (!token) {
    if (config.environment !== 'production' && isLocalHost(hostname) && config.devAdminEmail) {
      return {
        email: config.devAdminEmail.toLowerCase(),
        name: 'Local Dev',
        source: 'dev',
      }
    }
    return null
  }

  if (!authDb) return null
  const sessionKey = hashSessionToken(token)
  const row = authDb
    .prepare(
      `SELECT session_key, email, ip_key, telegram_id, username, phone_number, display_name, avatar_url, expires_at
       FROM admin_sessions WHERE session_key = ?`,
    )
    .get(sessionKey) as
    | {
        session_key: string
        email: string
        ip_key: string
        telegram_id: string | null
        username: string | null
        phone_number: string | null
        display_name: string | null
        avatar_url: string | null
        expires_at: string | null
      }
    | undefined

  if (!row) {
    clearSessionCookie(c, config)
    return null
  }

  const now = nowIso()
  if (row.expires_at && row.expires_at < now) {
    authDb.prepare('DELETE FROM admin_sessions WHERE session_key = ?').run(sessionKey)
    clearSessionCookie(c, config)
    return null
  }

  if ((!row.telegram_id && !row.username) || !row.phone_number) {
    // Legacy sessions have no Telegram identity/verified phone and must sign in again.
    authDb.prepare('DELETE FROM admin_sessions WHERE session_key = ?').run(sessionKey)
    clearSessionCookie(c, config)
    return null
  }

  if (!isTelegramUserAllowed(config, row.telegram_id ?? '', row.username ?? undefined, row.phone_number)) {
    authDb.prepare('DELETE FROM admin_sessions WHERE session_key = ?').run(sessionKey)
    clearSessionCookie(c, config)
    throw new HttpError(403, `This Telegram account is not on the ${config.siteName} admin allowlist`, 'not_allowed')
  }

  const cfIp = c.req.header('cf-connecting-ip')
  if (cfIp && row.ip_key) {
    const ipKey = normalizeClientIp(cfIp)
    if (ipKey && ipKey !== row.ip_key) {
      authDb.prepare('DELETE FROM admin_sessions WHERE session_key = ?').run(sessionKey)
      clearSessionCookie(c, config)
      throw new HttpError(
        401,
        'Your IP address changed. Please sign in with Telegram again.',
        'ip_changed',
      )
    }
  }

  authDb.prepare('UPDATE admin_sessions SET last_seen_at = ? WHERE session_key = ?').run(now, sessionKey)

  return {
    email: row.email,
    telegramId: row.telegram_id ?? undefined,
    username: row.username ?? undefined,
    phoneNumber: row.phone_number ?? undefined,
    name: row.display_name ?? undefined,
    picture: row.avatar_url ?? undefined,
    source: 'telegram',
  }
}

export const requireAdmin = async (c: Context, config: ServerConfig): Promise<AdminIdentity> => {
  const admin = await getAdmin(c, config)
  if (!admin) {
    throw new HttpError(401, 'Sign in with Telegram to continue', 'unauthenticated')
  }
  return admin
}

export const sessionCookieName = cookieNameFor
