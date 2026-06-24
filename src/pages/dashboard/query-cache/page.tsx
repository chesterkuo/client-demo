import { useEffect, useState } from 'react';
import {
  Card,
  Table,
  Tag,
  Space,
  Typography,
  Spin,
  Alert,
  Button,
  Row,
  Col,
  Statistic,
  Modal,
  Tooltip,
  Popconfirm,
  message,
  Empty,
} from 'antd';
import {
  CloudOutlined,
  DeleteOutlined,
  ReloadOutlined,
  ClockCircleOutlined,
  ThunderboltOutlined,
  EyeOutlined,
  CheckCircleOutlined,
  StopOutlined,
  FireOutlined,
} from '@ant-design/icons';
import { useApp } from '@/contexts/AppContext';
import { isPlatformOperator } from '@/lib/auth/role-helpers';
import { NoPermission } from '../components';
import { interpolate, formatDate } from '@/lib/i18n/utils';
import { queryCacheApi, type QueryCache, type QueryCacheStats } from '@/lib/api';

const { Title, Text, Paragraph } = Typography;

/** Check admin/supervisor role from localStorage (matches server isUserAdminOrSupervisor) */
function isAdminOrSupervisor(): boolean {
  try {
    const userStr = localStorage.getItem('user');
    if (!userStr) return false;
    const user = JSON.parse(userStr);
    return isPlatformOperator(user);
  } catch {
    return false;
  }
}

