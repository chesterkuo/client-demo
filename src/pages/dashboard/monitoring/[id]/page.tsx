import { useEffect, useState } from 'react';
import { useNavigate, useParams, Link } from 'react-router-dom';
import {
  Card,
  Button,
  Space,
  Typography,
  Tag,
  Tooltip,
  message,
  Descriptions,
  Timeline,
  Spin,
  Alert,
  Collapse,
  List,
  Progress,
  Divider,
  Badge,
  Drawer,
  Empty,
  Modal,
  Select,
  Pagination,
  Checkbox,
  Switch,
} from 'antd';
import {
  ArrowLeftOutlined,
  PlayCircleOutlined,
  PauseCircleOutlined,
  EditOutlined,
  ReloadOutlined,
  AlertOutlined,
  ClockCircleOutlined,
  CheckCircleOutlined,
  CloseCircleOutlined,
  MailOutlined,
  SlackOutlined,
  DatabaseOutlined,
  RobotOutlined,
  SyncOutlined,
  ExclamationCircleOutlined,
  InfoCircleOutlined,
  BulbOutlined,
  AimOutlined,
  LineChartOutlined,
  FileTextOutlined,
  ApiOutlined,
  PlusOutlined,
  MinusCircleOutlined,
  BookOutlined,
} from '@ant-design/icons';
import { useApp } from '@/contexts/AppContext';
import {
  monitoringApi,
  webhookApi,
  type AiMonitoringConfig,
  type MonitoringExecution,
  type AnomalyDetail,
  type DynamicTimeWindow,
  type TimeWindowOptions,
  type WebhookConfig,
} from '@/lib/api';
import dayjs from 'dayjs';
import relativeTime from 'dayjs/plugin/relativeTime';
import 'dayjs/locale/zh-tw';

dayjs.extend(relativeTime);

const { Title, Text, Paragraph } = Typography;

// Severity styling
const severityColors: Record<string, string> = {
  critical: '#ff4d4f',
  high: '#fa8c16',
  medium: '#faad14',
  low: '#52c41a',
};

const severityEmojis: Record<string, string> = {
  critical: '🔴',
  high: '🟠',
  medium: '🟡',
  low: '🟢',
};

