/**
 * Direct API origin resolver (0 Cloudflare Worker requests).
 * - Local dev (localhost/127.0.0.1): relative `/api/*` (Vite dev proxy -> :8790)
 * - Admin console (admin.* on netcup): relative `/api/*` (same-origin Caddy -> :8790, zero CORS/Access issues)
 * - Public Cloudflare sites (bce-construction.com, www.*, staging.*): direct `https://api.bce-construction.com`
 */
const DEFAULT_PUBLIC_API = "https://api.bce-construction.com";

export const API_BASE = (() => {
  const explicit = (import.meta as { env?: { VITE_API_BASE?: string } }).env?.VITE_API_BASE;
  if (explicit) return explicit.replace(/\/+$/, "");
  if (typeof window === "undefined") return "";
  const host = window.location.hostname;
  if (host === "localhost" || host === "127.0.0.1" || host.startsWith("admin.")) return "";
  return DEFAULT_PUBLIC_API;
})();

export const apiUrl = (path: string) => `${API_BASE}${path.startsWith("/") ? path : `/${path}`}`;

export const isStagingHost = () => {
  if (typeof window === "undefined") return false;
  const host = window.location.hostname;
  return (
    host.startsWith("staging.") ||
    host.endsWith(".pages.dev") ||
    host.endsWith(".workers.dev") ||
    host === "localhost" ||
    host === "127.0.0.1"
  );
};

export const rewriteMediaUrl = (value: string) => {
  if (!API_BASE || !value.startsWith("/api/media/")) return value;
  return `${API_BASE}${value}`;
};

export const rewriteMediaDeep = <T>(input: T): T => {
  if (!API_BASE || input === null || input === undefined) return input;
  if (typeof input === "string") return rewriteMediaUrl(input) as T;
  if (Array.isArray(input)) return input.map((item) => rewriteMediaDeep(item)) as T;
  if (typeof input === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(input as Record<string, unknown>)) {
      out[k] = rewriteMediaDeep(v);
    }
    return out as T;
  }
  return input;
};
