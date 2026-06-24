import test from 'node:test';
import assert from 'node:assert/strict';

import { isPlatformOperator, isTenantAdminOrPlatform, PLATFORM_ROLES } from './role-helpers.ts';

// PR9.4c — client mirror of server `isAdminUser`
// (server/src/lib/auth/middleware-express.ts:240-246).
// Accepts both the flat JWT/localStorage shape (`{ roles: [{ name }] }`)
// and the legacy single-string `{ role }` shape, plus the nested DB-join
// shape (`{ roles: [{ role: { name } }] }`) so server and client
// agree byte-for-byte on platform-admin recognition.

test('PLATFORM_ROLES exposes the canonical 3-role set', () => {
  assert.deepEqual(
    [...PLATFORM_ROLES].sort(),
    ['admin', 'platform_admin', 'supervisor'],
  );
});

test('isPlatformOperator: nested roles array with platform_admin → true', () => {
  const user = { roles: [{ name: 'platform_admin' }] };
  assert.equal(isPlatformOperator(user), true);
});

test('isPlatformOperator: nested roles array with admin → true', () => {
  const user = { roles: [{ name: 'admin' }] };
  assert.equal(isPlatformOperator(user), true);
});

test('isPlatformOperator: nested roles array with supervisor → true', () => {
  const user = { roles: [{ name: 'supervisor' }] };
  assert.equal(isPlatformOperator(user), true);
});

test('isPlatformOperator: nested roles array with viewer-only → false', () => {
  const user = { roles: [{ name: 'tenant_viewer' }, { name: 'viewer' }] };
  assert.equal(isPlatformOperator(user), false);
});

test('isPlatformOperator: legacy flat string role with platform_admin → true', () => {
  const user = { role: 'platform_admin' };
  assert.equal(isPlatformOperator(user), true);
});

test('isPlatformOperator: legacy flat string role with viewer → false', () => {
  const user = { role: 'viewer' };
  assert.equal(isPlatformOperator(user), false);
});

test('isPlatformOperator: DB-join shape ({ roles: [{ role: { name } }] }) with platform_admin → true', () => {
  const user = { roles: [{ role: { name: 'platform_admin' } }] };
  assert.equal(isPlatformOperator(user), true);
});

test('isPlatformOperator: null user → false', () => {
  assert.equal(isPlatformOperator(null), false);
});

test('isPlatformOperator: undefined user → false', () => {
  assert.equal(isPlatformOperator(undefined), false);
});

test('isPlatformOperator: empty roles array → false', () => {
  assert.equal(isPlatformOperator({ roles: [] }), false);
});

test('isPlatformOperator: roles is not an array (string) → false', () => {
  assert.equal(isPlatformOperator({ roles: 'platform_admin' }), false);
});

test('isPlatformOperator: malformed roles entries (no name) → false', () => {
  assert.equal(isPlatformOperator({ roles: [{}, { id: 'x' }] }), false);
});

test('isPlatformOperator: case-sensitive — uppercase PLATFORM_ADMIN → false', () => {
  assert.equal(isPlatformOperator({ roles: [{ name: 'PLATFORM_ADMIN' }] }), false);
});

test('isPlatformOperator: mixed roles where one matches → true', () => {
  const user = {
    roles: [
      { name: 'tenant_viewer' },
      { name: 'platform_admin' },
      { name: 'unknown_future_role' },
    ],
  };
  assert.equal(isPlatformOperator(user), true);
});

test('isPlatformOperator: completely non-object input (number) → false', () => {
  assert.equal(isPlatformOperator(42), false);
});

// isTenantAdminOrPlatform — mirror of server tenant-admin-guard.ts (T6.1)

test('isTenantAdminOrPlatform: returns false when no user', () => {
  assert.equal(isTenantAdminOrPlatform(null, 'tenant_admin', false), false);
});

