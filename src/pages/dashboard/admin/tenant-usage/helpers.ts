/**
 * Pure helpers for the Tenant Usage page — extracted so they can be unit
 * tested without rendering React (the client repo has no @testing-library).
 *
 * Anything that touches DOM / React stays in page.tsx; anything that's a
 * deterministic transform belongs here.
 */
import type { TenantQuota } from '@/lib/api';

/**
 * Default usage window: trailing 30 days, UTC-midnight aligned on the `from`
 * side so cache hits line up across reloads.
 */
export function defaultWindow(nowMs?: number): { from: string; to: string } {
  const now = new Date(nowMs ?? Date.now());
  const to = now.toISOString();
  const fromDate = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
  fromDate.setUTCHours(0, 0, 0, 0);
  return { from: fromDate.toISOString(), to };
}

/**
 * Headline cap string shown in the 4th summary card. Prefers monthly USD
 * (most common SLO axis), then monthly tokens, then weekly USD, then daily
 * USD. Returns em-dash when no cap is set on any axis.
 */
export function summariseQuotaHeadline(quota: TenantQuota | null | undefined): string {
  if (!quota) return '—';
  if (quota.monthlyUsdLimit) return `$${quota.monthlyUsdLimit}/mo`;
  if (quota.monthlyTokenLimit) return `${quota.monthlyTokenLimit} tok/mo`;
  if (quota.weeklyUsdLimit) return `$${quota.weeklyUsdLimit}/wk`;
  if (quota.dailyUsdLimit) return `$${quota.dailyUsdLimit}/day`;
  return '—';
}

/**
 * Access predicate — mirror of the server-side rule in the admin router
 * middleware. `platform_admin OR (tenant_admin AND own tenant)`.
 */
export function computeAccess(opts: {
  isPlatformAdmin: boolean;
  tenantRole: string | null;
}): boolean {
  return opts.isPlatformAdmin || opts.tenantRole === 'tenant_admin';
}

/**
 * Parse the modal's CSV email field into a clean list. Trims whitespace,
 * drops empty entries. We deliberately do NOT validate the email syntax
 * client-side — the server returns 400 with field-level errors if bad.
 */
export function parseEmailCsv(csv: string | null | undefined): string[] {
  if (!csv) return [];
  return csv
    .split(',')
    .map((s) => s.trim())
    .filter((s) => s.length > 0);
}
