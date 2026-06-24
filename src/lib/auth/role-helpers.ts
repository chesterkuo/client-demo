// Mirror of server `isAdminUser` at server/src/lib/auth/middleware-express.ts:240-246
// (PR9.4a). Keep this list in sync with the server helper or platform-admin
// recognition will drift between API authz and client UI.
export const PLATFORM_ROLES = ['admin', 'supervisor', 'platform_admin'] as const;

type PlatformRole = (typeof PLATFORM_ROLES)[number];

const PLATFORM_ROLE_SET = new Set<string>(PLATFORM_ROLES);

function extractRoleNames(user: unknown): string[] {
  if (!user || typeof user !== 'object') return [];
  const u = user as Record<string, unknown>;

  if (typeof u.role === 'string') return [u.role];

  if (!Array.isArray(u.roles)) return [];
  return u.roles
    .map((entry): string | undefined => {
      if (!entry || typeof entry !== 'object') return undefined;
      const e = entry as Record<string, unknown>;
      if (typeof e.name === 'string') return e.name;
      const nested = e.role as { name?: unknown } | undefined;
      if (nested && typeof nested.name === 'string') return nested.name;
      return undefined;
    })
    .filter((name): name is string => typeof name === 'string');
}

export function isPlatformOperator(user: unknown): boolean {
  return extractRoleNames(user).some((name) => PLATFORM_ROLE_SET.has(name));
}

export function isPlatformOperatorFromStorage(): boolean {
  try {
    const raw = typeof localStorage !== 'undefined' ? localStorage.getItem('user') : null;
    if (!raw) return false;
    return isPlatformOperator(JSON.parse(raw));
  } catch {
    return false;
  }
}

export type { PlatformRole };

/**
 * Mirror of server `isTenantAdminOrPlatform` at server/src/lib/auth/tenant-admin-guard.ts.
 *
 * True when the caller may administer the active tenant context:
 *   - Platform admin (apex or subdomain) — recognised via `isPlatformOperator`.
 *   - Tenant subdomain caller whose `UserTenantMembership.role === 'tenant_admin'`.
 *
 * `tenantRole` should be derived in AppContext from the active tenant
 * membership (T6.2). On apex, pass `null` — apex requires platform role.
 */
export function isTenantAdminOrPlatform(
  user: unknown,
  tenantRole: string | null | undefined,
  isApexHost: boolean,
): boolean {
  if (!user) return false;
  if (isPlatformOperator(user)) return true;
  if (isApexHost) return false;
  return tenantRole === 'tenant_admin';
}
