import { useState, useEffect, useMemo } from 'react';
import {
  Card,
  Tag,
  Select,
  Alert,
  Spin,
  Row,
  Col,
  Space,
  Typography,
  Empty,
  message,
} from 'antd';
import { DashboardOutlined } from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import { useApp } from '@/contexts/AppContext';
import { metricsApi } from '@/lib/api';

const { Title, Text } = Typography;

type RagStatus = 'green' | 'amber' | 'red';

interface MetricBucket {
  current: number;
  previous: number;
  target: number;
  status: RagStatus;
}

interface LatencyBucket {
  p50: number;
  p95: number;
  targetP95: number;
  status: RagStatus;
}

interface CostBucket {
  total: number;
  avgPerCall: number;
  targetPerCall: number;
  cacheHitPct: number;
  status: RagStatus;
}

interface ModuleSummary {
  module: string;
  product: string;
  owner: string;
  accuracy: MetricBucket;
  latency: LatencyBucket;
  cost: CostBucket;
}

interface SummaryResponse {
  mode: 'online' | 'offline';
  period: string;
  modules: ModuleSummary[];
  activeAlerts: number;
}

const STATUS_COLORS: Record<RagStatus, string> = {
  green: 'success',
  amber: 'warning',
  red: 'error',
};

const PRODUCT_COLORS: Record<string, string> = {
  insightvex: 'blue',
  channelvex: 'purple',
  listenme: 'cyan',
};

function getStatusTag(status: RagStatus, label: string) {
  return <Tag color={STATUS_COLORS[status]}>{label}</Tag>;
}

// PR9 §C2: human-readable labels for the 5 security_event types.
const SECURITY_EVENT_LABELS: Record<string, string> = {
  subdomain_unknown: 'Unknown subdomain (probing / DNS misconfig)',
  tenant_match_403: 'Cross-tenant attempt blocked',
  find_workspace_hit: 'Find-workspace requests',
  signin_failure: 'Signin failures',
  tenant_created: 'Tenants created',
};

interface SecurityEventRow {
  event: string;
  count: number;
  latest: string | null;
}

