/**
 * Phase 3 Lane E — Agent Turn detail.
 *
 * Three sections:
 *   1. Turn metadata (timings / status / cost / model / iterations)
 *   2. LlmCallLog rows (from Phase 1)
 *   3. ToolCallLog rows (from Phase 1)
 *
 * Same RBAC as list: server enforces platform_admin OR tenant_admin on
 * own tenant; cross-tenant peeks return 403 before any data is rendered.
 */
import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  Alert,
  Button,
  Card,
  Col,
  Descriptions,
  Row,
  Spin,
  Table,
  Tag,
  Tooltip,
  Typography,
} from 'antd';
import type { ColumnsType } from 'antd/es/table';
import { ArrowLeftOutlined, HistoryOutlined } from '@ant-design/icons';
import dayjs from 'dayjs';
import { useApp } from '@/contexts/AppContext';
import {
  agentTurnsApi,
  type AgentTurnDetail,
  type AgentTurnLlmCall,
  type AgentTurnToolCall,
} from '@/lib/api';
import { isPlatformOperatorFromStorage } from '@/lib/auth/role-helpers';
import { computeAccess } from '../../tenant-usage/helpers';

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

export default function AgentTurnDetailPage() {
  const navigate = useNavigate();
  const { id } = useParams<{ id: string }>();
  const { t, tenantRole } = useApp();
  const labels = t.admin?.agentTurns;
  const detailLabels = labels?.detail;
  const statusLabels = labels?.statuses;
  const helpLabels = labels?.help;
  const helpStatuses = helpLabels?.statuses;

  const [hasAccess, setHasAccess] = useState<boolean | null>(null);
  const [loading, setLoading] = useState(true);
  const [turn, setTurn] = useState<AgentTurnDetail | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const token = localStorage.getItem('token');
    if (!token) {
      navigate('/login');
      return;
    }
    const platform = isPlatformOperatorFromStorage();
    setHasAccess(computeAccess({ isPlatformAdmin: platform, tenantRole }));
  }, [navigate, tenantRole]);

  useEffect(() => {
    if (!hasAccess || !id) return;
    let cancelled = false;
    setLoading(true);
    setError(null);
    agentTurnsApi
      .detail(id)
      .then((r) => {
        if (cancelled) return;
        setTurn(r.data?.data ?? null);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        const msg =
          err && typeof err === 'object' && 'message' in err
            ? String((err as { message?: unknown }).message)
            : 'fetch failed';
        setError(msg);
        setTurn(null);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [hasAccess, id]);

  if (hasAccess === null || loading) {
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
  if (error || !turn) {
    return (
      <div>
        <Button
          icon={<ArrowLeftOutlined />}
          onClick={() => navigate('/dashboard/admin/agent-turns')}
          style={{ marginBottom: 16 }}
        >
          {detailLabels?.backToList ?? 'Back to list'}
        </Button>
        <Alert type="error" message={error ?? 'Turn not found'} showIcon />
      </div>
    );
  }

  const statusLabelMap: Record<string, string | undefined> = {
    ok: statusLabels?.ok,
    running: statusLabels?.running,
    max_iterations: statusLabels?.max_iterations,
    error: statusLabels?.error,
    turn_timeout: statusLabels?.turn_timeout,
    stuck: statusLabels?.stuck,
    quota_exceeded: statusLabels?.quota_exceeded,
  };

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

  const llmColumns: ColumnsType<AgentTurnLlmCall> = [
    { title: 'Provider', dataIndex: 'provider', key: 'provider', width: 100 },
    { title: 'Model', dataIndex: 'model', key: 'model', width: 180 },
    {
      title: 'Tokens (P/C/Cache)',
      key: 'tokens',
      width: 170,
      render: (_v, r) => `${r.promptTokens} / ${r.completionTokens} / ${r.cachedTokens}`,
    },
    {
      title: 'Cost (USD)',
      dataIndex: 'costUsd',
      key: 'costUsd',
      width: 110,
      align: 'right' as const,
      render: (v: string) => `$${v}`,
    },
    {
      title: 'Latency (ms)',
      dataIndex: 'latencyMs',
      key: 'latencyMs',
      width: 110,
      align: 'right' as const,
    },
    {
      title: 'Status',
      dataIndex: 'status',
      key: 'status',
      width: 100,
      render: (v: string) => <Tag color={statusColor(v)}>{v}</Tag>,
    },
    {
      title: 'Started',
      dataIndex: 'createdAt',
      key: 'createdAt',
      render: (v: string) => dayjs(v).format('HH:mm:ss.SSS'),
    },
  ];

  const toolColumns: ColumnsType<AgentTurnToolCall> = [
    {
      title: 'Iter',
      dataIndex: 'iteration',
      key: 'iteration',
      width: 60,
      align: 'right' as const,
    },
    { title: 'Tool', dataIndex: 'toolName', key: 'toolName' },
    {
      title: 'Status',
      dataIndex: 'status',
      key: 'status',
      width: 100,
      render: (v: string) => <Tag color={statusColor(v)}>{v}</Tag>,
    },
    {
      title: 'Latency (ms)',
      dataIndex: 'latencyMs',
      key: 'latencyMs',
      width: 110,
      align: 'right' as const,
    },
    {
      title: 'Error',
      dataIndex: 'errorMessage',
      key: 'errorMessage',
      render: (v: string | null) => v ?? '—',
    },
    {
      title: 'Started',
      dataIndex: 'createdAt',
      key: 'createdAt',
      width: 130,
      render: (v: string) => dayjs(v).format('HH:mm:ss.SSS'),
    },
  ];

  return (
    <div style={{ padding: '0 8px' }}>
      <Row justify="space-between" align="middle" style={{ marginBottom: 16 }}>
        <Col>
          <Button
            icon={<ArrowLeftOutlined />}
            onClick={() => navigate('/dashboard/admin/agent-turns')}
            style={{ marginRight: 12 }}
          >
            {detailLabels?.backToList ?? 'Back to list'}
          </Button>
          <Typography.Title level={3} style={{ display: 'inline-block', marginBottom: 0 }}>
            <HistoryOutlined style={{ marginRight: 8 }} />
            {detailLabels?.title ?? 'Agent Turn Detail'}
          </Typography.Title>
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

      <Card title={detailLabels?.metadata ?? 'Metadata'} style={{ marginBottom: 16 }}>
        <Descriptions size="small" column={{ xs: 1, sm: 2, md: 3 }}>
          <Descriptions.Item label="ID">
            <Typography.Text code copyable>
              {turn.id}
            </Typography.Text>
          </Descriptions.Item>
          <Descriptions.Item label="Tenant">
            <Typography.Text code>{turn.tenantId}</Typography.Text>
          </Descriptions.Item>
          <Descriptions.Item label="Session">
            <Typography.Text code>{turn.sessionId}</Typography.Text>
          </Descriptions.Item>
          <Descriptions.Item label="Runtime">{turn.runtime}</Descriptions.Item>
          <Descriptions.Item label="User">{turn.userId ?? '—'}</Descriptions.Item>
          <Descriptions.Item label="Agent Config">{turn.agentConfigId ?? '—'}</Descriptions.Item>
          <Descriptions.Item label="Status">
            {(() => {
              const tip = statusTipMap[turn.status];
              const tag = (
                <Tag color={statusColor(turn.status)}>
                  {statusLabelMap[turn.status] ?? turn.status}
                </Tag>
              );
              return tip ? <Tooltip title={tip}>{tag}</Tooltip> : tag;
            })()}
          </Descriptions.Item>
          <Descriptions.Item label="Error code">{turn.errorCode ?? '—'}</Descriptions.Item>
          <Descriptions.Item label="Iterations">{turn.iterations}</Descriptions.Item>
          <Descriptions.Item label="LLM calls">{turn.llmCallCount}</Descriptions.Item>
          <Descriptions.Item label="Tool calls">{turn.toolCallCount}</Descriptions.Item>
          <Descriptions.Item label="Cost (USD)">${turn.costUsdSum}</Descriptions.Item>
          <Descriptions.Item label="Latency (ms)">{turn.latencyMs ?? '—'}</Descriptions.Item>
          <Descriptions.Item label="Started">
            {dayjs(turn.startedAt).format('YYYY-MM-DD HH:mm:ss.SSS')}
          </Descriptions.Item>
          <Descriptions.Item label="Ended">
            {turn.endedAt ? dayjs(turn.endedAt).format('YYYY-MM-DD HH:mm:ss.SSS') : '—'}
          </Descriptions.Item>
          <Descriptions.Item label="Tokens (P/C/Cache)">
            {turn.promptTokensSum} / {turn.completionTokensSum} / {turn.cachedTokensSum}
          </Descriptions.Item>
        </Descriptions>
      </Card>

      <Card title={detailLabels?.llmCalls ?? 'LLM Calls'} style={{ marginBottom: 16 }}>
        <Table<AgentTurnLlmCall>
          dataSource={turn.llmCalls}
          columns={llmColumns}
          rowKey="id"
          size="small"
          pagination={false}
          locale={{ emptyText: detailLabels?.noLlmCalls ?? 'No LLM calls recorded.' }}
        />
      </Card>

      <Card title={detailLabels?.toolCalls ?? 'Tool Calls'}>
        <Table<AgentTurnToolCall>
          dataSource={turn.toolCalls}
          columns={toolColumns}
          rowKey="id"
          size="small"
          pagination={false}
          locale={{ emptyText: detailLabels?.noToolCalls ?? 'No tool calls recorded.' }}
        />
      </Card>
    </div>
  );
}
