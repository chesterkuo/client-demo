/**
 * Client-side mirror of `server/src/lib/tenant/reserved-subdomains.ts`.
 *
 * Shipped as a static constant so the new-tenant form (PR7 Task 7.8) can
 * validate in real-time without an API roundtrip. Keep in sync with the
 * server file (60 entries; spec §2.2.4). Source of truth lives on the
 * server — this is a defence-in-depth front-end check; the server still
 * re-validates on POST.
 *
 * Error messages are 繁體中文 to match the server-side localized errors
 * (see `localizeSubdomainError` in `server/src/routes/admin-tenants.ts`).
 */

/** Validation regex: lowercase letter start, then letters/digits/hyphen, length 2-32. */
export const SUBDOMAIN_REGEX = /^[a-z][a-z0-9-]{1,31}$/;

/** Reserved subdomain set — case-insensitive. Mirrors the server registry. */
export const RESERVED_SUBDOMAINS: ReadonlySet<string> = new Set([
  // platform / API
  'admin', 'api', 'app', 'apex', 'auth', 'login', 'signin', 'signup',
  'signout', 'register', 'workspace', 'find-workspace',
  // www / mail / common service
  'www', 'mail', 'ftp', 'status', 'docs', 'help', 'support', 'billing',
  // internal / system
  'internal', 'system', 'null', 'undefined', 'localhost', 'root',
  // CDN / static
  'cdn', 'static', 'media', 'assets', 'public',
  // notifications
  'email', 'notify', 'notification', 'notifications',
  // webhooks / OAuth / SSO
  'webhook', 'webhooks', 'oauth', 'callback', 'sso', 'saml',
  // observability
  'monitoring', 'metrics', 'logs', 'debug', 'trace', 'audit',
  // env labels
  'test', 'tests', 'staging', 'dev', 'develop', 'development', 'prod',
  'production', 'qa', 'uat',
  // security
  'secure', 'ssl', 'tls', 'vpn',
  // infra
  'db', 'database', 'cache', 'queue', 'pubsub', 'storage', 'bucket', 's3',
  // legal / data
  'backup', 'archive', 'legal', 'privacy', 'terms', 'eula',
  // apex sentinel — defensive
  '__apex__',
]);

/** Returns true if `subdomain` is reserved (case-insensitive). */
export function isReservedSubdomain(subdomain: string): boolean {
  return RESERVED_SUBDOMAINS.has(subdomain.toLowerCase());
}

/**
 * Validates `subdomain` against the regex AND the reserved list.
 * Returns null on success, or a 繁體中文 error message string suitable
 * for surfacing in form validation errors.
 */
export function validateSubdomain(subdomain: string): string | null {
  if (!SUBDOMAIN_REGEX.test(subdomain)) {
    return 'Subdomain 必須以小寫字母開頭，後接小寫字母、數字或連字號，長度 2-32';
  }
  if (isReservedSubdomain(subdomain)) {
    return `Subdomain "${subdomain}" 為系統保留字，請使用其他名稱`;
  }
  return null;
}