export default function MetricsPage() {
  const { t, isApexHost } = useApp();
  const navigate = useNavigate();
  const pm = t.performanceMetrics;

  const [period, setPeriod] = useState<string>('week');
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<SummaryResponse | null>(null);

  // PR9 §C2: security event rollup (apex+admin only — server returns 403
  // otherwise; we still gate the request client-side to avoid a noisy 403
  // on tenant subdomains).
  const [securityEvents, setSecurityEvents] = useState<SecurityEventRow[] | null>(null);

  // Filters
  const [filterProduct, setFilterProduct] = useState<string | undefined>(undefined);
  const [filterOwner, setFilterOwner] = useState<string | undefined>(undefined);
  const [filterStatus, setFilterStatus] = useState<RagStatus | undefined>(undefined);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    metricsApi
      .getSummary(period)
      .then((res) => {
        if (!cancelled) setData(res.data?.data ?? res.data);
      })
      .catch((err) => {
        if (!cancelled) message.error(err?.response?.data?.message || 'Failed to load metrics');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => { cancelled = true; };
  }, [period]);

  // Fetch security events on mount (apex platform-admin view only). 60min
  // window matches the alert-checker's tightest cadence — anything firing
  // here will already be on /dashboard/metrics/alerts.
  useEffect(() => {
    if (!isApexHost) return;
    let cancelled = false;
    metricsApi
      .getSecurityEvents(60)
      .then((res) => {
        if (!cancelled) {
          const payload = res.data?.data ?? res.data;
          setSecurityEvents(payload?.events ?? []);
        }
      })
      .catch(() => {
        // 403 on non-admin — leave securityEvents null so the section hides.
      });
  }, [isApexHost]);

  // Derive unique product/owner lists for filter dropdowns
  const productOptions = useMemo(() => {
    if (!data?.modules) return [];
    const set = new Set(data.modules.map((m) => m.product));
    return Array.from(set).map((p) => ({ label: p, value: p }));
  }, [data]);

  const ownerOptions = useMemo(() => {
    if (!data?.modules) return [];
    const set = new Set(data.modules.map((m) => m.owner));
    return Array.from(set).map((o) => ({ label: o, value: o }));
  }, [data]);

  // Worst status across all 3 metric categories for a module
  function getWorstStatus(mod: ModuleSummary): RagStatus {
    const statuses = [mod.accuracy.status, mod.latency.status, mod.cost.status];
    if (statuses.includes('red')) return 'red';
    if (statuses.includes('amber')) return 'amber';
    return 'green';
  }

  // Apply filters
  const filteredModules = useMemo(() => {
    if (!data?.modules) return [];
    return data.modules.filter((mod) => {
      if (filterProduct && mod.product !== filterProduct) return false;
      if (filterOwner && mod.owner !== filterOwner) return false;
      if (filterStatus && getWorstStatus(mod) !== filterStatus) return false;
      return true;
    });
  }, [data, filterProduct, filterOwner, filterStatus]);

  const statusLabel = (s: RagStatus) => {
    if (s === 'green') return pm?.green || 'On Target';
    if (s === 'amber') return pm?.amber || 'Near Threshold';
    return pm?.red || 'Below Target';
  };

  const modeLabel = data?.mode === 'online'
    ? (pm?.onlineMode || 'Online Mode')
    : (pm?.offlineMode || 'Offline Mode');

  return (
    <Space direction="vertical" size="large" style={{ width: '100%' }}>
      {/* Page Header */}
      <div className="page-title-section">
        <Title level={2} style={{ margin: 0 }}>
          <DashboardOutlined style={{ marginRight: 8 }} />
          {pm?.title || 'Performance Metrics'}
        </Title>
        <Text type="secondary">{pm?.teamOverview || 'Team Overview'} — {modeLabel}</Text>
      </div>

      {/* Alert Banner */}
      {data && data.activeAlerts > 0 && (
        <Alert
          type="error"
          showIcon
          message={
            <span>
              {data.activeAlerts} {pm?.activeAlerts || 'active alerts'}{' '}
              <a onClick={() => navigate('/dashboard/metrics/alerts')}>
                {pm?.viewDetail || 'View Detail'} &rarr;
              </a>
            </span>
          }
          style={{ marginBottom: 0 }}
        />
      )}

      {/* PR9 §C2: Security Events (operator-only, apex+admin) */}
      {isApexHost && securityEvents && securityEvents.length > 0 && (
        <Card
          size="small"
          title={
            <span>
              Security Events
              <Text type="secondary" style={{ fontSize: 12, marginLeft: 8, fontWeight: 400 }}>
                — last 60 minutes (platform-wide)
              </Text>
            </span>
          }
        >
          <Row gutter={[12, 12]}>
            {securityEvents.map((e) => (
              <Col xs={24} sm={12} md={8} lg={6} key={e.event}>
                <div
                  style={{
                    padding: '8px 12px',
                    border: '1px solid var(--ant-color-border-secondary, #f0f0f0)',
                    borderRadius: 6,
                  }}
                >
                  <Text type="secondary" style={{ fontSize: 12, display: 'block' }}>
                    {SECURITY_EVENT_LABELS[e.event] || e.event}
                  </Text>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
                    <Text strong style={{ fontSize: 22 }}>{e.count}</Text>
                    {e.latest && (
                      <Text type="secondary" style={{ fontSize: 11 }}>
                        latest: {new Date(e.latest).toLocaleTimeString()}
                      </Text>
                    )}
                  </div>
                </div>
              </Col>
            ))}
          </Row>
          <Text type="secondary" style={{ fontSize: 11, marginTop: 8, display: 'block' }}>
            Threshold-triggered alerts from these counters appear in{' '}
            <a onClick={() => navigate('/dashboard/metrics/alerts')}>Alerts</a>.
          </Text>
        </Card>
      )}

      {/* Period Selector + Filters */}
      <Row gutter={[12, 12]} align="middle">
        <Col>
          <Select
            value={period}
            onChange={setPeriod}
            style={{ width: 160 }}
            options={[
              { label: pm?.week || 'This Week', value: 'week' },
              { label: pm?.month || 'This Month', value: 'month' },
              { label: pm?.quarter || 'This Quarter', value: 'quarter' },
            ]}
          />
        </Col>
        <Col>
          <Select
            allowClear
            placeholder={pm?.product || 'Product'}
            value={filterProduct}
            onChange={setFilterProduct}
            style={{ width: 160 }}
            options={productOptions}
          />
        </Col>
        <Col>
          <Select
            allowClear
            placeholder={pm?.owner || 'Owner'}
            value={filterOwner}
            onChange={setFilterOwner}
            style={{ width: 160 }}
            options={ownerOptions}
          />
        </Col>
        <Col>
          <Select
            allowClear
            placeholder={pm?.status || 'Status'}
            value={filterStatus}
            onChange={setFilterStatus}
            style={{ width: 160 }}
            options={[
              { label: pm?.green || 'On Target', value: 'green' },
              { label: pm?.amber || 'Near Threshold', value: 'amber' },
              { label: pm?.red || 'Below Target', value: 'red' },
            ]}
          />
        </Col>
      </Row>

      {/* Loading */}
      {loading && (
        <div style={{ textAlign: 'center', padding: '60px 0' }}>
          <Spin size="large">
            <div style={{ padding: 30 }} />
          </Spin>
        </div>
      )}

      {/* Empty state */}
      {!loading && filteredModules.length === 0 && (
        <Empty description={pm?.noModules || 'No modules registered yet'}>
          <a onClick={() => navigate('/dashboard/metrics/modules')}>
            {pm?.createModule || 'Create Module'} &rarr;
          </a>
        </Empty>
      )}

      {/* Module Cards Grid */}
      {!loading && filteredModules.length > 0 && (
        <Row gutter={[16, 16]}>
          {filteredModules.map((mod) => (
            <Col xs={24} sm={24} md={12} lg={8} key={mod.module}>
              <Card
                hoverable
                onClick={() => navigate(`/dashboard/metrics/module/${encodeURIComponent(mod.module)}`)}
                title={
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ fontWeight: 600 }}>{mod.module}</span>
                    <Tag color={PRODUCT_COLORS[mod.product] || 'default'}>{mod.product}</Tag>
                  </div>
                }
                size="small"
                styles={{ body: { padding: '12px 16px' } }}
              >
                <Text type="secondary" style={{ fontSize: 12, display: 'block', marginBottom: 12 }}>
                  {pm?.owner || 'Owner'}: {mod.owner}
                </Text>

                {/* Accuracy row */}
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                  <Text strong style={{ width: 90 }}>{pm?.accuracy || 'Accuracy'}</Text>
                  <Text>{(mod.accuracy.current * 100).toFixed(1)}%</Text>
                  <Text type="secondary" style={{ fontSize: 12 }}>
                    {pm?.target || 'Target'}: {(mod.accuracy.target * 100).toFixed(0)}%
                  </Text>
                  {getStatusTag(mod.accuracy.status, statusLabel(mod.accuracy.status))}
                </div>

                {/* P95 Latency row */}
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                  <Text strong style={{ width: 90 }}>{pm?.p95Latency || 'P95 Latency'}</Text>
                  <Text>{Math.round(mod.latency.p95)}ms</Text>
                  <Text type="secondary" style={{ fontSize: 12 }}>
                    {pm?.target || 'Target'}: {Math.round(mod.latency.targetP95)}ms
                  </Text>
                  {getStatusTag(mod.latency.status, statusLabel(mod.latency.status))}
                </div>

                {/* Avg Cost row */}
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <Text strong style={{ width: 90 }}>{pm?.avgCost || 'Avg Cost'}</Text>
                  <Text>${mod.cost.avgPerCall.toFixed(4)}</Text>
                  <Text type="secondary" style={{ fontSize: 12 }}>
                    {pm?.target || 'Target'}: ${mod.cost.targetPerCall.toFixed(4)}
                  </Text>
                  {getStatusTag(mod.cost.status, statusLabel(mod.cost.status))}
                </div>
              </Card>
            </Col>
          ))}
        </Row>
      )}
    </Space>
  );
}
