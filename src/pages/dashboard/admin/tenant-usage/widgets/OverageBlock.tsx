/**
 * Phase 2 Lane D — Overage block.
 *
 * Pulls /v1/admin/tenants/:id/overage for the same window the usage card
 * is showing. Renders three stats (tokens, cost, call count) + a tooltip
 * on hardCapAction so users understand how the platform is handling the
 * over-quota traffic.
 *
 * Empty-state when the server returns zero/null is the `noData` label —
 * a healthy tenant should see this most of the time.
 */
import { useEffect, useState } from 'react';
import { Alert, Card, Col, Row, Spin, Statistic, Tooltip, Typography } from 'antd';
import { tenantUsageApi, type OverageResponse, type TenantQuotaHardCapAction } from '@/lib/api';
import { useApp } from '@/contexts/AppContext';

interface Props {
  tenantId: string;
  windowFrom: string;
  windowTo: string;
  hardCapAction: TenantQuotaHardCapAction | null;
}

export function OverageBlock({ tenantId, windowFrom, windowTo, hardCapAction }: Props) {
  const { t } = useApp();
  const labels = t.admin?.tenantUsage?.overage;
  const tooltip = t.admin?.tenantUsage?.alerts?.overQuotaTooltip;

  const [loading, setLoading] = useState(true);
  const [overage, setOverage] = useState<OverageResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    tenantUsageApi
      .getOverage(tenantId, { from: windowFrom, to: windowTo })
      .then((r) => {
        if (cancelled) return;
        setOverage(r.data?.data ?? null);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        const msg =
          err && typeof err === 'object' && 'message' in err
            ? String((err as { message?: unknown }).message)
            : 'overage fetch failed';
        setError(msg);
        setOverage(null);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [tenantId, windowFrom, windowTo]);

  const title = labels?.title ?? 'Overage (over-quota traffic)';

  if (loading) {
    return (
      <Card>
        <Typography.Title level={5}>{title}</Typography.Title>
        <Spin />
      </Card>
    );
  }

  if (error) {
    return (
      <Card>
        <Typography.Title level={5}>{title}</Typography.Title>
        <Alert type="warning" message={error} showIcon />
      </Card>
    );
  }

  // Compare as numeric strings — '0' is the server's idiomatic zero value.
  // Null is "API ran fine but no overage records" — same as zero for UI.
  const zero =
    !overage ||
    (overage.overageTokens === '0' && overage.overageCost === '0' && overage.callCount === 0);

  return (
    <Card>
      <Typography.Title level={5}>
        {title}
        {hardCapAction ? (
          <Tooltip title={tooltip}>
            <Typography.Text type="secondary" style={{ marginLeft: 12, fontSize: 12 }}>
              hardCapAction: {hardCapAction}
            </Typography.Text>
          </Tooltip>
        ) : null}
      </Typography.Title>
      {zero ? (
        <Typography.Text type="secondary">
          {t.admin?.tenantUsage?.empty?.noData ?? 'No data in this window.'}
        </Typography.Text>
      ) : (
        <Row gutter={16}>
          <Col xs={24} sm={8}>
            <Statistic
              title={labels?.overageTokens ?? 'Overage tokens'}
              value={overage?.overageTokens ?? '0'}
            />
          </Col>
          <Col xs={24} sm={8}>
            <Statistic
              title={labels?.overageCost ?? 'Overage cost (USD)'}
              value={overage?.overageCost ?? '0'}
              prefix="$"
            />
          </Col>
          <Col xs={24} sm={8}>
            <Statistic
              title={labels?.callCount ?? 'Over-quota calls'}
              value={overage?.callCount ?? 0}
            />
          </Col>
        </Row>
      )}
    </Card>
  );
}