export default function QueryCachePage() {
  const { locale, isDark, t } = useApp();

  const [loading, setLoading] = useState(true);
  const [caches, setCaches] = useState<QueryCache[]>([]);
  const [stats, setStats] = useState<QueryCacheStats | null>(null);
  const [error, setError] = useState('');
  const [noPermission, setNoPermission] = useState(false);
  const [total, setTotal] = useState(0);
  const [selectedCache, setSelectedCache] = useState<QueryCache | null>(null);
  const [detailModalVisible, setDetailModalVisible] = useState(false);

  const fetchCaches = async () => {
    try {
      setLoading(true);
      setError('');

      // Check admin/supervisor role client-side first (avoids 403 in console)
      if (!isAdminOrSupervisor()) {
        setNoPermission(true);
        setLoading(false);
        return;
      }

      const response = await queryCacheApi.getAll({ limit: 100 });
      setCaches(response.data.data);
      setTotal(response.data.total);
    } catch (err: any) {
      if (err.response?.status === 403) {
        setNoPermission(true);
      } else {
        console.warn('Failed to fetch query caches:', err);
        setError(t.queryCache.loadFailed);
      }
    } finally {
      setLoading(false);
    }
  };

  const fetchStats = async () => {
    if (!isAdminOrSupervisor()) return;
    try {
      const response = await queryCacheApi.getStats();
      setStats(response.data);
    } catch {
      // silently ignore stats errors
    }
  };

  useEffect(() => {
    fetchCaches();
    fetchStats();
  }, []);

  const handleRefresh = () => {
    fetchCaches();
    fetchStats();
  };

  const handleDelete = async (id: string) => {
    try {
      await queryCacheApi.delete(id);
      message.success(t.queryCache.deleteSuccess);
      fetchCaches();
      fetchStats();
    } catch (err) {
      message.error(t.queryCache.deleteFailed);
    }
  };

  const handleClearAll = async () => {
    try {
      const res = await queryCacheApi.clearAll();
      const count = (res.data as any)?.deletedCount || 0;
      message.success(`${t.queryCache.clearAllSuccess || 'Cleared'} ${count} ${t.queryCache.entries || 'entries'}`);
      fetchCaches();
      fetchStats();
    } catch (err) {
      message.error(t.queryCache.clearAllFailed || 'Failed to clear cache');
    }
  };

  const handleViewDetail = (cache: QueryCache) => {
    setSelectedCache(cache);
    setDetailModalVisible(true);
  };

  const columns = [
    {
      title: t.queryCache.taskQuery,
      dataIndex: 'taskQuery',
      key: 'taskQuery',
      ellipsis: true,
      width: '30%',
      render: (text: string) => (
        <Tooltip title={text}>
          <Text ellipsis style={{ maxWidth: 300 }}>{text}</Text>
        </Tooltip>
      ),
    },
    {
      title: t.queryCache.workflow,
      dataIndex: 'workflowName',
      key: 'workflowName',
      width: 150,
      render: (name: string, record: QueryCache) => (
        <Text>{name || record.workflowId.substring(0, 8)}</Text>
      ),
    },
    {
      title: t.queryCache.sqlPreview,
      dataIndex: 'sql',
      key: 'sql',
      ellipsis: true,
      width: '20%',
      render: (text: string) => (
        <Tooltip title={text}>
          <Text code ellipsis style={{ maxWidth: 200 }}>{text.substring(0, 50)}...</Text>
        </Tooltip>
      ),
    },
    {
      title: t.queryCache.hitCount,
      dataIndex: 'hitCount',
      key: 'hitCount',
      width: 100,
      sorter: (a: QueryCache, b: QueryCache) => a.hitCount - b.hitCount,
      render: (count: number) => (
        <Tag color={count > 10 ? 'green' : count > 0 ? 'blue' : 'default'} icon={<FireOutlined />}>
          {count}
        </Tag>
      ),
    },
    {
      title: t.common.status,
      dataIndex: 'isActive',
      key: 'isActive',
      width: 100,
      render: (isActive: boolean) => (
        <Tag color={isActive ? 'green' : 'red'} icon={isActive ? <CheckCircleOutlined /> : <StopOutlined />}>
          {isActive ? t.common.active : t.common.disabled}
        </Tag>
      ),
    },
    {
      title: t.queryCache.created,
      dataIndex: 'createdAt',
      key: 'createdAt',
      width: 150,
      render: (date: string) => (
        <Space>
          <ClockCircleOutlined />
          <Text>{formatDate(date, locale, { dateStyle: 'short' })}</Text>
        </Space>
      ),
    },
    {
      title: t.common.actions,
      key: 'actions',
      width: 100,
      align: 'center' as const,
      render: (_: any, record: QueryCache) => (
        <div className="table-actions">
          <button
            className="table-action-btn"
            title={t.common.viewDetails}
            onClick={() => handleViewDetail(record)}
          >
            <EyeOutlined />
          </button>
          <Popconfirm
            title={t.queryCache.deleteConfirm}
            onConfirm={() => handleDelete(record.id)}
            okText={t.common.yes}
            cancelText={t.common.no}
          >
            <button
              className="table-action-btn danger"
              title={t.common.delete}
            >
              <DeleteOutlined />
            </button>
          </Popconfirm>
        </div>
      ),
    },
  ];

  if (noPermission) {
    return (
      <NoPermission
        title={t.common.platformAdminOnly}
        description={t.common.platformAdminOnlyDesc}
      />
    );
  }

  if (error) {
    return (
      <Alert
        type="error"
        message={error}
        action={
          <Button onClick={handleRefresh} icon={<ReloadOutlined />}>
            {t.common.retry}
          </Button>
        }
      />
    );
  }

  // Calculate additional stats
  const activeCaches = caches.filter(c => c.isActive).length;
  const hitRate = stats?.totalHits && stats?.totalCaches
    ? Math.round((stats.totalHits / stats.totalCaches) * 100) / 100
    : 0;

  return (
    <div>
      {/* Page Header */}
      <div className="page-title-section" style={{ marginBottom: 24 }}>
        <Title level={2} style={{ margin: 0 }}>
          <CloudOutlined style={{ marginRight: 8 }} />
          {t.queryCache.title}
        </Title>
        <Text type="secondary">
          {t.queryCache.subtitle}
        </Text>
      </div>

      {/* Top Cached Queries */}
      {stats?.topCaches && stats.topCaches.length > 0 && (
        <Card
          title={t.queryCache.topCachedQueries}
          style={{ marginBottom: 24, borderRadius: 16 }}
          size="small"
        >
          <Row gutter={[16, 8]}>
            {stats.topCaches.slice(0, 5).map((cache, index) => (
              <Col span={24} key={cache.id}>
                <div style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  padding: '10px 14px',
                  background: isDark ? '#1f1f1f' : '#fafafa',
                  borderRadius: 8,
                }}>
                  <Space>
                    <Tag color="gold">{index + 1}</Tag>
                    <Text ellipsis style={{ maxWidth: 500 }}>{cache.taskQuery}</Text>
                  </Space>
                  <Tag color="blue" icon={<FireOutlined />}>{cache.hitCount} {t.queryCache.hits}</Tag>
                </div>
              </Col>
            ))}
          </Row>
        </Card>
      )}

      {/* B2B Table Container */}
      <div className="b2b-table-container">
        {/* Stats Bar */}
        <div className="b2b-table-stats">
          <div className="b2b-table-stat-item">
            <div className="b2b-table-stat-icon blue">
              <CloudOutlined />
            </div>
            <div className="b2b-table-stat-content">
              <div className="b2b-table-stat-value">{stats?.totalCaches || 0}</div>
              <div className="b2b-table-stat-label">{t.queryCache.totalCachedQueries}</div>
            </div>
          </div>
          <div className="b2b-table-stat-item">
            <div className="b2b-table-stat-icon green">
              <ThunderboltOutlined />
            </div>
            <div className="b2b-table-stat-content">
              <div className="b2b-table-stat-value">{stats?.totalHits || 0}</div>
              <div className="b2b-table-stat-label">{t.queryCache.totalCacheHits}</div>
            </div>
          </div>
          <div className="b2b-table-stat-item">
            <div className="b2b-table-stat-icon orange">
              <FireOutlined />
            </div>
            <div className="b2b-table-stat-content">
              <div className="b2b-table-stat-value">{hitRate}</div>
              <div className="b2b-table-stat-label">{t.queryCache.hitsPerQuery}</div>
            </div>
          </div>
          <div className="b2b-table-stat-item">
            <div className="b2b-table-stat-icon green">
              <CheckCircleOutlined />
            </div>
            <div className="b2b-table-stat-content">
              <div className="b2b-table-stat-value">{activeCaches}/{total}</div>
              <div className="b2b-table-stat-label">{t.queryCache.activeCaches}</div>
            </div>
          </div>
        </div>

        {/* Toolbar */}
        <div className="b2b-table-toolbar">
          <div className="b2b-table-toolbar-left" />
          <div className="b2b-table-toolbar-right">
            <Popconfirm
              title={t.queryCache.clearAllConfirm || 'Clear all cache entries?'}
              description={t.queryCache.clearAllDescription || 'This will deactivate all cached SQL queries. This action cannot be undone.'}
              onConfirm={handleClearAll}
              okText={t.common.confirm || 'Confirm'}
              cancelText={t.common.cancel || 'Cancel'}
              okButtonProps={{ danger: true }}
            >
              <Button icon={<DeleteOutlined />} danger>
                {t.queryCache.clearAll || 'Clear All'}
              </Button>
            </Popconfirm>
            <Button icon={<ReloadOutlined />} onClick={handleRefresh}>
              {t.common.refresh}
            </Button>
          </div>
        </div>

        {/* Table */}
        {loading ? (
          <div style={{ textAlign: 'center', padding: 50 }}>
            <Spin size="large" tip={t.common.loading}>
              <div style={{ padding: 50 }} />
            </Spin>
          </div>
        ) : caches.length === 0 ? (
          <Empty
            description={t.queryCache.noCachedQueries}
            image={Empty.PRESENTED_IMAGE_SIMPLE}
            style={{ padding: '60px 0' }}
          />
        ) : (
          <Table
            className="b2b-table"
            columns={columns}
            dataSource={caches}
            rowKey="id"
            pagination={false}
          />
        )}

        {/* Footer */}
        {caches.length > 0 && (
          <div className="b2b-table-footer">
            <div className="b2b-table-footer-info">
              {interpolate(t.queryCache.totalItems, { total })}
            </div>
          </div>
        )}
      </div>

      {/* Detail Modal */}
      <Modal
        title={t.queryCache.cacheEntryDetails}
        open={detailModalVisible}
        onCancel={() => setDetailModalVisible(false)}
        footer={[
          <Button key="close" onClick={() => setDetailModalVisible(false)}>
            {t.common.close}
          </Button>,
        ]}
        width={700}
      >
        {selectedCache && (
          <div>
            <div style={{ marginBottom: 16 }}>
              <Text strong>{t.queryCache.taskQuery}:</Text>
              <Paragraph style={{
                background: isDark ? '#1f1f1f' : '#f5f5f5',
                padding: 12,
                borderRadius: 4,
                marginTop: 8,
              }}>
                {selectedCache.taskQuery}
              </Paragraph>
            </div>

            <div style={{ marginBottom: 16 }}>
              <Text strong>{t.queryCache.cachedSql}:</Text>
              <Paragraph
                code
                copyable
                style={{
                  background: isDark ? '#1f1f1f' : '#f5f5f5',
                  padding: 12,
                  borderRadius: 4,
                  marginTop: 8,
                  whiteSpace: 'pre-wrap',
                  fontFamily: 'var(--font-mono)',
                }}
              >
                {selectedCache.sql}
              </Paragraph>
            </div>

            <Row gutter={16}>
              <Col span={8}>
                <Statistic
                  title={t.queryCache.hitCount}
                  value={selectedCache.hitCount}
                  prefix={<FireOutlined />}
                />
              </Col>
              <Col span={8}>
                <Text strong>{t.queryCache.created}:</Text>
                <br />
                <Text>{formatDate(selectedCache.createdAt, locale)}</Text>
              </Col>
              <Col span={8}>
                <Text strong>{t.queryCache.lastHit}:</Text>
                <br />
                <Text>
                  {selectedCache.lastHitAt
                    ? formatDate(selectedCache.lastHitAt, locale)
                    : t.queryCache.never}
                </Text>
              </Col>
            </Row>

            <div style={{ marginTop: 16 }}>
              <Text type="secondary">
                {t.queryCache.workflowId}: {selectedCache.workflowId}
              </Text>
              <br />
              <Text type="secondary">
                {t.queryCache.sourceExecution}: {selectedCache.sourceExecutionId}
              </Text>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
