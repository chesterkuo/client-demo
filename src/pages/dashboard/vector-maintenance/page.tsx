import { useState, useEffect, useCallback, useMemo } from 'react';
import {
  Table,
  Button,
  Space,
  Tag,
  message,
  Select,
  Input,
  Empty,
  Typography,
  Tooltip,
  Popconfirm,
  Badge,
} from 'antd';
import type { TableProps } from 'antd';
import {
  DatabaseOutlined,
  ReloadOutlined,
  SearchOutlined,
  CheckCircleOutlined,
  ClockCircleOutlined,
  CloseCircleOutlined,
  SyncOutlined,
  ToolOutlined,
  FileTextOutlined,
  CloudServerOutlined,
  WarningOutlined,
  HddOutlined,
  QuestionCircleOutlined,
} from '@ant-design/icons';
import { useApp } from '@/contexts/AppContext';
import { formatDate } from '@/lib/i18n/utils';
import { vectorMaintenanceApi } from '@/lib/api';
import { NoPermission } from '../components';

const { Title, Text } = Typography;

// Types
interface VectorHealthData {
  totalDocuments: number;
  totalVectors: number;
  indexSizeBytes: number;
  byStatus: {
    pending: number;
    processing: number;
    completed: number;
    failed: number;
  };
  healthStatus: 'healthy' | 'warning' | 'critical';
  vectorHealth: string;
}

