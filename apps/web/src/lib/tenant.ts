/** Subdomains the platform keeps for itself. Mirrored by a check constraint in the database. */
export const RESERVED_SLUGS: ReadonlySet<string> = new Set([
  "www",
  "admin",
  "api",
  "app",
  "s",
  "mail",
  "status",
]);

const SLUG = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/;

export function isValidSlug(slug: string): boolean {
  return SLUG.test(slug) && !RESERVED_SLUGS.has(slug);
}

/** "saffron-lane.example.com" -> "saffron-lane". Null means the platform's own site. */
export function tenantFromHost(host: string | null, rootDomain: string): string | null {
  if (!host) return null;
  const name = host.toLowerCase().replace(/:\d+$/, "").replace(/\.$/, "");
  const suffix = `.${rootDomain.toLowerCase().replace(/:\d+$/, "")}`;
  if (!name.endsWith(suffix)) return null;
  const slug = name.slice(0, -suffix.length);
  return isValidSlug(slug) ? slug : null;
}
