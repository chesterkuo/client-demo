import { useState, useEffect, useCallback, useMemo } from 'react';
import {
  Table,
  Button,
  Space,
  Tag,
  message,
  Popconfirm,
  Select,
  Input,
  Empty,
  Typography,
  Progress,
  Tooltip,
} from 'antd';
import type { TableProps } from 'antd';
import {
  PlusOutlined,
  DeleteOutlined,
  SearchOutlined,
  ReloadOutlined,
  SafetyCertificateOutlined,
  EyeOutlined,
  ClockCircleOutlined,
  CheckCircleOutlined,
  ExclamationCircleOutlined,
  FlagOutlined,
  FileTextOutlined,
  QuestionCircleOutlined,
} from '@ant-design/icons';
import { useApp } from '@/contexts/AppContext';
import { formatDate } from '@/lib/i18n/utils';
import { kycApi, type KycCaseListItem } from '@/lib/api';
import CreateCaseModal from './create-case-modal';
import CaseDetailDrawer from './case-detail-drawer';

const { Title, Text } = Typography;

// Risk level config for tags
const riskConfig: Record<string, { color: string }> = {
  HIGH: { color: 'red' },
  MEDIUM: { color: 'orange' },
  LOW: { color: 'green' },
};

export default function KycPage() {
  const { locale, t } = useApp();

  const statusConfig = useMemo((): Record<string, { color: string; label: string }> => ({
    pending: { color: 'default', label: t.kyc.statusPending },
    in_progress: { color: 'processing', label: t.kyc.statusInProgress },
    completed: { color: 'success', label: t.kyc.statusCompleted },
    flagged: { color: 'error', label: t.kyc.statusFlagged },
  }), [t]);

  const statusOptions = useMemo(() => [
    { value: 'pending', label: t.kyc.statusPending },
    { value: 'in_progress', label: t.kyc.statusInProgress },
    { value: 'completed', label: t.kyc.statusCompleted },
    { value: 'flagged', label: t.kyc.statusFlagged },
  ], [t]);

  // Data state
  const [loading, setLoading] = useState(true);
  const [cases, setCases] = useState<KycCaseListItem[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [pageSize] = useState(20);
  const [searchText, setSearchText] = useState('');
  const [statusFilter, setStatusFilter] = useState<string | undefined>();
  const [actionLoading, setActionLoading] = useState<string | null>(null);

  // Modal / drawer state
  const [createVisible, setCreateVisible] = useState(false);
  const [drawerVisible, setDrawerVisible] = useState(false);
  const [selectedCaseId, setSelectedCaseId] = useState<string | null>(null);

  // Fetch cases
  const fetchCases = useCallback(async () => {
    setLoading(true);
    try {
      const response = await kycApi.list({
        page,
        limit: pageSize,
        status: statusFilter,
        entityName: searchText || undefined,
      });
      if (response.data?.success) {
        setCases(response.data.cases || []);
        setTotal(response.data.total || 0);
      }
    } catch (error) {
      console.error('Failed to fetch KYC cases:', error);
      message.error(t.kyc.loadFailed);
    } finally {
      setLoading(false);
    }
  }, [page, pageSize, statusFilter, searchText]);

  useEffect(() => {
    fetchCases();
  }, [fetchCases]);

  // Handle delete
  const handleDelete = async (id: string) => {
    setActionLoading(id);
    try {
      await kycApi.delete(id);
      message.success(t.kyc.deleteSuccess);
      fetchCases();
    } catch (error) {
      console.error('Failed to delete KYC case:', error);
      message.error(t.kyc.deleteFailed);
    } finally {
      setActionLoading(null);
    }
  };

  // Handle row click to open drawer
  const handleViewCase = (record: KycCaseListItem) => {
    setSelectedCaseId(record.id);
    setDrawerVisible(true);
  };

  // Handle search
  const handleSearchChange = (value: string) => {
    setSearchText(value);
    setPage(1);
  };

  // Compute stats from current data
  const pendingCount = cases.filter((c) => c.status === 'pending').length;
  const inProgressCount = cases.filter((c) => c.status === 'in_progress').length;
  const completedCount = cases.filter((c) => c.status === 'completed').length;
  const flaggedCount = cases.filter((c) => c.status === 'flagged').length;

  // Table columns
  const columns: TableProps<KycCaseListItem>['columns'] = [
    {
      title: t.kyc.colCaseName,
      dataIndex: 'caseName',
      key: 'caseName',
      ellipsis: true,
      render: (name: string) => <Text strong>{name}</Text>,
    },
    {
      title: t.kyc.colEntityName,
      dataIndex: 'entityName',
      key: 'entityName',
      ellipsis: true,
    },
    {
      title: t.kyc.colEntityType,
      dataIndex: 'entityType',
      key: 'entityType',
      width: 110,
      render: (type: string) => <Tag>{type}</Tag>,
    },
    {
      title: t.kyc.colStatus,
      dataIndex: 'status',
      key: 'status',
      width: 120,
      render: (status: string) => {
        const cfg = statusConfig[status] || statusConfig.pending;
        return <Tag color={cfg.color}>{cfg.label}</Tag>;
      },
    },
    {
      title: t.kyc.colCompleteness,
      key: 'completeness',
      width: 130,
      align: 'center',
      render: (_: any, record: KycCaseListItem) => {
        // We only have this at detail level, show placeholder
        return <Text type="secondary">-</Text>;
      },
    },
    {
      title: t.kyc.colRiskLevel,
      dataIndex: 'riskLevel',
      key: 'riskLevel',
      width: 100,
      render: (level: string | null) => {
        if (!level) return <Text type="secondary">-</Text>;
        const cfg = riskConfig[level] || { color: 'default' };
        return <Tag color={cfg.color}>{level}</Tag>;
      },
    },
    {
      title: t.kyc.colDocs,
      dataIndex: 'documentCount',
      key: 'documentCount',
      width: 60,
      align: 'center',
      render: (count: number) => (
        <Space size={4}>
          <FileTextOutlined style={{ color: '#8c8c8c' }} />
          <Text>{count}</Text>
        </Space>
      ),
    },
    {
      title: t.kyc.colCreated,
      dataIndex: 'createdAt',
      key: 'createdAt',
      width: 150,
      render: (date: string) => (
        <Text type="secondary" style={{ fontSize: 12 }}>
          {formatDate(date, locale)}
        </Text>
      ),
    },
    {
      title: t.kyc.colActions,
      key: 'actions',
      width: 100,
      align: 'center',
      render: (_: any, record: KycCaseListItem) => (
        <div className="table-actions">
          <Tooltip title={t.kyc.tooltipViewDetails}>
            <button
              className="table-action-btn"
              onClick={(e) => {
                e.stopPropagation();
                handleViewCase(record);
              }}
            >
              <EyeOutlined />
            </button>
          </Tooltip>
          <Popconfirm
            title={t.kyc.deleteConfirmTitle}
            description={t.kyc.deleteConfirmDesc}
            onConfirm={() => handleDelete(record.id)}
            okText={t.common.delete}
            cancelText={t.common.cancel}
            okButtonProps={{ danger: true }}
          >
            <button
              className="table-action-btn danger"
              disabled={actionLoading === record.id}
              onClick={(e) => e.stopPropagation()}
            >
              <DeleteOutlined />
            </button>
          </Popconfirm>
        </div>
      ),
    },
  ];

  return (
    <div>
      {/* Page Header */}
      <div className="page-title-section" style={{ marginBottom: 24 }}>
        <Title level={2} style={{ margin: 0 }}>
          <SafetyCertificateOutlined style={{ marginRight: 8 }} />
          {t.kyc.title}
          <Tooltip title={t.pageTips.kyc}>
            <QuestionCircleOutlined style={{ marginLeft: 8, fontSize: 16, color: '#999', cursor: 'help' }} />
          </Tooltip>
        </Title>
        <Text type="secondary">
          {t.kyc.subtitle}
        </Text>
      </div>

      {/* B2B Table Container */}
      <div className="b2b-table-container">
        {/* Stats Bar */}
        <div className="b2b-table-stats">
          <div className="b2b-table-stat-item">
            <div className="b2b-table-stat-icon blue">
              <ClockCircleOutlined />
            </div>
            <div className="b2b-table-stat-content">
              <div className="b2b-table-stat-value">{pendingCount}</div>
              <div className="b2b-table-stat-label">{t.kyc.statPending}</div>
            </div>
          </div>
          <div className="b2b-table-stat-item">
            <div className="b2b-table-stat-icon orange">
              <ReloadOutlined />
            </div>
            <div className="b2b-table-stat-content">
              <div className="b2b-table-stat-value">{inProgressCount}</div>
              <div className="b2b-table-stat-label">{t.kyc.statInProgress}</div>
            </div>
          </div>
          <div className="b2b-table-stat-item">
            <div className="b2b-table-stat-icon green">
              <CheckCircleOutlined />
            </div>
            <div className="b2b-table-stat-content">
              <div className="b2b-table-stat-value">{completedCount}</div>
              <div className="b2b-table-stat-label">{t.kyc.statCompleted}</div>
            </div>
          </div>
          <div className="b2b-table-stat-item">
            <div className="b2b-table-stat-icon red">
              <FlagOutlined />
            </div>
            <div className="b2b-table-stat-content">
              <div className="b2b-table-stat-value">{flaggedCount}</div>
              <div className="b2b-table-stat-label">{t.kyc.statFlagged}</div>
            </div>
          </div>
        </div>

        {/* Toolbar */}
        <div className="b2b-table-toolbar">
          <div className="b2b-table-toolbar-left">
            <Space size="middle">
              <Input.Search
                placeholder={t.kyc.searchPlaceholder}
                allowClear
                style={{ width: 250 }}
                onSearch={handleSearchChange}
                enterButton
              />
              <Select
                style={{ width: 150 }}
                placeholder={t.kyc.allStatuses}
                allowClear
                value={statusFilter}
                onChange={(val) => {
                  setStatusFilter(val);
                  setPage(1);
                }}
                options={statusOptions}
              />
              <Button
                icon={<ReloadOutlined />}
                onClick={fetchCases}
              >
                {t.common.refresh}
              </Button>
            </Space>
          </div>
          <div className="b2b-table-toolbar-right">
            <Button
              type="primary"
              icon={<PlusOutlined />}
              onClick={() => setCreateVisible(true)}
            >
              {t.kyc.newKycCase}
            </Button>
          </div>
        </div>

        {/* Table */}
        <Table
          className="b2b-table"
          columns={columns}
          dataSource={cases}
          rowKey="id"
          loading={loading}
          pagination={false}
          onRow={(record) => ({
            onClick: () => handleViewCase(record),
            style: { cursor: 'pointer' },
          })}
          locale={{
            emptyText: (
              <Empty
                image={Empty.PRESENTED_IMAGE_SIMPLE}
                description={t.kyc.emptyNoCases}
              >
                <Button
                  type="primary"
                  icon={<PlusOutlined />}
                  onClick={() => setCreateVisible(true)}
                >
                  {t.kyc.createKycCase}
                </Button>
              </Empty>
            ),
          }}
        />

        {/* Footer with Pagination */}
        <div className="b2b-table-footer">
          <div className="b2b-table-footer-info">
            {t.common.showingPagination
              .replace('{from}', String(total === 0 ? 0 : Math.min((page - 1) * pageSize + 1, total)))
              .replace('{to}', String(Math.min(page * pageSize, total)))
              .replace('{total}', String(total))} {t.kyc.showingInfo}
          </div>
          <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
            <Button
              size="small"
              disabled={page <= 1}
              onClick={() => setPage(page - 1)}
            >
              {t.common.previous}
            </Button>
            <span style={{ padding: '0 12px', fontWeight: 500 }}>{page}</span>
            <Button
              size="small"
              disabled={page * pageSize >= total}
              onClick={() => setPage(page + 1)}
            >
              {t.common.next}
            </Button>
          </div>
        </div>
      </div>

      {/* Create Case Modal */}
      <CreateCaseModal
        visible={createVisible}
        onClose={() => setCreateVisible(false)}
        onSuccess={() => {
          setCreateVisible(false);
          fetchCases();
        }}
      />

      {/* Case Detail Drawer */}
      <CaseDetailDrawer
        visible={drawerVisible}
        caseId={selectedCaseId}
        onClose={() => setDrawerVisible(false)}
        onUpdate={fetchCases}
      />
    </div>
  );
}
