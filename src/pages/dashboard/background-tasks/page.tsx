// Wave 3A Workstream D: admin view of ask_agent_async background tasks.
// Gated to admin/supervisor via canAccessFeature fallback — the underlying API
// already enforces this, but we surface a friendly message if a lower-privilege
// user follows a direct link.

import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  App,
  Button,
  Card,
  Select,
  Space,
  Spin,
  Table,
  Tag,
  Tooltip,
  Typography,
} from 'antd';
import {
  CheckCircleOutlined,
  ClockCircleOutlined,
  CloseCircleOutlined,
  ReloadOutlined,
  RobotOutlined,
  StopOutlined,
  LoadingOutlined,
} from '@ant-design/icons';
import { useApp } from '@/contexts/AppContext';
import { isTenantAdminOrPlatform } from '@/lib/auth/role-helpers';
import NoPermission from '../components/NoPermission';
import { backgroundTaskApi } from '../../../lib/api';

const { Title, Text } = Typography;

interface TaskRow {
  id: string;
  kind: string;
  status: string;
  agent: string | null;
  subject: string;
  description: string;
  parentSessionId: string | null;
  parentTaskId: string | null;
  initiatorUserId: string | null;
  createdAt: string;
  startedAt: string | null;
  completedAt: string | null;
  errorSummary: string | null;
}

function statusIcon(status: string) {
  switch (status) {
    case 'queued':
      return <ClockCircleOutlined style={{ color: '#8c8c8c' }} />;
    case 'running':
      return <LoadingOutlined style={{ color: '#1890ff' }} />;
    case 'completed':
      return <CheckCircleOutlined style={{ color: '#52c41a' }} />;
    case 'failed':
    case 'cancelled':
      return <CloseCircleOutlined style={{ color: '#ff4d4f' }} />;
    default:
      return <ClockCircleOutlined />;
  }
}

function statusColor(status: string): 'default' | 'processing' | 'success' | 'error' | 'warning' {
  switch (status) {
    case 'queued':
      return 'default';
    case 'running':
      return 'processing';
    case 'completed':
      return 'success';
    case 'failed':
      return 'error';
    case 'cancelled':
      return 'warning';
    default:
      return 'default';
  }
}

function formatDate(v?: string | null): string {
  if (!v) return '—';
  try {
    const d = new Date(v);
    return d.toLocaleString();
  } catch {
    return v;
  }
}

