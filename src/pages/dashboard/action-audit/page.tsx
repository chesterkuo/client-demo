/**
 * Action Audit Trail Page
 * View actionable AI proposals and their audit history
 */

import { useState, useEffect } from 'react';
import {
  Table,
  Tag,
  Space,
  Typography,
  Select,
  DatePicker,
  Button,
  Modal,
  Timeline,
  Spin,
  Empty,
  Tooltip,
} from 'antd';
import type { TableProps } from 'antd';
import {
  AuditOutlined,
  CheckCircleOutlined,
  CloseCircleOutlined,
  ClockCircleOutlined,
  ExclamationCircleOutlined,
  ThunderboltOutlined,
  CodeOutlined,
  ReloadOutlined,
  QuestionCircleOutlined,
} from '@ant-design/icons';
import { useApp } from '@/contexts/AppContext';
import { actionApi, type ActionProposalResponse, type ActionAuditLogResponse } from '@/lib/api';
import dayjs from 'dayjs';

const { Title, Text } = Typography;
const { RangePicker } = DatePicker;

const statusColors: Record<string, string> = {
  proposed: 'default',
  dry_run_pending: 'processing',
  dry_run_complete: 'cyan',
  approved: 'blue',
  executing: 'processing',
  executed: 'green',
  failed: 'red',
  cancelled: 'default',
  expired: 'orange',
  dry_run_expired: 'orange',
};

const severityColors: Record<string, string> = {
  low: 'green',
  medium: 'blue',
  high: 'orange',
  critical: 'red',
};

const eventIcons: Record<string, React.ReactNode> = {
  created: <ClockCircleOutlined style={{ color: '#1890ff' }} />,
  dry_run_started: <ThunderboltOutlined style={{ color: '#faad14' }} />,
  dry_run_completed: <CheckCircleOutlined style={{ color: '#52c41a' }} />,
  approved: <CheckCircleOutlined style={{ color: '#1890ff' }} />,
  rejected: <CloseCircleOutlined style={{ color: '#ff4d4f' }} />,
  executed: <CheckCircleOutlined style={{ color: '#52c41a' }} />,
  failed: <ExclamationCircleOutlined style={{ color: '#ff4d4f' }} />,
  cancelled: <CloseCircleOutlined style={{ color: '#999' }} />,
  expired: <ClockCircleOutlined style={{ color: '#faad14' }} />,
};

