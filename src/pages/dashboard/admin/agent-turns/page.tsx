/**
 * Phase 3 Lane E — Agent Turns list (Spec §2.5 admin UI debt).
 *
 * Lists agent_turns rows (Phase 1) with status / runtime / date filters and
 * paginated table. Click row → detail page. Same RBAC as tenant-usage:
 * platform_admin (any tenant) OR tenant_admin (own tenant only). The
 * server enforces the same gate via /v1/admin/tenants/:id/agent-turns and
 * /v1/admin/agent-turns/:id.
 *
 * Layout intentionally mirrors `tenant-usage/page.tsx` for visual
 * continuity inside the Documents & Knowledge admin group.
 */
import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Alert,
  Button,
  Card,
  Col,
  DatePicker,
  Row,
  Select,
  Space,
  Spin,
  Table,
  Tag,
  Tooltip,
  Typography,
} from 'antd';
import type { ColumnsType } from 'antd/es/table';
import { HistoryOutlined, QuestionCircleOutlined, ReloadOutlined } from '@ant-design/icons';
import dayjs, { type Dayjs } from 'dayjs';
import { useApp } from '@/contexts/AppContext';
import {
  agentTurnsApi,
  type AgentTurnStatus,
  type AgentTurnRuntime,
  type AgentTurnSummary,
} from '@/lib/api';
import { isPlatformOperatorFromStorage } from '@/lib/auth/role-helpers';
import { computeAccess } from '../tenant-usage/helpers';

const STATUS_VALUES: AgentTurnStatus[] = [
  'ok',
  'running',
  'max_iterations',
  'error',
  'turn_timeout',
  'stuck',
  'quota_exceeded',
];

const RUNTIME_VALUES: AgentTurnRuntime[] = ['insightvex', 'channelvex', 'tutor', 'async-ask'];

/**
 * Tag colour per status. Open string union upstream (server forwards-compat),
 * so we default to grey for any value the client doesn't know about.
 */
function statusColor(status: string): string {
  switch (status) {
    case 'ok':
      return 'green';
    case 'running':
      return 'blue';
    case 'max_iterations':
    case 'turn_timeout':
    case 'stuck':
      return 'orange';
    case 'error':
    case 'quota_exceeded':
      return 'red';
    default:
      return 'default';
  }
}

