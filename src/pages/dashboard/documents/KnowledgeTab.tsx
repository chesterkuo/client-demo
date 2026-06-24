import { useState, useEffect } from 'react';
import {
  Typography,
  Table,
  Button,
  Space,
  Tag,
  message,
  Popconfirm,
  Select,
  Tooltip,
  Empty,
} from 'antd';
import type { TableProps } from 'antd';
import {
  UploadOutlined,
  DeleteOutlined,
  EyeOutlined,
  ReloadOutlined,
  SearchOutlined,
  BarChartOutlined,
  FileTextOutlined,
  SyncOutlined,
  BookOutlined,
  CheckCircleOutlined,
  ClockCircleOutlined,
  CloseCircleOutlined,
  SettingOutlined,
} from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import { useApp } from '@/contexts/AppContext';
import { formatDate } from '@/lib/i18n/utils';
import {
  knowledgeApi,
  KnowledgeDocument,
  DocType,
  ProcessingStatus,
  DocTypeOption,
} from '@/lib/api';
import KnowledgeUploadModal from '@/components/KnowledgeUploadModal';
import KnowledgeSearchTest from '@/components/KnowledgeSearchTest';
import KnowledgeStatsDrawer from '@/components/KnowledgeStats';
import KnowledgeSettingsDrawer from './KnowledgeSettingsDrawer';

const { Text } = Typography;

// Status tag colors
const statusColors: Record<ProcessingStatus, string> = {
  pending: 'default',
  processing: 'processing',
  completed: 'success',
  failed: 'error',
};

// Doc type tag colors
const docTypeColors: Record<DocType, string> = {
  POLICY: 'blue',
  SOP: 'green',
  INCIDENT_REPORT: 'red',
  MANUAL: 'purple',
  FAQ: 'orange',
};