export default function BackgroundTasksPage() {
  const { t, tenantRole, isApexHost } = useApp();
  const { message: messageApi, modal } = App.useApp();
  const bt = (t as any)?.backgroundTasks;

  const [tasks, setTasks] = useState<TaskRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [statusFilter, setStatusFilter] = useState<string | undefined>(undefined);

  // UX guard only — the API also enforces this. Mirrors server-side
  // isTenantAdminOrPlatform: tenant_admin in own subdomain OR platform admin.
  const isAdmin = useMemo(() => {
    try {
      const raw = typeof localStorage !== 'undefined' ? localStorage.getItem('user') : null;
      if (!raw) return false;
      return isTenantAdminOrPlatform(JSON.parse(raw), tenantRole, isApexHost);
    } catch {
      return false;
    }
  }, [tenantRole, isApexHost]);

  const load = useCallback(async () => {
    try {
      setLoading(true);
      const res = await backgroundTaskApi.list({ status: statusFilter, limit: 200 });
      const data = res.data?.data ?? res.data ?? [];
      setTasks(Array.isArray(data) ? data : []);
    } catch (err: any) {
      messageApi.error(err?.response?.data?.error?.message || bt?.loadFailed || 'Failed to load tasks');
    } finally {
      setLoading(false);
    }
  }, [statusFilter, messageApi, bt]);

  useEffect(() => {
    if (!isAdmin) return;
    load();
    const timer = setInterval(load, 10000);
    return () => clearInterval(timer);
  }, [isAdmin, load]);

  const handleCancel = async (id: string, status: string) => {
    if (status !== 'queued') {
      messageApi.warning(bt?.onlyQueuedCancellable || 'Only queued tasks can be cancelled');
      return;
    }
    modal.confirm({
      title: bt?.cancelConfirmTitle || 'Cancel this task?',
      content: bt?.cancelConfirmBody || 'The worker will skip this task. This cannot be undone.',
      okText: bt?.confirmCancel || 'Cancel task',
      okType: 'danger',
      cancelText: t?.common?.cancel || 'Back',
      onOk: async () => {
        try {
          await backgroundTaskApi.cancel(id);
          messageApi.success(bt?.cancelled || 'Task cancelled');
          await load();
        } catch (err: any) {
          messageApi.error(err?.response?.data?.error?.message || bt?.cancelFailed || 'Cancel failed');
        }
      },
    });
  };

  if (!isAdmin) {
    return <NoPermission />;
  }

  const columns = [
    {
      title: bt?.colId || 'ID',
      dataIndex: 'id',
      key: 'id',
      width: 120,
      render: (id: string) => (
        <Tooltip title={id}>
          <Text code style={{ fontSize: 11 }}>{id.slice(0, 8)}…</Text>
        </Tooltip>
      ),
    },
    {
      title: bt?.colAgent || 'Agent',
      dataIndex: 'agent',
      key: 'agent',
      render: (a: string | null) => (
        <Space size={4}>
          <RobotOutlined />
          <Text>{a ?? '—'}</Text>
        </Space>
      ),
    },
    {
      title: bt?.colSubject || 'Subject',
      dataIndex: 'subject',
      key: 'subject',
      ellipsis: true,
    },
    {
      title: bt?.colStatus || 'Status',
      dataIndex: 'status',
      key: 'status',
      width: 140,
      render: (status: string) => (
        <Tag icon={statusIcon(status)} color={statusColor(status)}>
          {bt?.[`status_${status}`] || status}
        </Tag>
      ),
    },
    {
      title: bt?.colCreated || 'Created',
      dataIndex: 'createdAt',
      key: 'createdAt',
      width: 170,
      render: (v: string) => <Text style={{ fontSize: 12 }}>{formatDate(v)}</Text>,
    },
    {
      title: bt?.colStarted || 'Started',
      dataIndex: 'startedAt',
      key: 'startedAt',
      width: 170,
      render: (v: string | null) => <Text style={{ fontSize: 12 }}>{formatDate(v)}</Text>,
    },
    {
      title: bt?.colCompleted || 'Completed',
      dataIndex: 'completedAt',
      key: 'completedAt',
      width: 170,
      render: (v: string | null) => <Text style={{ fontSize: 12 }}>{formatDate(v)}</Text>,
    },
    {
      title: bt?.colActions || 'Actions',
      key: 'actions',
      width: 130,
      render: (_: unknown, row: TaskRow) => (
        <Space size={4}>
          <Tooltip title={row.status === 'queued' ? (bt?.cancelTask || 'Cancel') : (bt?.onlyQueuedCancellable || 'Only queued tasks can be cancelled')}>
            <Button
              size="small"
              type="text"
              danger
              disabled={row.status !== 'queued'}
              icon={<StopOutlined />}
              onClick={() => handleCancel(row.id, row.status)}
            />
          </Tooltip>
        </Space>
      ),
    },
  ];

  return (
    <div style={{ padding: 24 }}>
      <div className="page-title-section" style={{ marginBottom: 16 }}>
        <Space align="center" size={12}>
          <RobotOutlined style={{ fontSize: 20 }} />
          <div>
            <Title level={4} style={{ margin: 0 }}>
              {bt?.title || 'Background Tasks'}
            </Title>
            <Text type="secondary" style={{ fontSize: 12 }}>
              {bt?.subtitle || 'Async agent tasks enqueued via ask_agent_async.'}
            </Text>
          </div>
        </Space>
      </div>

      <Card>
        <Space style={{ marginBottom: 12, width: '100%', justifyContent: 'space-between' }}>
          <Space>
            <Text type="secondary" style={{ fontSize: 12 }}>{bt?.filterStatus || 'Status'}:</Text>
            <Select
              allowClear
              size="small"
              style={{ minWidth: 160 }}
              placeholder={bt?.filterAll || 'All'}
              value={statusFilter}
              onChange={(v) => setStatusFilter(v)}
              options={[
                { label: bt?.status_queued || 'Queued', value: 'queued' },
                { label: bt?.status_running || 'Running', value: 'running' },
                { label: bt?.status_completed || 'Completed', value: 'completed' },
                { label: bt?.status_failed || 'Failed', value: 'failed' },
                { label: bt?.status_cancelled || 'Cancelled', value: 'cancelled' },
              ]}
            />
          </Space>
          <Button size="small" icon={<ReloadOutlined />} onClick={load}>
            {t?.common?.refresh || 'Refresh'}
          </Button>
        </Space>
        <Spin spinning={loading}>
          <Table
            rowKey="id"
            size="small"
            columns={columns as any}
            dataSource={tasks}
            pagination={{ pageSize: 25, showSizeChanger: true }}
          />
        </Spin>
      </Card>
    </div>
  );
}
