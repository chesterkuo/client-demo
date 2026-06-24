/**
 * Phase 2 Lane D — Tenant Usage 4-card summary.
 *
 * Three utilization cards (monthly / weekly / daily) + one "current quota"
 * card. Utilization percent comes pre-computed from the server response
 * (UsageResponse.utilization.*); null means "no quota on this axis OR no
 * snapshot yet" and we render an em-dash so the user can tell apart.
 *
 * Color band derived via `utilizationBand` (api.ts) — kept in api.ts so the
 * server-list of bands stays the single source of truth.
 */
import { Card, Col, Row, Statistic, Tooltip } from 'antd';
import type { UsageResponse } from '@/lib/api';
import { utilizationBand } from '@/lib/api';
import { useApp } from '@/contexts/AppContext';

interface Props {
  usage: UsageResponse | null;
  loading: boolean;
}

// Antd Statistic colors keyed by band. `normal` left at theme default so the
// page doesn't look alarmist when everything is healthy.
function bandColor(band: ReturnType<typeof utilizationBand>): string | undefined {
  switch (band) {
    case 'hard':
      return '#cf1322'; // red
    case 'soft':
      return '#d46b08'; // orange
    case 'watch':
      return '#8c8c00'; // lime
    case 'normal':
      return '#3f8600'; // green
    default:
      return undefined; // unknown -> theme default (grey-ish em-dash)
  }
}

export function UsageCards({ usage, loading }: Props) {
  const { t } = useApp();
  const labels = t.admin?.tenantUsage?.cards;
  const overTip = t.admin?.tenantUsage?.alerts?.overQuotaTooltip;

  // Read the three utilization buckets defensively — server may omit when
  // no quota is configured for that axis.
  const monthlyPct = usage?.utilization?.monthlyPct ?? null;
  const weeklyPct = usage?.utilization?.weeklyPct ?? null;
  const dailyPct = usage?.utilization?.dailyPct ?? null;

  const card = (
    titleKey: string,
    pct: number | null,
  ) => {
    const band = utilizationBand(pct);
    const color = bandColor(band);
    return (
      <Card>
        <Tooltip title={band === 'soft' || band === 'hard' ? overTip : undefined}>
          <Statistic
            title={titleKey}
            value={pct === null ? '—' : Number(pct.toFixed(2))}
            suffix={pct === null ? undefined : '%'}
            precision={pct === null ? undefined : 2}
            valueStyle={color ? { color } : undefined}
            loading={loading}
          />
        </Tooltip>
      </Card>
    );
  };

  // "Current quota" card shows the most binding limit summary — monthly USD
  // if set, else monthly token limit, else en-dash. Keeps the card useful
  // even when only one axis is configured.
  const quota = usage?.currentQuota;
  const quotaSummary: string = (() => {
    if (!quota) return '—';
    if (quota.monthlyUsdLimit) return `$${quota.monthlyUsdLimit}/mo`;
    if (quota.monthlyTokenLimit) return `${quota.monthlyTokenLimit} tok/mo`;
    if (quota.weeklyUsdLimit) return `$${quota.weeklyUsdLimit}/wk`;
    if (quota.dailyUsdLimit) return `$${quota.dailyUsdLimit}/day`;
    return '—';
  })();

  return (
    <Row gutter={16}>
      <Col xs={24} sm={12} md={6}>
        {card(labels?.monthly ?? 'Monthly utilization', monthlyPct)}
      </Col>
      <Col xs={24} sm={12} md={6}>
        {card(labels?.weekly ?? 'Weekly utilization', weeklyPct)}
      </Col>
      <Col xs={24} sm={12} md={6}>
        {card(labels?.daily ?? 'Daily utilization', dailyPct)}
      </Col>
      <Col xs={24} sm={12} md={6}>
        <Card>
          <Statistic
            title={labels?.currentQuota ?? 'Current quota'}
            value={quotaSummary}
            loading={loading}
          />
        </Card>
      </Col>
    </Row>
  );
}