export default function KnowledgeTab() {
  const navigate = useNavigate();
  const { locale, t } = useApp();

  // State
  const [loading, setLoading] = useState(true);
  const [documents, setDocuments] = useState<KnowledgeDocument[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [pageSize] = useState(20);
  const [statusFilter, setStatusFilter] = useState<ProcessingStatus | undefined>();
  const [docTypeFilter, setDocTypeFilter] = useState<DocType | undefined>();
  const [docTypes, setDocTypes] = useState<DocTypeOption[]>([]);
  const [actionLoading, setActionLoading] = useState<string | null>(null);

  // Modal states (for Phase 3)
  const [uploadModalVisible, setUploadModalVisible] = useState(false);
  const [searchModalVisible, setSearchModalVisible] = useState(false);
  const [statsDrawerVisible, setStatsDrawerVisible] = useState(false);
  const [settingsDrawerVisible, setSettingsDrawerVisible] = useState(false);

  // Fetch documents
  const fetchDocuments = async () => {
    setLoading(true);
    try {
      const response = await knowledgeApi.getDocuments({
        page,
        limit: pageSize,
        status: statusFilter,
        docType: docTypeFilter,
      });
      setDocuments(response.data.documents);
      setTotal(response.data.total);
    } catch {
      // silently skip
    } finally {
      setLoading(false);
    }
  };

  // Fetch doc types
  const fetchDocTypes = async () => {
    try {
      const response = await knowledgeApi.getDocTypes();
      setDocTypes(response.data);
    } catch {
      // silently skip
    }
  };

  useEffect(() => {
    fetchDocTypes();
  }, []);

  useEffect(() => {
    fetchDocuments();
  }, [page, statusFilter, docTypeFilter]);

  // Handle delete
  const handleDelete = async (id: string) => {
    setActionLoading(id);
    try {
      await knowledgeApi.deleteDocument(id);
      message.success(t.knowledge.deleteSuccess);
      fetchDocuments();
    } catch (error) {
      console.warn('Failed to delete document:', error);
      message.error(t.knowledge.deleteFailed);
    } finally {
      setActionLoading(null);
    }
  };

  // Handle reprocess
  const handleReprocess = async (id: string) => {
    setActionLoading(id);
    try {
      await knowledgeApi.reprocessDocument(id);
      message.success(t.knowledge.reprocessSuccess);
      fetchDocuments();
    } catch (error) {
      console.warn('Failed to reprocess document:', error);
      message.error(t.knowledge.reprocessFailed);
    } finally {
      setActionLoading(null);
    }
  };

  // Get status label
  const getStatusLabel = (status: ProcessingStatus) => {
    const labels: Record<ProcessingStatus, string> = {
      pending: t.knowledge.statusPending,
      processing: t.knowledge.statusProcessing,
      completed: t.knowledge.statusCompleted,
      failed: t.knowledge.statusFailed,
    };
    return labels[status] || status;
  };

  // Get doc type label - uses locale to select from API-provided labels
  const getDocTypeLabel = (docType: DocType) => {
    const option = docTypes.find((dt) => dt.value === docType);
    if (option) {
      return locale === 'en' ? option.label : option.labelZh; // API provides both labels
    }
    return docType;
  };

  // Table columns
  const columns: TableProps<KnowledgeDocument>['columns'] = [
    {
      title: t.common.status,
      dataIndex: 'processingStatus',
      key: 'processingStatus',
      width: 100,
      render: (status: ProcessingStatus) => (
        <Tag color={statusColors[status]} icon={status === 'processing' ? <SyncOutlined spin /> : undefined}>
          {getStatusLabel(status)}
        </Tag>
      ),
    },
    {
      title: t.knowledge.docTitle,
      dataIndex: 'title',
      key: 'title',
      ellipsis: true,
      render: (title: string, record: KnowledgeDocument) => (
        <Space>
          <FileTextOutlined />
          <Text strong>{title}</Text>
        </Space>
      ),
    },
    {
      title: t.knowledge.docType,
      dataIndex: 'docType',
      key: 'docType',
      width: 220,
      render: (docType: DocType) => (
        <Tooltip title={getDocTypeLabel(docType)}>
          <Tag color={docTypeColors[docType]} style={{ maxWidth: 200, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            {getDocTypeLabel(docType)}
          </Tag>
        </Tooltip>
      ),
    },
    {
      title: t?.documentScope?.scopeTags || 'Scope Tags',
      dataIndex: 'departments',
      key: 'departments',
      width: 160,
      render: (deps: string | string[] | null) => {
        if (!deps) return <Text type="secondary">—</Text>;
        const tags = typeof deps === 'string' ? (() => { try { return JSON.parse(deps); } catch { return []; } })() : deps;
        if (!Array.isArray(tags) || tags.length === 0) return <Tag>{t?.documentScope?.global || 'Global'}</Tag>;
        return <Space wrap size={4}>{tags.map((tag: string) => <Tag key={tag} color="green">{tag}</Tag>)}</Space>;
      },
    },
    {
      title: t.knowledge.chunks,
      dataIndex: 'chunkCount',
      key: 'chunkCount',
      width: 80,
      align: 'center',
      render: (count: number) => <Text>{count || 0}</Text>,
    },
    {
      title: t.knowledgeSettings?.summaryStatus || 'Summary',
      dataIndex: 'summaryStatus',
      key: 'summaryStatus',
      width: 100,
      align: 'center' as const,
      render: (status: string) => {
        const config: Record<string, { color: string; label: string }> = {
          pending: { color: 'default', label: t.knowledgeSettings?.summaryPending || 'Pending' },
          generating: { color: 'processing', label: t.knowledgeSettings?.summaryGenerating || 'Generating' },
          completed: { color: 'success', label: t.knowledgeSettings?.summaryCompleted || 'Ready' },
          failed: { color: 'error', label: t.knowledgeSettings?.summaryFailed || 'Failed' },
        };
        const c = config[status] || config.pending;
        return <Tag color={c.color}>{c.label}</Tag>;
      },
    },
    {
      title: t.common.createdAt,
      dataIndex: 'createdAt',
      key: 'createdAt',
      width: 160,
      render: (date: string) => (
        <Text type="secondary">
          {formatDate(date, locale)}
        </Text>
      ),
    },
    {
      title: t.common.actions,
      key: 'actions',
      width: 120,
      align: 'center',
      render: (_: any, record: KnowledgeDocument) => (
        <div className="table-actions">
          <button
            className="table-action-btn"
            title={t.common.viewDetails}
            onClick={() => navigate(`/dashboard/knowledge/${record.id}`)}
          >
            <EyeOutlined />
          </button>
          <button
            className="table-action-btn"
            title={t.knowledge.reprocess}
            disabled={record.processingStatus === 'processing' || actionLoading === record.id}
            onClick={() => handleReprocess(record.id)}
          >
            <ReloadOutlined />
          </button>
          <Popconfirm
            title={t.knowledge.deleteConfirm}
            onConfirm={() => handleDelete(record.id)}
            okText={t.common.confirm}
            cancelText={t.common.cancel}
          >
            <button
              className="table-action-btn danger"
              title={t.common.delete}
              disabled={actionLoading === record.id}
            >
              <DeleteOutlined />
            </button>
          </Popconfirm>
        </div>
      ),
    },
  ];

  // Calculate stats
  const completedCount = documents.filter(d => d.processingStatus === 'completed').length;
  const processingCount = documents.filter(d => d.processingStatus === 'processing').length;
  const failedCount = documents.filter(d => d.processingStatus === 'failed').length;

  return (
    <div>
      {/* B2B Table Container */}
      <div className="b2b-table-container">
        {/* Stats Bar */}
        <div className="b2b-table-stats">
          <div className="b2b-table-stat-item">
            <div className="b2b-table-stat-icon blue">
              <BookOutlined />
            </div>
            <div className="b2b-table-stat-content">
              <div className="b2b-table-stat-value">{total}</div>
              <div className="b2b-table-stat-label">{t.knowledge.totalDocuments}</div>
            </div>
          </div>
          <div className="b2b-table-stat-item">
            <div className="b2b-table-stat-icon green">
              <CheckCircleOutlined />
            </div>
            <div className="b2b-table-stat-content">
              <div className="b2b-table-stat-value">{completedCount}</div>
              <div className="b2b-table-stat-label">{t.knowledge.statusCompleted}</div>
            </div>
          </div>
          <div className="b2b-table-stat-item">
            <div className="b2b-table-stat-icon orange">
              <ClockCircleOutlined />
            </div>
            <div className="b2b-table-stat-content">
              <div className="b2b-table-stat-value">{processingCount}</div>
              <div className="b2b-table-stat-label">{t.knowledge.statusProcessing}</div>
            </div>
          </div>
          <div className="b2b-table-stat-item">
            <div className="b2b-table-stat-icon red">
              <CloseCircleOutlined />
            </div>
            <div className="b2b-table-stat-content">
              <div className="b2b-table-stat-value">{failedCount}</div>
              <div className="b2b-table-stat-label">{t.knowledge.statusFailed}</div>
            </div>
          </div>
        </div>

        {/* Toolbar */}
        <div className="b2b-table-toolbar">
          <div className="b2b-table-toolbar-left">
            <Space size="middle">
              <Select
                style={{ width: 150 }}
                placeholder={t.knowledge.allStatus}
                allowClear
                value={statusFilter}
                onChange={setStatusFilter}
                options={[
                  { value: 'pending', label: t.knowledge.statusPending },
                  { value: 'processing', label: t.knowledge.statusProcessing },
                  { value: 'completed', label: t.knowledge.statusCompleted },
                  { value: 'failed', label: t.knowledge.statusFailed },
                ]}
              />
              <Select
                style={{ width: 180 }}
                placeholder={t.knowledge.allTypes}
                allowClear
                value={docTypeFilter}
                onChange={setDocTypeFilter}
                options={docTypes.map((dt) => ({
                  value: dt.value,
                  label: locale === 'en' ? dt.label : dt.labelZh,
                }))}
              />
              <Button icon={<ReloadOutlined />} onClick={fetchDocuments}>
                {t.common.refresh}
              </Button>
            </Space>
          </div>
          <div className="b2b-table-toolbar-right">
            <Space>
              <Button icon={<SettingOutlined />} onClick={() => setSettingsDrawerVisible(true)}>
                {t.knowledgeSettings?.title || 'Settings'}
              </Button>
              <Button icon={<SearchOutlined />} onClick={() => setSearchModalVisible(true)}>
                {t.knowledge.testSearch}
              </Button>
              <Button icon={<BarChartOutlined />} onClick={() => setStatsDrawerVisible(true)}>
                {t.knowledge.statistics}
              </Button>
              <Button type="primary" icon={<UploadOutlined />} onClick={() => setUploadModalVisible(true)}>
                {t.knowledge.uploadDocument}
              </Button>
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
                description={t.knowledge.noDocuments}
              >
                <Button type="primary" icon={<UploadOutlined />} onClick={() => setUploadModalVisible(true)}>
                  {t.knowledge.uploadDocument}
                </Button>
              </Empty>
            ),
          }}
        />

        {/* Footer with Pagination */}
        <div className="b2b-table-footer">
          <div className="b2b-table-footer-info">
            {t.knowledge.showingRange
              .replace('{start}', String(Math.min((page - 1) * pageSize + 1, total)))
              .replace('{end}', String(Math.min(page * pageSize, total)))
              .replace('{total}', String(total))}
          </div>
          <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
            <Button
              size="small"
              disabled={page <= 1}
              onClick={() => setPage(page - 1)}
            >
              {t.common.previous || 'Previous'}
            </Button>
            <span style={{ padding: '0 12px', fontWeight: 500 }}>{page}</span>
            <Button
              size="small"
              disabled={page * pageSize >= total}
              onClick={() => setPage(page + 1)}
            >
              {t.common.next || 'Next'}
            </Button>
          </div>
        </div>
      </div>

      {/* Modals */}
      <KnowledgeUploadModal
        visible={uploadModalVisible}
        onClose={() => setUploadModalVisible(false)}
        onSuccess={() => {
          setUploadModalVisible(false);
          fetchDocuments();
        }}
        docTypes={docTypes}
      />

      <KnowledgeSearchTest
        visible={searchModalVisible}
        onClose={() => setSearchModalVisible(false)}
        docTypes={docTypes}
      />

      <KnowledgeStatsDrawer
        visible={statsDrawerVisible}
        onClose={() => setStatsDrawerVisible(false)}
        docTypes={docTypes}
      />

      <KnowledgeSettingsDrawer
        visible={settingsDrawerVisible}
        onClose={() => setSettingsDrawerVisible(false)}
      />
    </div>
  );
}
