/**
 * Canonical site origin for server-side metadata (layout metadataBase,
 * sitemap, robots). `NEXT_PUBLIC_APP_URL` wins when set; otherwise the
 * server-only `BETTER_AUTH_URL` (set wherever auth runs, local and
 * production) — this avoids leaking `http://localhost:3000` into
 * production OG/sitemap URLs when the public var is unset.
 * Server-only: reads non-public env — never import from client code.
 */
export function getSiteBaseUrl(): string {
  const raw = process.env.NEXT_PUBLIC_APP_URL || process.env.BETTER_AUTH_URL;
  if (raw) {
    try {
      return new URL(raw).origin;
    } catch {
      // Fall through to the localhost default.
    }
  }
  return "http://localhost:3000";
}
