/**
 * Phase 2 Lane D-1 — Tenant Usage page smoke test.
 *
 * The client repo does NOT have @testing-library/react (see
 * client/src/pages/chat/__tests__/OtpInputCard.test.ts — same constraint),
 * so we test the pure helpers extracted from `page.tsx` into
 * `../helpers.ts`. This covers:
 *
 *   - access predicate (platform_admin OR tenant_admin)
 *   - default window math (30 days, UTC-aligned `from`)
 *   - quota headline string (precedence: monthly USD > monthly tokens > …)
 *   - CSV email parsing (trim + drop empties)
 *
 * Anything that hits React/antd is exercised by the build step
 * (`npm run build`) which catches Vite resolution + tsx import shape.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeAccess,
  defaultWindow,
  parseEmailCsv,
  summariseQuotaHeadline,
} from '../helpers.ts';
import type { TenantQuota } from '../../../../../lib/api.ts';

// ---------------------------------------------------------------------------
// computeAccess — access gate (mirrors server admin router middleware)
// ---------------------------------------------------------------------------

test('computeAccess: platform_admin always allowed', () => {
  assert.equal(computeAccess({ isPlatformAdmin: true, tenantRole: null }), true);
  assert.equal(computeAccess({ isPlatformAdmin: true, tenantRole: 'viewer' }), true);
  assert.equal(computeAccess({ isPlatformAdmin: true, tenantRole: 'tenant_admin' }), true);
});

test('computeAccess: tenant_admin (non-platform) allowed', () => {
  assert.equal(computeAccess({ isPlatformAdmin: false, tenantRole: 'tenant_admin' }), true);
});

test('computeAccess: viewer / analyst / null role denied', () => {
  assert.equal(computeAccess({ isPlatformAdmin: false, tenantRole: 'viewer' }), false);
  assert.equal(computeAccess({ isPlatformAdmin: false, tenantRole: 'analyst' }), false);
  assert.equal(computeAccess({ isPlatformAdmin: false, tenantRole: null }), false);
});

// ---------------------------------------------------------------------------
// defaultWindow — trailing 30 days, UTC midnight aligned on `from`
// ---------------------------------------------------------------------------

test('defaultWindow: `to` matches the supplied now', () => {
  // 2026-05-19T12:34:56.000Z — arbitrary fixed instant
  const nowMs = Date.UTC(2026, 4, 19, 12, 34, 56);
  const w = defaultWindow(nowMs);
  assert.equal(w.to, '2026-05-19T12:34:56.000Z');
});

test('defaultWindow: `from` is 30 days before, rounded to UTC midnight', () => {
  const nowMs = Date.UTC(2026, 4, 19, 12, 34, 56);
  const w = defaultWindow(nowMs);
  // 30 days before 2026-05-19 = 2026-04-19; midnight UTC.
  assert.equal(w.from, '2026-04-19T00:00:00.000Z');
});

test('defaultWindow: stable across midnight boundary', () => {
  // 2026-05-19T00:00:00Z — exactly midnight; from should still be 30 days back
  const nowMs = Date.UTC(2026, 4, 19, 0, 0, 0);
  const w = defaultWindow(nowMs);
  assert.equal(w.to, '2026-05-19T00:00:00.000Z');
  assert.equal(w.from, '2026-04-19T00:00:00.000Z');
});

// ---------------------------------------------------------------------------
// summariseQuotaHeadline — 4th summary card value
// ---------------------------------------------------------------------------

function quotaWith(overrides: Partial<TenantQuota>): TenantQuota {
  return {
    id: 'q1',
    tenantId: 't1',
    monthlyTokenLimit: null,
    monthlyUsdLimit: null,
    weeklyTokenLimit: null,
    weeklyUsdLimit: null,
    dailyTokenLimit: null,
    dailyUsdLimit: null,
    tpmLimit: null,
    rpmLimit: null,
    softCapPercent: 80,
    hardCapAction: 'log_only',
    alertEmails: null,
    updatedAt: '2026-05-19T00:00:00.000Z',
    ...overrides,
  };
}

test('summariseQuotaHeadline: null/undefined quota → em-dash', () => {
  assert.equal(summariseQuotaHeadline(null), '—');
  assert.equal(summariseQuotaHeadline(undefined), '—');
});

test('summariseQuotaHeadline: prefers monthly USD over all others', () => {
  const q = quotaWith({
    monthlyUsdLimit: '500.00',
    monthlyTokenLimit: '1000000',
    weeklyUsdLimit: '125.00',
    dailyUsdLimit: '17.00',
  });
  assert.equal(summariseQuotaHeadline(q), '$500.00/mo');
});

test('summariseQuotaHeadline: falls back to monthly tokens when no USD', () => {
  const q = quotaWith({ monthlyTokenLimit: '2000000' });
  assert.equal(summariseQuotaHeadline(q), '2000000 tok/mo');
});

test('summariseQuotaHeadline: weekly USD when no monthly caps', () => {
  const q = quotaWith({ weeklyUsdLimit: '50.00' });
  assert.equal(summariseQuotaHeadline(q), '$50.00/wk');
});

test('summariseQuotaHeadline: daily USD as final fallback', () => {
  const q = quotaWith({ dailyUsdLimit: '7.00' });
  assert.equal(summariseQuotaHeadline(q), '$7.00/day');
});

test('summariseQuotaHeadline: all-null caps still renders em-dash (unlimited)', () => {
  assert.equal(summariseQuotaHeadline(quotaWith({})), '—');
});

// ---------------------------------------------------------------------------
// parseEmailCsv — modal "Alert emails" field normalisation
// ---------------------------------------------------------------------------

test('parseEmailCsv: null / undefined / empty → empty list', () => {
  assert.deepEqual(parseEmailCsv(null), []);
  assert.deepEqual(parseEmailCsv(undefined), []);
  assert.deepEqual(parseEmailCsv(''), []);
});

test('parseEmailCsv: single email, no extra whitespace', () => {
  assert.deepEqual(parseEmailCsv('ops@example.com'), ['ops@example.com']);
});

test('parseEmailCsv: comma-separated, trims whitespace', () => {
  assert.deepEqual(
    parseEmailCsv('ops@example.com, alerts@example.com,  on-call@example.com'),
    ['ops@example.com', 'alerts@example.com', 'on-call@example.com'],
  );
});

test('parseEmailCsv: drops empty entries from extra commas', () => {
  assert.deepEqual(parseEmailCsv('a@b.com,,c@d.com,'), ['a@b.com', 'c@d.com']);
});
