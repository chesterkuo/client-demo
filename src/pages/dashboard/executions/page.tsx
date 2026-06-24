

import { useEffect, useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import {
  Table,
  Tag,
  Typography,
  Space,
  Button,
  Empty,
  Alert,
  Spin,
  Tooltip,
} from 'antd';
import type { TableProps } from 'antd';
import {
  EyeOutlined,
  CheckCircleOutlined,
  CloseCircleOutlined,
  SyncOutlined,
  ClockCircleOutlined,
  UserOutlined,
  ThunderboltOutlined,
  ReloadOutlined,
  HistoryOutlined,
  QuestionCircleOutlined,
} from '@ant-design/icons';
import { useApp } from '@/contexts/AppContext';
import { interpolate, formatDate } from '@/lib/i18n/utils';

const { Title, Text } = Typography;

interface Execution {
  id: string;
  workflowId: string;
  workflowName: string;
  userId: string;
  user: {
    id: string;
    email: string;
    name: string;
  };
  status: string;
  question: string;
  result: string | null;
  errorMessage: string | null;
  executionTime: number | null;
  rowCount: number | null;
  executionMode: string;
  flowIdUsed: string | null;
  metadata: string | null;
  createdAt: string;
  completedAt: string | null;
}

// Helper to check if execution used cache
function isUsedCache(metadata: string | null): boolean {
  if (!metadata) return false;
  try {
    const parsed = JSON.parse(metadata);
    return parsed?.usedCache === true;
  } catch {
    return false;
  }
}

export default function ExecutionsPage() {
  const navigate = useNavigate();
  const { locale, t } = useApp();
  const [executions, setExecutions] = useState<Execution[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const pageSize = 10;

  useEffect(() => {
    fetchExecutions();
  }, [page]);

  const fetchExecutions = async () => {
    try {
      setLoading(true);
      const token = localStorage.getItem('token');
      if (!token) {
        navigate('/login');
        return;
      }

      const response = await fetch(`/api/executions?page=${page}&pageSize=${pageSize}`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      const data = await response.json();

      if (data.success) {
        setExecutions(data.data);
        if (data.metadata?.pagination) {
          setTotal(data.metadata.pagination.total || data.data.length);
        }
      } else {
        setError(data.error?.message || t.executions.fetchFailed);
      }
    } catch {
      setError(t.executions.networkError);
    } finally {
      setLoading(false);
    }
  };

  const getStatusTag = (status: string) => {
    const statusConfig: Record<string, { icon: React.ReactNode; color: string; label: string }> = {
      completed: {
        icon: <CheckCircleOutlined />,
        color: 'success',
        label: t.executions.completed,
      },
      failed: {
        icon: <CloseCircleOutlined />,
        color: 'error',
        label: t.executions.failed,
      },
      running: {
        icon: <SyncOutlined spin />,
        color: 'processing',
        label: t.executions.running,
      },
      pending: {
        icon: <ClockCircleOutlined />,
        color: 'warning',
        label: t.executions.pending,
      },
    };

    const config = statusConfig[status] || {
      icon: <ClockCircleOutlined />,
      color: 'default',
      label: status,
    };

    return (
      <Tag icon={config.icon} color={config.color}>
        {config.label}
      </Tag>
    );
  };

  const columns: TableProps<Execution>['columns'] = [
    {
      title: t.executions.executionId,
      dataIndex: 'id',
      key: 'id',
      width: 120,
      render: (id: string) => (
        <Tooltip title={id}>
          <Text code copyable={{ text: id }}>
            {id.substring(0, 8)}...
          </Text>
        </Tooltip>
      ),
    },
    {
      title: t.executions.workflowId,
      dataIndex: 'workflowId',
      key: 'workflowId',
      width: 120,
      render: (workflowId: string) => (
        <Tooltip title={workflowId}>
          <Text code copyable={{ text: workflowId }}>
            {workflowId.substring(0, 8)}...
          </Text>
        </Tooltip>
      ),
    },
    {
      title: t.common.user,
      dataIndex: ['user', 'name'],
      key: 'user',
      width: 150,
      render: (name: string, record: Execution) => (
        <Space>
          <UserOutlined />
          <Tooltip title={record.user.email}>
            <Text>{name}</Text>
          </Tooltip>
        </Space>
      ),
    },
    {
      title: t.common.status,
      dataIndex: 'status',
      key: 'status',
      width: 120,
      render: (status: string) => getStatusTag(status),
      filters: [
        { text: t.executions.completed, value: 'completed' },
        { text: t.executions.failed, value: 'failed' },
        { text: t.executions.running, value: 'running' },
        { text: t.executions.pending, value: 'pending' },
      ],
      onFilter: (value, record) => record.status === value,
    },
    {
      title: t.executions.source,
      key: 'source',
      width: 100,
      render: (_, record: Execution) => {
        const usedCache = isUsedCache(record.metadata);
        return usedCache ? (
          <Tooltip title={t.executions.usedCacheTooltip}>
            <Tag icon={<ThunderboltOutlined />} color="green">
              {t.executions.cache}
            </Tag>
          </Tooltip>
        ) : (
          <Tag color="blue">
            {t.executions.ai}
          </Tag>
        );
      },
      filters: [
        { text: t.executions.cache, value: 'cache' },
        { text: t.executions.ai, value: 'ai' },
      ],
      onFilter: (value, record) => {
        const usedCache = isUsedCache(record.metadata);
        return value === 'cache' ? usedCache : !usedCache;
      },
    },
    {
      title: t.executions.question,
      dataIndex: 'question',
      key: 'question',
      ellipsis: { showTitle: false },
      render: (question: string) => (
        <Tooltip title={question}>
          <Text ellipsis style={{ maxWidth: 200 }}>
            {question}
          </Text>
        </Tooltip>
      ),
    },
    {
      title: t.common.createdAt,
      dataIndex: 'createdAt',
      key: 'createdAt',
      width: 180,
      sorter: (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime(),
      render: (createdAt: string) => (
        <Text type="secondary">
          {formatDate(createdAt, locale)}
        </Text>
      ),
    },
    {
      title: t.common.actions,
      key: 'action',
      width: 80,
      align: 'center' as const,
      render: (_, record) => (
        <div className="table-actions">
          <button
            className="table-action-btn"
            title={t.executions.view}
            onClick={() => navigate(`/dashboard/executions/${record.id}`)}
          >
            <EyeOutlined />
          </button>
        </div>
      ),
    },
  ];

  if (loading && executions.length === 0) {
    return (
      <div style={{ textAlign: 'center', padding: '100px 0' }}>
        <Spin size="large" tip={t.common.loading}>
          <div style={{ padding: 50 }} />
        </Spin>
      </div>
    );
  }

  // Calculate stats
  const completedCount = executions.filter(e => e.status === 'completed').length;
  const failedCount = executions.filter(e => e.status === 'failed').length;
  const runningCount = executions.filter(e => e.status === 'running').length;

  return (
    <div>
      {/* Page Header */}
      <div className="page-title-section" style={{ marginBottom: 24 }}>
        <Title level={2} style={{ margin: 0 }}>
          <HistoryOutlined style={{ marginRight: 8 }} />
          {t.executions.title}
          <Tooltip title={t.pageTips.executions}>
            <QuestionCircleOutlined style={{ marginLeft: 8, fontSize: 16, color: '#999', cursor: 'help' }} />
          </Tooltip>
        </Title>
        <Text type="secondary">
          {t.executions.subtitle}
        </Text>
      </div>

      {error && (
        <Alert
          message={t.common.error}
          description={error}
          type="error"
          showIcon
          closable
          onClose={() => setError('')}
          style={{ marginBottom: 24 }}
        />
      )}

      {/* B2B Table Container */}
      <div className="b2b-table-container">
        {/* Stats Bar */}
        <div className="b2b-table-stats">
          <div className="b2b-table-stat-item">
            <div className="b2b-table-stat-icon blue">
              <HistoryOutlined />
            </div>
            <div className="b2b-table-stat-content">
              <div className="b2b-table-stat-value">{total}</div>
              <div className="b2b-table-stat-label">{'Total Executions'}</div>
            </div>
          </div>
          <div className="b2b-table-stat-item">
            <div className="b2b-table-stat-icon green">
              <CheckCircleOutlined />
            </div>
            <div className="b2b-table-stat-content">
              <div className="b2b-table-stat-value">{completedCount}</div>
              <div className="b2b-table-stat-label">{t.executions.completed}</div>
            </div>
          </div>
          <div className="b2b-table-stat-item">
            <div className="b2b-table-stat-icon red">
              <CloseCircleOutlined />
            </div>
            <div className="b2b-table-stat-content">
              <div className="b2b-table-stat-value">{failedCount}</div>
              <div className="b2b-table-stat-label">{t.executions.failed}</div>
            </div>
          </div>
          <div className="b2b-table-stat-item">
            <div className="b2b-table-stat-icon orange">
              <SyncOutlined spin={runningCount > 0} />
            </div>
            <div className="b2b-table-stat-content">
              <div className="b2b-table-stat-value">{runningCount}</div>
              <div className="b2b-table-stat-label">{t.executions.running}</div>
            </div>
          </div>
        </div>

        {/* Toolbar */}
        <div className="b2b-table-toolbar">
          <div className="b2b-table-toolbar-left">
            <Button
              icon={<ReloadOutlined />}
              onClick={fetchExecutions}
              loading={loading}
            >
              {t.common.refresh}
            </Button>
          </div>
          <div className="b2b-table-toolbar-right">
            <Link to="/dashboard/workflows">
              <Button type="primary">
                {t.executions.goToWorkflows}
              </Button>
            </Link>
          </div>
        </div>

        {/* Table */}
        {executions.length === 0 && !loading ? (
          <Empty
            image={Empty.PRESENTED_IMAGE_SIMPLE}
            style={{ padding: '60px 0' }}
            description={
              <Space direction="vertical" size="small">
                <Text strong>
                  {t.executions.noRecords}
                </Text>
                <Text type="secondary">
                  {t.executions.noRecordsDesc}
                </Text>
              </Space>
            }
          />
        ) : (
          <Table<Execution>
            className="b2b-table"
            columns={columns}
            dataSource={executions}
            rowKey="id"
            loading={loading}
            pagination={false}
            scroll={{ x: 1200 }}
          />
        )}

        {/* Footer with Pagination */}
        {executions.length > 0 && (
          <div className="b2b-table-footer">
            <div className="b2b-table-footer-info">
              {interpolate(t.executions.totalExecutions, { total })}
            </div>
            <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
              <Button
                size="small"
                disabled={page <= 1}
                onClick={() => setPage(page - 1)}
              >
                {t.common.previous || 'Previous'}
              </Button>
              <span style={{ padding: '0 12px', fontWeight: 500 }}>
                {page} / {Math.ceil(total / pageSize)}
              </span>
              <Button
                size="small"
                disabled={page * pageSize >= total}
                onClick={() => setPage(page + 1)}
              >
                {t.common.next || 'Next'}
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
