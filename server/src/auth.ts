import type { DatabaseSync } from 'node:sqlite'
import type { Context } from 'hono'
import { base64UrlDecode, HttpError, nowIso, type AdminIdentity, type ServerConfig } from './types.ts'

let authDb: DatabaseSync | null = null

export const setAuthDb = (db: DatabaseSync) => {
  authDb = db
}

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

const enforceSessionIpBinding = (c: Context, email: string, payload: AccessPayload) => {
  if (!authDb) return
  const cfIp = c.req.header('cf-connecting-ip')
  if (!cfIp) return
  const ipKey = normalizeClientIp(cfIp)
  if (!ipKey) return

  const sessionKey = `${email}:${payload.iat ?? 0}:${payload.exp ?? 0}`
  const now = nowIso()
  const existing = authDb
    .prepare('SELECT ip_key FROM admin_sessions WHERE session_key = ?')
    .get(sessionKey) as { ip_key: string } | undefined

  if (!existing) {
    authDb
      .prepare('INSERT INTO admin_sessions (session_key, email, ip_key, created_at, last_seen_at) VALUES (?, ?, ?, ?, ?)')
      .run(sessionKey, email, ipKey, now, now)
    authDb
      .prepare("DELETE FROM admin_sessions WHERE last_seen_at < datetime('now', '-35 days')")
      .run()
    return
  }

  if (existing.ip_key !== ipKey) {
    throw new HttpError(
      401,
      'Your IP address changed. Please verify with your email and one-time code again.',
      'ip_changed',
    )
  }

  authDb.prepare('UPDATE admin_sessions SET last_seen_at = ? WHERE session_key = ?').run(now, sessionKey)
}

const CERT_TTL_MS = 60 * 60 * 1000
type AccessJwk = JsonWebKey & { kid?: string }
const certCache = new Map<string, { keys: AccessJwk[]; expires: number }>()

type AccessPayload = {
  aud?: string | string[]
  iss?: string
  exp?: number
  iat?: number
  email?: string
  sub?: string
}

const jsonPart = <T>(part: string): T =>
  JSON.parse(new TextDecoder().decode(base64UrlDecode(part))) as T

const fetchAccessKeys = async (teamDomain: string): Promise<AccessJwk[]> => {
  const cached = certCache.get(teamDomain)
  if (cached && cached.expires > Date.now()) return cached.keys

  const url = `https://${teamDomain}/cdn-cgi/access/certs`
  let response: Response
  try {
    response = await fetch(url, { headers: { accept: 'application/json' } })
  } catch {
    throw new HttpError(503, 'Could not reach Cloudflare Access', 'access_unavailable')
  }
  if (!response.ok) {
    throw new HttpError(503, 'Could not load Cloudflare Access keys', 'access_keys_unavailable')
  }
  const payload = (await response.json()) as { keys?: AccessJwk[] }
  if (!payload?.keys?.length) {
    throw new HttpError(503, 'Cloudflare Access returned no keys', 'access_keys_empty')
  }
  certCache.set(teamDomain, { keys: payload.keys, expires: Date.now() + CERT_TTL_MS })
  return payload.keys
}

const importKey = (jwk: AccessJwk) =>
  crypto.subtle.importKey(
    'jwk',
    { ...jwk, alg: 'RS256', ext: true },
    { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
    false,
    ['verify'],
  )

export const verifyAccessJwt = async (token: string, config: ServerConfig): Promise<AccessPayload> => {
  const parts = token.split('.')
  if (parts.length !== 3) throw new HttpError(401, 'Malformed Access token', 'invalid_token')

  let header: { alg?: string; kid?: string }
  let payload: AccessPayload
  try {
    header = jsonPart<{ alg?: string; kid?: string }>(parts[0])
    payload = jsonPart<AccessPayload>(parts[1])
  } catch {
    throw new HttpError(401, 'Malformed Access token', 'invalid_token')
  }

  if (header.alg !== 'RS256' || !header.kid) {
    throw new HttpError(401, 'Unsupported Access token', 'invalid_token')
  }
  if (!payload.exp || payload.exp * 1000 < Date.now()) {
    throw new HttpError(401, 'Access token expired', 'token_expired')
  }

  const teamDomain = config.accessTeamDomain
  if (!teamDomain || !config.accessAud) {
    throw new HttpError(503, 'Cloudflare Access is not configured yet (set ACCESS_TEAM_DOMAIN and ACCESS_AUD)', 'access_not_configured')
  }

  const expectedIssuer = `https://${teamDomain}`
  if (payload.iss !== expectedIssuer) {
    throw new HttpError(401, 'Access token issuer mismatch', 'invalid_issuer')
  }

  const audiences = (Array.isArray(payload.aud) ? payload.aud : [payload.aud]).filter(Boolean) as string[]
  const allowed = config.accessAud.split(',').map((s) => s.trim()).filter(Boolean)
  if (!audiences.some((aud) => allowed.includes(aud))) {
    throw new HttpError(401, 'Access token audience mismatch', 'invalid_audience')
  }

  const keys = await fetchAccessKeys(teamDomain)
  const jwk = keys.find((key) => key.kid === header.kid)
  if (!jwk) throw new HttpError(401, 'Unknown Access signing key', 'unknown_key')

  const key = await importKey(jwk).catch(() => {
    throw new HttpError(401, 'Access signing key could not be used', 'unknown_key')
  })
  const signed = new TextEncoder().encode(`${parts[0]}.${parts[1]}`)
  const valid = await crypto.subtle
    .verify({ name: 'RSASSA-PKCS1-v1_5' }, key, base64UrlDecode(parts[2]), signed)
    .catch(() => false)
  if (!valid) throw new HttpError(401, 'Access token signature invalid', 'invalid_signature')
  if (!payload.email) throw new HttpError(401, 'Access token has no email', 'no_email')
  return payload
}

export const adminEmails = (config: ServerConfig) =>
  config.adminEmails
    .split(',')
    .map((email) => email.trim().toLowerCase())
    .filter(Boolean)

const requestHostname = (c: Context): string => {
  const host = c.req.header('x-forwarded-host') || c.req.header('host') || new URL(c.req.url).hostname
  return host.split(':')[0].toLowerCase()
}

export const getAdmin = async (c: Context, config: ServerConfig): Promise<AdminIdentity | null> => {
  const hostname = requestHostname(c)
  const localHost = hostname === 'localhost' || hostname === '127.0.0.1'
  if (config.environment !== 'production' && localHost && config.devAdminEmail) {
    return { email: config.devAdminEmail.toLowerCase(), source: 'dev' }
  }

  const token = c.req.header('Cf-Access-Jwt-Assertion')
  if (!token) return null

  const payload = await verifyAccessJwt(token, config)
  const email = payload.email!.toLowerCase()
  const allow = adminEmails(config)
  if (allow.length && !allow.includes(email)) {
    throw new HttpError(403, `This account is not on the ${config.siteName} admin allowlist`, 'not_allowed')
  }
  enforceSessionIpBinding(c, email, payload)
  return { email, source: 'access' }
}

export const requireAdmin = async (c: Context, config: ServerConfig): Promise<AdminIdentity> => {
  const admin = await getAdmin(c, config)
  if (!admin) {
    throw new HttpError(401, 'Sign in with Cloudflare Access to continue', 'unauthenticated')
  }
  return admin
}
