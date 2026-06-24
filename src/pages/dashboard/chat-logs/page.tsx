import { useEffect, useState } from 'react';
import { useNavigate, Link, useSearchParams } from 'react-router-dom';
import {
  Card,
  Table,
  Tag,
  Space,
  Typography,
  Spin,
  Alert,
  Button,
  Select,
  DatePicker,
  Row,
  Col,
  Statistic,
  Collapse,
  Empty,
  Tooltip,
} from 'antd';
import {
  MessageOutlined,
  UserOutlined,
  RobotOutlined,
  ThunderboltOutlined,
  SettingOutlined,
  ClockCircleOutlined,
  ReloadOutlined,
  EyeOutlined,
  FilterOutlined,
} from '@ant-design/icons';
import { useApp } from '@/contexts/AppContext';
import { interpolate, formatDate } from '@/lib/i18n/utils';
import { chatLogsApi, type ChatLog, type ChatLogStats } from '@/lib/api';
import dayjs from 'dayjs';
import type { TranslationKeys } from '@/lib/i18n/types';

const { Title, Text, Paragraph } = Typography;
const { RangePicker } = DatePicker;

// Role icon and color mapping
const getRoleConfig = (role: string, t: TranslationKeys) => {
  const configs: Record<string, { icon: any; color: string; label: string }> = {
    user: { icon: <UserOutlined />, color: 'blue', label: t.chatLogs.roleUser },
    assistant: { icon: <RobotOutlined />, color: 'green', label: t.chatLogs.roleAssistant },
    system: { icon: <SettingOutlined />, color: 'orange', label: t.chatLogs.roleSystem },
    llm_preprocess: { icon: <ThunderboltOutlined />, color: 'purple', label: t.chatLogs.roleLlmPreprocess },
  };
  return configs[role] || { icon: <MessageOutlined />, color: 'default', label: role };
};

