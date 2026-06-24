import { useEffect, useState, useCallback } from 'react';
import {
  Table,
  Tag,
  Space,
  Typography,
  Spin,
  Alert,
  Button,
  Select,
  DatePicker,
  Drawer,
  Descriptions,
  Empty,
  message,
  Card,
  Row,
  Col,
  Tooltip,
} from 'antd';
import {
  MessageOutlined,
  ReloadOutlined,
  SyncOutlined,
  EyeOutlined,
  SmileOutlined,
  MehOutlined,
  FrownOutlined,
  CommentOutlined,
  LikeOutlined,
  DislikeOutlined,
  BulbOutlined,
  ThunderboltOutlined,
  SettingOutlined,
  QuestionCircleOutlined,
} from '@ant-design/icons';
import { useApp } from '@/contexts/AppContext';
import { formatDateTime } from '@/lib/i18n';
import { listenmeApi } from '@/lib/api';
import { useNavigate } from 'react-router-dom';
import dayjs from 'dayjs';

const { Title, Text, Paragraph } = Typography;
const { RangePicker } = DatePicker;

// Sentiment configuration (labels resolved at render time via i18n)
const SENTIMENT_CONFIG: Record<string, { color: string; icon: React.ReactNode }> = {
  positive: { color: 'green', icon: <SmileOutlined /> },
  neutral: { color: 'blue', icon: <MehOutlined /> },
  negative: { color: 'red', icon: <FrownOutlined /> },
};

