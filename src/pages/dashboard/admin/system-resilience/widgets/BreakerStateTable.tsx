/**
 * Phase 3 Lane E — Circuit breaker state table.
 *
 * Two tables (GLOBAL + TENANT) showing Redis-backed breaker state written
 * by lib/llm/circuit-breaker.ts. Auto-refresh handled by the parent page
 * via react-query refetchInterval; this widget is purely presentational.
 */
import { Card, Empty, Table, Tag, Tooltip, Typography } from 'antd';
import type { ColumnsType } from 'antd/es/table';
import { CheckCircleOutlined, QuestionCircleOutlined } from '@ant-design/icons';
import { useApp } from '@/contexts/AppContext';
import type {
  ResilienceBreakerState,
  ResilienceBreakerGlobalRow,
  ResilienceBreakerTenantRow,
} from '@/lib/api';

const STATE_COLOR: Record<string, string> = {
  closed: 'green',
  half_open: 'gold',
  open: 'red',
};

function StateTag({ value, labels }: { value: string; labels?: { closed?: string; halfOpen?: string; open?: string } }) {
  const mapped: Record<string, string | undefined> = {
    closed: labels?.closed,
    half_open: labels?.halfOpen,
    open: labels?.open,
  };
  return <Tag color={STATE_COLOR[value] ?? 'default'}>{mapped[value] ?? value}</Tag>;
}

function fmtTtl(ttl: number): string {
  if (ttl < 0) return '—';
  if (ttl < 60) return `${ttl}s`;
  return `${Math.floor(ttl / 60)}m ${ttl % 60}s`;
}

interface Props {
  state: ResilienceBreakerState | null;
  loading: boolean;
}

export function BreakerStateTable({ state, loading }: Props) {
  const { t } = useApp();
  const labels = t.admin?.systemResilience?.breakers;
  const stateLabels = labels?.states;
  const colLabels = labels?.columns;
  const helpCols = t.admin?.systemResilience?.help?.breakers?.columns;

  // Column header + question-mark tooltip affordance (matches Agent Turns list).
  const headerWithTip = (label: string, tip: string | undefined) =>
    tip ? (
      <span>
        {label}{' '}
        <Tooltip title={tip}>
          <QuestionCircleOutlined style={{ color: 'rgba(0,0,0,0.45)' }} />
        </Tooltip>
      </span>
    ) : (
      label
    );

  const globalColumns: ColumnsType<ResilienceBreakerGlobalRow> = [
    { title: colLabels?.provider ?? 'Provider', dataIndex: 'provider', key: 'provider', width: 140 },
    { title: colLabels?.model ?? 'Model', dataIndex: 'model', key: 'model' },
    {
      title: headerWithTip(colLabels?.state ?? 'State', helpCols?.state),
      dataIndex: 'state',
      key: 'state',
      width: 140,
      render: (v: string) => <StateTag value={v} labels={stateLabels} />,
    },
    {
      title: headerWithTip(colLabels?.fails ?? 'Fails', helpCols?.fails),
      dataIndex: 'fails',
      key: 'fails',
      width: 100,
      align: 'right' as const,
    },
    {
      title: headerWithTip(colLabels?.ttl ?? 'TTL', helpCols?.ttl),
      dataIndex: 'ttlRemaining',
      key: 'ttlRemaining',
      width: 130,
      align: 'right' as const,
      render: (v: number) => fmtTtl(v),
    },
  ];

  const tenantColumns: ColumnsType<ResilienceBreakerTenantRow> = [
    { title: colLabels?.tenantId ?? 'Tenant', dataIndex: 'tenantId', key: 'tenantId', width: 200 },
    { title: colLabels?.provider ?? 'Provider', dataIndex: 'provider', key: 'provider', width: 140 },
    {
      title: headerWithTip(colLabels?.state ?? 'State', helpCols?.state),
      dataIndex: 'state',
      key: 'state',
      width: 140,
      render: (v: string) => <StateTag value={v} labels={stateLabels} />,
    },
    {
      title: headerWithTip(colLabels?.fails ?? 'Fails', helpCols?.fails),
      dataIndex: 'fails',
      key: 'fails',
      width: 100,
      align: 'right' as const,
    },
    {
      title: headerWithTip(colLabels?.ttl ?? 'TTL', helpCols?.ttl),
      dataIndex: 'ttlRemaining',
      key: 'ttlRemaining',
      width: 130,
      align: 'right' as const,
      render: (v: number) => fmtTtl(v),
    },
  ];

  const allClosed =
    !loading && state && state.global.length === 0 && state.tenant.length === 0;

  if (allClosed) {
    return (
      <Card title={labels?.title ?? 'Circuit Breakers'} style={{ marginBottom: 16 }}>
        <Empty
          image={<CheckCircleOutlined style={{ fontSize: 48, color: '#52c41a' }} />}
          description={
            <Typography.Text type="secondary">
              {labels?.empty ?? 'All circuit breakers are closed (no failures recorded).'}
            </Typography.Text>
          }
        />
      </Card>
    );
  }

  return (
    <Card title={labels?.title ?? 'Circuit Breakers'} style={{ marginBottom: 16 }}>
      <Typography.Title level={5} style={{ marginTop: 0 }}>
        {labels?.global ?? 'GLOBAL'}
      </Typography.Title>
      <Table<ResilienceBreakerGlobalRow>
        dataSource={state?.global ?? []}
        columns={globalColumns}
        rowKey={(r) => `${r.provider}:${r.model}`}
        size="small"
        pagination={false}
        loading={loading}
        locale={{ emptyText: labels?.empty ?? 'All global breakers are closed.' }}
        style={{ marginBottom: 16 }}
      />

      <Typography.Title level={5}>{labels?.tenant ?? 'TENANT'}</Typography.Title>
      <Table<ResilienceBreakerTenantRow>
        dataSource={state?.tenant ?? []}
        columns={tenantColumns}
        rowKey={(r) => `${r.tenantId}:${r.provider}`}
        size="small"
        pagination={false}
        loading={loading}
        locale={{ emptyText: labels?.empty ?? 'All tenant breakers are closed.' }}
      />
    </Card>
  );
}
