/**
 * Same-site check for state-changing proxy requests.
 * A present Origin header must match the configured site origin exactly.
 * Without Origin, the Host header must match the configured site host.
 */
export function isSameSiteOrigin(
  origin: string | null,
  host: string | null,
  siteOrigin: string,
): boolean {
  const site = new URL(siteOrigin);
  if (origin) {
    try {
      return new URL(origin).origin === site.origin;
    } catch {
      return false;
    }
  }
  return host !== null && host === site.host;
}