export default function AgentTurnsListPage() {
  const navigate = useNavigate();
  const { t, tenantRole, activeTenantId } = useApp();
  const labels = t.admin?.agentTurns;
  const statusLabels = labels?.statuses;
  const filterLabels = labels?.filters;
  const colLabels = labels?.columns;
  const helpLabels = labels?.help;
  const helpStatuses = helpLabels?.statuses;
  const helpColumns = helpLabels?.columns;
  const helpRuntimes = helpLabels?.runtimes;

  const [hasAccess, setHasAccess] = useState<boolean | null>(null);
  const [loading, setLoading] = useState(true);
  const [items, setItems] = useState<AgentTurnSummary[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(50);
  const [statusFilter, setStatusFilter] = useState<AgentTurnStatus | undefined>(undefined);
  const [runtimeFilter, setRuntimeFilter] = useState<AgentTurnRuntime | undefined>(undefined);
  const [dateRange, setDateRange] = useState<[Dayjs | null, Dayjs | null]>([null, null]);
  const [refreshTick, setRefreshTick] = useState(0);
  const [error, setError] = useState<string | null>(null);

  const targetTenantId =
    activeTenantId ?? (isPlatformOperatorFromStorage() ? 'default' : null);

  // Access gate (mirrors tenant-usage/page.tsx logic).
  useEffect(() => {
    const token = localStorage.getItem('token');
    if (!token) {
      navigate('/login');
      return;
    }
    const platform = isPlatformOperatorFromStorage();
    setHasAccess(computeAccess({ isPlatformAdmin: platform, tenantRole }));
  }, [navigate, tenantRole]);

  const queryParams = useMemo(() => {
    const [from, to] = dateRange;
    return {
      page,
      limit: pageSize,
      ...(statusFilter ? { status: statusFilter } : {}),
      ...(runtimeFilter ? { runtime: runtimeFilter } : {}),
      ...(from ? { from: from.toISOString() } : {}),
      ...(to ? { to: to.toISOString() } : {}),
    };
  }, [page, pageSize, statusFilter, runtimeFilter, dateRange]);

  useEffect(() => {
    if (!hasAccess || !targetTenantId) return;
    let cancelled = false;
    setLoading(true);
    setError(null);
    agentTurnsApi
      .list(targetTenantId, queryParams)
      .then((r) => {
        if (cancelled) return;
        const data = r.data?.data;
        setItems(data?.items ?? []);
        setTotal(data?.total ?? 0);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        const msg =
          err && typeof err === 'object' && 'message' in err
            ? String((err as { message?: unknown }).message)
            : 'fetch failed';
        setError(msg);
        setItems([]);
        setTotal(0);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [hasAccess, targetTenantId, queryParams, refreshTick]);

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
        message={labels?.accessDeniedTitle ?? 'Access Denied'}
        description={
          labels?.accessDeniedDescription ??
          'This page requires platform_admin or tenant_admin privileges.'
        }
        showIcon
      />
    );
  }
  if (!targetTenantId) {
    return (
      <Alert
        type="warning"
        message={labels?.accessDeniedTitle ?? 'No tenant scope'}
        description={
          labels?.accessDeniedDescription ??
          'No active tenant context — open this page on a tenant subdomain.'
        }
        showIcon
      />
    );
  }

  // Tooltips on column headers — tip text comes from the i18n help block.
  // We use a small QuestionCircleOutlined affordance next to the label so
  // users see a hover hint is available (mirrors kb-retrieval-config page).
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

  const statusTipMap: Record<string, string | undefined> = {
    ok: helpStatuses?.ok,
    running: helpStatuses?.running,
    max_iterations: helpStatuses?.max_iterations,
    error: helpStatuses?.error,
    turn_timeout: helpStatuses?.turn_timeout,
    stuck: helpStatuses?.stuck,
    quota_exceeded: helpStatuses?.quota_exceeded,
    circuit_open: helpStatuses?.circuit_open,
  };

  const runtimeTipMap: Record<string, string | undefined> = {
    insightvex: helpRuntimes?.insightvex,
    channelvex: helpRuntimes?.channelvex,
    tutor: helpRuntimes?.tutor,
    'async-ask': helpRuntimes?.['async-ask'],
  };

  const columns: ColumnsType<AgentTurnSummary> = [
    {
      title: headerWithTip(colLabels?.id ?? 'Turn', helpColumns?.id),
      dataIndex: 'id',
      key: 'id',
      width: 140,
      render: (id: string) => (
        <Typography.Link onClick={() => navigate(`/dashboard/admin/agent-turns/${id}`)}>
          {id.slice(0, 8)}…
        </Typography.Link>
      ),
    },
    {
      title: headerWithTip(colLabels?.tenant ?? 'Tenant', helpColumns?.tenant),
      dataIndex: 'tenantId',
      key: 'tenantId',
      width: 180,
      render: (v: string) => <Typography.Text code>{v}</Typography.Text>,
    },
    {
      title: headerWithTip(colLabels?.startedAt ?? 'Started', helpColumns?.startedAt),
      dataIndex: 'startedAt',
      key: 'startedAt',
      width: 180,
      render: (v: string) => dayjs(v).format('YYYY-MM-DD HH:mm:ss'),
    },
    {
      title: headerWithTip(colLabels?.runtime ?? 'Runtime', helpColumns?.runtime),
      dataIndex: 'runtime',
      key: 'runtime',
      width: 130,
      render: (v: string) => {
        const tip = runtimeTipMap[v];
        return tip ? (
          <Tooltip title={tip}>
            <span style={{ borderBottom: '1px dotted rgba(0,0,0,0.3)', cursor: 'help' }}>
              {v}
            </span>
          </Tooltip>
        ) : (
          v
        );
      },
    },
    {
      title: headerWithTip(colLabels?.iterations ?? 'Iterations', helpColumns?.iterations),
      dataIndex: 'iterations',
      key: 'iterations',
      width: 110,
      align: 'right' as const,
    },
    {
      title: headerWithTip(colLabels?.status ?? 'Status', helpColumns?.status),
      dataIndex: 'status',
      key: 'status',
      width: 160,
      render: (v: string) => {
        const labelMap: Record<string, string | undefined> = {
          ok: statusLabels?.ok,
          running: statusLabels?.running,
          max_iterations: statusLabels?.max_iterations,
          error: statusLabels?.error,
          turn_timeout: statusLabels?.turn_timeout,
          stuck: statusLabels?.stuck,
          quota_exceeded: statusLabels?.quota_exceeded,
        };
        const tip = statusTipMap[v];
        const tag = <Tag color={statusColor(v)}>{labelMap[v] ?? v}</Tag>;
        return tip ? <Tooltip title={tip}>{tag}</Tooltip> : tag;
      },
    },
    {
      title: headerWithTip(colLabels?.costUsd ?? 'Cost (USD)', helpColumns?.costUsd),
      dataIndex: 'costUsdSum',
      key: 'costUsdSum',
      width: 130,
      align: 'right' as const,
      render: (v: string) => `$${v}`,
    },
  ];

  return (
    <div style={{ padding: '0 8px' }}>
      <Row justify="space-between" align="middle" style={{ marginBottom: 16 }}>
        <Col>
          <Typography.Title level={3} style={{ marginBottom: 0 }}>
            <HistoryOutlined style={{ marginRight: 8 }} />
            {labels?.title ?? 'Agent Turns'}
          </Typography.Title>
          {labels?.intro ? (
            <Typography.Text type="secondary">{labels.intro}</Typography.Text>
          ) : null}
        </Col>
        <Col>
          <Space>
            <Button
              icon={<ReloadOutlined />}
              onClick={() => setRefreshTick((n) => n + 1)}
              loading={loading}
            >
              {t.common.refresh}
            </Button>
          </Space>
        </Col>
      </Row>

      {helpLabels?.intro ? (
        <Alert
          type="info"
          showIcon
          message={helpLabels.intro.title ?? 'What is this page?'}
          description={helpLabels.intro.description}
          style={{ marginBottom: 16 }}
        />
      ) : null}

      <Card style={{ marginBottom: 16 }}>
        <Row gutter={[12, 12]} align="middle">
          <Col xs={24} md={6}>
            <Select<AgentTurnStatus | undefined>
              allowClear
              style={{ width: '100%' }}
              placeholder={filterLabels?.status ?? 'Status'}
              value={statusFilter}
              onChange={(v) => {
                setStatusFilter(v ?? undefined);
                setPage(1);
              }}
              options={STATUS_VALUES.map((s) => ({
                value: s,
                label: (statusLabels?.[s as keyof typeof statusLabels] as string | undefined) ?? s,
              }))}
              optionRender={(option) => {
                const tip = statusTipMap[String(option.value)];
                return tip ? (
                  <Tooltip title={tip} placement="right">
                    <span style={{ display: 'inline-block', width: '100%' }}>
                      {option.label}
                    </span>
                  </Tooltip>
                ) : (
                  <span>{option.label}</span>
                );
              }}
            />
          </Col>
          <Col xs={24} md={6}>
            <Select<AgentTurnRuntime | undefined>
              allowClear
              style={{ width: '100%' }}
              placeholder={filterLabels?.runtime ?? 'Runtime'}
              value={runtimeFilter}
              onChange={(v) => {
                setRuntimeFilter(v ?? undefined);
                setPage(1);
              }}
              options={RUNTIME_VALUES.map((r) => ({ value: r, label: r }))}
            />
          </Col>
          <Col xs={24} md={8}>
            <DatePicker.RangePicker
              style={{ width: '100%' }}
              showTime
              value={dateRange}
              onChange={(vals) => {
                setDateRange([(vals?.[0] ?? null) as Dayjs | null, (vals?.[1] ?? null) as Dayjs | null]);
                setPage(1);
              }}
            />
          </Col>
          <Col xs={24} md={4}>
            <Button
              block
              onClick={() => {
                setStatusFilter(undefined);
                setRuntimeFilter(undefined);
                setDateRange([null, null]);
                setPage(1);
              }}
            >
              {filterLabels?.reset ?? 'Reset'}
            </Button>
          </Col>
        </Row>
      </Card>

      {error ? (
        <Alert type="error" message={error} showIcon style={{ marginBottom: 16 }} />
      ) : null}

      <Card>
        <Table<AgentTurnSummary>
          dataSource={items}
          columns={columns}
          rowKey="id"
          size="small"
          loading={loading}
          pagination={{
            current: page,
            pageSize,
            total,
            showSizeChanger: true,
            pageSizeOptions: [25, 50, 100, 200],
            onChange: (p, ps) => {
              setPage(p);
              setPageSize(ps);
            },
          }}
          locale={{ emptyText: labels?.empty ?? 'No agent turns in this window.' }}
        />
      </Card>
    </div>
  );
}
