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
  Tooltip,
  Empty,
  Typography,
} from 'antd';
import type { TableProps } from 'antd';
import {
  UploadOutlined,
  DeleteOutlined,
  SearchOutlined,
  ReloadOutlined,
  FileTextOutlined,
  CheckCircleOutlined,
  ClockCircleOutlined,
  CloseCircleOutlined,
  SyncOutlined,
  QuestionCircleOutlined,
  BarChartOutlined,
  BookOutlined,
} from '@ant-design/icons';
import { useApp } from '@/contexts/AppContext';
import { formatDate } from '@/lib/i18n/utils';
import {
  documentIntelApi,
  type IntelDocument,
  type IntelDocType,
  type IntelProcessingStatus,
  type IntelVectorStats,
} from '@/lib/api';
import UploadModal from './upload-modal';
import SearchPanel from './search-panel';

const { Text } = Typography;

function formatFileSize(bytes: number): string {
  if (bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
}

export default function DocumentsTab() {
  const { locale, t } = useApp();

  const statusConfig = useMemo<Record<IntelProcessingStatus, { color: string; icon: React.ReactNode; label: string }>>(() => ({
    processing: { color: 'processing', icon: <SyncOutlined spin />, label: t.documentIntelligence.statusProcessing },
    completed: { color: 'success', icon: <CheckCircleOutlined />, label: t.documentIntelligence.statusCompleted },
    failed: { color: 'error', icon: <CloseCircleOutlined />, label: t.documentIntelligence.statusFailed },
  }), [t]);

  const docTypeConfig = useMemo<Record<IntelDocType, { color: string; label: string }>>(() => ({
    contract: { color: 'blue', label: t.documentIntelligence.docTypeContract },
    policy: { color: 'green', label: t.documentIntelligence.docTypePolicy },
    manual: { color: 'purple', label: t.documentIntelligence.docTypeManual },
    report: { color: 'orange', label: t.documentIntelligence.docTypeReport },
    kyc: { color: 'red', label: t.documentIntelligence.docTypeKyc },
  }), [t]);

  // Data state
  const [loading, setLoading] = useState(true);
  const [documents, setDocuments] = useState<IntelDocument[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [pageSize] = useState(20);
  const [searchText, setSearchText] = useState('');
  const [docTypeFilter, setDocTypeFilter] = useState<IntelDocType | undefined>();
  const [actionLoading, setActionLoading] = useState<string | null>(null);

  // Stats
  const [stats, setStats] = useState<IntelVectorStats | null>(null);

  // Modal / drawer state
  const [uploadVisible, setUploadVisible] = useState(false);
  const [searchVisible, setSearchVisible] = useState(false);
  const [searchDocId, setSearchDocId] = useState<string | undefined>();
  const [searchDocTitle, setSearchDocTitle] = useState<string | undefined>();

  // Fetch documents
  const fetchDocuments = useCallback(async () => {
    setLoading(true);
    try {
      const response = await documentIntelApi.getAll({
        page,
        limit: pageSize,
        docType: docTypeFilter,
        search: searchText || undefined,
      });
      if (response.data?.success) {
        setDocuments(response.data.data.documents || []);
        setTotal(response.data.data.total || 0);
      }
    } catch (error) {
      console.error('Failed to fetch documents:', error);
      message.error(t.documentIntelligence.loadFailed);
    } finally {
      setLoading(false);
    }
  }, [page, pageSize, docTypeFilter, searchText]);

  // Fetch vector stats
  const fetchStats = useCallback(async () => {
    try {
      const response = await documentIntelApi.vectorStats();
      if (response.data?.success) {
        setStats(response.data.data);
      }
    } catch (error) {
      console.error('Failed to fetch stats:', error);
    }
  }, []);

  useEffect(() => {
    fetchDocuments();
  }, [fetchDocuments]);

  useEffect(() => {
    fetchStats();
  }, [fetchStats]);

  // Handle delete
  const handleDelete = async (id: string) => {
    setActionLoading(id);
    try {
      await documentIntelApi.delete(id);
      message.success(t.documentIntelligence.deleteSuccess);
      fetchDocuments();
      fetchStats();
    } catch (error) {
      console.error('Failed to delete document:', error);
      message.error(t.documentIntelligence.deleteFailed);
    } finally {
      setActionLoading(null);
    }
  };

  // Open search for a specific document
  const openDocSearch = (doc: IntelDocument) => {
    setSearchDocId(doc.id);
    setSearchDocTitle(doc.title);
    setSearchVisible(true);
  };

  // Open global search
  const openGlobalSearch = () => {
    setSearchDocId(undefined);
    setSearchDocTitle(undefined);
    setSearchVisible(true);
  };

  // Handle search text change with debounce
  const handleSearchChange = (value: string) => {
    setSearchText(value);
    setPage(1);
  };

  // Table columns
  const columns: TableProps<IntelDocument>['columns'] = [
    {
      title: t.documentIntelligence.colStatus,
      dataIndex: 'status',
      key: 'status',
      width: 110,
      render: (status: IntelProcessingStatus) => {
        const config = statusConfig[status] || statusConfig.completed;
        return (
          <Tag color={config.color} icon={config.icon}>
            {config.label}
          </Tag>
        );
      },
    },
    {
      title: t.documentIntelligence.colTitle,
      dataIndex: 'title',
      key: 'title',
      ellipsis: true,
      render: (title: string, record: IntelDocument) => (
        <Space>
          <FileTextOutlined />
          <div>
            <Text strong>{title}</Text>
            <br />
            <Text type="secondary" style={{ fontSize: 12 }}>
              {record.fileName} ({formatFileSize(record.fileSize || 0)})
            </Text>
          </div>
        </Space>
      ),
    },
    {
      title: t.documentIntelligence.colType,
      dataIndex: 'docType',
      key: 'docType',
      width: 110,
      render: (docType: IntelDocType) => {
        const config = docTypeConfig[docType] || { color: 'default', label: docType };
        return <Tag color={config.color}>{config.label}</Tag>;
      },
    },
    {
      title: t.documentIntelligence.colPages,
      dataIndex: 'totalPages',
      key: 'totalPages',
      width: 70,
      align: 'center',
      render: (pages: number) => <Text>{pages || 0}</Text>,
    },
    {
      title: t.documentIntelligence.colChunks,
      dataIndex: 'totalChunks',
      key: 'totalChunks',
      width: 80,
      align: 'center',
      render: (chunks: number) => <Text>{chunks || 0}</Text>,
    },
    {
      title: t.documentIntelligence.colDepartments,
      dataIndex: 'departments',
      key: 'departments',
      width: 160,
      render: (departments: string[]) => (
        <Space size={[0, 4]} wrap>
          {departments && departments.length > 0 ? (
            departments.slice(0, 2).map((dept) => (
              <Tag key={dept} color="cyan" style={{ fontSize: 11 }}>
                {dept}
              </Tag>
            ))
          ) : (
            <Text type="secondary">-</Text>
          )}
          {departments && departments.length > 2 && (
            <Tooltip title={departments.slice(2).join(', ')}>
              <Tag style={{ fontSize: 11 }}>+{departments.length - 2}</Tag>
            </Tooltip>
          )}
        </Space>
      ),
    },
    {
      title: t.documentIntelligence.colCreated,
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
      title: t.documentIntelligence.colActions,
      key: 'actions',
      width: 130,
      align: 'center',
      render: (_: any, record: IntelDocument) => (
        <div className="table-actions">
          <Tooltip title={t.documentIntelligence.tooltipSearchDoc}>
            <button
              className="table-action-btn"
              onClick={() => openDocSearch(record)}
              disabled={record.status !== 'completed'}
            >
              <SearchOutlined />
            </button>
          </Tooltip>
          <Tooltip title={t.documentIntelligence.tooltipAskQuestion}>
            <button
              className="table-action-btn success"
              onClick={() => openDocSearch(record)}
              disabled={record.status !== 'completed'}
            >
              <QuestionCircleOutlined />
            </button>
          </Tooltip>
          <Popconfirm
            title={t.documentIntelligence.deleteConfirmTitle}
            description={t.documentIntelligence.deleteConfirmDesc}
            onConfirm={() => handleDelete(record.id)}
            okText={t.common.delete}
            cancelText={t.common.cancel}
            okButtonProps={{ danger: true, loading: actionLoading === record.id }}
          >
            <button
              className="table-action-btn danger"
              disabled={actionLoading === record.id}
            >
              <DeleteOutlined />
            </button>
          </Popconfirm>
        </div>
      ),
    },
  ];

  // Calculate page-level stats from documents (current page)
  const completedCount = documents.filter((d) => d.status === 'completed').length;
  const processingCount = documents.filter((d) => d.status === 'processing').length;
  const failedCount = documents.filter((d) => d.status === 'failed').length;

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
              <div className="b2b-table-stat-value">{stats?.totalDocuments ?? total}</div>
              <div className="b2b-table-stat-label">{t.documentIntelligence.statTotalDocs}</div>
            </div>
          </div>
          <div className="b2b-table-stat-item">
            <div className="b2b-table-stat-icon green">
              <CheckCircleOutlined />
            </div>
            <div className="b2b-table-stat-content">
              <div className="b2b-table-stat-value">{stats?.byStatus?.completed ?? completedCount}</div>
              <div className="b2b-table-stat-label">{t.documentIntelligence.statCompleted}</div>
            </div>
          </div>
          <div className="b2b-table-stat-item">
            <div className="b2b-table-stat-icon orange">
              <ClockCircleOutlined />
            </div>
            <div className="b2b-table-stat-content">
              <div className="b2b-table-stat-value">{stats?.byStatus?.processing ?? processingCount}</div>
              <div className="b2b-table-stat-label">{t.documentIntelligence.statProcessing}</div>
            </div>
          </div>
          <div className="b2b-table-stat-item">
            <div className="b2b-table-stat-icon red">
              <CloseCircleOutlined />
            </div>
            <div className="b2b-table-stat-content">
              <div className="b2b-table-stat-value">{stats?.byStatus?.failed ?? failedCount}</div>
              <div className="b2b-table-stat-label">{t.documentIntelligence.statFailed}</div>
            </div>
          </div>
          <div className="b2b-table-stat-item">
            <div className="b2b-table-stat-icon blue">
              <BarChartOutlined />
            </div>
            <div className="b2b-table-stat-content">
              <div className="b2b-table-stat-value">{stats?.totalChunks ?? 0}</div>
              <div className="b2b-table-stat-label">{t.documentIntelligence.statTotalChunks}</div>
            </div>
          </div>
        </div>

        {/* Toolbar */}
        <div className="b2b-table-toolbar">
          <div className="b2b-table-toolbar-left">
            <Space size="middle">
              <Input.Search
                placeholder={t.documentIntelligence.searchPlaceholder}
                allowClear
                style={{ width: 250 }}
                onSearch={handleSearchChange}
                enterButton
              />
              <Select
                style={{ width: 140 }}
                placeholder={t.documentIntelligence.allTypes}
                allowClear
                value={docTypeFilter}
                onChange={(val) => {
                  setDocTypeFilter(val);
                  setPage(1);
                }}
                options={Object.entries(docTypeConfig).map(([value, config]) => ({
                  value,
                  label: config.label,
                }))}
              />
              <Button icon={<ReloadOutlined />} onClick={() => { fetchDocuments(); fetchStats(); }}>
                {t.common.refresh}
              </Button>
            </Space>
          </div>
          <div className="b2b-table-toolbar-right">
            <Space>
              <Button
                icon={<SearchOutlined />}
                onClick={openGlobalSearch}
              >
                {t.documentIntelligence.searchAll}
              </Button>
              <Button
                type="primary"
                icon={<UploadOutlined />}
                onClick={() => setUploadVisible(true)}
              >
                {t.documentIntelligence.uploadDocument}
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
                description={t.documentIntelligence.emptyNoDocuments}
              >
                <Button
                  type="primary"
                  icon={<UploadOutlined />}
                  onClick={() => setUploadVisible(true)}
                >
                  {t.documentIntelligence.uploadDocument}
                </Button>
              </Empty>
            ),
          }}
        />

        {/* Footer with Pagination */}
        <div className="b2b-table-footer">
          <div className="b2b-table-footer-info">
            {t.common.showingPagination
              .replace('{from}', String(Math.min((page - 1) * pageSize + 1, total)))
              .replace('{to}', String(Math.min(page * pageSize, total)))
              .replace('{total}', String(total))} {t.documentIntelligence.showingInfo}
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

      {/* Upload Modal */}
      <UploadModal
        visible={uploadVisible}
        onClose={() => setUploadVisible(false)}
        onSuccess={() => {
          setUploadVisible(false);
          fetchDocuments();
          fetchStats();
        }}
      />

      {/* Search / Q&A Panel */}
      <SearchPanel
        visible={searchVisible}
        onClose={() => setSearchVisible(false)}
        documentId={searchDocId}
        documentTitle={searchDocTitle}
      />
    </div>
  );
}