interface VectorDocument {
  id: string;
  title: string;
  docType: string;
  status: string;
  chunkCount: number;
  vectorCount: number;
  embeddingModel: string | null;
  lastIndexedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

function formatBytes(bytes: number): string {
  if (bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
}

export default function VectorMaintenancePage() {
  const { locale, t, canAccessFeature, isApexHost } = useApp();

  // Status tag config (memoized for i18n)
  const statusConfig = useMemo<Record<string, { color: string; icon: React.ReactNode; label: string }>>(() => ({
    completed: {
      color: 'success',
      icon: <CheckCircleOutlined />,
      label: t.vectorMaintenance.statusIndexed,
    },
    pending: {
      color: 'blue',
      icon: <ClockCircleOutlined />,
      label: t.vectorMaintenance.statusPending,
    },
    processing: {
      color: 'processing',
      icon: <SyncOutlined spin />,
      label: t.vectorMaintenance.statusProcessing,
    },
    failed: {
      color: 'error',
      icon: <CloseCircleOutlined />,
      label: t.vectorMaintenance.statusError,
    },
  }), [t]);

  // Health badge config (memoized for i18n)
  const healthBadgeConfig = useMemo<Record<string, { status: 'success' | 'warning' | 'error'; text: string }>>(() => ({
    healthy: { status: 'success', text: t.vectorMaintenance.healthHealthy },
    warning: { status: 'warning', text: t.vectorMaintenance.healthWarning },
    critical: { status: 'error', text: t.vectorMaintenance.healthCritical },
  }), [t]);

  // Health state
  const [health, setHealth] = useState<VectorHealthData | null>(null);
  const [healthLoading, setHealthLoading] = useState(true);

  // Document list state
  const [loading, setLoading] = useState(true);
  const [documents, setDocuments] = useState<VectorDocument[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [pageSize] = useState(20);
  const [searchText, setSearchText] = useState('');
  const [statusFilter, setStatusFilter] = useState<string | undefined>();

  // Action state
  const [rebuildingDocId, setRebuildingDocId] = useState<string | null>(null);
  const [rebuildAllLoading, setRebuildAllLoading] = useState(false);

  // Permission state
  const [noPermission, setNoPermission] = useState(false);

  // Fetch health data
  const fetchHealth = useCallback(async () => {
    // Apex-only by design — server rejects non-apex requests, so fail-closed
    // here too instead of issuing a guaranteed 403.
    if (!isApexHost || !canAccessFeature('vector_maintenance')) {
      setNoPermission(true);
      setHealthLoading(false);
      setLoading(false);
      return;
    }
    setHealthLoading(true);
    try {
      const response = await vectorMaintenanceApi.getHealth();
      if (response.data?.success) {
        setHealth(response.data.data);
      }
    } catch {
      // silently skip
    } finally {
      setHealthLoading(false);
    }
  }, [canAccessFeature, isApexHost]);

  // Fetch documents
  const fetchDocuments = useCallback(async () => {
    if (!isApexHost || !canAccessFeature('vector_maintenance')) return;
    setLoading(true);
    try {
      const response = await vectorMaintenanceApi.getDocuments({
        page,
        limit: pageSize,
        status: statusFilter,
        search: searchText || undefined,
      });
      if (response.data?.success) {
        setDocuments(response.data.data.documents || []);
        setTotal(response.data.data.total || 0);
      }
    } catch {
      // silently skip
    } finally {
      setLoading(false);
    }
  }, [page, pageSize, statusFilter, searchText, canAccessFeature, isApexHost]);

  useEffect(() => {
    fetchHealth();
  }, [fetchHealth]);

  useEffect(() => {
    fetchDocuments();
  }, [fetchDocuments]);

  // Handle rebuild single document
  const handleRebuild = async (docId: string) => {
    setRebuildingDocId(docId);
    try {
      const response = await vectorMaintenanceApi.rebuild(docId);
      if (response.data?.success) {
        message.success(response.data.message || t.vectorMaintenance.reindexingStarted);
        // Refresh after a short delay to show updated status
        setTimeout(() => {
          fetchDocuments();
          fetchHealth();
        }, 1000);
      }
    } catch (error) {
      console.warn('Failed to rebuild document:', error);
      message.error(t.vectorMaintenance.rebuildFailed);
    } finally {
      setRebuildingDocId(null);
    }
  };

  // Handle rebuild all failed
  const handleRebuildAll = async () => {
    setRebuildAllLoading(true);
    try {
      const response = await vectorMaintenanceApi.rebuildAllFailed();
      if (response.data?.success) {
        message.success(response.data.message || t.vectorMaintenance.rebuildTriggered);
        setTimeout(() => {
          fetchDocuments();
          fetchHealth();
        }, 1000);
      }
    } catch (error) {
      console.warn('Failed to rebuild all:', error);
      message.error(t.vectorMaintenance.rebuildAllFailed);
    } finally {
      setRebuildAllLoading(false);
    }
  };

  // Handle search
  const handleSearchChange = (value: string) => {
    setSearchText(value);
    setPage(1);
  };

  // Table columns
  const columns: TableProps<VectorDocument>['columns'] = [
    {
      title: t.vectorMaintenance.colTitle,
      dataIndex: 'title',
      key: 'title',
      ellipsis: true,
      render: (title: string, record: VectorDocument) => (
        <Space>
          <FileTextOutlined />
          <div>
            <Text strong>{title}</Text>
            <br />
            <Text type="secondary" style={{ fontSize: 12 }}>
              {record.docType}
            </Text>
          </div>
        </Space>
      ),
    },
    {
      title: t.vectorMaintenance.colStatus,
      dataIndex: 'status',
      key: 'status',
      width: 120,
      render: (status: string) => {
        const config = statusConfig[status] || statusConfig.pending;
        return (
          <Tag color={config.color} icon={config.icon}>
            {config.label}
          </Tag>
        );
      },
    },
    {
      title: t.vectorMaintenance.colChunks,
      dataIndex: 'chunkCount',
      key: 'chunkCount',
      width: 80,
      align: 'center',
      render: (count: number) => <Text>{count || 0}</Text>,
    },
    {
      title: t.vectorMaintenance.colVectors,
      dataIndex: 'vectorCount',
      key: 'vectorCount',
      width: 80,
      align: 'center',
      render: (count: number) => (
        <Text type={count > 0 ? undefined : 'secondary'}>{count || 0}</Text>
      ),
    },
    {
      title: t.vectorMaintenance.colEmbeddingModel,
      dataIndex: 'embeddingModel',
      key: 'embeddingModel',
      width: 170,
      render: (model: string | null) => (
        <Text type="secondary" style={{ fontSize: 12 }}>
          {model || '-'}
        </Text>
      ),
    },
    {
      title: t.vectorMaintenance.colLastIndexed,
      dataIndex: 'lastIndexedAt',
      key: 'lastIndexedAt',
      width: 160,
      render: (date: string | null) =>
        date ? (
          <Text type="secondary" style={{ fontSize: 12 }}>
            {formatDate(date, locale)}
          </Text>
        ) : (
          <Text type="secondary">-</Text>
        ),
    },
    {
      title: t.vectorMaintenance.colActions,
      key: 'actions',
      width: 100,
      align: 'center',
      render: (_: any, record: VectorDocument) => (
        <div className="table-actions">
          <Popconfirm
            title={t.vectorMaintenance.rebuildConfirmTitle}
            description={t.vectorMaintenance.rebuildConfirmDesc}
            onConfirm={() => handleRebuild(record.id)}
            okText={t.vectorMaintenance.rebuildBtn}
            cancelText={t.common.cancel}
          >
            <Tooltip title={t.vectorMaintenance.rebuildVectorsTooltip}>
              <button
                className="table-action-btn"
                disabled={rebuildingDocId === record.id || record.status === 'processing'}
              >
                {rebuildingDocId === record.id ? <SyncOutlined spin /> : <ToolOutlined />}
              </button>
            </Tooltip>
          </Popconfirm>
        </div>
      ),
    },
  ];

  const failedCount = health?.byStatus?.failed ?? 0;

  if (noPermission) {
    return (
      <NoPermission
        title={t.common.platformAdminOnly}
        description={t.common.platformAdminOnlyDesc}
      />
    );
  }

  return (
    <div>
      {/* Page Header */}
      <div className="page-title-section" style={{ marginBottom: 24 }}>
        <Title level={2} style={{ margin: 0 }}>
          <DatabaseOutlined style={{ marginRight: 8 }} />
          {t.vectorMaintenance.title}
          <Tooltip title={t.pageTips.vectorMaintenance}>
            <QuestionCircleOutlined style={{ marginLeft: 8, fontSize: 16, color: '#999', cursor: 'help' }} />
          </Tooltip>
        </Title>
        <Text type="secondary">
          {t.vectorMaintenance.subtitle}
        </Text>
      </div>

      {/* B2B Table Container */}
      <div className="b2b-table-container">
        {/* Stats Bar */}
        <div className="b2b-table-stats">
          <div className="b2b-table-stat-item">
            <div className="b2b-table-stat-icon blue">
              <FileTextOutlined />
            </div>
            <div className="b2b-table-stat-content">
              <div className="b2b-table-stat-value">{health?.totalDocuments ?? 0}</div>
              <div className="b2b-table-stat-label">{t.vectorMaintenance.statTotalDocs}</div>
            </div>
          </div>
          <div className="b2b-table-stat-item">
            <div className="b2b-table-stat-icon green">
              <CloudServerOutlined />
            </div>
            <div className="b2b-table-stat-content">
              <div className="b2b-table-stat-value">{health?.totalVectors ?? 0}</div>
              <div className="b2b-table-stat-label">{t.vectorMaintenance.statTotalVectors}</div>
            </div>
          </div>
          <div className="b2b-table-stat-item">
            <div className="b2b-table-stat-icon orange">
              <ClockCircleOutlined />
            </div>
            <div className="b2b-table-stat-content">
              <div className="b2b-table-stat-value">
                {(health?.byStatus?.pending ?? 0) + (health?.byStatus?.processing ?? 0)}
              </div>
              <div className="b2b-table-stat-label">{t.vectorMaintenance.statPending}</div>
            </div>
          </div>
          <div className="b2b-table-stat-item">
            <div className="b2b-table-stat-icon red">
              <CloseCircleOutlined />
            </div>
            <div className="b2b-table-stat-content">
              <div className="b2b-table-stat-value">{health?.byStatus?.failed ?? 0}</div>
              <div className="b2b-table-stat-label">{t.vectorMaintenance.statErrors}</div>
            </div>
          </div>
          <div className="b2b-table-stat-item">
            <div className="b2b-table-stat-icon blue">
              <HddOutlined />
            </div>
            <div className="b2b-table-stat-content">
              <div className="b2b-table-stat-value">{formatBytes(health?.indexSizeBytes ?? 0)}</div>
              <div className="b2b-table-stat-label">{t.vectorMaintenance.statIndexSize}</div>
            </div>
          </div>
          <div className="b2b-table-stat-item">
            <div className="b2b-table-stat-content" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              {health?.healthStatus ? (
                <Badge
                  status={healthBadgeConfig[health.healthStatus]?.status ?? 'default'}
                  text={
                    <Text strong style={{ fontSize: 14 }}>
                      {healthBadgeConfig[health.healthStatus]?.text ?? t.vectorMaintenance.healthUnknown}
                    </Text>
                  }
                />
              ) : (
                <Badge status="default" text={<Text type="secondary">{t.vectorMaintenance.healthLoading}</Text>} />
              )}
            </div>
          </div>
        </div>

        {/* Toolbar */}
        <div className="b2b-table-toolbar">
          <div className="b2b-table-toolbar-left">
            <Space size="middle">
              <Input.Search
                placeholder={t.vectorMaintenance.searchPlaceholder}
                allowClear
                style={{ width: 250 }}
                onSearch={handleSearchChange}
                enterButton
              />
              <Select
                style={{ width: 140 }}
                placeholder={t.vectorMaintenance.allStatuses}
                allowClear
                value={statusFilter}
                onChange={(val) => {
                  setStatusFilter(val);
                  setPage(1);
                }}
                options={[
                  { value: 'completed', label: t.vectorMaintenance.statusIndexed },
                  { value: 'pending', label: t.vectorMaintenance.statusPending },
                  { value: 'processing', label: t.vectorMaintenance.statusProcessing },
                  { value: 'failed', label: t.vectorMaintenance.statusError },
                ]}
              />
              <Button
                icon={<ReloadOutlined />}
                onClick={() => {
                  fetchDocuments();
                  fetchHealth();
                }}
              >
                {t.common.refresh}
              </Button>
            </Space>
          </div>
          <div className="b2b-table-toolbar-right">
            <Space>
              {failedCount > 0 && (
                <Popconfirm
                  title={`${t.vectorMaintenance.rebuildAllBtn} ${failedCount} ${t.vectorMaintenance.rebuildAllConfirmTitle}`}
                  description={t.vectorMaintenance.rebuildAllConfirmDesc}
                  onConfirm={handleRebuildAll}
                  okText={t.vectorMaintenance.rebuildAllBtn}
                  cancelText={t.common.cancel}
                >
                  <Button
                    type="primary"
                    danger
                    icon={<WarningOutlined />}
                    loading={rebuildAllLoading}
                  >
                    {t.vectorMaintenance.rebuildAllBtn} ({failedCount})
                  </Button>
                </Popconfirm>
              )}
            </Space>
          </div>
        </div>

        {/* Table */}
        <Table
          className="b2b-table"
          columns={columns}
          dataSource={documents}
          rowKey="id"
          loading={loading}
          pagination={false}
          locale={{
            emptyText: (
              <Empty
                image={Empty.PRESENTED_IMAGE_SIMPLE}
                description={t.vectorMaintenance.emptyNoDocuments}
              />
            ),
          }}
        />

        {/* Footer with Pagination */}
        <div className="b2b-table-footer">
          <div className="b2b-table-footer-info">
            {t.common.showingPagination
              .replace('{from}', String(total === 0 ? 0 : Math.min((page - 1) * pageSize + 1, total)))
              .replace('{to}', String(Math.min(page * pageSize, total)))
              .replace('{total}', String(total))} {t.vectorMaintenance.showingInfo}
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
    </div>
  );
}