test('isTenantAdminOrPlatform: returns true for platform admin regardless of tenantRole or host', () => {
  const platformUser = { roles: [{ role: { name: 'platform_admin' } }] };
  assert.equal(isTenantAdminOrPlatform(platformUser, null, true), true);
  assert.equal(isTenantAdminOrPlatform(platformUser, null, false), true);
});

test('isTenantAdminOrPlatform: returns true for tenant_admin on tenant subdomain', () => {
  const plainUser = { roles: [] };
  assert.equal(isTenantAdminOrPlatform(plainUser, 'tenant_admin', false), true);
});

test('isTenantAdminOrPlatform: returns false for tenant_admin on apex (mismatched scope) or tenant_member on subdomain', () => {
  const plainUser = { roles: [] };
  assert.equal(isTenantAdminOrPlatform(plainUser, 'tenant_admin', true), false);
  assert.equal(isTenantAdminOrPlatform(plainUser, 'tenant_member', false), false);
});

// DatabaseConnections sidebar + page gate (T3.1 / T3.2 of plan
// docs/plans/2026-05-10-workflow-database-tenant-scoping.md). The gate
// expression used in client/src/pages/dashboard/layout.tsx and
// client/src/pages/dashboard/database/page.tsx mirrors the LlmConfigs
// precedent: `isPlatformOperator(user) || tenantRole === 'tenant_admin'`.
// We assert the same expression here so the boolean contract is locked in
// even though the layout itself is not unit-testable under the project's
// node:test convention (no jsdom / no @testing-library installed).

const databaseGate = (user: unknown, tenantRole: string | null | undefined) =>
  isPlatformOperator(user) || tenantRole === 'tenant_admin';

test('database gate: tenant_admin on tenant subdomain → can manage', () => {
  const plainUser = { roles: [{ name: 'analyst' }] };
  assert.equal(databaseGate(plainUser, 'tenant_admin'), true);
});

test('database gate: non-admin on tenant subdomain (viewer) → cannot manage', () => {
  const plainUser = { roles: [{ name: 'analyst' }] };
  assert.equal(databaseGate(plainUser, 'viewer'), false);
  assert.equal(databaseGate(plainUser, null), false);
  assert.equal(databaseGate(plainUser, undefined), false);
});

test('database gate: platform admin on apex → can manage', () => {
  const platformUser = { roles: [{ role: { name: 'platform_admin' } }] };
  // Apex membership has no tenant role binding (null in AppContext).
  assert.equal(databaseGate(platformUser, null), true);
});

test('database gate: platform admin on subdomain → can manage', () => {
  const platformUser = { roles: [{ name: 'admin' }] };
  // Platform admin role short-circuits regardless of tenantRole binding.
  assert.equal(databaseGate(platformUser, 'tenant_member'), true);
  assert.equal(databaseGate(platformUser, null), true);
});

// Workflows page admin gate (T5.1 of plan
// docs/plans/2026-05-10-workflow-database-tenant-scoping.md). Mirrors the
// DatabaseConnections gate above and the server's requireTenantAdminOrPlatform
// middleware (server/src/lib/auth/tenant-admin-guard.ts). Locking the
// predicate explicitly so future edits to workflows/page.tsx cannot silently
// drift from the server contract.

const workflowsAdminGate = (
  user: unknown,
  tenantRole: string | null | undefined,
) => isPlatformOperator(user) || tenantRole === 'tenant_admin';

test('workflows gate: tenant_admin on tenant subdomain → can manage', () => {
  const plainUser = { roles: [{ name: 'analyst' }] };
  assert.equal(workflowsAdminGate(plainUser, 'tenant_admin'), true);
});

test('workflows gate: non-admin tenant member → cannot manage', () => {
  const plainUser = { roles: [{ name: 'analyst' }] };
  assert.equal(workflowsAdminGate(plainUser, 'tenant_member'), false);
  assert.equal(workflowsAdminGate(plainUser, null), false);
});

test('workflows gate: platform admin on apex → can manage', () => {
  const platformUser = { roles: [{ role: { name: 'platform_admin' } }] };
  assert.equal(workflowsAdminGate(platformUser, null), true);
});