export default function ListenmeFeedbackPage() {
  const { locale, t } = useApp();

  // Sentiment label lookup using i18n keys
  const sentimentLabels: Record<string, string> = {
    positive: t.listenme.sentimentPositive,
    neutral: t.listenme.sentimentNeutral,
    negative: t.listenme.sentimentNegative,
  };

  const sentimentFilterOptions = [
    { value: '', label: `${t.common.all} ${t.listenme.sentiment}` },
    { value: 'positive', label: t.listenme.sentimentPositive },
    { value: 'neutral', label: t.listenme.sentimentNeutral },
    { value: 'negative', label: t.listenme.sentimentNegative },
  ];

  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState<any[]>([]);
  const [error, setError] = useState('');
  const [notConfigured, setNotConfigured] = useState(false);
  const [pagination, setPagination] = useState({ page: 1, limit: 20, total: 0 });

  // Filters
  const [sentimentFilter, setSentimentFilter] = useState<string>('');
  const [taskFilter, setTaskFilter] = useState<string>('');
  const [dateRange, setDateRange] = useState<[dayjs.Dayjs, dayjs.Dayjs] | null>(null);

  // Tasks list for filter dropdown
  const [tasks, setTasks] = useState<any[]>([]);

  // Detail drawer
  const [drawerVisible, setDrawerVisible] = useState(false);
  const [detailItem, setDetailItem] = useState<any | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);

  // Sync state
  const [syncing, setSyncing] = useState(false);

  // Insights panel state
  const [showInsights, setShowInsights] = useState(false);
  const [insightsData, setInsightsData] = useState<any>(null);
  const [insightsLoading, setInsightsLoading] = useState(false);
  const [generating, setGenerating] = useState(false);

  // Stats (computed from response or feedback array)
  const [stats, setStats] = useState({
    total: 0,
    positive: 0,
    neutral: 0,
    negative: 0,
  });

  // Fetch tasks for filter dropdown
  const fetchTasks = useCallback(async () => {
    try {
      const response = await listenmeApi.getTasks({ limit: 200 });
      const data = response.data?.data || response.data;
      if (Array.isArray(data)) {
        setTasks(data);
      } else if (data?.tasks) {
        setTasks(data.tasks);
      } else if (data?.items) {
          setTasks(data.items);
        } else if (data?.list) {
          setTasks(data.list);
        } else {
          setTasks([]);
        }
    } catch (err) {
      console.error('Failed to fetch tasks for filter:', err);
    }
  }, []);

  // Fetch feedback
  const fetchFeedback = useCallback(async (page = 1) => {
    try {
      setLoading(true);
      setError('');
      const params: any = { page, limit: pagination.limit };
      if (sentimentFilter) params.sentiment = sentimentFilter;
      if (taskFilter) params.taskId = taskFilter;
      if (dateRange && dateRange[0] && dateRange[1]) {
        params.startDate = dateRange[0].startOf('day').toISOString();
        params.endDate = dateRange[1].endOf('day').toISOString();
      }

      const response = await listenmeApi.getFeedback(params);

      // Check notConfigured flag from server
      if (response.data?.notConfigured) {
        setNotConfigured(true);
        setFeedback([]);
        setPagination((prev) => ({ ...prev, page, total: 0 }));
        return;
      }

      const data = response.data?.data || response.data;

      let items: any[] = [];
      let total = 0;

      if (Array.isArray(data)) {
        items = data;
        total = data.length;
      } else if (data?.feedback) {
        items = data.feedback;
        total = data.total || data.feedback.length;
      } else if (data?.items) {
        items = data.items;
        total = data.total || data.items.length;
      }

      setFeedback(items);
      setPagination((prev) => ({ ...prev, page, total }));

      // Compute stats from response or data
      if (data?.stats) {
        setStats(data.stats);
      } else {
        // Compute locally
        const positiveCount = items.filter(
          (f: any) => (f.sentiment || '').toLowerCase() === 'positive'
        ).length;
        const neutralCount = items.filter(
          (f: any) => (f.sentiment || '').toLowerCase() === 'neutral'
        ).length;
        const negativeCount = items.filter(
          (f: any) => (f.sentiment || '').toLowerCase() === 'negative'
        ).length;
        setStats({
          total: total || items.length,
          positive: data?.positiveCount ?? positiveCount,
          neutral: data?.neutralCount ?? neutralCount,
          negative: data?.negativeCount ?? negativeCount,
        });
      }
    } catch (err: any) {
      console.error('Failed to fetch feedback:', err);
      const rawErr = err.response?.data?.error;
      setError((typeof rawErr === 'object' ? rawErr?.message : rawErr) || t.common.error);
    } finally {
      setLoading(false);
    }
  }, [sentimentFilter, taskFilter, dateRange, pagination.limit, t.common.error]);

  useEffect(() => {
    fetchTasks();
  }, [fetchTasks]);

  useEffect(() => {
    fetchFeedback(1);
  }, [sentimentFilter, taskFilter, dateRange]);

  // View feedback detail
  const handleViewDetail = async (record: any) => {
    setDrawerVisible(true);
    setDetailItem(record);
    setDetailLoading(true);
    try {
      const feedbackId = record.id || record.feedbackId;
      const response = await listenmeApi.getFeedbackDetail(String(feedbackId));
      const detail = response.data?.data || response.data;
      setDetailItem(detail);
    } catch (err) {
      console.error('Failed to fetch feedback detail:', err);
      // Keep existing data
    } finally {
      setDetailLoading(false);
    }
  };

  // Sync now
  const handleSync = async () => {
    try {
      setSyncing(true);
      await listenmeApi.sync();
      message.success(t.listenme.syncSuccess);
      fetchFeedback(1);
    } catch (err: any) {
      console.error('Failed to sync:', err);
      const rawErr = err.response?.data?.error;
      message.error((typeof rawErr === 'object' ? rawErr?.message : rawErr) || t.common.error);
    } finally {
      setSyncing(false);
    }
  };

  // Fetch insights
  const fetchInsights = useCallback(async (currentTaskId?: string) => {
    const tid = currentTaskId ?? taskFilter;
    setInsightsLoading(true);
    try {
      const response = await listenmeApi.getInsights(tid ? { taskId: tid } : undefined);
      const data = response.data?.data || response.data;
      setInsightsData(data || null);
    } catch (err) {
      console.error('Failed to fetch insights:', err);
      setInsightsData(null);
    } finally {
      setInsightsLoading(false);
    }
  }, [taskFilter]);

  // Generate insights
  const handleGenerateInsights = async () => {
    if (!taskFilter) {
      message.warning(t.listenme.selectTaskFirst);
      return;
    }
    setGenerating(true);
    try {
      await listenmeApi.generateInsights(taskFilter);
      message.info(t.listenme.insightsStarted);
    } catch (err: any) {
      console.error('Failed to generate insights:', err);
      const rawErr = err.response?.data?.error;
      message.error((typeof rawErr === 'object' ? rawErr?.message : rawErr) || t.common.error);
    } finally {
      setGenerating(false);
    }
  };

  // Load insights when panel is opened
  useEffect(() => {
    if (showInsights) {
      if (!taskFilter) {
        message.warning(t.listenme.selectTaskForInsights);
        setShowInsights(false);
        return;
      }
      fetchInsights(taskFilter);
    }
  }, [showInsights, taskFilter, fetchInsights]);

  // Get sentiment display
  const renderSentimentTag = (sentiment: string) => {
    const key = (sentiment || '').toLowerCase();
    const config = SENTIMENT_CONFIG[key] || { color: 'default', icon: null };
    const label = sentimentLabels[key] || sentiment || t.listenme.unknownSentiment;
    return (
      <Tag color={config.color} icon={config.icon}>
        {label}
      </Tag>
    );
  };

  // Helper: safely convert dynamic values to string for rendering
  const safeRenderText = (val: any): string => {
    if (val === null || val === undefined) return '';
    if (typeof val === 'string') return val;
    if (typeof val === 'object') return JSON.stringify(val, null, 2);
    return String(val);
  };

  // Truncate text
  const truncateText = (text: any, maxLen = 100): string => {
    const str = safeRenderText(text);
    if (!str) return '-';
    if (str.length <= maxLen) return str;
    return str.substring(0, maxLen) + '...';
  };

  // Get task name by id
  const getTaskName = (taskId: string | number): string => {
    const task = tasks.find(
      (t: any) => String(t.id || t.taskId) === String(taskId)
    );
    return task?.name || task?.taskName || String(taskId);
  };

  // Task filter options
  const taskFilterOptions = [
    { value: '', label: `${t.common.all} ${t.listenme.tasks}` },
    ...tasks.map((task: any) => ({
      value: String(task.id || task.taskId),
      label: task.name || task.taskName || `${t.listenme.tasks} ${task.id || task.taskId}`,
    })),
  ];

  // Table columns
  const columns = [
    {
      title: t.listenme.taskIdLabel,
      key: 'task',
      width: 120,
      render: (_: any, record: any) => {
        const taskId = record.taskId || record.task_id || record.rawData?.taskId;
        return <Text style={{ fontSize: 13 }} strong>{taskId || '-'}</Text>;
      },
    },
    {
      title: t.listenme.summaryLabel,
      key: 'summary',
      render: (_: any, record: any) => {
        const summary = record.summary || record.rawData?.summary || '-';
        return (
          <Text style={{ fontSize: 13 }}>
            {truncateText(summary, 120)}
          </Text>
        );
      },
    },
    {
      title: t.listenme.durationLabel,
      key: 'duration',
      width: 120,
      render: (_: any, record: any) => {
        const ms = record.durationSeconds || record.rawData?.durationSeconds;
        if (ms == null) return <Text type="secondary">-</Text>;
        const sec = Math.floor(Number(ms));
        const m = Math.floor(sec / 60);
        const s = sec % 60;
        return <Text style={{ fontSize: 13 }}>{m > 0 ? `${m}m ${s}s` : `${s}s`}</Text>;
      },
    },
    {
      title: t.listenme.feedbackDate,
      key: 'date',
      width: 160,
      render: (_: any, record: any) => {
        const date = record.createdAt || record.created_at || record.date || record.feedbackDate;
        return date ? (
          <Text style={{ fontSize: 12 }}>{formatDateTime(date, locale)}</Text>
        ) : (
          <Text type="secondary">-</Text>
        );
      },
    },
    {
      title: t.common.actions,
      key: 'actions',
      width: 80,
      align: 'center' as const,
      render: (_: any, record: any) => (
        <div className="table-actions">
          <button
            className="table-action-btn"
            title={t.common.viewDetails}
            onClick={() => handleViewDetail(record)}
          >
            <EyeOutlined />
          </button>
        </div>
      ),
    },
  ];

  return (
    <div>
      {/* Page Header */}
      <div className="page-title-section" style={{ marginBottom: 24 }}>
        <Title level={2} style={{ margin: 0 }}>
          <CommentOutlined style={{ marginRight: 12 }} />
          {t.listenme.feedback}
          <Tooltip title={t.pageTips.listenmeFeedback}>
            <QuestionCircleOutlined style={{ marginLeft: 8, fontSize: 16, color: '#999', cursor: 'help' }} />
          </Tooltip>
        </Title>
        <Text type="secondary">
          {t.listenme.feedbackSubtitle}
        </Text>
      </div>

      {/* Not Configured Warning */}
      {notConfigured && (
        <Alert
          message={t.listenme.notConfigured}
          description={t.listenme.notConfiguredDesc}
          type="warning"
          showIcon
          action={
            <Button size="small" icon={<SettingOutlined />} onClick={() => navigate('/dashboard/listenme/settings')}>
              {t.listenme.goToSettings}
            </Button>
          }
          style={{ marginBottom: 24 }}
        />
      )}

      {/* Error Alert */}
      {error && !notConfigured && (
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
              <div className="b2b-table-stat-value">{stats.total}</div>
              <div className="b2b-table-stat-label">
                {`${t.common.total} ${t.listenme.feedback}`}
              </div>
            </div>
          </div>
        </div>

        {/* Toolbar */}
        <div className="b2b-table-toolbar">
          <div className="b2b-table-toolbar-left">
            <Space wrap>
              <Select
                value={taskFilter}
                onChange={(val) => setTaskFilter(val)}
                options={taskFilterOptions}
                style={{ width: 200 }}
                placeholder={`${t.common.filter} ${t.listenme.tasks}`}
                showSearch
                optionFilterProp="label"
              />
              <RangePicker
                value={dateRange}
                onChange={(dates) =>
                  setDateRange(dates as [dayjs.Dayjs, dayjs.Dayjs] | null)
                }
                style={{ width: 260 }}
                allowClear
              />
            </Space>
          </div>
          <div className="b2b-table-toolbar-right">
            <Space>
              <Button
                icon={<BulbOutlined />}
                type={showInsights ? 'primary' : 'default'}
                onClick={() => setShowInsights(!showInsights)}
              >
                {showInsights ? t.listenme.hideInsights : t.listenme.showInsights}
              </Button>
              <Button
                icon={<SyncOutlined spin={syncing} />}
                onClick={handleSync}
                loading={syncing}
              >
                {t.listenme.syncNow}
              </Button>
              <Button icon={<ReloadOutlined />} onClick={() => fetchFeedback(pagination.page)}>
                {t.common.refresh}
              </Button>
            </Space>
          </div>
        </div>

        {/* Table */}
        {loading ? (
          <div style={{ textAlign: 'center', padding: '50px 0' }}>
            <Spin size="large" tip={`${t.common.loading}...`}>
              <div style={{ padding: 50 }} />
            </Spin>
          </div>
        ) : feedback.length === 0 ? (
          <Empty
            description={t.common.noData}
            style={{ padding: '60px 0' }}
          >
            <Button icon={<SyncOutlined />} onClick={handleSync} loading={syncing}>
              {t.listenme.syncNow}
            </Button>
          </Empty>
        ) : (
          <Table
            className="b2b-table"
            dataSource={feedback}
            columns={columns}
            rowKey={(record) => record.id || record.feedbackId || record.key || Math.random()}
            pagination={
              pagination.total > pagination.limit
                ? {
                    current: pagination.page,
                    pageSize: pagination.limit,
                    total: pagination.total,
                    onChange: (page) => fetchFeedback(page),
                    showSizeChanger: false,
                  }
                : false
            }
            size="middle"
          />
        )}

        {/* Footer */}
        {feedback.length > 0 && (
          <div className="b2b-table-footer">
            <div className="b2b-table-footer-info">
              {feedback.length} {t.common.of} {pagination.total || feedback.length} {t.listenme.feedback}
            </div>
          </div>
        )}
      </div>

      {/* Insights Panel */}
      {showInsights && (
        <Card
          title={
            <Space>
              <BulbOutlined />
              <span>{t.listenme.insights}</span>
              {insightsData?.count != null && (
                <Tag color="blue">{insightsData.count} {t.listenme.referenceFeedbackCount}</Tag>
              )}
            </Space>
          }
          extra={
            <Space>
              <Button
                icon={<ReloadOutlined />}
                onClick={() => fetchInsights(taskFilter)}
                loading={insightsLoading}
              >
                {t.listenme.refreshBtn}
              </Button>
              <Button
                icon={<ThunderboltOutlined />}
                onClick={handleGenerateInsights}
                loading={generating}
                type="primary"
              >
                {t.listenme.generateInsights}
              </Button>
            </Space>
          }
          style={{ marginTop: 16 }}
        >
          {insightsLoading ? (
            <div style={{ textAlign: 'center', padding: '40px 0' }}>
              <Spin size="large" tip={`${t.common.loading}...`}>
                <div style={{ padding: 50 }} />
              </Spin>
            </div>
          ) : insightsData?.keyInsights ? (
            <div>
              {/* Main insights text (markdown-style whitespace) */}
              <div
                style={{
                  background: '#fafafa',
                  border: '1px solid #e8e8e8',
                  borderRadius: 8,
                  padding: '20px 24px',
                  marginBottom: 24,
                  fontSize: 14,
                  lineHeight: 1.8,
                  whiteSpace: 'pre-wrap',
                  color: '#333',
                }}
              >
                {insightsData.keyInsights}
              </div>

              {/* Reference list */}
              {Array.isArray(insightsData.reference) && insightsData.reference.length > 0 && (
                <div>
                  <Title level={5} style={{ marginBottom: 12 }}>{t.listenme.referenceSource}</Title>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                    {insightsData.reference.map((ref: any, i: number) => (
                      <div
                        key={ref.feedbackElementId || i}
                        style={{
                          background: '#fff',
                          border: '1px solid #e8e8e8',
                          borderLeft: '3px solid #1677ff',
                          borderRadius: 6,
                          padding: '10px 16px',
                        }}
                      >
                        <p style={{ margin: 0, fontSize: 13, color: '#333' }}>
                          {ref.feedbackOfText}
                        </p>
                        {Array.isArray(ref.labels) && ref.labels.length > 0 && (
                          <div style={{ marginTop: 6 }}>
                            {ref.labels.map((label: string) => (
                              <Tag key={label} color="geekblue" style={{ fontSize: 11 }}>{label}</Tag>
                            ))}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ) : (
            <Empty description={t.listenme.noInsights} />
          )}
        </Card>
      )}

      {/* Detail Drawer */}
      <Drawer
        title={
          <Space>
            <CommentOutlined />
            <span>{`${t.listenme.feedback} ${t.common.details}`}</span>
          </Space>
        }
        placement="right"
        open={drawerVisible}
        onClose={() => setDrawerVisible(false)}
        width={560}
      >
        {detailLoading ? (
          <div style={{ textAlign: 'center', padding: 40 }}>
            <Spin size="large" />
          </div>
        ) : detailItem ? (
          <div>
            {/* Summary */}
            <div style={{ marginBottom: 24 }}>
              <Title level={5} style={{ marginBottom: 8 }}>
                {t.listenme.summaryLabel}
              </Title>
              <Paragraph
                style={{
                  background: '#f5f5f5',
                  padding: 16,
                  borderRadius: 8,
                  fontSize: 14,
                  lineHeight: 1.6,
                  whiteSpace: 'pre-wrap',
                  wordBreak: 'break-word',
                  fontStyle: 'italic',
                }}
              >
                {safeRenderText(detailItem.summary || detailItem.rawData?.summary) || '-'}
              </Paragraph>
            </div>

            {/* Full Feedback Text */}
            <div style={{ marginBottom: 24 }}>
              <Title level={5} style={{ marginBottom: 8 }}>
                {t.listenme.feedbackContent}
              </Title>
              <Paragraph
                style={{
                  background: '#f5f5f5',
                  padding: 16,
                  borderRadius: 8,
                  fontSize: 14,
                  lineHeight: 1.6,
                  whiteSpace: 'pre-wrap',
                  wordBreak: 'break-word',
                }}
              >
                {safeRenderText(detailItem.content || detailItem.text || detailItem.feedback || detailItem.message) || '-'}
              </Paragraph>
            </div>

            {/* Feedback Score Summary */}
            {(detailItem.feedbackScoreSummary || detailItem.rawData?.feedbackScoreSummary) && (
              <div style={{ marginBottom: 24 }}>
                <Title level={5} style={{ marginBottom: 8 }}>
                  {t.listenme.scoreSummary}
                </Title>
                <Paragraph
                  style={{
                    background: '#f5f5f5',
                    padding: 16,
                    borderRadius: 8,
                    fontSize: 14,
                    lineHeight: 1.6,
                    whiteSpace: 'pre-wrap',
                    wordBreak: 'break-word',
                  }}
                >
                  {safeRenderText(detailItem.feedbackScoreSummary || detailItem.rawData?.feedbackScoreSummary)}
                </Paragraph>
              </div>
            )}

            {/* Metadata */}
            <Descriptions
              column={1}
              bordered
              size="small"
              labelStyle={{ width: 140, fontWeight: 500 }}
            >
              <Descriptions.Item label={t.listenme.durationLabel}>
                {(() => {
                  const ms = detailItem.durationSeconds || detailItem.rawData?.durationSeconds;
                  if (ms == null) return '-';
                  const sec = Math.floor(Number(ms));
                  const m = Math.floor(sec / 60);
                  const s = sec % 60;
                  return m > 0 ? `${m}m ${s}s` : `${s}s`;
                })()}
              </Descriptions.Item>

              <Descriptions.Item label={t.listenme.taskIdLabel}>
                <Text strong>{detailItem.taskId || detailItem.task_id || detailItem.rawData?.taskId || '-'}</Text>
              </Descriptions.Item>

              <Descriptions.Item label={t.listenme.feedbackDate}>
                {(() => {
                  const date = detailItem.createdAt || detailItem.created_at || detailItem.date || detailItem.feedbackDate;
                  return date ? formatDateTime(date, locale) : '-';
                })()}
              </Descriptions.Item>

              {detailItem.respondentId && (
                <Descriptions.Item label={t.listenme.respondentId}>
                  <Text code>{detailItem.respondentId}</Text>
                </Descriptions.Item>
              )}

              {(detailItem.contact || detailItem.rawData?.contact) && (
                <Descriptions.Item label={t.listenme.contactInfo}>
                  <pre style={{ margin: 0, padding: 0, background: 'transparent', whiteSpace: 'pre-wrap', wordBreak: 'break-all', fontFamily: 'inherit', fontSize: 13 }}>{safeRenderText(detailItem.contact || detailItem.rawData?.contact)}</pre>
                </Descriptions.Item>
              )}

              {(detailItem.feedbackScore !== undefined || detailItem.rawData?.feedbackScore !== undefined) && (
                <Descriptions.Item label={t.listenme.feedbackScore}>
                  <Text strong>
                    {detailItem.feedbackScore ?? detailItem.rawData?.feedbackScore ?? '-'}
                  </Text>
                </Descriptions.Item>
              )}
            </Descriptions>

            {/* Topics */}
            {detailItem.topics && (Array.isArray(detailItem.topics) ? detailItem.topics.length > 0 : true) && (
              <div style={{ marginTop: 24 }}>
                <Title level={5} style={{ marginBottom: 8 }}>{t.listenme.topics}</Title>
                <Space wrap>
                  {(Array.isArray(detailItem.topics)
                    ? detailItem.topics
                    : typeof detailItem.topics === 'string'
                    ? detailItem.topics.split(',').map((s: string) => s.trim())
                    : []
                  ).map((topic: string, idx: number) => (
                    <Tag key={idx} color="processing">
                      {topic}
                    </Tag>
                  ))}
                </Space>
              </div>
            )}

            {/* AI Analysis */}
            {detailItem.aiAnalysis && (
              <div style={{ marginTop: 24 }}>
                <Title level={5} style={{ marginBottom: 8 }}>
                  {t.listenme.aiAnalysis}
                </Title>
                <div
                  style={{
                    background: '#f5f5f5',
                    padding: 12,
                    borderRadius: 6,
                    fontSize: 13,
                    maxHeight: 300,
                    overflow: 'auto',
                    whiteSpace: 'pre-wrap',
                    wordBreak: 'break-word',
                  }}
                >
                  {typeof detailItem.aiAnalysis === 'string'
                    ? detailItem.aiAnalysis
                    : JSON.stringify(detailItem.aiAnalysis, null, 2)}
                </div>
              </div>
            )}

            {/* Metadata / Extra fields */}
            {detailItem.metadata && (
              <div style={{ marginTop: 24 }}>
                <Title level={5} style={{ marginBottom: 8 }}>{t.common.metadata}</Title>
                <pre
                  style={{
                    background: '#f5f5f5',
                    padding: 12,
                    borderRadius: 6,
                    fontSize: 12,
                    maxHeight: 200,
                    overflow: 'auto',
                    whiteSpace: 'pre-wrap',
                    wordBreak: 'break-word',
                  }}
                >
                  {JSON.stringify(detailItem.metadata, null, 2)}
                </pre>
              </div>
            )}
          </div>
        ) : (
          <Empty description={t.common.noData} />
        )}
      </Drawer>
    </div>
  );
}