export default function MonitoringDetailPage() {
  const navigate = useNavigate();
  const { id } = useParams<{ id: string }>();
  const { locale, isDark, t } = useApp();

  // Severity labels based on t translations
  const getSeverityLabel = (severity: string): string => {
    const labels: Record<string, string> = {
      critical: t.monitoring.severityCriticalLabel,
      high: t.monitoring.severityHighLabel,
      medium: t.monitoring.severityMediumLabel,
      low: t.monitoring.severityLowLabel,
    };
    return labels[severity] || severity;
  };

  // Time window label helper
  const getTimeWindowLabel = (tw: string): string => {
    const labels: Record<string, string> = {
      none: t.monitoring.autoDetect,
      today: t.monitoring.today,
      yesterday: t.monitoring.yesterday,
      last_3_days: t.monitoring.last3Days,
      last_7_days: t.monitoring.last7Days,
      last_week: t.monitoring.lastWeek,
      this_week: t.monitoring.thisWeek,
      last_30_days: t.monitoring.last30Days,
      last_month: t.monitoring.lastMonth,
      current_month: t.monitoring.currentMonth,
    };
    return labels[tw] || tw;
  };

  const [loading, setLoading] = useState(true);
  const [config, setConfig] = useState<AiMonitoringConfig | null>(null);
  const [executions, setExecutions] = useState<MonitoringExecution[]>([]);
  const [anomalies, setAnomalies] = useState<AnomalyDetail[]>([]);
  const [actionLoading, setActionLoading] = useState(false);
  const [analysisDrawer, setAnalysisDrawer] = useState<{
    visible: boolean;
    execution?: MonitoringExecution;
    analysis?: any;
  }>({ visible: false });

  // Execution History pagination and filter state
  const [execPage, setExecPage] = useState(1);
  const [execDays, setExecDays] = useState(7); // Default: last 7 days
  const [execStatus, setExecStatus] = useState(''); // '' = all
  const [execPagination, setExecPagination] = useState({ total: 0, totalPages: 0 });
  const [execStats, setExecStats] = useState<{ total: number; byStatus: Record<string, number> }>({ total: 0, byStatus: {} });

  // Anomalies pagination and filter state
  const [anomalyPage, setAnomalyPage] = useState(1);
  const [anomalyDays, setAnomalyDays] = useState(7); // Default: last 7 days
  const [anomalySeverity, setAnomalySeverity] = useState(''); // '' = all
  const [anomalyPagination, setAnomalyPagination] = useState({ total: 0, totalPages: 0 });
  const [anomalyStats, setAnomalyStats] = useState<{ total: number; bySeverity: Record<string, number> }>({ total: 0, bySeverity: {} });

  const ITEMS_PER_PAGE = 10;

  // Time window editing state
  const [timeWindowModal, setTimeWindowModal] = useState(false);
  const [selectedTimeWindow, setSelectedTimeWindow] = useState<DynamicTimeWindow>('none');
  const [timeWindowOptions, setTimeWindowOptions] = useState<TimeWindowOptions | null>(null);
  const [updatingTimeWindow, setUpdatingTimeWindow] = useState(false);

  // Pagination state for query data tables (keyed by execution ID)
  const [dataPageState, setDataPageState] = useState<Record<string, number>>({});
  const DATA_PAGE_SIZE = 20;

  // Run-now modal state
  const [runNowModal, setRunNowModal] = useState(false);
  const [sendNotification, setSendNotification] = useState<'always' | 'auto' | 'never'>('always');

  // Notification edit modal state
  const [notificationModal, setNotificationModal] = useState(false);
  const [editEmails, setEditEmails] = useState<string[]>([]);
  const [editSlackChannels, setEditSlackChannels] = useState<string[]>([]);
  const [editChannels, setEditChannels] = useState<string[]>([]);
  const [updatingNotification, setUpdatingNotification] = useState(false);

  // AI Features edit modal state
  const [aiFeatureModal, setAiFeatureModal] = useState(false);
  const [editAiFeatures, setEditAiFeatures] = useState({
    anomalyDetection: true,
    trendPrediction: true,
    rootCauseAnalysis: true,
    actionRecommendation: true,
  });
  const [editUseKnowledgeRca, setEditUseKnowledgeRca] = useState(false);
  const [updatingAiFeatures, setUpdatingAiFeatures] = useState(false);

  // Webhooks state
  const [webhooks, setWebhooks] = useState<WebhookConfig[]>([]);

  // Fetch time window options when modal opens
  useEffect(() => {
    if (timeWindowModal && config?.sqlQuery) {
      fetchTimeWindowOptions();
    }
  }, [timeWindowModal]);

  const fetchTimeWindowOptions = async () => {
    try {
      const response = await monitoringApi.analyzeSql(config?.sqlQuery || '');
      if (response.data?.data?.timeWindowOptions) {
        setTimeWindowOptions(response.data.data.timeWindowOptions);
      }
    } catch (error) {
      console.error('Failed to fetch time window options:', error);
    }
  };

  const handleUpdateTimeWindow = async () => {
    if (!id) return;
    try {
      setUpdatingTimeWindow(true);
      await monitoringApi.update(id, { dynamicTimeWindow: selectedTimeWindow });
      message.success(t.monitoring.timeWindowUpdated);
      setTimeWindowModal(false);
      fetchMonitorDetails();
    } catch (error: any) {
      message.error(error.response?.data?.error || t.monitoring.updateFailed);
    } finally {
      setUpdatingTimeWindow(false);
    }
  };

  // Open notification edit modal
  const openNotificationModal = () => {
    if (config) {
      const channels = parseJson<string[]>(config.notificationChannels, []);
      const recipients = parseJson<any>(config.notificationRecipients, { emails: [], slackChannels: [] });
      setEditChannels(channels);
      setEditEmails(recipients.emails || []);
      setEditSlackChannels(recipients.slackChannels || []);
      setNotificationModal(true);
    }
  };

  // Update notification settings
  const handleUpdateNotification = async () => {
    if (!id) return;
    try {
      setUpdatingNotification(true);
      await monitoringApi.update(id, {
        notifications: {
          channels: editChannels,
          recipients: {
            emails: editEmails,
            slackChannels: editSlackChannels,
          },
          severityThreshold: 'low', // Keep existing or default
        },
      });
      message.success(t.monitoring.notificationUpdated || 'Notification settings updated');
      setNotificationModal(false);
      fetchMonitorDetails();
    } catch (error: any) {
      message.error(error.response?.data?.error || t.monitoring.updateFailed);
    } finally {
      setUpdatingNotification(false);
    }
  };

  // Open AI features edit modal
  const openAiFeatureModal = () => {
    if (config) {
      const features = parseJson<any>(config.aiFeatures, {});
      setEditAiFeatures({
        anomalyDetection: features.anomalyDetection ?? true,
        trendPrediction: features.trendPrediction ?? true,
        rootCauseAnalysis: features.rootCauseAnalysis ?? true,
        actionRecommendation: features.actionRecommendation ?? true,
      });
      setEditUseKnowledgeRca(config.useKnowledgeRca ?? false);
      setAiFeatureModal(true);
    }
  };

  // Update AI features settings
  const handleUpdateAiFeatures = async () => {
    if (!id) return;
    try {
      setUpdatingAiFeatures(true);
      await monitoringApi.update(id, {
        aiFeatures: editAiFeatures,
        useKnowledgeRca: editUseKnowledgeRca,
      });
      message.success(t.monitoring.aiFeatureUpdated || 'AI features updated');
      setAiFeatureModal(false);
      fetchMonitorDetails();
    } catch (error: any) {
      message.error(error.response?.data?.error || t.monitoring.updateFailed);
    } finally {
      setUpdatingAiFeatures(false);
    }
  };

  // Fetch monitor details
  useEffect(() => {
    if (id) {
      fetchMonitorDetails();
    }
  }, [id, execPage, execDays, execStatus, anomalyPage, anomalyDays, anomalySeverity]);

  const fetchMonitorDetails = async () => {
    if (!id) return;
    try {
      setLoading(true);
      // Build query params for pagination and filtering
      const params = new URLSearchParams();
      params.append('execPage', String(execPage));
      params.append('execLimit', String(ITEMS_PER_PAGE));
      params.append('execDays', String(execDays));
      if (execStatus) params.append('execStatus', execStatus);
      params.append('anomalyPage', String(anomalyPage));
      params.append('anomalyLimit', String(ITEMS_PER_PAGE));
      params.append('anomalyDays', String(anomalyDays));
      if (anomalySeverity) params.append('anomalySeverity', anomalySeverity);

      const response = await monitoringApi.getById(id + '?' + params.toString());
      if (response.data?.data) {
        setConfig(response.data.data.config);
        setExecutions(response.data.data.recentExecutions || []);
        setAnomalies(response.data.data.recentAnomalies || []);
        // Set pagination info
        if (response.data.data.executionsPagination) {
          setExecPagination(response.data.data.executionsPagination);
        }
        if (response.data.data.executionsStats) {
          setExecStats(response.data.data.executionsStats);
        }
        if (response.data.data.anomaliesPagination) {
          setAnomalyPagination(response.data.data.anomaliesPagination);
        }
        if (response.data.data.anomaliesStats) {
          setAnomalyStats(response.data.data.anomaliesStats);
        }
      }

      // Fetch webhooks linked to this monitor
      try {
        const webhookResponse = await webhookApi.getAll(id);
        if (webhookResponse.data?.data?.webhooks) {
          setWebhooks(webhookResponse.data.data.webhooks);
        }
      } catch (webhookError) {
        console.error('Failed to fetch webhooks:', webhookError);
        // Don't block the main page load if webhooks fail
      }
    } catch (error: any) {
      console.error('Failed to fetch monitor details:', error);
      message.error(t.monitoring.loadMonitorFailed);
    } finally {
      setLoading(false);
    }
  };

  // Reset to page 1 when filters change
  const handleExecDaysChange = (days: number) => {
    setExecDays(days);
    setExecPage(1);
  };
  const handleExecStatusChange = (status: string) => {
    setExecStatus(status);
    setExecPage(1);
  };
  const handleAnomalyDaysChange = (days: number) => {
    setAnomalyDays(days);
    setAnomalyPage(1);
  };
  const handleAnomalySeverityChange = (severity: string) => {
    setAnomalySeverity(severity);
    setAnomalyPage(1);
  };

  // Toggle monitor status
  const handleToggle = async () => {
    if (!id) return;
    try {
      setActionLoading(true);
      await monitoringApi.toggle(id);
      message.success(
        config?.status === 'active'
          ? t.monitoring.monitorPausedMsg
          : t.monitoring.monitorResumedMsg
      );
      fetchMonitorDetails();
    } catch (error: any) {
      message.error(error.response?.data?.error || t.monitoring.operationFailed);
    } finally {
      setActionLoading(false);
    }
  };

  // Show run-now confirmation modal
  const showRunNowModal = () => {
    setRunNowModal(true);
  };

  // Run monitor now (called from modal)
  const handleRunNow = async () => {
    if (!id) return;
    try {
      setActionLoading(true);
      setRunNowModal(false);
      // Don't pass locale - let server use user's profile locale from database
      await monitoringApi.runNow(id, sendNotification);
      const notifyMsg = sendNotification === 'always'
        ? t.monitoring.notificationWillBeSent
        : sendNotification === 'never'
          ? t.monitoring.noNotificationSent
          : t.monitoring.notifyOnAnomaly;
      message.success(t.monitoring.executionStartedMsg + notifyMsg);
      // Refresh after a short delay to show new execution
      setTimeout(fetchMonitorDetails, 2000);
    } catch (error: any) {
      message.error(error.response?.data?.error || t.monitoring.executionFailed);
    } finally {
      setActionLoading(false);
    }
  };

  // Parse JSON safely
  const parseJson = <T,>(value: string | T | undefined | null, defaultValue: T): T => {
    if (value === undefined || value === null) return defaultValue;
    // If already parsed (array or object), return as-is
    if (typeof value === 'object') return value as T;
    // If string, try to parse
    if (typeof value === 'string') {
      try {
        return JSON.parse(value);
      } catch {
        return defaultValue;
      }
    }
    return defaultValue;
  };

  // Format schedule display
  const formatSchedule = (scheduleType: string, scheduleConfig: string | object): string => {
    // scheduleConfig may be a string (from storage) or object (from API)
    const cfg = typeof scheduleConfig === 'string'
      ? parseJson<any>(scheduleConfig, {})
      : (scheduleConfig || {});
    const hour = cfg.hour?.toString().padStart(2, '0') || '00';
    const minute = cfg.minute?.toString().padStart(2, '0') || '00';
    const time = `${hour}:${minute}`;

    switch (scheduleType) {
      case 'hourly':
        return t.monitoring.everyHourAt.replace('{minute}', minute);
      case 'daily':
        return t.monitoring.dailyAt.replace('{time}', time);
      case 'weekly': {
        const dayNames = t.monitoring.dayNames.split(',');
        const day = dayNames[cfg.dayOfWeek || 1];
        return t.monitoring.weeklyOn.replace('{day}', day).replace('{time}', time);
      }
      default:
        return scheduleType;
    }
  };

  // Open analysis drawer
  const openAnalysisDrawer = (execution: MonitoringExecution) => {
    const analysis = parseJson<any>(execution.aiAnalysis, null);
    setAnalysisDrawer({
      visible: true,
      execution,
      analysis,
    });
  };

  if (loading) {
    return (
      <div style={{ textAlign: 'center', padding: 100 }}>
        <Spin size="large" />
      </div>
    );
  }

  if (!config) {
    return (
      <Empty
        description={t.monitoring.monitorNotFound}
      />
    );
  }

  const aiFeatures = parseJson<any>(config.aiFeatures, {});
  const notificationChannels = parseJson<string[]>(config.notificationChannels, []);
  const notificationRecipients = parseJson<any>(config.notificationRecipients, { emails: [], slackChannels: [] });

  return (
    <Space direction="vertical" size="large" style={{ width: '100%' }}>
      {/* Back Button */}
      <Link to="/dashboard/monitoring">
        <Button icon={<ArrowLeftOutlined />}>
          {t.monitoring.backToMonitors}
        </Button>
      </Link>

      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <div>
          <Space align="center" size="middle">
            <Title level={2} style={{ margin: 0 }}>{config.name}</Title>
            {config.status === 'active' ? (
              <Badge status="success" text={t.monitoring.activeStatus} />
            ) : (
              <Badge status="warning" text={t.monitoring.pausedStatus} />
            )}
          </Space>
          <Paragraph type="secondary" style={{ marginTop: 8, marginBottom: 0 }}>
            {config.originalQuestion}
          </Paragraph>
        </div>
        <Space>
          <Button
            icon={<PlayCircleOutlined />}
            onClick={showRunNowModal}
            loading={actionLoading}
          >
            {t.monitoring.runNow}
          </Button>
          <Button
            icon={config.status === 'active' ? <PauseCircleOutlined /> : <SyncOutlined />}
            onClick={handleToggle}
            loading={actionLoading}
          >
            {config.status === 'active'
              ? t.monitoring.pause
              : t.monitoring.resume}
          </Button>
          <Button icon={<ReloadOutlined />} onClick={fetchMonitorDetails}>
            {t.monitoring.refreshLabel}
          </Button>
        </Space>
      </div>

      {/* Configuration Card */}
      <Card
        title={
          <Space>
            <InfoCircleOutlined />
            {t.monitoring.configurationTitle}
          </Space>
        }
      >
        <Descriptions column={{ xs: 1, sm: 2, md: 3 }} bordered size="small">
          <Descriptions.Item label={t.monitoring.scheduleLabel}>
            <Space>
              <ClockCircleOutlined />
              {formatSchedule(config.scheduleType, config.scheduleConfig)}
            </Space>
          </Descriptions.Item>
          <Descriptions.Item label={t.monitoring.alertThreshold}>
            <Tag color={severityColors[config.alertSeverityThreshold]}>
              {severityEmojis[config.alertSeverityThreshold]}{' '}
              {getSeverityLabel(config.alertSeverityThreshold)}
            </Tag>
          </Descriptions.Item>
          <Descriptions.Item label={t.monitoring.workflowLabel}>
            {config.workflow?.name || '-'}
          </Descriptions.Item>
          <Descriptions.Item label={t.monitoring.databaseLabel}>
            <Space>
              <DatabaseOutlined />
              {config.databaseConnection?.name || '-'}
            </Space>
          </Descriptions.Item>
          <Descriptions.Item label={t.monitoring.llmLabel}>
            <Space>
              <RobotOutlined />
              {config.useDefaultLlm
                ? t.monitoring.systemDefault
                : config.llmConfig?.name || '-'}
            </Space>
          </Descriptions.Item>
          <Descriptions.Item label={t.monitoring.createdLabel}>
            {dayjs(config.createdAt).format('YYYY-MM-DD HH:mm')}
          </Descriptions.Item>
          <Descriptions.Item label={t.monitoring.timeWindowLabel}>
            <Space>
              <ClockCircleOutlined />
              <Tag color={config.dynamicTimeWindow && config.dynamicTimeWindow !== 'none' ? 'blue' : 'default'}>
                {getTimeWindowLabel(config.dynamicTimeWindow || 'none')}
              </Tag>
              <Button
                type="link"
                size="small"
                icon={<EditOutlined />}
                onClick={() => {
                  setSelectedTimeWindow(config.dynamicTimeWindow as DynamicTimeWindow || 'none');
                  setTimeWindowModal(true);
                }}
              >
                {t.monitoring.editLabel}
              </Button>
            </Space>
          </Descriptions.Item>
        </Descriptions>

        <Divider />

        {/* AI Features */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <Title level={5} style={{ marginTop: 0, marginBottom: 0 }}>
            {t.monitoring.aiFeaturesTitle}
          </Title>
          <Button
            type="link"
            size="small"
            icon={<EditOutlined />}
            onClick={openAiFeatureModal}
          >
            {t.monitoring.editLabel}
          </Button>
        </div>
        <Space wrap style={{ marginTop: 8 }}>
          <Tag color={aiFeatures.anomalyDetection ? 'blue' : 'default'} icon={<AlertOutlined />}>
            {t.monitoring.anomalyDetection}
            {aiFeatures.anomalyDetection ? ' ✓' : ''}
          </Tag>
          <Tag color={aiFeatures.trendPrediction ? 'blue' : 'default'} icon={<LineChartOutlined />}>
            {t.monitoring.trendPrediction}
            {aiFeatures.trendPrediction ? ' ✓' : ''}
          </Tag>
          <Tag color={aiFeatures.rootCauseAnalysis ? 'blue' : 'default'} icon={<AimOutlined />}>
            {t.monitoring.rootCauseAnalysis}
            {aiFeatures.rootCauseAnalysis ? ' ✓' : ''}
          </Tag>
          <Tag color={aiFeatures.actionRecommendation ? 'blue' : 'default'} icon={<BulbOutlined />}>
            {t.monitoring.actionRecommendation}
            {aiFeatures.actionRecommendation ? ' ✓' : ''}
          </Tag>
          {aiFeatures.rootCauseAnalysis && (
            <Tag color={config?.useKnowledgeRca ? 'green' : 'default'} icon={<BookOutlined />}>
              {t.customer360?.useKnowledgeRca || 'Knowledge Base RCA'}
              {config?.useKnowledgeRca ? ' ✓' : ''}
            </Tag>
          )}
        </Space>

        <Divider />

        {/* Notification Channels */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <Title level={5} style={{ marginTop: 0, marginBottom: 0 }}>
            {t.monitoring.notificationsTitle}
          </Title>
          <Button
            type="link"
            size="small"
            icon={<EditOutlined />}
            onClick={openNotificationModal}
          >
            {t.monitoring.editLabel}
          </Button>
        </div>
        <Space wrap style={{ marginTop: 8 }}>
          {notificationChannels.includes('email') && (
            <Tag icon={<MailOutlined />} color="green">
              Email: {notificationRecipients.emails?.join(', ') || '-'}
            </Tag>
          )}
          {notificationChannels.includes('slack') && (
            <Tag icon={<SlackOutlined />} color="purple">
              Slack: {notificationRecipients.slackChannels?.join(', ') || '-'}
            </Tag>
          )}
          {notificationChannels.length === 0 && (
            <Text type="secondary">{t.monitoring.noNotificationsConfigured}</Text>
          )}
        </Space>
      </Card>

      {/* Webhooks Section */}
      <Card
        title={
          <Space>
            <ApiOutlined />
            {t.monitoring.webhooksSection || 'Webhooks'}
            <Badge count={webhooks.length} showZero style={{ backgroundColor: webhooks.length > 0 ? '#1890ff' : '#d9d9d9' }} />
          </Space>
        }
        extra={
          <Link to={`/dashboard/webhooks?monitorId=${id}`}>
            <Button type="primary" size="small" icon={<PlusOutlined />}>
              {t.monitoring.addWebhook || 'Add Webhook'}
            </Button>
          </Link>
        }
      >
        {webhooks.length === 0 ? (
          <Empty
            image={Empty.PRESENTED_IMAGE_SIMPLE}
            description={t.monitoring.noWebhooksLinked || 'No webhooks linked to this monitor'}
          >
            <Link to={`/dashboard/webhooks?monitorId=${id}`}>
              <Button type="primary" icon={<PlusOutlined />}>
                {t.monitoring.addWebhook || 'Add Webhook'}
              </Button>
            </Link>
          </Empty>
        ) : (
          <List
            dataSource={webhooks}
            renderItem={(webhook) => {
              const methodColors: Record<string, string> = {
                POST: 'green',
                GET: 'blue',
                PUT: 'orange',
                PATCH: 'cyan',
                DELETE: 'red',
              };
              const deliveryCount = webhook.deliveryLogsCount || 0;

              return (
                <List.Item
                  key={webhook.id}
                  actions={[
                    <Link to={`/dashboard/webhooks?id=${webhook.id}`} key="view">
                      <Button type="link" size="small">
                        {t.monitoring.viewDetails}
                      </Button>
                    </Link>,
                  ]}
                >
                  <List.Item.Meta
                    title={
                      <Space>
                        <Text strong>{webhook.name}</Text>
                        <Tag color={methodColors[webhook.method] || 'default'}>{webhook.method}</Tag>
                        {webhook.isActive ? (
                          <Badge status="success" text={t.common.active} />
                        ) : (
                          <Badge status="default" text={t.common.disabled} />
                        )}
                      </Space>
                    }
                    description={
                      <Space direction="vertical" size={4} style={{ width: '100%' }}>
                        <Tooltip title={webhook.url}>
                          <Text type="secondary" style={{ fontSize: 12 }} ellipsis>
                            {webhook.url.length > 60 ? webhook.url.substring(0, 60) + '...' : webhook.url}
                          </Text>
                        </Tooltip>
                        <Space size={16}>
                          <Text type="secondary" style={{ fontSize: 12 }}>
                            {deliveryCount} {t.monitoring.deliveries || 'deliveries'}
                          </Text>
                          {webhook.triggerOnSeverity && (
                            <Tag style={{ fontSize: 10 }}>
                              {'>='} {webhook.triggerOnSeverity.toUpperCase()}
                            </Tag>
                          )}
                        </Space>
                      </Space>
                    }
                  />
                </List.Item>
              );
            }}
          />
        )}
      </Card>

      {/* Execution History */}
      <Card
        title={
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
            <Space>
              <ClockCircleOutlined />
              {t.monitoring.executionHistory}
              <Tag>{execPagination.total} {t.monitoring.totalLabel || 'total'}</Tag>
            </Space>
            <Space size={8} wrap>
              <Select
                size="small"
                value={execDays}
                onChange={handleExecDaysChange}
                style={{ width: 120 }}
                options={[
                  { value: 7, label: t.monitoring.last7Days || 'Last 7 days' },
                  { value: 30, label: t.monitoring.last30Days || 'Last 30 days' },
                  { value: 90, label: t.monitoring.last90Days || 'Last 90 days' },
                  { value: 0, label: t.monitoring.allTime || 'All time' },
                ]}
              />
              <Select
                size="small"
                value={execStatus}
                onChange={handleExecStatusChange}
                style={{ width: 100 }}
                options={[
                  { value: '', label: t.monitoring.allStatus || 'All status' },
                  { value: 'success', label: t.monitoring.successLabel || 'Success' },
                  { value: 'failed', label: t.monitoring.failedLabel || 'Failed' },
                ]}
              />
            </Space>
          </div>
        }
        extra={
          <Space size={4}>
            {execStats.byStatus?.success && (
              <Tag color="green" icon={<CheckCircleOutlined />}>{execStats.byStatus.success}</Tag>
            )}
            {execStats.byStatus?.failed && (
              <Tag color="red" icon={<CloseCircleOutlined />}>{execStats.byStatus.failed}</Tag>
            )}
          </Space>
        }
      >
        {executions.length === 0 ? (
          <Empty description={t.monitoring.noExecutionsYet} />
        ) : (
          <>
          <Timeline
            items={executions.map((execution) => {
              const analysis = parseJson<any>(execution.aiAnalysis, null);
              const hasAnomalies = analysis?.anomalies_detected;
              const severity = analysis?.overall_severity;

              return {
                color: execution.status === 'failed'
                  ? 'red'
                  : hasAnomalies
                    ? severityColors[severity] || 'orange'
                    : 'green',
                dot: execution.status === 'running' ? <SyncOutlined spin /> : undefined,
                children: (
                  <div>
                    <Space>
                      <Text strong>
                        {dayjs(execution.executedAt).format('YYYY-MM-DD HH:mm:ss')}
                      </Text>
                      {execution.status === 'success' ? (
                        hasAnomalies ? (
                          <Tag color={severityColors[severity]} icon={<AlertOutlined />}>
                            {severityEmojis[severity]} {t.monitoring.anomaliesDetectedLabel}
                          </Tag>
                        ) : (
                          <Tag color="green" icon={<CheckCircleOutlined />}>
                            {t.monitoring.normalLabel}
                          </Tag>
                        )
                      ) : execution.status === 'failed' ? (
                        <Tag color="red" icon={<CloseCircleOutlined />}>
                          {t.monitoring.failedLabel}
                        </Tag>
                      ) : (
                        <Tag color="blue" icon={<SyncOutlined spin />}>
                          {t.monitoring.runningLabel}
                        </Tag>
                      )}
                    </Space>
                    <div style={{ marginTop: 4 }}>
                      <Text type="secondary" style={{ fontSize: 12 }}>
                        {execution.rowCount} {t.monitoring.rowsLabel} •{' '}
                        {execution.executionTimeMs}ms
                      </Text>
                      {execution.status === 'success' && analysis && (
                        <Button
                          type="link"
                          size="small"
                          onClick={() => openAnalysisDrawer(execution)}
                        >
                          {t.monitoring.viewAnalysis}
                        </Button>
                      )}
                      {execution.status === 'failed' && execution.errorMessage && (
                        <Text type="danger" style={{ display: 'block', fontSize: 12 }}>
                          {execution.errorMessage}
                        </Text>
                      )}
                    </div>
                    {/* Collapsible SQL and Data sections */}
                    {execution.status === 'success' && (execution.executedSql || execution.queryData) && (
                      <Collapse
                        size="small"
                        style={{ marginTop: 12, backgroundColor: isDark ? 'rgba(0,0,0,0.1)' : '#fafafa' }}
                        items={[
                          ...(execution.executedSql ? [{
                            key: 'sql',
                            label: (
                              <Space>
                                <DatabaseOutlined />
                                <span>{t.monitoring.executedSqlLabel}</span>
                              </Space>
                            ),
                            children: (
                              <pre style={{
                                margin: 0,
                                padding: 12,
                                backgroundColor: isDark ? 'rgba(0,0,0,0.2)' : '#f5f5f5',
                                borderRadius: 4,
                                overflow: 'auto',
                                fontSize: 12,
                                maxHeight: 200,
                              }}>
                                {execution.executedSql}
                              </pre>
                            ),
                          }] : []),
                          ...(execution.queryData && execution.queryData.length > 0 ? [{
                            key: 'data',
                            label: (
                              <Space>
                                <FileTextOutlined />
                                <span>
                                  {t.monitoring.queryDataLabel.replace('{count}', String(execution.queryData.length))}
                                </span>
                              </Space>
                            ),
                            children: (() => {
                              const currentPage = dataPageState[execution.id] || 1;
                              const startIdx = (currentPage - 1) * DATA_PAGE_SIZE;
                              const endIdx = startIdx + DATA_PAGE_SIZE;
                              const pageData = execution.queryData.slice(startIdx, endIdx);
                              const totalPages = Math.ceil(execution.queryData.length / DATA_PAGE_SIZE);

                              return (
                                <div>
                                  <div style={{ maxHeight: 350, overflow: 'auto' }}>
                                    <table style={{
                                      width: '100%',
                                      borderCollapse: 'collapse',
                                      fontSize: 12,
                                    }}>
                                      <thead>
                                        <tr style={{ backgroundColor: isDark ? 'rgba(255,255,255,0.1)' : '#f0f0f0' }}>
                                          <th style={{
                                            padding: '8px 12px',
                                            textAlign: 'center',
                                            borderBottom: `1px solid ${isDark ? '#444' : '#ddd'}`,
                                            fontWeight: 600,
                                            width: 50,
                                          }}>
                                            #
                                          </th>
                                          {Object.keys(execution.queryData[0] || {}).map((key) => (
                                            <th key={key} style={{
                                              padding: '8px 12px',
                                              textAlign: 'left',
                                              borderBottom: `1px solid ${isDark ? '#444' : '#ddd'}`,
                                              fontWeight: 600,
                                            }}>
                                              {key}
                                            </th>
                                          ))}
                                        </tr>
                                      </thead>
                                      <tbody>
                                        {pageData.map((row, idx) => (
                                          <tr key={idx} style={{
                                            backgroundColor: idx % 2 === 0
                                              ? 'transparent'
                                              : isDark ? 'rgba(255,255,255,0.02)' : 'rgba(0,0,0,0.02)',
                                          }}>
                                            <td style={{
                                              padding: '6px 12px',
                                              borderBottom: `1px solid ${isDark ? '#333' : '#eee'}`,
                                              textAlign: 'center',
                                              color: isDark ? '#888' : '#999',
                                            }}>
                                              {startIdx + idx + 1}
                                            </td>
                                            {Object.values(row).map((val, vIdx) => (
                                              <td key={vIdx} style={{
                                                padding: '6px 12px',
                                                borderBottom: `1px solid ${isDark ? '#333' : '#eee'}`,
                                              }}>
                                                {val === null ? <Text type="secondary">null</Text> : String(val)}
                                              </td>
                                            ))}
                                          </tr>
                                        ))}
                                      </tbody>
                                    </table>
                                  </div>
                                  {execution.queryData.length > DATA_PAGE_SIZE && (
                                    <div style={{
                                      display: 'flex',
                                      justifyContent: 'space-between',
                                      alignItems: 'center',
                                      padding: '12px 8px',
                                      borderTop: `1px solid ${isDark ? '#333' : '#eee'}`,
                                    }}>
                                      <Text type="secondary" style={{ fontSize: 12 }}>
                                        {t.monitoring.showingRowsRange
                                          .replace('{start}', String(startIdx + 1))
                                          .replace('{end}', String(Math.min(endIdx, execution.queryData.length)))
                                          .replace('{total}', String(execution.queryData.length))}
                                      </Text>
                                      <Pagination
                                        size="small"
                                        current={currentPage}
                                        pageSize={DATA_PAGE_SIZE}
                                        total={execution.queryData.length}
                                        showSizeChanger={false}
                                        onChange={(page) => {
                                          setDataPageState(prev => ({
                                            ...prev,
                                            [execution.id]: page,
                                          }));
                                        }}
                                      />
                                    </div>
                                  )}
                                </div>
                              );
                            })(),
                          }] : []),
                        ]}
                      />
                    )}
                  </div>
                ),
              };
            })}
          />
          {execPagination.totalPages > 1 && (
            <div style={{ display: 'flex', justifyContent: 'center', marginTop: 16 }}>
              <Pagination
                current={execPage}
                pageSize={ITEMS_PER_PAGE}
                total={execPagination.total}
                showSizeChanger={false}
                showQuickJumper={execPagination.totalPages > 5}
                onChange={setExecPage}
                showTotal={(total, range) => `${range[0]}-${range[1]} / ${total}`}
              />
            </div>
          )}
          </>
        )}
      </Card>

      {/* Recent Anomalies with Full AI Analysis */}
      <Card
        title={
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
            <Space>
              <AlertOutlined style={{ color: '#ff4d4f' }} />
              {t.monitoring.recentAnomaliesTitle}
              <Tag>{anomalyPagination.total} {t.monitoring.totalLabel || 'total'}</Tag>
            </Space>
            <Space size={8} wrap>
              <Select
                size="small"
                value={anomalyDays}
                onChange={handleAnomalyDaysChange}
                style={{ width: 120 }}
                options={[
                  { value: 7, label: t.monitoring.last7Days || 'Last 7 days' },
                  { value: 30, label: t.monitoring.last30Days || 'Last 30 days' },
                  { value: 90, label: t.monitoring.last90Days || 'Last 90 days' },
                  { value: 0, label: t.monitoring.allTime || 'All time' },
                ]}
              />
              <Select
                size="small"
                value={anomalySeverity}
                onChange={handleAnomalySeverityChange}
                style={{ width: 100 }}
                options={[
                  { value: '', label: t.monitoring.allSeverity || 'All severity' },
                  { value: 'critical', label: t.monitoring.severityCriticalLabel },
                  { value: 'high', label: t.monitoring.severityHighLabel },
                  { value: 'medium', label: t.monitoring.severityMediumLabel },
                  { value: 'low', label: t.monitoring.severityLowLabel },
                ]}
              />
            </Space>
          </div>
        }
        extra={
          <Space size={4}>
            {anomalyStats.bySeverity?.critical && (
              <Tag color="#ff4d4f">🔴 {anomalyStats.bySeverity.critical}</Tag>
            )}
            {anomalyStats.bySeverity?.high && (
              <Tag color="#fa8c16">🟠 {anomalyStats.bySeverity.high}</Tag>
            )}
            {anomalyStats.bySeverity?.medium && (
              <Tag color="#faad14">🟡 {anomalyStats.bySeverity.medium}</Tag>
            )}
            {anomalyStats.bySeverity?.low && (
              <Tag color="#52c41a">🟢 {anomalyStats.bySeverity.low}</Tag>
            )}
          </Space>
        }
      >
        {anomalies.length === 0 ? (
          <Empty description={t.monitoring.noAnomaliesYet || 'No anomalies detected'} />
        ) : (
          <>
          <Collapse
            accordion
            style={{ backgroundColor: 'transparent', border: 'none' }}
            items={anomalies.map((anomaly, index) => {
              const analysis = anomaly.execution?.aiAnalysis;
              return {
                key: anomaly.id,
                label: (
                  <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                    <div
                      style={{
                        width: 36,
                        height: 36,
                        borderRadius: 8,
                        backgroundColor: `${severityColors[anomaly.severity]}20`,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontSize: 18,
                      }}
                    >
                      {severityEmojis[anomaly.severity]}
                    </div>
                    <div style={{ flex: 1 }}>
                      <Space>
                        <Text strong>{anomaly.metricName}</Text>
                        <Tag color={severityColors[anomaly.severity]}>
                          {getSeverityLabel(anomaly.severity)}
                        </Tag>
                      </Space>
                      <div>
                        <Text type="secondary" style={{ fontSize: 12 }}>
                          {t.monitoring.currentLabel}: {anomaly.currentValue?.toLocaleString() || '-'}
                          {' | '}
                          {t.monitoring.expectedLabel}: {
                            anomaly.expectedRange
                              ? `${anomaly.expectedRange[0]?.toLocaleString()} - ${anomaly.expectedRange[1]?.toLocaleString()}`
                              : anomaly.expectedValue?.toLocaleString() || '-'
                          }
                          {' • '}
                          {dayjs(anomaly.createdAt).format('YYYY-MM-DD HH:mm:ss')}
                        </Text>
                      </div>
                    </div>
                  </div>
                ),
                children: analysis ? (
                  <Space direction="vertical" size="middle" style={{ width: '100%' }}>
                    {/* Anomaly Description */}
                    {anomaly.description && (
                      <Alert
                        type="warning"
                        showIcon
                        icon={<ExclamationCircleOutlined />}
                        message={anomaly.description}
                      />
                    )}

                    {/* Detailed Anomalies from AI Analysis */}
                    {analysis.anomalies?.length > 0 && (
                      <div>
                        <Title level={5} style={{ margin: '0 0 12px 0' }}>
                          <AlertOutlined style={{ marginRight: 8 }} />
                          {t.monitoring.anomalyDetectionTitle}
                        </Title>
                        {analysis.anomalies.map((a: any, idx: number) => (
                          <div
                            key={idx}
                            style={{
                              padding: 12,
                              marginBottom: 8,
                              backgroundColor: `${severityColors[a.severity]}10`,
                              borderLeft: `4px solid ${severityColors[a.severity]}`,
                              borderRadius: 4,
                            }}
                          >
                            <Space>
                              <Text strong>{a.metric}</Text>
                              <Tag color={severityColors[a.severity]}>
                                {severityEmojis[a.severity]} {getSeverityLabel(a.severity)}
                              </Tag>
                            </Space>
                            <div style={{ marginTop: 4 }}>
                              <Text type="secondary">
                                {t.monitoring.currentLabel}: {a.current_value?.toLocaleString()}
                                {a.expected_range && (
                                  <> | {t.monitoring.expectedLabel}: {a.expected_range.join(' - ')}</>
                                )}
                              </Text>
                            </div>
                            {a.description && (
                              <Paragraph style={{ marginTop: 8, marginBottom: 0 }}>
                                {a.description}
                              </Paragraph>
                            )}
                          </div>
                        ))}
                      </div>
                    )}

                    {/* Trend Prediction */}
                    {analysis.trend_prediction && (
                      <div>
                        <Title level={5} style={{ margin: '0 0 12px 0' }}>
                          <LineChartOutlined style={{ marginRight: 8 }} />
                          {t.monitoring.trendPredictionTitle}
                        </Title>
                        <div style={{
                          padding: 16,
                          backgroundColor: isDark ? 'rgba(255,255,255,0.04)' : '#f5f5f5',
                          borderRadius: 8,
                        }}>
                          <Space direction="vertical" style={{ width: '100%' }}>
                            <Text>
                              <strong>{t.monitoring.directionLabel}:</strong>{' '}
                              <Tag color={
                                analysis.trend_prediction.direction === 'up' ? 'green' :
                                analysis.trend_prediction.direction === 'down' ? 'red' : 'default'
                              }>
                                {analysis.trend_prediction.direction === 'up' ? '📈 Up' :
                                 analysis.trend_prediction.direction === 'down' ? '📉 Down' : '➡️ Stable'}
                              </Tag>
                            </Text>
                            <Text>
                              <strong>{t.monitoring.forecast7DaysLabel}:</strong>{' '}
                              {analysis.trend_prediction.forecast_7days}
                            </Text>
                            {analysis.trend_prediction.risks?.length > 0 && (
                              <div>
                                <Text strong>{t.monitoring.risksLabel}:</Text>
                                <ul style={{ margin: '4px 0 0 0', paddingLeft: 20 }}>
                                  {analysis.trend_prediction.risks.map((risk: string, i: number) => (
                                    <li key={i}><Text type="secondary">{risk}</Text></li>
                                  ))}
                                </ul>
                              </div>
                            )}
                          </Space>
                        </div>
                      </div>
                    )}

                    {/* Root Cause Analysis */}
                    {analysis.root_causes?.length > 0 && (
                      <div>
                        <Title level={5} style={{ margin: '0 0 12px 0' }}>
                          <AimOutlined style={{ marginRight: 8 }} />
                          {t.monitoring.rootCauseAnalysisTitle}
                        </Title>
                        {analysis.root_causes.map((cause: any, idx: number) => (
                          <div key={idx} style={{ marginBottom: 16 }}>
                            <Space style={{ width: '100%', justifyContent: 'space-between' }}>
                              <Text strong>#{idx + 1} {cause.cause}</Text>
                              <Tag color="blue">{cause.probability}%</Tag>
                            </Space>
                            <Progress
                              percent={cause.probability}
                              size="small"
                              strokeColor="#1890ff"
                              showInfo={false}
                            />
                            {cause.evidence?.length > 0 && (
                              <ul style={{ margin: '4px 0 0 0', paddingLeft: 20 }}>
                                {cause.evidence.map((e: string, i: number) => (
                                  <li key={i}><Text type="secondary" style={{ fontSize: 12 }}>{e}</Text></li>
                                ))}
                              </ul>
                            )}
                            {cause.source_documents?.length > 0 && (
                              <div style={{ marginTop: 8 }}>
                                <Text type="secondary" style={{ fontSize: 12 }}>
                                  📚 {t.monitoring.sourceDocuments || 'Source Documents'}:
                                </Text>
                                <ul style={{ margin: '4px 0 0 0', paddingLeft: 20 }}>
                                  {cause.source_documents.map((doc: any, i: number) => {
                                    // Handle both string and object formats
                                    const docTitle = typeof doc === 'string' ? doc : (doc.title || doc.filename || 'Unknown');
                                    const hasRelevance = typeof doc === 'object' && doc.relevance_score != null && !isNaN(doc.relevance_score);
                                    return (
                                      <li key={i}>
                                        <Text type="secondary" style={{ fontSize: 12 }}>
                                          {docTitle}{hasRelevance ? ` (${(doc.relevance_score * 100).toFixed(0)}%)` : ''}
                                        </Text>
                                      </li>
                                    );
                                  })}
                                </ul>
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    )}

                    {/* Recommended Actions */}
                    {analysis.recommended_actions?.length > 0 && (
                      <div>
                        <Title level={5} style={{ margin: '0 0 12px 0' }}>
                          <BulbOutlined style={{ marginRight: 8 }} />
                          {t.monitoring.recommendedActionsTitle}
                        </Title>
                        {analysis.recommended_actions.map((action: any, idx: number) => {
                          const priorityColors: Record<string, string> = {
                            high: '#ff4d4f',
                            medium: '#fa8c16',
                            low: '#52c41a',
                          };
                          return (
                            <div
                              key={idx}
                              style={{
                                padding: 12,
                                marginBottom: 8,
                                backgroundColor: `${priorityColors[action.priority] || '#1890ff'}10`,
                                borderLeft: `4px solid ${priorityColors[action.priority] || '#1890ff'}`,
                                borderRadius: 4,
                              }}
                            >
                              <Space>
                                <Tag color={priorityColors[action.priority] || 'blue'}>
                                  {action.priority?.toUpperCase() || 'N/A'}
                                </Tag>
                                <Text>{action.action}</Text>
                              </Space>
                              {action.estimated_impact && (
                                <div style={{ marginTop: 4 }}>
                                  <Text type="secondary" style={{ fontSize: 12 }}>
                                    {t.monitoring.expectedImpactLabel}: {action.estimated_impact}
                                  </Text>
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}

                    {/* Data Summary if available */}
                    {analysis.data_summary && (
                      <div>
                        <Title level={5} style={{ margin: '0 0 12px 0' }}>
                          <FileTextOutlined style={{ marginRight: 8 }} />
                          {t.monitoring.dataSummary || 'Data Summary'}
                        </Title>
                        <Paragraph style={{
                          padding: 12,
                          backgroundColor: isDark ? 'rgba(255,255,255,0.04)' : '#f5f5f5',
                          borderRadius: 8,
                          margin: 0,
                          whiteSpace: 'pre-wrap',
                        }}>
                          {analysis.data_summary}
                        </Paragraph>
                      </div>
                    )}
                  </Space>
                ) : (
                  <Empty
                    image={Empty.PRESENTED_IMAGE_SIMPLE}
                    description={t.monitoring.noAnalysisAvailable || 'No detailed analysis available'}
                  />
                ),
              };
            })}
          />
          {anomalyPagination.totalPages > 1 && (
            <div style={{ display: 'flex', justifyContent: 'center', marginTop: 16 }}>
              <Pagination
                current={anomalyPage}
                pageSize={ITEMS_PER_PAGE}
                total={anomalyPagination.total}
                showSizeChanger={false}
                showQuickJumper={anomalyPagination.totalPages > 5}
                onChange={setAnomalyPage}
                showTotal={(total, range) => `${range[0]}-${range[1]} / ${total}`}
              />
            </div>
          )}
          </>
        )}
      </Card>

      {/* SQL Query */}
      <Card
        title={
          <Space>
            <DatabaseOutlined />
            {t.monitoring.sqlQueryTitle}
          </Space>
        }
      >
        <div style={{ marginBottom: 12 }}>
          <Text type="secondary">
            {t.monitoring.storedSqlTemplate}
          </Text>
        </div>
        <pre
          style={{
            padding: 16,
            backgroundColor: isDark ? 'rgba(0,0,0,0.2)' : '#f5f5f5',
            borderRadius: 8,
            overflow: 'auto',
            margin: 0,
          }}
        >
          {config.sqlQuery}
        </pre>
        {config.dynamicTimeWindow && config.dynamicTimeWindow !== 'none' && (
          <Alert
            type="info"
            showIcon
            style={{ marginTop: 16 }}
            message={
              <Space direction="vertical" size="small" style={{ width: '100%' }}>
                <Text strong>
                  {t.monitoring.timeWindowLabel}: {getTimeWindowLabel(config.dynamicTimeWindow)}
                </Text>
                <Text type="secondary" style={{ fontSize: 12 }}>
                  {t.monitoring.timeWindowInfoMessage}
                </Text>
              </Space>
            }
          />
        )}
      </Card>

      {/* Analysis Drawer */}
      <Drawer
        title={
          <Space>
            <RobotOutlined />
            {t.monitoring.aiAnalysisReportTitle}
          </Space>
        }
        placement="right"
        width={600}
        open={analysisDrawer.visible}
        onClose={() => setAnalysisDrawer({ visible: false })}
      >
        {analysisDrawer.analysis && (
          <Space direction="vertical" size="large" style={{ width: '100%' }}>
            {/* Overall Status */}
            <Alert
              message={
                analysisDrawer.analysis.anomalies_detected
                  ? t.monitoring.anomaliesDetectedLabel
                  : t.monitoring.noAnomaliesLabel
              }
              type={analysisDrawer.analysis.anomalies_detected ? 'warning' : 'success'}
              showIcon
              description={
                analysisDrawer.analysis.anomalies_detected && (
                  <Tag color={severityColors[analysisDrawer.analysis.overall_severity]}>
                    {severityEmojis[analysisDrawer.analysis.overall_severity]}{' '}
                    {getSeverityLabel(analysisDrawer.analysis.overall_severity)}
                  </Tag>
                )
              }
            />

            {/* Anomalies */}
            {analysisDrawer.analysis.anomalies?.length > 0 && (
              <Card
                size="small"
                title={
                  <Space>
                    <AlertOutlined />
                    {t.monitoring.anomalyDetectionTitle}
                  </Space>
                }
              >
                {analysisDrawer.analysis.anomalies.map((anomaly: any, index: number) => (
                  <div
                    key={index}
                    style={{
                      padding: 12,
                      marginBottom: 8,
                      backgroundColor: `${severityColors[anomaly.severity]}10`,
                      borderLeft: `4px solid ${severityColors[anomaly.severity]}`,
                      borderRadius: 4,
                    }}
                  >
                    <Space>
                      <Text strong>{anomaly.metric}</Text>
                      <Tag color={severityColors[anomaly.severity]}>
                        {severityEmojis[anomaly.severity]}
                      </Tag>
                    </Space>
                    <div style={{ marginTop: 4 }}>
                      <Text type="secondary">
                        {t.monitoring.currentLabel}: {anomaly.current_value?.toLocaleString()}
                        {' | '}
                        {t.monitoring.expectedLabel}: {anomaly.expected_range?.join(' - ')}
                      </Text>
                    </div>
                    <Paragraph style={{ marginTop: 8, marginBottom: 0 }}>
                      {anomaly.description}
                    </Paragraph>
                  </div>
                ))}
              </Card>
            )}

            {/* Trend Prediction */}
            {analysisDrawer.analysis.trend_prediction && (
              <Card
                size="small"
                title={
                  <Space>
                    <LineChartOutlined />
                    {t.monitoring.trendPredictionTitle}
                  </Space>
                }
              >
                <Space direction="vertical" style={{ width: '100%' }}>
                  <Text>
                    <strong>{t.monitoring.directionLabel}:</strong>{' '}
                    {analysisDrawer.analysis.trend_prediction.direction === 'up' ? '📈' :
                     analysisDrawer.analysis.trend_prediction.direction === 'down' ? '📉' : '➡️'}
                    {' '}{analysisDrawer.analysis.trend_prediction.direction.toUpperCase()}
                  </Text>
                  <Text>
                    <strong>{t.monitoring.forecast7DaysLabel}:</strong>{' '}
                    {analysisDrawer.analysis.trend_prediction.forecast_7days}
                  </Text>
                  {analysisDrawer.analysis.trend_prediction.risks?.length > 0 && (
                    <div>
                      <Text strong>{t.monitoring.risksLabel}:</Text>
                      <ul style={{ margin: '4px 0 0 0', paddingLeft: 20 }}>
                        {analysisDrawer.analysis.trend_prediction.risks.map((risk: string, i: number) => (
                          <li key={i}><Text type="secondary">{risk}</Text></li>
                        ))}
                      </ul>
                    </div>
                  )}
                </Space>
              </Card>
            )}

            {/* Root Causes */}
            {analysisDrawer.analysis.root_causes?.length > 0 && (
              <Card
                size="small"
                title={
                  <Space>
                    <AimOutlined />
                    {t.monitoring.rootCauseAnalysisTitle}
                  </Space>
                }
              >
                {analysisDrawer.analysis.root_causes.map((cause: any, index: number) => (
                  <div key={index} style={{ marginBottom: 16 }}>
                    <Space style={{ width: '100%', justifyContent: 'space-between' }}>
                      <Text strong>#{index + 1} {cause.cause}</Text>
                      <Text type="secondary">{cause.probability}%</Text>
                    </Space>
                    <Progress
                      percent={cause.probability}
                      size="small"
                      strokeColor="#1890ff"
                      showInfo={false}
                    />
                    {cause.evidence?.length > 0 && (
                      <ul style={{ margin: '4px 0 0 0', paddingLeft: 20 }}>
                        {cause.evidence.map((e: string, i: number) => (
                          <li key={i}><Text type="secondary" style={{ fontSize: 12 }}>{e}</Text></li>
                        ))}
                      </ul>
                    )}
                  </div>
                ))}
              </Card>
            )}

            {/* Recommended Actions */}
            {analysisDrawer.analysis.recommended_actions?.length > 0 && (
              <Card
                size="small"
                title={
                  <Space>
                    <BulbOutlined />
                    {t.monitoring.recommendedActionsTitle}
                  </Space>
                }
              >
                {analysisDrawer.analysis.recommended_actions.map((action: any, index: number) => {
                  const priorityColors: Record<string, string> = {
                    high: '#ff4d4f',
                    medium: '#fa8c16',
                    low: '#52c41a',
                  };
                  return (
                    <div
                      key={index}
                      style={{
                        padding: 12,
                        marginBottom: 8,
                        backgroundColor: `${priorityColors[action.priority]}10`,
                        borderLeft: `4px solid ${priorityColors[action.priority]}`,
                        borderRadius: 4,
                      }}
                    >
                      <Space>
                        <Tag color={priorityColors[action.priority]}>
                          {action.priority.toUpperCase()}
                        </Tag>
                        <Text>{action.action}</Text>
                      </Space>
                      <div style={{ marginTop: 4 }}>
                        <Text type="secondary" style={{ fontSize: 12 }}>
                          {t.monitoring.expectedImpactLabel}: {action.estimated_impact}
                        </Text>
                      </div>
                    </div>
                  );
                })}
              </Card>
            )}
          </Space>
        )}
      </Drawer>

      {/* Run Now Modal */}
      <Modal
        title={
          <Space>
            <PlayCircleOutlined style={{ color: '#52c41a' }} />
            {t.monitoring.runMonitorNowTitle}
          </Space>
        }
        open={runNowModal}
        onCancel={() => setRunNowModal(false)}
        onOk={handleRunNow}
        confirmLoading={actionLoading}
        okText={t.monitoring.executeLabel}
        cancelText={t.common.cancel}
      >
        <Space direction="vertical" style={{ width: '100%' }} size="middle">
          <Text>
            {t.monitoring.executeNowDescription}
          </Text>

          <div>
            <Text strong style={{ display: 'block', marginBottom: 8 }}>
              <MailOutlined style={{ marginRight: 8 }} />
              {t.monitoring.emailNotificationLabel}
            </Text>
            <Select
              value={sendNotification}
              onChange={(value: 'always' | 'auto' | 'never') => setSendNotification(value)}
              style={{ width: '100%' }}
            >
              <Select.Option value="always">
                <Space>
                  <CheckCircleOutlined style={{ color: '#52c41a' }} />
                  {t.monitoring.alwaysSendNotification}
                </Space>
              </Select.Option>
              <Select.Option value="auto">
                <Space>
                  <AlertOutlined style={{ color: '#faad14' }} />
                  {t.monitoring.onlyWhenAnomaliesDetected}
                </Space>
              </Select.Option>
              <Select.Option value="never">
                <Space>
                  <CloseCircleOutlined style={{ color: '#ff4d4f' }} />
                  {t.monitoring.doNotSendNotification}
                </Space>
              </Select.Option>
            </Select>
          </div>

          {sendNotification === 'always' && (
            <Alert
              type="info"
              showIcon
              message={t.monitoring.alwaysSendNotificationHint}
            />
          )}
        </Space>
      </Modal>

      {/* Time Window Edit Modal */}
      <Modal
        title={
          <Space>
            <ClockCircleOutlined style={{ color: '#1890ff' }} />
            {t.monitoring.editTimeWindowTitle}
          </Space>
        }
        open={timeWindowModal}
        onCancel={() => setTimeWindowModal(false)}
        onOk={handleUpdateTimeWindow}
        confirmLoading={updatingTimeWindow}
        okText={t.monitoring.updateLabel}
        cancelText={t.common.cancel}
      >
        <Space direction="vertical" style={{ width: '100%' }}>
          <Text type="secondary">
            {t.monitoring.timeWindowSelectHint}
          </Text>

          <Select
            value={selectedTimeWindow}
            onChange={(value: DynamicTimeWindow) => setSelectedTimeWindow(value)}
            style={{ width: '100%' }}
            size="large"
          >
            {timeWindowOptions ? (
              Object.entries(timeWindowOptions).map(([key, config]) => (
                <Select.Option key={key} value={key}>
                  <Space>
                    {config.label[locale === 'en' ? 'en' : 'zh']}
                    {config.recommended.length > 0 && (
                      <Tag color="blue" style={{ fontSize: 10 }}>
                        {t.monitoring.recommendedFor}{config.recommended.join(', ')}
                      </Tag>
                    )}
                  </Space>
                </Select.Option>
              ))
            ) : (
              <>
                <Select.Option value="none">{t.monitoring.autoDetect}</Select.Option>
                <Select.Option value="today">{t.monitoring.today}</Select.Option>
                <Select.Option value="yesterday">{t.monitoring.yesterday}</Select.Option>
                <Select.Option value="last_3_days">{t.monitoring.last3Days}</Select.Option>
                <Select.Option value="last_7_days">{t.monitoring.last7Days}</Select.Option>
                <Select.Option value="last_week">{t.monitoring.lastWeek}</Select.Option>
                <Select.Option value="this_week">{t.monitoring.thisWeek}</Select.Option>
                <Select.Option value="last_30_days">{t.monitoring.last30Days}</Select.Option>
                <Select.Option value="last_month">{t.monitoring.lastMonth}</Select.Option>
                <Select.Option value="current_month">{t.monitoring.currentMonth}</Select.Option>
              </>
            )}
          </Select>

          {selectedTimeWindow !== 'none' && (
            <Alert
              type="info"
              showIcon
              message={t.monitoring.timeWindowDynamicHint}
              style={{ marginTop: 8 }}
            />
          )}
        </Space>
      </Modal>

      {/* Notification Edit Modal */}
      <Modal
        title={
          <Space>
            <MailOutlined />
            {t.monitoring.editNotificationsTitle || 'Edit Notifications'}
          </Space>
        }
        open={notificationModal}
        onCancel={() => setNotificationModal(false)}
        onOk={handleUpdateNotification}
        confirmLoading={updatingNotification}
        okText={t.monitoring.updateLabel}
        cancelText={t.monitoring.cancelLabel}
      >
        <Space direction="vertical" style={{ width: '100%' }} size="middle">
          {/* Channel Selection */}
          <div>
            <Text strong style={{ display: 'block', marginBottom: 8 }}>
              {t.monitoring.notificationChannelsLabel || 'Notification Channels'}
            </Text>
            <Checkbox.Group
              value={editChannels}
              onChange={(values) => setEditChannels(values as string[])}
            >
              <Space direction="vertical">
                <Checkbox value="email">
                  <Space>
                    <MailOutlined />
                    Email
                  </Space>
                </Checkbox>
                <Checkbox value="slack">
                  <Space>
                    <SlackOutlined />
                    Slack
                  </Space>
                </Checkbox>
              </Space>
            </Checkbox.Group>
          </div>

          {/* Email Recipients */}
          {editChannels.includes('email') && (
            <div>
              <Text strong style={{ display: 'block', marginBottom: 8 }}>
                {t.monitoring.emailRecipientsLabel || 'Email Recipients'}
              </Text>
              <Select
                mode="tags"
                style={{ width: '100%' }}
                placeholder={t.monitoring.emailRecipientsPlaceholder}
                value={editEmails}
                onChange={(values) => setEditEmails(values)}
                tokenSeparators={[',', ' ']}
              />
              <Text type="secondary" style={{ fontSize: 12 }}>
                {t.monitoring.emailRecipientsHint}
              </Text>
            </div>
          )}

          {/* Slack Channels */}
          {editChannels.includes('slack') && (
            <div>
              <Text strong style={{ display: 'block', marginBottom: 8 }}>
                {t.monitoring.slackChannelsLabel || 'Slack Channels'}
              </Text>
              <Select
                mode="tags"
                style={{ width: '100%' }}
                placeholder={t.monitoring.slackChannelPlaceholder}
                value={editSlackChannels}
                onChange={(values) => setEditSlackChannels(values)}
                tokenSeparators={[',', ' ']}
              />
              <Text type="secondary" style={{ fontSize: 12 }}>
                {t.monitoring.slackChannelsHint}
              </Text>
            </div>
          )}
        </Space>
      </Modal>

      {/* AI Features Edit Modal */}
      <Modal
        title={
          <Space>
            <RobotOutlined />
            {t.monitoring.editAiFeaturesTitle || 'Edit AI Features'}
          </Space>
        }
        open={aiFeatureModal}
        onCancel={() => setAiFeatureModal(false)}
        onOk={handleUpdateAiFeatures}
        confirmLoading={updatingAiFeatures}
        okText={t.monitoring.updateLabel}
        cancelText={t.monitoring.cancelLabel}
      >
        <Space direction="vertical" style={{ width: '100%' }} size="middle">
          {/* AI Features Checkboxes */}
          <div>
            <Text strong style={{ display: 'block', marginBottom: 8 }}>
              {t.monitoring.aiFeaturesTitle || 'AI Features'}
            </Text>
            <Space direction="vertical">
              <Checkbox
                checked={editAiFeatures.anomalyDetection}
                onChange={(e) => setEditAiFeatures({ ...editAiFeatures, anomalyDetection: e.target.checked })}
              >
                <Space>
                  <AlertOutlined />
                  {t.monitoring.anomalyDetection}
                </Space>
              </Checkbox>
              <Checkbox
                checked={editAiFeatures.trendPrediction}
                onChange={(e) => setEditAiFeatures({ ...editAiFeatures, trendPrediction: e.target.checked })}
              >
                <Space>
                  <LineChartOutlined />
                  {t.monitoring.trendPrediction}
                </Space>
              </Checkbox>
              <Checkbox
                checked={editAiFeatures.rootCauseAnalysis}
                onChange={(e) => setEditAiFeatures({ ...editAiFeatures, rootCauseAnalysis: e.target.checked })}
              >
                <Space>
                  <AimOutlined />
                  {t.monitoring.rootCauseAnalysis}
                </Space>
              </Checkbox>
              <Checkbox
                checked={editAiFeatures.actionRecommendation}
                onChange={(e) => setEditAiFeatures({ ...editAiFeatures, actionRecommendation: e.target.checked })}
              >
                <Space>
                  <BulbOutlined />
                  {t.monitoring.actionRecommendation}
                </Space>
              </Checkbox>
            </Space>
          </div>

          {/* Knowledge Base RCA Toggle - only shown when Root Cause Analysis is enabled */}
          {editAiFeatures.rootCauseAnalysis && (
            <div style={{ marginTop: 8, paddingTop: 8, borderTop: '1px solid #f0f0f0' }}>
              <Space>
                <Switch
                  checked={editUseKnowledgeRca}
                  onChange={(checked) => setEditUseKnowledgeRca(checked)}
                />
                <Space>
                  <BookOutlined />
                  <Text>{t.customer360?.useKnowledgeRca || 'Use Knowledge Base for RCA'}</Text>
                </Space>
              </Space>
              <div style={{ marginTop: 4 }}>
                <Text type="secondary" style={{ fontSize: 12 }}>
                  {t.customer360?.useKnowledgeRcaHint || 'Enhance root cause analysis with knowledge documents'}
                </Text>
              </div>
            </div>
          )}
        </Space>
      </Modal>
    </Space>
  );
}
