/**
 * Phase 3 Lane E — DB pool inflight table.
 *
 * Rows are highlighted red when `requested >= threshold` (threshold comes
 * from the kill-switch state via DBPOOL_INFLIGHT_ALERT_THRESHOLD env).
 * `alertPending = true` when the reaper has already sent a dedupe-suppressed
 * alert in the last 5 minutes — useful so the operator knows whether the
 * pager already fired.
 */
import { Card, Table, Tag, Tooltip, Typography } from 'antd';
import type { ColumnsType } from 'antd/es/table';
import { QuestionCircleOutlined } from '@ant-design/icons';
import { useApp } from '@/contexts/AppContext';
import type { ResilienceDbPoolState, ResilienceDbPoolRow } from '@/lib/api';

interface Props {
  state: ResilienceDbPoolState | null;
  loading: boolean;
}

export function DbPoolInflightTable({ state, loading }: Props) {
  const { t } = useApp();
  const labels = t.admin?.systemResilience?.dbpool;
  const colLabels = labels?.columns;
  const helpCols = t.admin?.systemResilience?.help?.dbpool?.columns;
  const threshold = state?.threshold ?? 0;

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

  const columns: ColumnsType<ResilienceDbPoolRow> = [
    { title: colLabels?.tenantId ?? 'Tenant', dataIndex: 'tenantId', key: 'tenantId', width: 220 },
    {
      title: colLabels?.connectionId ?? 'Connection',
      dataIndex: 'connectionId',
      key: 'connectionId',
      render: (v: string) => <Typography.Text code>{v}</Typography.Text>,
    },
    {
      title: headerWithTip(colLabels?.requested ?? 'Inflight', helpCols?.requested),
      dataIndex: 'requested',
      key: 'requested',
      width: 140,
      align: 'right' as const,
      render: (v: number) => (
        <Typography.Text strong={threshold > 0 && v >= threshold} type={threshold > 0 && v >= threshold ? 'danger' : undefined}>
          {v}
        </Typography.Text>
      ),
    },
    {
      title: headerWithTip(colLabels?.alertPending ?? 'Alert', helpCols?.alertPending),
      dataIndex: 'alertPending',
      key: 'alertPending',
      width: 150,
      render: (v: boolean) => (
        <Tag color={v ? 'red' : 'default'}>
          {v ? (labels?.alertPendingYes ?? 'pending') : (labels?.alertPendingNo ?? 'none')}
        </Tag>
      ),
    },
  ];

  return (
    <Card title={labels?.title ?? 'DB Pool Inflight'} style={{ marginBottom: 16 }}>
      <Table<ResilienceDbPoolRow>
        dataSource={state?.rows ?? []}
        columns={columns}
        rowKey={(r) => `${r.tenantId}:${r.connectionId}`}
        size="small"
        pagination={false}
        loading={loading}
        rowClassName={(r) => (threshold > 0 && r.requested >= threshold ? 'kb-pool-row-over-threshold' : '')}
        locale={{ emptyText: labels?.empty ?? 'No inflight DB pool requests.' }}
      />
    </Card>
  );
}
