/**
 * AuditLogTable Component
 * Paginated audit log viewer with filtering - B2B SaaS Pro Style
 */

import { useState, useEffect, useCallback } from 'react';
import { Table, Tag, Space, Typography, Button, Tooltip, Modal, Descriptions, Badge, Avatar } from 'antd';
import {
  EyeOutlined,
  CheckCircleOutlined,
  CloseCircleOutlined,
  DownloadOutlined,
  LockOutlined,
  SafetyOutlined,
  UnlockOutlined,
  UserOutlined,
  CodeOutlined,
  BarChartOutlined,
  MessageOutlined,
  DatabaseOutlined,
} from '@ant-design/icons';
import type { ColumnsType, TablePaginationConfig } from 'antd/es/table';
import { useApp } from '@/contexts/AppContext';
import { privacyApi, type PrivacyAuditLog, type PrivacyMode } from '@/lib/api';

const { Text } = Typography;

interface AuditLogFilters {
  userId?: string;
  workflowId?: string;
  privacyMode?: PrivacyMode;
  actionType?: string;
  success?: boolean;
  dateFrom?: Date;
  dateTo?: Date;
}

interface AuditLogTableProps {
  filters?: AuditLogFilters;
  onExport?: () => void;
}

// Extended type to include enriched fields from backend
interface EnrichedAuditLog extends PrivacyAuditLog {
  userName?: string;
  workflowName?: string;
}

const modeIcons: Record<PrivacyMode, React.ReactNode> = {
  zero_data: <LockOutlined />,
  summary_only: <SafetyOutlined />,
  full_ai: <UnlockOutlined />,
};

const modeColors: Record<PrivacyMode, string> = {
  zero_data: 'green',
  summary_only: 'gold',
  full_ai: 'red',
};

const modeLabels: Record<PrivacyMode, string> = {
  zero_data: 'Zero Data',
  summary_only: 'Summary',
  full_ai: 'Full AI',
};

// Action type with icons and better descriptions
const actionTypeConfig: Record<string, { label: string; icon: React.ReactNode; description: string; color: string }> = {
  sql_generation: {
    label: 'SQL Query',
    icon: <CodeOutlined />,
    description: 'AI generated SQL query from natural language',
    color: 'blue',
  },
  data_analysis: {
    label: 'Analysis',
    icon: <BarChartOutlined />,
    description: 'AI analyzed data patterns and trends',
    color: 'purple',
  },
  aggregation: {
    label: 'Aggregation',
    icon: <DatabaseOutlined />,
    description: 'AI aggregated data for summary insights',
    color: 'cyan',
  },
  natural_language: {
    label: 'AI Chat',
    icon: <MessageOutlined />,
    description: 'User asked question via AI chat interface',
    color: 'geekblue',
  },
};

/**
 * Format timestamp with full date and time (HH:MM:SS)
 */
function formatTimestamp(timestamp: string | Date, locale: string): string {
  const date = typeof timestamp === 'string' ? new Date(timestamp) : timestamp;

  const localeMap: Record<string, string> = {
    'en': 'en-US',
    'zh-TW': 'zh-TW',
    'zh-CN': 'zh-CN',
    'ja': 'ja-JP',
    'ko': 'ko-KR',
    'de': 'de-DE',
    'es': 'es-ES',
    'fr': 'fr-FR',
    'pt': 'pt-BR',
    'th': 'th-TH',
    'tr': 'tr-TR',
    'vi': 'vi-VN',
    'id': 'id-ID',
  };

  const intlLocale = localeMap[locale] || 'en-US';

  return date.toLocaleString(intlLocale, {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  });
}

