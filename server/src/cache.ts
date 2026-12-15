import type { ContentMode } from './content.ts'
import type { ServerConfig } from './types.ts'

/**
 * Purges the public content endpoints at the Cloudflare edge when the SQLite
 * content changes. Best-effort: a missing token or a Cloudflare error never
 * blocks an admin save. Media is immutable and content-hashed, so it is not
 * purged here.
 */
export const createCachePurger = (config: ServerConfig) => {
  const zone = config.cfZoneId
  const token = config.cfPurgeToken
  if (!zone || !token) return null
  const origin = (config.apiOrigin || 'https://api.bce-construction.com').replace(/\/+$/, '')

  const files: Record<ContentMode, string[]> = {
    production: [`${origin}/api/content/bootstrap`, `${origin}/api/settings`],
    staging: [`${origin}/api/content/bootstrap?mode=staging`],
  }

  return (mode: ContentMode) => {
    fetch(`https://api.cloudflare.com/client/v4/zones/${zone}/purge_cache`, {
      method: 'POST',
      headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
      body: JSON.stringify({ files: files[mode] }),
    })
      .then(async (response) => {
        if (!response.ok) {
          const body = await response.text().catch(() => '')
          console.error('[bce-api] cache purge failed', response.status, body.slice(0, 200))
        }
      })
      .catch((error: unknown) => {
        console.error('[bce-api] cache purge error', error instanceof Error ? error.message : error)
      })
  }
}
