/**
 * KB Retrieval Observability Dashboard — ENH-08 PR 16 Task 16.2
 *
 * Renders 4 summary cards (totalQueries / zeroRate / fallbackRate / p95Ms)
 * + 3 charts (p95 trend, hit-rate trend, top zero-result queries).
 *
 * Access: platform_admin (any host) OR tenant_admin (own tenant).
 * Server enforces the same rule via buildKbTenantWhere — this client check
 * just avoids surfacing 403s to viewers/analysts.
 */
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Card, Col, Row, Statistic, Typography, Alert, Spin } from 'antd';
import { LineChartOutlined } from '@ant-design/icons';
import { useApp } from '@/contexts/AppContext';
import { kbObservabilityApi } from '@/lib/api';
import { isPlatformOperatorFromStorage } from '@/lib/auth/role-helpers';
import { LatencyChart } from './charts/LatencyChart';
import { HitRateChart } from './charts/HitRateChart';
import { TopZeroQueriesTable } from './charts/TopZeroQueriesTable';
import { DualEmbedMonitor } from './widgets/DualEmbedMonitor';

type Summary = {
  total: number;
  zeroRate: number;
  fallbackRate: number;
  p95TotalMs: number;
};

export default function KbObservabilityPage() {
  const navigate = useNavigate();
  const { t, tenantRole } = useApp();

  const [hasAccess, setHasAccess] = useState<boolean | null>(null);
  const [summary, setSummary] = useState<Summary | null>(null);
  const [loadingSummary, setLoadingSummary] = useState(true);

  // Client-side access check. Mirrors the server-side buildKbTenantWhere
  // rule (platform_admin OR tenant_admin) — others can't see the menu item
  // anyway but a deep-link to the URL should not surface a 403 in console.
  useEffect(() => {
    const token = localStorage.getItem('token');
    if (!token) {
      navigate('/login');
      return;
    }
    const platform = isPlatformOperatorFromStorage();
    const tenantAdmin = tenantRole === 'tenant_admin';
    setHasAccess(platform || tenantAdmin);
  }, [navigate, tenantRole]);

  // Fetch summary
  useEffect(() => {
    if (!hasAccess) return;
    let cancelled = false;
    setLoadingSummary(true);
    kbObservabilityApi
      .summary({})
      .then((r) => {
        if (cancelled) return;
        setSummary(r.data?.data ?? null);
      })
      .catch(() => {
        if (cancelled) return;
        setSummary(null);
      })
      .finally(() => {
        if (!cancelled) setLoadingSummary(false);
      });
    return () => {
      cancelled = true;
    };
  }, [hasAccess]);

  if (hasAccess === null) {
    return (
      <div style={{ textAlign: 'center', padding: 100 }}>
        <Spin size="large" />
      </div>
    );
  }
  if (!hasAccess) {
    return (
      <Alert
        type="error"
        message={t.admin?.kbObservability?.accessDeniedTitle ?? 'Access Denied'}
        description={
          t.admin?.kbObservability?.accessDeniedDescription ??
          'This page requires platform_admin or tenant_admin privileges.'
        }
        showIcon
      />
    );
  }

  const labels = t.admin?.kbObservability;
  const title = labels?.title ?? 'KB Retrieval Observability';
  const totalLabel = labels?.totalQueries ?? 'Total Queries';
  const zeroLabel = labels?.zeroRate ?? 'Zero-Result Rate';
  const fallbackLabel = labels?.fallbackRate ?? 'Fallback Rate';
  const p95Label = labels?.p95Ms ?? 'p95 Latency (ms)';

  // zeroRate / fallbackRate come back as 0..1 floats; render as percent.
  const zeroPct = summary ? Number((summary.zeroRate * 100).toFixed(2)) : 0;
  const fallbackPct = summary ? Number((summary.fallbackRate * 100).toFixed(2)) : 0;

  return (
    <div style={{ padding: '0 8px' }}>
      <Typography.Title level={3}>
        <LineChartOutlined style={{ marginRight: 8 }} />
        {title}
      </Typography.Title>

      <Row gutter={16}>
        <Col xs={24} sm={12} md={6}>
          <Card>
            <Statistic
              title={totalLabel}
              value={summary?.total ?? 0}
              loading={loadingSummary}
            />
          </Card>
        </Col>
        <Col xs={24} sm={12} md={6}>
          <Card>
            <Statistic
              title={zeroLabel}
              value={zeroPct}
              suffix="%"
              precision={2}
              loading={loadingSummary}
            />
          </Card>
        </Col>
        <Col xs={24} sm={12} md={6}>
          <Card>
            <Statistic
              title={fallbackLabel}
              value={fallbackPct}
              suffix="%"
              precision={2}
              loading={loadingSummary}
            />
          </Card>
        </Col>
        <Col xs={24} sm={12} md={6}>
          <Card>
            <Statistic
              title={p95Label}
              value={summary?.p95TotalMs ?? 0}
              suffix="ms"
              loading={loadingSummary}
            />
          </Card>
        </Col>
      </Row>

      <Card style={{ marginTop: 16 }}>
        <LatencyChart />
      </Card>
      <Card style={{ marginTop: 16 }}>
        <HitRateChart />
      </Card>
      <Card style={{ marginTop: 16 }}>
        <TopZeroQueriesTable />
      </Card>
      <div style={{ marginTop: 16 }}>
        <DualEmbedMonitor />
      </div>
    </div>
  );
}