export function AuditLogTable({ filters, onExport }: AuditLogTableProps) {
  const { locale, t, isDark } = useApp();

  const [loading, setLoading] = useState(true);
  const [logs, setLogs] = useState<EnrichedAuditLog[]>([]);
  const [pagination, setPagination] = useState({
    current: 1,
    pageSize: 20,
    total: 0,
  });
  const [selectedLog, setSelectedLog] = useState<EnrichedAuditLog | null>(null);
  const [detailModalVisible, setDetailModalVisible] = useState(false);

  const fetchLogs = useCallback(async (page: number, pageSize: number) => {
    try {
      setLoading(true);
      const params: any = {
        page,
        pageSize,
        ...filters,
      };

      if (filters?.dateFrom) params.dateFrom = filters.dateFrom.toISOString();
      if (filters?.dateTo) params.dateTo = filters.dateTo.toISOString();

      const res = await privacyApi.getAuditLogs(params);
      if (res.data?.success && res.data.data) {
        const data = res.data.data;
        setLogs(Array.isArray(data.logs) ? data.logs : []);
        setPagination({
          current: data.page || page,
          pageSize: data.pageSize || pageSize,
          total: data.total || 0,
        });
      }
    } catch (err) {
      console.error('Failed to fetch audit logs:', err);
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    fetchLogs(1, pagination.pageSize);
  }, [filters]);

  const handleTableChange = (paginationConfig: TablePaginationConfig) => {
    fetchLogs(paginationConfig.current || 1, paginationConfig.pageSize || 20);
  };

  const handleViewDetail = (log: EnrichedAuditLog) => {
    setSelectedLog(log);
    setDetailModalVisible(true);
  };

  const handleExportCsv = () => {
    // Build CSV content with better headers
    const headers = ['Timestamp', 'User', 'Workflow', 'Action Type', 'Privacy Mode', 'Status', 'Latency (ms)', 'Data Accessed'];
    const rows = logs.map((log) => [
      formatTimestamp(log.createdAt || log.timestamp, 'en'),
      log.userName || log.userId,
      log.workflowName || log.workflowId,
      actionTypeConfig[log.actionType]?.label || log.actionType,
      modeLabels[log.privacyMode] || log.privacyMode,
      log.success ? 'Allowed' : 'Denied',
      log.latencyMs?.toString() || '',
      log.dataAccessed || '',
    ]);

    const csvContent = [
      headers.join(','),
      ...rows.map((row) => row.map((cell) => `"${cell}"`).join(',')),
    ].join('\n');

    // Download
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `privacy-audit-logs-${new Date().toISOString().split('T')[0]}.csv`;
    link.click();

    onExport?.();
  };

  const columns: ColumnsType<EnrichedAuditLog> = [
    {
      title: t.privacy?.timestamp || 'Timestamp',
      dataIndex: 'createdAt',
      key: 'createdAt',
      width: 180,
      render: (_, record) => {
        const timestamp = record.createdAt || record.timestamp;
        return (
          <Text style={{ fontSize: 13, fontFamily: 'var(--font-mono)', whiteSpace: 'nowrap' }}>
            {formatTimestamp(timestamp, locale)}
          </Text>
        );
      },
    },
    {
      title: t.privacy?.user || 'User',
      dataIndex: 'userName',
      key: 'userName',
      width: 180,
      render: (userName: string, record) => (
        <Space size={8}>
          <Avatar
            size={28}
            icon={<UserOutlined />}
            style={{
              backgroundColor: isDark ? '#177ddc' : '#1890ff',
              flexShrink: 0,
            }}
          />
          <div style={{ minWidth: 0 }}>
            <Text
              strong
              ellipsis={{ tooltip: userName || record.userId }}
              style={{ display: 'block', fontSize: 13, maxWidth: 120 }}
            >
              {userName || 'Unknown'}
            </Text>
          </div>
        </Space>
      ),
    },
    {
      title: t.privacy?.workflow || 'Workflow',
      dataIndex: 'workflowName',
      key: 'workflowName',
      width: 160,
      ellipsis: true,
      render: (workflowName: string, record) => (
        <Text
          ellipsis={{ tooltip: workflowName || record.workflowId }}
          style={{ fontSize: 13 }}
        >
          {workflowName || 'Unknown'}
        </Text>
      ),
    },
    {
      title: t.privacy?.actionType || 'Action',
      dataIndex: 'actionType',
      key: 'actionType',
      width: 130,
      render: (actionType: string) => {
        const config = actionTypeConfig[actionType];
        if (!config) {
          return <Tag>{actionType}</Tag>;
        }
        return (
          <Tooltip title={config.description}>
            <Tag
              icon={config.icon}
              color={config.color}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 4,
                fontSize: 12,
              }}
            >
              {config.label}
            </Tag>
          </Tooltip>
        );
      },
    },
    {
      title: t.privacy?.privacyMode || 'Privacy',
      dataIndex: 'privacyMode',
      key: 'privacyMode',
      width: 110,
      render: (mode: PrivacyMode) => (
        <Tag
          icon={modeIcons[mode]}
          color={modeColors[mode]}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 4,
            fontSize: 12,
          }}
        >
          {modeLabels[mode] || mode}
        </Tag>
      ),
    },
    {
      title: t.privacy?.status || 'Status',
      dataIndex: 'success',
      key: 'success',
      width: 100,
      align: 'center',
      render: (success: boolean) => (
        success ? (
          <Badge
            status="success"
            text={<Text style={{ fontSize: 13 }}>{t.privacy?.allowed || 'Allowed'}</Text>}
          />
        ) : (
          <Badge
            status="error"
            text={<Text style={{ fontSize: 13 }}>{t.privacy?.denied || 'Denied'}</Text>}
          />
        )
      ),
    },
    {
      title: t.privacy?.latency || 'Latency',
      dataIndex: 'latencyMs',
      key: 'latencyMs',
      width: 90,
      align: 'right',
      render: (latencyMs: number | null) => (
        latencyMs !== null ? (
          <Text
            type={latencyMs > 5000 ? 'danger' : latencyMs > 2000 ? 'warning' : 'secondary'}
            style={{ fontSize: 12, fontFamily: 'var(--font-mono)' }}
          >
            {latencyMs.toLocaleString()}ms
          </Text>
        ) : (
          <Text type="secondary" style={{ fontSize: 12 }}>-</Text>
        )
      ),
    },
    {
      title: '',
      key: 'actions',
      width: 50,
      fixed: 'right',
      render: (_, record) => (
        <Button
          type="text"
          size="small"
          icon={<EyeOutlined />}
          onClick={() => handleViewDetail(record)}
          className="table-action-btn"
        />
      ),
    },
  ];

  return (
    <>
      <div className="b2b-table-container">
        {/* Stats Bar */}
        <div className="b2b-table-stats">
          <div className="stat-item">
            <CheckCircleOutlined style={{ color: '#52c41a' }} />
            <span className="stat-label">{t.privacy?.allowed || 'Allowed'}</span>
            <span className="stat-value" style={{ color: '#52c41a' }}>
              {logs.filter(l => l.success).length}
            </span>
          </div>
          <div className="stat-item">
            <CloseCircleOutlined style={{ color: '#ff4d4f' }} />
            <span className="stat-label">{t.privacy?.denied || 'Denied'}</span>
            <span className="stat-value" style={{ color: '#ff4d4f' }}>
              {logs.filter(l => !l.success).length}
            </span>
          </div>
        </div>

        {/* Toolbar */}
        <div className="b2b-table-toolbar">
          <Text strong style={{ fontSize: 14 }}>
            {t.privacy?.auditLogs || 'Audit Logs'}
          </Text>
          <Button
            icon={<DownloadOutlined />}
            onClick={handleExportCsv}
            disabled={logs.length === 0}
            size="small"
          >
            {t.privacy?.exportCsv || 'Export'}
          </Button>
        </div>

        {/* Table */}
        <Table
          columns={columns}
          dataSource={logs}
          rowKey="id"
          loading={loading}
          size="middle"
          pagination={{
            ...pagination,
            showSizeChanger: true,
            showQuickJumper: true,
            pageSizeOptions: ['10', '20', '50', '100'],
            showTotal: (total, range) => (
              <Text type="secondary" style={{ fontSize: 13 }}>
                {range[0]}-{range[1]} of {total}
              </Text>
            ),
          }}
          onChange={handleTableChange}
          scroll={{ x: 1100 }}
          style={{
            borderRadius: 8,
          }}
        />
      </div>

      {/* Detail Modal */}
      <Modal
        title={
          <Space>
            <EyeOutlined />
            {t.privacy?.auditLogDetails || 'Audit Log Details'}
          </Space>
        }
        open={detailModalVisible}
        onCancel={() => setDetailModalVisible(false)}
        footer={null}
        width={640}
        className="b2b-modal"
      >
        {selectedLog && (
          <Descriptions
            column={1}
            bordered
            size="small"
            labelStyle={{ width: 140, fontWeight: 500 }}
          >
            <Descriptions.Item label={t.privacy?.timestampLabel || 'Timestamp'}>
              <Text style={{ fontFamily: 'var(--font-mono)' }}>
                {formatTimestamp(selectedLog.createdAt || selectedLog.timestamp, locale)}
              </Text>
            </Descriptions.Item>
            <Descriptions.Item label={t.privacy?.user || 'User'}>
              <Space>
                <Avatar size={24} icon={<UserOutlined />} style={{ backgroundColor: '#1890ff' }} />
                <Text strong>{selectedLog.userName || 'Unknown'}</Text>
                <Text type="secondary" copyable={{ text: selectedLog.userId }} style={{ fontSize: 11 }}>
                  ({selectedLog.userId.substring(0, 8)}...)
                </Text>
              </Space>
            </Descriptions.Item>
            <Descriptions.Item label={t.privacy?.workflow || 'Workflow'}>
              <Space>
                <Text strong>{selectedLog.workflowName || 'Unknown'}</Text>
                <Text type="secondary" copyable={{ text: selectedLog.workflowId }} style={{ fontSize: 11 }}>
                  ({selectedLog.workflowId.substring(0, 8)}...)
                </Text>
              </Space>
            </Descriptions.Item>
            {selectedLog.sessionId && (
              <Descriptions.Item label={t.privacy?.sessionId || 'Session'}>
                <Text code copyable style={{ fontSize: 11 }}>{selectedLog.sessionId}</Text>
              </Descriptions.Item>
            )}
            <Descriptions.Item label={t.privacy?.actionType || 'Action'}>
              {(() => {
                const config = actionTypeConfig[selectedLog.actionType];
                return config ? (
                  <Space direction="vertical" size={4}>
                    <Tag icon={config.icon} color={config.color}>{config.label}</Tag>
                    <Text type="secondary" style={{ fontSize: 12 }}>{config.description}</Text>
                  </Space>
                ) : (
                  <Tag>{selectedLog.actionType}</Tag>
                );
              })()}
            </Descriptions.Item>
            <Descriptions.Item label={t.privacy?.privacyMode || 'Privacy Mode'}>
              <Tag icon={modeIcons[selectedLog.privacyMode]} color={modeColors[selectedLog.privacyMode]}>
                {modeLabels[selectedLog.privacyMode] || selectedLog.privacyMode}
              </Tag>
            </Descriptions.Item>
            <Descriptions.Item label={t.privacy?.status || 'Status'}>
              {selectedLog.success ? (
                <Space>
                  <CheckCircleOutlined style={{ color: '#52c41a' }} />
                  <Text type="success">{t.privacy?.allowed || 'Allowed'}</Text>
                </Space>
              ) : (
                <Space>
                  <CloseCircleOutlined style={{ color: '#ff4d4f' }} />
                  <Text type="danger">{t.privacy?.denied || 'Denied'}</Text>
                </Space>
              )}
            </Descriptions.Item>
            {selectedLog.latencyMs && (
              <Descriptions.Item label={t.privacy?.latency || 'Latency'}>
                <Text style={{ fontFamily: 'var(--font-mono)' }}>{selectedLog.latencyMs.toLocaleString()} ms</Text>
              </Descriptions.Item>
            )}
            {selectedLog.dataAccessed && (
              <Descriptions.Item label={t.privacy?.dataAccessed || 'Data Accessed'}>
                <Text ellipsis={{ tooltip: selectedLog.dataAccessed }}>
                  {selectedLog.dataAccessed}
                </Text>
              </Descriptions.Item>
            )}
            {selectedLog.errorMessage && (
              <Descriptions.Item label={t.privacy?.errorMessage || 'Error'}>
                <Text type="danger">{selectedLog.errorMessage}</Text>
              </Descriptions.Item>
            )}
          </Descriptions>
        )}
      </Modal>

      <style>{`
        .b2b-table-container {
          background: ${isDark ? '#141414' : '#fff'};
          border-radius: 8px;
          border: 1px solid ${isDark ? '#303030' : '#f0f0f0'};
          overflow: hidden;
        }

        .b2b-table-stats {
          display: flex;
          gap: 24px;
          padding: 12px 16px;
          background: ${isDark ? '#1f1f1f' : '#fafafa'};
          border-bottom: 1px solid ${isDark ? '#303030' : '#f0f0f0'};
        }

        .b2b-table-stats .stat-item {
          display: flex;
          align-items: center;
          gap: 8px;
          font-size: 13px;
        }

        .b2b-table-stats .stat-label {
          color: ${isDark ? '#8c8c8c' : '#8c8c8c'};
        }

        .b2b-table-stats .stat-value {
          font-weight: 600;
        }

        .b2b-table-toolbar {
          display: flex;
          justify-content: space-between;
          align-items: center;
          padding: 12px 16px;
          border-bottom: 1px solid ${isDark ? '#303030' : '#f0f0f0'};
        }

        .b2b-table-container .ant-table {
          border-radius: 0;
        }

        .b2b-table-container .ant-table-thead > tr > th {
          background: ${isDark ? '#1f1f1f' : '#fafafa'};
          font-weight: 600;
          font-size: 12px;
          text-transform: uppercase;
          letter-spacing: 0.5px;
          color: ${isDark ? '#8c8c8c' : '#595959'};
          padding: 12px 16px;
        }

        .b2b-table-container .ant-table-tbody > tr > td {
          padding: 12px 16px;
          vertical-align: middle;
        }

        .b2b-table-container .ant-table-tbody > tr:hover > td {
          background: ${isDark ? '#1f1f1f' : '#f5f5f5'};
        }

        .b2b-table-container .ant-pagination {
          margin: 16px;
        }

        .table-action-btn {
          opacity: 0.6;
          transition: opacity 0.2s;
        }

        .table-action-btn:hover {
          opacity: 1;
        }
      `}</style>
    </>
  );
}

export default AuditLogTable;
