// client/src/pages/dashboard/admin/intent-routing/page.tsx
//
// Phase 3 — Intent Routing Observability.
// Mirrors the kb-observability layout: 4 summary stats + 2 charts +
// 1 table + 1 readout. Same access gate (platform_admin OR tenant_admin).

import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Card, Col, Row, Statistic, Typography, Alert, Spin } from 'antd';
import { LineChartOutlined } from '@ant-design/icons';
import { useApp } from '@/contexts/AppContext';
import { intentRoutingApi } from '@/lib/api';
import { isPlatformOperatorFromStorage } from '@/lib/auth/role-helpers';
import { RouteDistributionChart } from './charts/RouteDistributionChart';
import { ConfidenceDistributionChart } from './charts/ConfidenceDistributionChart';
import { UnknownQueriesTable } from './charts/UnknownQueriesTable';
import { ThresholdReadout } from './widgets/ThresholdReadout';

export default function IntentRoutingAdminPage() {
  const navigate = useNavigate();
  const { t, tenantRole } = useApp();

  const [hasAccess, setHasAccess] = useState<boolean | null>(null);
  const [summary, setSummary] = useState<{ total: number; wfPct: number; docsPct: number; unkPct: number } | null>(null);
  const [loading, setLoading] = useState(true);

  // Default range — last 7 days (UTC midnights)
  const defaultFrom = useMemo(() => {
    const d = new Date();
    d.setUTCDate(d.getUTCDate() - 7);
    return d.toISOString();
  }, []);
  const [fromIso] = useState<string>(defaultFrom);

  useEffect(() => {
    const token = localStorage.getItem('token');
    if (!token) { navigate('/login'); return; }
    const platform = isPlatformOperatorFromStorage();
    const tenantAdmin = tenantRole === 'tenant_admin';
    setHasAccess(platform || tenantAdmin);
  }, [navigate, tenantRole]);

  useEffect(() => {
    if (!hasAccess) return;
    let cancelled = false;
    setLoading(true);
    intentRoutingApi.distribution({ from: fromIso })
      .then((r) => {
        if (cancelled) return;
        const totals = r.data?.data?.totals;
        const total = totals?.total ?? 0;
        const pct = (k: string) => total > 0 ? ((totals?.byRoute?.[k] ?? 0) / total) * 100 : 0;
        setSummary({ total, wfPct: pct('workflow_strong'), docsPct: pct('docs_strong'), unkPct: pct('unknown') });
      })
      .catch(() => { if (!cancelled) setSummary(null); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [hasAccess, fromIso]);

  if (hasAccess === null) return <div style={{ textAlign: 'center', padding: 100 }}><Spin size="large" /></div>;
  if (!hasAccess) {
    return (
      <Alert type="error" showIcon
        message={t.admin?.intentRouting?.accessDeniedTitle ?? 'Access Denied'}
        description={t.admin?.intentRouting?.accessDeniedDescription
          ?? 'This page requires platform_admin or tenant_admin privileges.'}
      />
    );
  }

  const labels = t.admin?.intentRouting;
  return (
    <div style={{ padding: '0 8px' }}>
      <Typography.Title level={3}>
        <LineChartOutlined style={{ marginRight: 8 }} />
        {labels?.title ?? 'Intent Routing Observability'}
      </Typography.Title>
      <Typography.Paragraph type="secondary">
        {labels?.introDescription
          ?? 'Per-turn classifier outcomes for the Agent Chat intent pre-classifier.'}
      </Typography.Paragraph>

      <Row gutter={16}>
        <Col xs={24} sm={12} md={6}>
          <Card><Statistic title={labels?.totalTurns ?? 'Total Turns'} value={summary?.total ?? 0} loading={loading} /></Card>
        </Col>
        <Col xs={24} sm={12} md={6}>
          <Card><Statistic title={labels?.workflowStrongRate ?? 'workflow_strong %'} value={summary?.wfPct ?? 0} suffix="%" precision={1} loading={loading} /></Card>
        </Col>
        <Col xs={24} sm={12} md={6}>
          <Card><Statistic title={labels?.docsStrongRate ?? 'docs_strong %'} value={summary?.docsPct ?? 0} suffix="%" precision={1} loading={loading} /></Card>
        </Col>
        <Col xs={24} sm={12} md={6}>
          <Card><Statistic title={labels?.unknownRate ?? 'unknown %'} value={summary?.unkPct ?? 0} suffix="%" precision={1} loading={loading} /></Card>
        </Col>
      </Row>

      <Card style={{ marginTop: 16 }} title={labels?.routeDistribution ?? 'Route Distribution'}>
        <RouteDistributionChart fromIso={fromIso} />
      </Card>
      <Card style={{ marginTop: 16 }} title={labels?.confidenceDistribution ?? 'Confidence Distribution'}>
        <ConfidenceDistributionChart fromIso={fromIso} />
      </Card>
      <Card style={{ marginTop: 16 }} title={labels?.unknownQueriesTitle ?? 'Unknown Bucket'}>
        <UnknownQueriesTable fromIso={fromIso} />
      </Card>
      <Card style={{ marginTop: 16 }} title={labels?.thresholdsTitle ?? 'Active Thresholds'}>
        <ThresholdReadout />
      </Card>
    </div>
  );
}