export default function ChatLogsPage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { locale, isDark, t } = useApp();

  const [loading, setLoading] = useState(true);
  const [logs, setLogs] = useState<ChatLog[]>([]);
  const [stats, setStats] = useState<ChatLogStats | null>(null);
  const [error, setError] = useState('');
  const [pagination, setPagination] = useState({
    page: 1,
    pageSize: 20,
    total: 0,
    totalPages: 0,
  });

  // Filters
  const [roleFilter, setRoleFilter] = useState<string | undefined>(searchParams.get('role') || undefined);
  const [dateRange, setDateRange] = useState<[dayjs.Dayjs | null, dayjs.Dayjs | null] | null>(null);

  const fetchLogs = async (page = 1) => {
    try {
      setLoading(true);
      setError('');

      const params: any = {
        page,
        pageSize: pagination.pageSize,
      };

      if (roleFilter) params.role = roleFilter;
      if (dateRange && dateRange[0]) params.startDate = dateRange[0].toISOString();
      if (dateRange && dateRange[1]) params.endDate = dateRange[1].toISOString();

      const response = await chatLogsApi.getAll(params);
      // Defensive check: ensure data is an array
      const logsData = Array.isArray(response.data.data) ? response.data.data : [];
      setLogs(logsData);
      setPagination(response.data.pagination);
    } catch (err: any) {
      console.error('Failed to fetch chat logs:', err);
      setError(t.chatLogs.loadFailed);
    } finally {
      setLoading(false);
    }
  };

  const fetchStats = async () => {
    try {
      const params: any = {};
      if (dateRange && dateRange[0]) params.startDate = dateRange[0].toISOString();
      if (dateRange && dateRange[1]) params.endDate = dateRange[1].toISOString();

      const response = await chatLogsApi.getStats(params);
      setStats(response.data);
    } catch (err) {
      console.error('Failed to fetch stats:', err);
    }
  };

  useEffect(() => {
    fetchLogs();
    fetchStats();
  }, [roleFilter, dateRange]);

  const handleTableChange = (paginationConfig: any) => {
    fetchLogs(paginationConfig.current);
  };

  const handleRefresh = () => {
    fetchLogs(pagination.page);
    fetchStats();
  };

  const columns = [
    {
      title: t.chatLogs.time,
      dataIndex: 'createdAt',
      key: 'createdAt',
      width: 180,
      render: (date: string) => (
        <Space>
          <ClockCircleOutlined />
          <Text>{formatDate(date, locale)}</Text>
        </Space>
      ),
    },
    {
      title: t.chatLogs.role,
      dataIndex: 'role',
      key: 'role',
      width: 150,
      render: (role: string) => {
        const config = getRoleConfig(role, t);
        return (
          <Tag icon={config.icon} color={config.color}>
            {config.label}
          </Tag>
        );
      },
    },
    {
      title: t.chatLogs.content,
      dataIndex: 'content',
      key: 'content',
      ellipsis: true,
      render: (content: string) => (
        <Tooltip title={content}>
          <Paragraph
            ellipsis={{ rows: 2 }}
            style={{ margin: 0, maxWidth: 400 }}
          >
            {content}
          </Paragraph>
        </Tooltip>
      ),
    },
    {
      title: t.chatLogs.providerModel,
      key: 'providerModel',
      width: 200,
      render: (_: any, record: ChatLog) => {
        if (!record.provider && !record.model) return '-';
        return (
          <Space direction="vertical" size={0}>
            {record.provider && <Tag>{record.provider}</Tag>}
            {record.model && <Text type="secondary" style={{ fontSize: 12 }}>{record.model}</Text>}
          </Space>
        );
      },
    },
    {
      title: t.chatLogs.promptTokens,
      dataIndex: 'promptTokens',
      key: 'promptTokens',
      width: 110,
      render: (tokens: number | null) => tokens != null ? tokens.toLocaleString() : '-',
    },
    {
      title: t.chatLogs.completionTokens,
      dataIndex: 'completionTokens',
      key: 'completionTokens',
      width: 110,
      render: (tokens: number | null) => tokens != null ? tokens.toLocaleString() : '-',
    },
    {
      title: t.chatLogs.latency,
      dataIndex: 'latencyMs',
      key: 'latencyMs',
      width: 100,
      render: (ms: number | null) => ms ? `${ms}ms` : '-',
    },
    {
      title: t.chatLogs.actions,
      key: 'actions',
      width: 100,
      render: (_: any, record: ChatLog) => (
        <Link to={`/dashboard/executions/${record.executionId}`}>
          <Button type="link" icon={<EyeOutlined />} size="small">
            {t.chatLogs.view}
          </Button>
        </Link>
      ),
    },
  ];

  return (
    <div>
      {/* Page Header */}
      <div className="page-title-section" style={{ marginBottom: 24 }}>
        <Title level={2} style={{ margin: 0 }}>
          <MessageOutlined style={{ marginRight: 12 }} />
          {t.chatLogs.title}
        </Title>
        <Text type="secondary">
          {t.chatLogs.subtitle}
        </Text>
      </div>

      {/* Error Alert */}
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
              <MessageOutlined />
            </div>
            <div className="b2b-table-stat-content">
              <div className="b2b-table-stat-value">{stats?.totalLogs || 0}</div>
              <div className="b2b-table-stat-label">{t.chatLogs.totalMessages}</div>
            </div>
          </div>
          <div className="b2b-table-stat-item">
            <div className="b2b-table-stat-icon green">
              <ThunderboltOutlined />
            </div>
            <div className="b2b-table-stat-content">
              <div className="b2b-table-stat-value">{stats?.totalTokens?.toLocaleString() || 0}</div>
              <div className="b2b-table-stat-label">{t.chatLogs.totalTokens}</div>
            </div>
          </div>
          <div className="b2b-table-stat-item">
            <div className="b2b-table-stat-icon orange">
              <ClockCircleOutlined />
            </div>
            <div className="b2b-table-stat-content">
              <div className="b2b-table-stat-value">{Math.round(stats?.averageLatencyMs || 0)}ms</div>
              <div className="b2b-table-stat-label">{t.chatLogs.avgLatency}</div>
            </div>
          </div>
          {stats && (
            <div className="b2b-table-stat-item">
              <div className="b2b-table-stat-icon blue">
                <UserOutlined />
              </div>
              <div className="b2b-table-stat-content">
                <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
                  {Object.entries(stats.logsByRole).map(([role, count]) => {
                    const config = getRoleConfig(role, t);
                    return (
                      <Tag key={role} color={config.color} style={{ marginBottom: 2, fontSize: 11 }}>
                        {config.label}: {count}
                      </Tag>
                    );
                  })}
                </div>
                <div className="b2b-table-stat-label">{t.chatLogs.messagesByRole}</div>
              </div>
            </div>
          )}
        </div>

        {/* Toolbar with Filters */}
        <div className="b2b-table-toolbar">
          <div className="b2b-table-toolbar-left">
            <Space size="middle">
              <Select
                placeholder={t.chatLogs.filterByRole}
                allowClear
                style={{ width: 180 }}
                value={roleFilter}
                onChange={setRoleFilter}
                options={[
                  { value: 'user', label: t.chatLogs.roleUser },
                  { value: 'assistant', label: t.chatLogs.roleAssistant },
                  { value: 'system', label: t.chatLogs.roleSystem },
                  { value: 'llm_preprocess', label: t.chatLogs.roleLlmPreprocess },
                ]}
              />
              <RangePicker
                placeholder={[t.chatLogs.startDate, t.chatLogs.endDate]}
                value={dateRange}
                onChange={(dates) => setDateRange(dates)}
              />
              {(roleFilter || dateRange) && (
                <Button
                  type="link"
                  onClick={() => {
                    setRoleFilter(undefined);
                    setDateRange(null);
                  }}
                >
                  {t.chatLogs.clearFilters}
                </Button>
              )}
            </Space>
          </div>
          <div className="b2b-table-toolbar-right">
            <Button icon={<ReloadOutlined />} onClick={handleRefresh}>
              {t.common.refresh}
            </Button>
          </div>
        </div>

        {/* Table */}
        {loading ? (
          <div style={{ textAlign: 'center', padding: '50px 0' }}>
            <Spin size="large" tip={t.common.loading}>
              <div style={{ padding: 50 }} />
            </Spin>
          </div>
        ) : logs.length === 0 ? (
          <Empty
            description={t.chatLogs.noLogs}
            style={{ padding: '60px 0' }}
          />
        ) : (
          <Table
            className="b2b-table"
            dataSource={logs}
            columns={columns}
            rowKey="id"
            pagination={false}
            onChange={handleTableChange}
            size="middle"
            expandable={{
              expandedRowRender: (record) => (
                <div style={{
                  padding: 16,
                  backgroundColor: isDark ? '#1f1f1f' : '#fafafa',
                  borderRadius: 8,
                }}>
                  <Text strong>{t.chatLogs.fullContent}:</Text>
                  <div style={{
                    marginTop: 8,
                    padding: 12,
                    backgroundColor: isDark ? '#141414' : '#fff',
                    borderRadius: 4,
                    whiteSpace: 'pre-wrap',
                    wordBreak: 'break-word',
                    maxHeight: 300,
                    overflow: 'auto',
                  }}>
                    {record.content}
                  </div>
                </div>
              ),
              rowExpandable: (record) => !!(record.content && record.content.length > 100),
            }}
          />
        )}

        {/* Footer with Pagination */}
        {logs.length > 0 && (
          <div className="b2b-table-footer">
            <div className="b2b-table-footer-info">
              {interpolate(t.chatLogs.showingRange, {
                start: Math.min((pagination.page - 1) * pagination.pageSize + 1, pagination.total),
                end: Math.min(pagination.page * pagination.pageSize, pagination.total),
                total: pagination.total
              })}
            </div>
            <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
              <Button
                size="small"
                disabled={pagination.page <= 1}
                onClick={() => fetchLogs(pagination.page - 1)}
              >
                {t.common.previous || 'Previous'}
              </Button>
              <span style={{ padding: '0 12px', fontWeight: 500 }}>{pagination.page}</span>
              <Button
                size="small"
                disabled={pagination.page * pagination.pageSize >= pagination.total}
                onClick={() => fetchLogs(pagination.page + 1)}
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