export default function ActionAuditPage() {
  const { isDark, t } = useApp();
  const [actions, setActions] = useState<ActionProposalResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [statusFilter, setStatusFilter] = useState<string | undefined>();

  // Audit detail modal
  const [auditModalOpen, setAuditModalOpen] = useState(false);
  const [auditLogs, setAuditLogs] = useState<ActionAuditLogResponse[]>([]);
  const [auditLoading, setAuditLoading] = useState(false);
  const [selectedActionTitle, setSelectedActionTitle] = useState('');

  const fetchActions = async () => {
    try {
      setLoading(true);
      const { data } = await actionApi.getAll({ page, limit: pageSize, status: statusFilter });
      setActions(data.data || []);
      setTotal(data.metadata?.total || 0);
    } catch (error) {
      console.error('Failed to fetch actions:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchActions();
  }, [page, pageSize, statusFilter]);

  const viewAuditTrail = async (actionId: string, title: string) => {
    try {
      setAuditLoading(true);
      setSelectedActionTitle(title);
      setAuditModalOpen(true);
      const { data } = await actionApi.getAudit(actionId);
      setAuditLogs(data.data || []);
    } catch (error) {
      console.error('Failed to fetch audit trail:', error);
    } finally {
      setAuditLoading(false);
    }
  };

  const columns: TableProps<ActionProposalResponse>['columns'] = [
    {
      title: t?.actionable?.actionTitle || 'Action',
      dataIndex: 'title',
      key: 'title',
      ellipsis: true,
      render: (title: string, record) => (
        <Space>
          {record.actionType === 'sql_write' ? <CodeOutlined /> : <ThunderboltOutlined />}
          <span>{title}</span>
        </Space>
      ),
    },
    {
      title: t?.common?.type || 'Type',
      dataIndex: 'actionType',
      key: 'actionType',
      width: 130,
      render: (type: string) => (
        <Tag>{type === 'sql_write' ? (t?.actionable?.typeSqlWrite || 'SQL Write') : (t?.actionable?.typeKnowledge || 'Knowledge')}</Tag>
      ),
    },
    {
      title: t?.actionable?.severity || 'Severity',
      dataIndex: 'severity',
      key: 'severity',
      width: 100,
      render: (severity: string) => (
        <Tag color={severityColors[severity]}>{severity.toUpperCase()}</Tag>
      ),
    },
    {
      title: t?.common?.status || 'Status',
      dataIndex: 'status',
      key: 'status',
      width: 140,
      render: (status: string) => (
        <Tag color={statusColors[status]}>{status.replace(/_/g, ' ')}</Tag>
      ),
    },
    {
      title: t?.actionable?.targetTable || 'Target',
      key: 'target',
      width: 120,
      render: (_, record) => record.sqlAction?.targetTable || '-',
    },
    {
      title: t?.actionable?.affectedRows || 'Rows',
      key: 'rows',
      width: 80,
      align: 'center',
      render: (_, record) =>
        record.sqlAction?.actualRows ?? record.sqlAction?.estimatedRows ?? '-',
    },
    {
      title: t?.common?.createdAt || 'Created',
      dataIndex: 'createdAt',
      key: 'createdAt',
      width: 160,
      render: (date: string) => dayjs(date).format('YYYY-MM-DD HH:mm'),
    },
    {
      title: t?.common?.actions || 'Actions',
      key: 'actions',
      width: 100,
      render: (_, record) => (
        <Button
          type="link"
          size="small"
          icon={<AuditOutlined />}
          onClick={() => viewAuditTrail(record.id, record.title)}
        >
          {t?.actionable?.audit || 'Audit'}
        </Button>
      ),
    },
  ];

  return (
    <div style={{ padding: 24 }}>
      <div className="page-title-section" style={{ marginBottom: 24 }}>
        <Title level={2} style={{ margin: 0 }}>
          <AuditOutlined style={{ marginRight: 8 }} />
          {t?.actionable?.auditTrail || 'Action Audit Trail'}
          <Tooltip title={t.pageTips.actionAudit}>
            <QuestionCircleOutlined style={{ marginLeft: 8, fontSize: 16, color: '#999', cursor: 'help' }} />
          </Tooltip>
        </Title>
        <Text type="secondary">
          {t?.actionable?.auditDescription || 'Review actionable AI proposals and their execution history'}
        </Text>
      </div>

      <div className="b2b-table-container">
        {/* Toolbar */}
        <div style={{ display: 'flex', gap: 12, marginBottom: 16 }}>
          <Select
            allowClear
            placeholder={t?.actionable?.filterByStatus || 'Filter by status'}
            value={statusFilter}
            onChange={setStatusFilter}
            style={{ width: 200 }}
          >
            <Select.Option value="proposed">{t?.actionable?.proposed || 'Proposed'}</Select.Option>
            <Select.Option value="dry_run_complete">{t?.actionable?.dryRunComplete || 'Dry Run Complete'}</Select.Option>
            <Select.Option value="executed">{t?.actionable?.executed || 'Executed'}</Select.Option>
            <Select.Option value="failed">{t?.actionable?.failed || 'Failed'}</Select.Option>
            <Select.Option value="cancelled">{t?.actionable?.cancelled || 'Cancelled'}</Select.Option>
            <Select.Option value="expired">{t?.actionable?.expiredStatus || 'Expired'}</Select.Option>
          </Select>
          <Button icon={<ReloadOutlined />} onClick={fetchActions}>
            {t?.common?.refresh || 'Refresh'}
          </Button>
        </div>

        <Table
          columns={columns}
          dataSource={actions}
          rowKey="id"
          loading={loading}
          pagination={{
            current: page,
            pageSize,
            total,
            onChange: (p, ps) => {
              setPage(p);
              setPageSize(ps);
            },
            showSizeChanger: true,
            showTotal: (total) => `${t?.actionable?.totalActions || 'Total'} ${total}`,
          }}
          size="small"
        />
      </div>

      {/* Audit Trail Modal */}
      <Modal
        open={auditModalOpen}
        title={
          <Space>
            <AuditOutlined />
            <span>{t?.actionable?.auditTrailFor || 'Audit Trail'}: {selectedActionTitle}</span>
          </Space>
        }
        footer={[
          <Button key="close" onClick={() => setAuditModalOpen(false)}>
            {t?.common?.close || 'Close'}
          </Button>,
        ]}
        onCancel={() => setAuditModalOpen(false)}
        width={600}
      >
        {auditLoading ? (
          <div style={{ textAlign: 'center', padding: 40 }}><Spin /></div>
        ) : auditLogs.length === 0 ? (
          <Empty description={t?.actionable?.noAuditLogs || 'No audit logs'} />
        ) : (
          <Timeline
            items={auditLogs.map((log) => ({
              dot: eventIcons[log.event] || <ClockCircleOutlined />,
              children: (
                <div>
                  <div style={{ fontWeight: 500 }}>{log.event.replace(/_/g, ' ').toUpperCase()}</div>
                  <Text type="secondary" style={{ fontSize: 12 }}>
                    {dayjs(log.createdAt).format('YYYY-MM-DD HH:mm:ss')}
                  </Text>
                  {log.details && (
                    <div style={{ fontSize: 12, color: isDark ? '#888' : '#666', marginTop: 4 }}>
                      {(() => {
                        try {
                          const parsed = JSON.parse(log.details);
                          return Object.entries(parsed).map(([k, v]) => (
                            <div key={k}>{k}: {String(v)}</div>
                          ));
                        } catch {
                          return log.details;
                        }
                      })()}
                    </div>
                  )}
                </div>
              ),
            }))}
          />
        )}
      </Modal>
    </div>
  );
}
