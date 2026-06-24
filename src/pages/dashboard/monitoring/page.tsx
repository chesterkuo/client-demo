import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Card,
  Table,
  Button,
  Space,
  Typography,
  Tag,
  Tooltip,
  message,
  Popconfirm,
  Empty,
  Spin,
  Badge,
  Modal,
  Form,
  Input,
  Select,
  TimePicker,
  Checkbox,
  InputNumber,
  Divider,
  Radio,
  Alert,
  Steps,
  Switch,
} from 'antd';
import {
  EyeOutlined,
  PlayCircleOutlined,
  PauseCircleOutlined,
  DeleteOutlined,
  ReloadOutlined,
  AlertOutlined,
  ClockCircleOutlined,
  CheckCircleOutlined,
  ExclamationCircleOutlined,
  SyncOutlined,
  PlusOutlined,
  DatabaseOutlined,
  MailOutlined,
  SlackOutlined,
  ThunderboltOutlined,
  CodeOutlined,
  RobotOutlined,
  AppstoreOutlined,
} from '@ant-design/icons';
import { useApp } from '@/contexts/AppContext';
import { isPlatformOperator } from '@/lib/auth/role-helpers';
import { monitoringApi, workflowApi, llmConfigApi, type AiMonitoringConfig, type CreateMonitorWithQuestionPayload, type MonitoringTemplate, type CreateFromTemplatePayload, type LlmConfigData, type DynamicTimeWindow, type TimeWindowOptions, isAiTimeWindow } from '@/lib/api';
import TemplateSelector from './components/TemplateSelector';
import dayjs from 'dayjs';
import relativeTime from 'dayjs/plugin/relativeTime';
import 'dayjs/locale/zh-tw';

dayjs.extend(relativeTime);

const { Title, Text } = Typography;

interface MonitorItem extends AiMonitoringConfig {
  executionCount: number;
  anomalyCount: number;
  lastAnomalySeverity?: string;
}

// Severity colors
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

// Database connection type
interface DatabaseConnection {
  id: string;
  name: string;
  type: string;
  isDefault: boolean;
}

// Workflow type
interface Workflow {
  id: string;
  name: string;
  description?: string;
  category?: string;
}

export default function MonitoringListPage() {
  const navigate = useNavigate();
  const { locale, isDark, t, canAccessFeature } = useApp();
  const [loading, setLoading] = useState(true);
  const [monitors, setMonitors] = useState<MonitorItem[]>([]);
  const [actionLoading, setActionLoading] = useState<string | null>(null);

  // Create monitor modal state
  const [createModal, setCreateModal] = useState(false);
  const [createLoading, setCreateLoading] = useState(false);
  const [dbConnections, setDbConnections] = useState<DatabaseConnection[]>([]);
  const [workflows, setWorkflows] = useState<Workflow[]>([]);
  const [llmConfigs, setLlmConfigs] = useState<LlmConfigData[]>([]);
  const [createMode, setCreateMode] = useState<'question' | 'sql'>('sql');
  const [generatedSql, setGeneratedSql] = useState<string>('');
  const [generateLoading, setGenerateLoading] = useState(false);
  const [form] = Form.useForm();

  // Template selection state
  const [createStep, setCreateStep] = useState<number>(0); // 0 = template selection, 1 = configuration
  const [selectedTemplate, setSelectedTemplate] = useState<MonitoringTemplate | null>(null);

  // Dynamic time window state
  const [timeWindowOptions, setTimeWindowOptions] = useState<TimeWindowOptions | null>(null);
  const [selectedTimeWindow, setSelectedTimeWindow] = useState<DynamicTimeWindow>('none');

  // Fetch database connections, workflows, and LLM configs when modal opens
  useEffect(() => {
    if (createModal) {
      fetchDatabaseConnections();
      fetchWorkflows();
      fetchLlmConfigs();
      fetchTimeWindowOptions();
    } else {
      // Reset state when modal closes
      setCreateMode('sql');
      setGeneratedSql('');
      setCreateStep(0);
      setSelectedTemplate(null);
      setSelectedTimeWindow('none');
    }
  }, [createModal]);

  const fetchTimeWindowOptions = async () => {
    try {
      const response = await monitoringApi.getTimeWindowOptions();
      if (response.data?.data?.options) {
        setTimeWindowOptions(response.data.data.options);
      }
    } catch (error) {
      console.error('Failed to fetch time window options:', error);
    }
  };

  const fetchDatabaseConnections = async () => {
    try {
      const token = localStorage.getItem('token');
      const response = await fetch('/api/database-connections', {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await response.json();
      if (data.success && data.data) {
        setDbConnections(data.data);
        // Set default connection if available
        const defaultConn = data.data.find((c: DatabaseConnection) => c.isDefault);
        if (defaultConn) {
          form.setFieldValue('databaseConnectionId', defaultConn.id);
        }
      }
    } catch (error) {
      console.error('Failed to fetch database connections:', error);
    }
  };

  const fetchWorkflows = async () => {
    if (!canAccessFeature('ai_chat')) return;
    try {
      const response = await workflowApi.getAll();
      if (response.data?.data) {
        // Defensive check: ensure data is an array
        const workflowsData = Array.isArray(response.data.data) ? response.data.data : [];
        setWorkflows(workflowsData);
      }
    } catch {
      // silently skip
    }
  };

  const fetchLlmConfigs = async () => {
    // Requires admin role — skip if not admin to avoid 403
    try {
      const userStr = localStorage.getItem('user');
      if (userStr) {
        const user = JSON.parse(userStr);
        if (!isPlatformOperator(user)) return;
      }
    } catch { return; }
    try {
      const response = await llmConfigApi.getAll();
      if (response.data && Array.isArray(response.data)) {
        setLlmConfigs(response.data);
      }
    } catch {
      // silently skip
    }
  };

  // Generate SQL from question using workflow
  const handleGenerateSql = async () => {
    const workflowId = form.getFieldValue('workflowId');
    const question = form.getFieldValue('question');

    if (!workflowId) {
      message.warning(t.monitoring.selectWorkflowFirst || 'Please select a workflow first');
      return;
    }
    if (!question?.trim()) {
      message.warning(t.monitoring.enterQuestionFirst || 'Please enter a question first');
      return;
    }

    try {
      setGenerateLoading(true);
      const response = await monitoringApi.generateSql(workflowId, question);
      if (response.data?.data?.sqlQuery) {
        setGeneratedSql(response.data.data.sqlQuery);
        // Also set it in the form
        form.setFieldValue('sqlQuery', response.data.data.sqlQuery);
        message.success(t.monitoring.sqlGenerated || 'SQL generated successfully');
      } else {
        message.warning(t.monitoring.noSqlExtracted || 'Could not extract SQL from response');
      }
    } catch (error: any) {
      message.error(error.response?.data?.error || t.monitoring.generateSqlFailed || 'Failed to generate SQL');
    } finally {
      setGenerateLoading(false);
    }
  };

  // Create new monitor
  const handleCreateMonitor = async (values: any) => {
    try {
      setCreateLoading(true);

      const scheduleTime = values.scheduleTime ? dayjs(values.scheduleTime) : dayjs().hour(9).minute(0);

      // Check if using a ChannelVex template
      const isChannelVexTemplate = selectedTemplate && selectedTemplate.category === 'channelvex';

      if (isChannelVexTemplate && selectedTemplate) {
        // Use createFromTemplate API for ChannelVex templates
        const templatePayload: CreateFromTemplatePayload = {
          templateId: selectedTemplate.id,
          name: values.name,
          databaseConnectionId: values.databaseConnectionId,
          parameters: {
            targetWorksheet: values.targetWorksheet || 'current',
            sentimentThreshold: values.sentimentThreshold ?? -0.7,
            minNegativeCount: values.minNegativeCount ?? 2,
            vipLevels: values.vipLevels || 'VIP,VVIP',
            spikeMultiplier: values.spikeMultiplier ?? 1.5,
            comparisonPeriod: values.comparisonPeriod || 'previous_month',
          },
          schedule: {
            type: values.scheduleType,
            hour: scheduleTime.hour(),
            minute: scheduleTime.minute(),
            dayOfWeek: values.dayOfWeek || 1,
          },
          notifications: {
            channels: values.notificationChannels || [],
            recipients: {
              emails: values.emails || [],
              slackChannels: values.slackChannels || [],
            },
            severityThreshold: values.severityThreshold || 'medium',
          },
          llmConfigId: values.llmConfigId,
          useDefaultLlm: !values.llmConfigId,
          useKnowledgeRca: values.useKnowledgeRca ?? true,
        };

        await monitoringApi.createFromTemplate(templatePayload);
      } else {
        // Use standard createWithQuestion API
        const payload: CreateMonitorWithQuestionPayload = {
          mode: createMode,
          name: values.name,
          databaseConnectionId: values.databaseConnectionId,
          schedule: {
            type: values.scheduleType,
            hour: scheduleTime.hour(),
            minute: scheduleTime.minute(),
            dayOfWeek: values.dayOfWeek || 1,
          },
          aiFeatures: {
            anomalyDetection: values.aiFeatures?.includes('anomalyDetection') ?? true,
            trendPrediction: values.aiFeatures?.includes('trendPrediction') ?? true,
            rootCauseAnalysis: values.aiFeatures?.includes('rootCauseAnalysis') ?? true,
            actionRecommendation: values.aiFeatures?.includes('actionRecommendation') ?? true,
          },
          notifications: {
            channels: values.notificationChannels || [],
            recipients: {
              emails: values.emails || [],
              slackChannels: values.slackChannels || [],
            },
            severityThreshold: values.severityThreshold || 'medium',
          },
          useDefaultLlm: true,
          useKnowledgeRca: values.useKnowledgeRca ?? true,
        };

        // Add mode-specific fields
        if (createMode === 'question') {
          payload.workflowId = values.workflowId;
          payload.question = values.question;
          // If SQL was generated/edited, use that
          if (values.sqlQuery?.trim()) {
            payload.sqlQuery = values.sqlQuery;
          }
        } else {
          payload.sqlQuery = values.sqlQuery;
        }

        // Add dynamic time window if selected
        if (selectedTimeWindow && selectedTimeWindow !== 'none') {
          payload.dynamicTimeWindow = selectedTimeWindow;
        }

        await monitoringApi.createWithQuestion(payload);
      }

      message.success(t.monitoring.monitorCreatedMsg || 'Monitor created successfully');
      setCreateModal(false);
      form.resetFields();
      setSelectedTemplate(null);
      setCreateStep(0);
      fetchMonitors();
    } catch (error: any) {
      message.error(error.response?.data?.error || t.monitoring.createFailed || 'Failed to create monitor');
    } finally {
      setCreateLoading(false);
    }
  };

  // Fetch monitors on mount
  useEffect(() => {
    fetchMonitors();
  }, []);

  const fetchMonitors = async () => {
    try {
      setLoading(true);
      const response = await monitoringApi.list();
      if (response.data?.data?.monitors) {
        setMonitors(response.data.data.monitors);
      }
    } catch (error: any) {
      console.error('Failed to fetch monitors:', error);
      message.error(t.monitoring.loadFailed);
    } finally {
      setLoading(false);
    }
  };

  // Toggle monitor status
  const handleToggle = async (id: string, currentStatus: string) => {
    try {
      setActionLoading(id);
      await monitoringApi.toggle(id);
      message.success(
        currentStatus === 'active'
          ? t.monitoring.monitorPausedMsg
          : t.monitoring.monitorResumedMsg
      );
      fetchMonitors();
    } catch (error: any) {
      message.error(error.response?.data?.error || t.monitoring.operationFailed);
    } finally {
      setActionLoading(null);
    }
  };

  // Run monitor now
  const handleRunNow = async (id: string) => {
    try {
      setActionLoading(id);
      await monitoringApi.runNow(id);
      message.success(t.monitoring.executionStartedMsg);
      fetchMonitors();
    } catch (error: any) {
      message.error(error.response?.data?.error || t.monitoring.executionFailed);
    } finally {
      setActionLoading(null);
    }
  };

  // Delete monitor
  const handleDelete = async (id: string) => {
    try {
      setActionLoading(id);
      await monitoringApi.delete(id);
      message.success(t.monitoring.monitorDeletedMsg);
      fetchMonitors();
    } catch (error: any) {
      message.error(error.response?.data?.error || t.monitoring.deleteFailed);
    } finally {
      setActionLoading(null);
    }
  };

  // Format schedule display
  // Note: scheduleConfig may be a string (from storage) or object (from API response)
  const formatSchedule = (scheduleType: string, scheduleConfig: string | object): string => {
    try {
      const config = typeof scheduleConfig === 'string'
        ? JSON.parse(scheduleConfig)
        : (scheduleConfig || {});
      const hour = config.hour?.toString().padStart(2, '0') || '00';
      const minute = config.minute?.toString().padStart(2, '0') || '00';
      const time = `${hour}:${minute}`;

      switch (scheduleType) {
        case 'hourly':
          return t.monitoring.everyHourAt.replace('{minute}', minute);
        case 'daily':
          return t.monitoring.dailyAt.replace('{time}', time);
        case 'weekly': {
          const dayNames = t.monitoring.dayNames.split(',');
          const day = dayNames[config.dayOfWeek || 1];
          return t.monitoring.weeklyOn.replace('{day}', day).replace('{time}', time);
        }
        default:
          return scheduleType;
      }
    } catch {
      return scheduleType;
    }
  };

  // Table columns
  const columns = [
    {
      title: t.monitoring.statusLabel,
      dataIndex: 'status',
      key: 'status',
      width: 100,
      render: (status: string) => {
        if (status === 'active') {
          return (
            <Badge status="success" text={t.monitoring.activeStatus} />
          );
        } else if (status === 'paused') {
          return (
            <Badge status="warning" text={t.monitoring.pausedStatus} />
          );
        }
        return (
          <Badge status="default" text={status} />
        );
      },
    },
    {
      title: t.monitoring.nameLabel,
      dataIndex: 'name',
      key: 'name',
      ellipsis: true,
      render: (name: string, record: MonitorItem) => (
        <Space direction="vertical" size={0}>
          <Text strong style={{ cursor: 'pointer' }} onClick={() => navigate(`/dashboard/monitoring/${record.id}`)}>
            {name}
          </Text>
          <Text type="secondary" style={{ fontSize: 12 }} ellipsis>
            {record.originalQuestion}
          </Text>
        </Space>
      ),
    },
    {
      title: t.monitoring.schedule,
      dataIndex: 'scheduleType',
      key: 'schedule',
      width: 180,
      render: (_: any, record: MonitorItem) => (
        <Space size={4}>
          <ClockCircleOutlined style={{ color: '#1890ff' }} />
          <Text>{formatSchedule(record.scheduleType, record.scheduleConfig)}</Text>
        </Space>
      ),
    },
    {
      title: t.monitoring.executionsCount,
      dataIndex: 'executionCount',
      key: 'executions',
      width: 100,
      align: 'center' as const,
      render: (count: number) => (
        <Tag color="blue">{count}</Tag>
      ),
    },
    {
      title: t.monitoring.anomaliesCount,
      dataIndex: 'anomalyCount',
      key: 'anomalies',
      width: 120,
      align: 'center' as const,
      render: (count: number, record: MonitorItem) => {
        if (count === 0) {
          return <Tag color="green">{t.monitoring.noneLabel}</Tag>;
        }
        const severity = record.lastAnomalySeverity || 'medium';
        return (
          <Tag color={severityColors[severity]} icon={<AlertOutlined />}>
            {severityEmojis[severity]} {count}
          </Tag>
        );
      },
    },
    {
      title: t.monitoring.lastRunLabel,
      dataIndex: 'lastExecutedAt',
      key: 'lastRun',
      width: 150,
      render: (date: string) => {
        if (!date) return <Text type="secondary">{t.monitoring.neverLabel}</Text>;
        // Set dayjs locale based on current locale
        const dayjsLocale = locale === 'zh-TW' ? 'zh-tw' : 'en';
        return (
          <Tooltip title={dayjs(date).format('YYYY-MM-DD HH:mm:ss')}>
            <Text>{dayjs(date).locale(dayjsLocale).fromNow()}</Text>
          </Tooltip>
        );
      },
    },
    {
      title: t.monitoring.actionsLabel,
      key: 'actions',
      width: 160,
      align: 'center' as const,
      render: (_: any, record: MonitorItem) => (
        <div className="table-actions">
          <button
            className="table-action-btn"
            title={t.monitoring.viewDetailsTooltip}
            onClick={() => navigate(`/dashboard/monitoring/${record.id}`)}
          >
            <EyeOutlined />
          </button>
          <button
            className="table-action-btn success"
            title={t.monitoring.runNowTooltip}
            disabled={actionLoading === record.id}
            onClick={() => handleRunNow(record.id)}
          >
            <PlayCircleOutlined />
          </button>
          <button
            className="table-action-btn"
            title={record.status === 'active' ? t.monitoring.pauseTooltip : t.monitoring.resumeTooltip}
            disabled={actionLoading === record.id}
            onClick={() => handleToggle(record.id, record.status)}
          >
            {record.status === 'active' ? <PauseCircleOutlined /> : <SyncOutlined />}
          </button>
          <Popconfirm
            title={t.monitoring.deleteConfirm}
            onConfirm={() => handleDelete(record.id)}
            okText={t.common.delete}
            cancelText={t.common.cancel}
          >
            <button
              className="table-action-btn danger"
              title={t.monitoring.deleteTooltip}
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
  const activeMonitors = monitors.filter(m => m.status === 'active').length;
  const pausedMonitors = monitors.filter(m => m.status === 'paused').length;
  const totalAnomalies = monitors.reduce((sum, m) => sum + m.anomalyCount, 0);
  const totalExecutions = monitors.reduce((sum, m) => sum + m.executionCount, 0);

  return (
    <div>
      {/* Page Header */}
      <div className="page-title-section" style={{ marginBottom: 24 }}>
        <Title level={2} style={{ margin: 0 }}>
          {t.monitoring.aiMonitorsTitle}
        </Title>
        <Text type="secondary">
          {t.monitoring.aiMonitorsSubtitle}
        </Text>
      </div>

      {/* B2B Table Container */}
      <div className="b2b-table-container">
        {/* Stats Bar */}
        <div className="b2b-table-stats">
          <div className="b2b-table-stat-item">
            <div className="b2b-table-stat-icon blue">
              <AlertOutlined />
            </div>
            <div className="b2b-table-stat-content">
              <div className="b2b-table-stat-value">{monitors.length}</div>
              <div className="b2b-table-stat-label">{'Total Monitors'}</div>
            </div>
          </div>
          <div className="b2b-table-stat-item">
            <div className="b2b-table-stat-icon green">
              <CheckCircleOutlined />
            </div>
            <div className="b2b-table-stat-content">
              <div className="b2b-table-stat-value">{activeMonitors}</div>
              <div className="b2b-table-stat-label">{t.monitoring.activeStatus}</div>
            </div>
          </div>
          <div className="b2b-table-stat-item">
            <div className="b2b-table-stat-icon orange">
              <ExclamationCircleOutlined />
            </div>
            <div className="b2b-table-stat-content">
              <div className="b2b-table-stat-value">{totalAnomalies}</div>
              <div className="b2b-table-stat-label">{t.monitoring.anomaliesCount}</div>
            </div>
          </div>
          <div className="b2b-table-stat-item">
            <div className="b2b-table-stat-icon blue">
              <PlayCircleOutlined />
            </div>
            <div className="b2b-table-stat-content">
              <div className="b2b-table-stat-value">{totalExecutions}</div>
              <div className="b2b-table-stat-label">{t.monitoring.executionsCount}</div>
            </div>
          </div>
        </div>

        {/* Toolbar */}
        <div className="b2b-table-toolbar">
          <div className="b2b-table-toolbar-left">
            <Button
              icon={<ReloadOutlined />}
              onClick={fetchMonitors}
              loading={loading}
            >
              {t.monitoring.refreshLabel}
            </Button>
          </div>
          <div className="b2b-table-toolbar-right">
            <Button
              type="primary"
              icon={<PlusOutlined />}
              onClick={() => setCreateModal(true)}
            >
              {t.monitoring.createMonitor}
            </Button>
          </div>
        </div>

        {/* Table */}
        {loading ? (
          <div style={{ textAlign: 'center', padding: 50 }}>
            <Spin size="large" />
          </div>
        ) : monitors.length === 0 ? (
          <Empty
            image={Empty.PRESENTED_IMAGE_SIMPLE}
            style={{ padding: '60px 0' }}
            description={
              <Space direction="vertical" size="small">
                <Text type="secondary">
                  {t.monitoring.noMonitorsYet}
                </Text>
                <Text type="secondary" style={{ fontSize: 12 }}>
                  {t.monitoring.noMonitorsHint}
                </Text>
              </Space>
            }
          />
        ) : (
          <Table
            className="b2b-table"
            columns={columns}
            dataSource={monitors}
            rowKey="id"
            pagination={false}
          />
        )}

        {/* Footer */}
        {monitors.length > 0 && (
          <div className="b2b-table-footer">
            <div className="b2b-table-footer-info">
              {t.monitoring.totalMonitors.replace('{total}', String(monitors.length))}
            </div>
          </div>
        )}
      </div>

      {/* Create Monitor Modal */}
      <Modal
        title={
          <Space>
            <PlusOutlined />
            {t.monitoring.createMonitor}
          </Space>
        }
        open={createModal}
        onCancel={() => {
          setCreateModal(false);
          form.resetFields();
        }}
        footer={null}
        width={createStep === 0 ? 900 : 700}
        destroyOnHidden
      >
        {/* Steps indicator */}
        <Steps
          current={createStep}
          items={[
            {
              title: t.monitoring.selectTemplate || 'Select Template',
              icon: <AppstoreOutlined />,
            },
            {
              title: t.monitoring.configurationTitle || 'Configuration',
              icon: <CodeOutlined />,
            },
          ]}
          style={{ marginBottom: 24 }}
        />

        {/* Step 0: Template Selection */}
        {createStep === 0 && (
          <div>
            <TemplateSelector
              onSelect={(template) => {
                setSelectedTemplate(template);
                // If "Custom" template is selected, enable manual SQL mode
                if (template?.id === 'custom') {
                  setCreateMode('sql');
                } else if (template?.category === 'channelvex') {
                  // ChannelVex templates require Google Sheets, enable question mode
                  setCreateMode('question');
                }
              }}
              selectedTemplateId={selectedTemplate?.id}
            />
            <div style={{ marginTop: 24, textAlign: 'right' }}>
              <Space>
                <Button onClick={() => setCreateModal(false)}>
                  {t.common.cancel}
                </Button>
                <Button
                  type="primary"
                  onClick={() => {
                    if (!selectedTemplate) {
                      message.warning(t.monitoring.selectTemplateFirst || 'Please select a template');
                      return;
                    }
                    // Pre-fill AI features based on template defaults
                    if (selectedTemplate.defaultAiFeatures) {
                      const aiFeatures: string[] = [];
                      if (selectedTemplate.defaultAiFeatures.anomalyDetection) aiFeatures.push('anomalyDetection');
                      if (selectedTemplate.defaultAiFeatures.trendPrediction) aiFeatures.push('trendPrediction');
                      if (selectedTemplate.defaultAiFeatures.rootCauseAnalysis) aiFeatures.push('rootCauseAnalysis');
                      if (selectedTemplate.defaultAiFeatures.actionRecommendation) aiFeatures.push('actionRecommendation');
                      form.setFieldValue('aiFeatures', aiFeatures);
                    }
                    setCreateStep(1);
                  }}
                >
                  {t.common.next}
                </Button>
              </Space>
            </div>
          </div>
        )}

        {/* Step 1: Configuration Form */}
        {createStep === 1 && (
        <Form
          form={form}
          layout="vertical"
          onFinish={handleCreateMonitor}
          initialValues={{
            scheduleType: 'daily',
            scheduleTime: dayjs().hour(9).minute(0),
            dayOfWeek: 1,
            aiFeatures: ['anomalyDetection', 'trendPrediction', 'rootCauseAnalysis', 'actionRecommendation'],
            useKnowledgeRca: true,
            notificationChannels: ['email'],
            severityThreshold: 'medium',
          }}
        >
          {/* Selected Template Badge */}
          {selectedTemplate && (
            <div style={{ marginBottom: 16, padding: '12px 16px', backgroundColor: 'rgba(24, 144, 255, 0.04)', borderRadius: 8, border: '1px solid rgba(24, 144, 255, 0.2)' }}>
              <Space>
                <Tag color={selectedTemplate.category === 'channelvex' ? 'green' : 'blue'}>
                  {selectedTemplate.category === 'channelvex' ? (t.monitoring.templateCategory?.channelvex || 'ChannelVex') : (t.monitoring.templateCategory?.custom || 'Custom')}
                </Tag>
                <Text strong>{locale === 'zh-TW' ? selectedTemplate.name.zh : selectedTemplate.name.en}</Text>
                <Button type="link" size="small" onClick={() => setCreateStep(0)}>
                  {t.common.edit}
                </Button>
              </Space>
            </div>
          )}

          {/* Basic Info */}
          <Form.Item
            name="name"
            label={t.monitoring.monitorName}
            rules={[{ required: true, message: t.monitoring.monitorNameRequired || 'Please enter monitor name' }]}
          >
            <Input placeholder={t.monitoring.monitorNamePlaceholder} />
          </Form.Item>

          {/* ChannelVex Template Parameters */}
          {selectedTemplate?.category === 'channelvex' ? (
            <>
              <Divider orientation="left">{t.monitoring.templateParameters || 'Template Parameters'}</Divider>

              <Alert
                type="info"
                message={locale === 'zh-TW' ? selectedTemplate.description.zh : selectedTemplate.description.en}
                style={{ marginBottom: 16 }}
                showIcon
              />

              {/* Google Sheets Connection (Required for ChannelVex) */}
              <Form.Item
                name="databaseConnectionId"
                label={t.monitoring.dataSource || 'Data Source'}
                rules={[{ required: true, message: t.monitoring.dataSourceRequired || 'Please select a Google Sheets connection' }]}
                extra={t.monitoring.requiresGoogleSheets || 'ChannelVex templates require a Google Sheets data source'}
              >
                <Select
                  placeholder={t.monitoring.selectDataSource || 'Select Google Sheets connection'}
                  showSearch
                  optionFilterProp="children"
                >
                  {dbConnections.filter(db => db.type === 'google-sheets').map((db) => (
                    <Select.Option key={db.id} value={db.id}>
                      <Space>
                        <DatabaseOutlined style={{ color: '#52c41a' }} />
                        {db.name}
                        {db.isDefault && <Tag color="blue" style={{ fontSize: 10 }}>Default</Tag>}
                      </Space>
                    </Select.Option>
                  ))}
                </Select>
              </Form.Item>

              {/* Target Worksheet */}
              <Form.Item
                name="targetWorksheet"
                label={t.monitoring.targetMonth || 'Target Month'}
                initialValue="current"
              >
                <Select>
                  <Select.Option value="current">{t.monitoring.currentMonth || 'Current Month'}</Select.Option>
                  <Select.Option value="previous">{t.monitoring.previousMonth || 'Previous Month'}</Select.Option>
                </Select>
              </Form.Item>

              {/* Sentiment Template Parameters */}
              {(selectedTemplate.id === 'channelvex_sentiment' || selectedTemplate.id === 'channelvex_vip_priority') && (
                <>
                  <Form.Item
                    name="sentimentThreshold"
                    label={t.monitoring.sentimentThreshold || 'Sentiment Threshold'}
                    initialValue={selectedTemplate.id === 'channelvex_vip_priority' ? -0.5 : -0.7}
                    extra={locale === 'zh-TW' ? '情緒分數閾值（-1 到 0，越低越負面）' : 'Sentiment score threshold (-1 to 0, lower = more negative)'}
                  >
                    <InputNumber min={-1} max={0} step={0.1} style={{ width: '100%' }} />
                  </Form.Item>

                  <Form.Item
                    name="minNegativeCount"
                    label={t.monitoring.minNegativeCount || 'Min Negative Messages'}
                    initialValue={selectedTemplate.id === 'channelvex_vip_priority' ? 1 : 2}
                    extra={locale === 'zh-TW' ? '觸發警報的最小負面訊息數' : 'Minimum negative messages to trigger alert'}
                  >
                    <InputNumber min={1} max={100} style={{ width: '100%' }} />
                  </Form.Item>
                </>
              )}

              {/* VIP Template Parameters */}
              {selectedTemplate.id === 'channelvex_vip_priority' && (
                <Form.Item
                  name="vipLevels"
                  label={t.monitoring.vipLevels || 'VIP Levels'}
                  initialValue="VIP,VVIP"
                  extra={locale === 'zh-TW' ? '要監控的 VIP 等級（以逗號分隔）' : 'VIP levels to monitor (comma-separated)'}
                >
                  <Input placeholder="VIP,VVIP" />
                </Form.Item>
              )}

              {/* Volume Spike Template Parameters */}
              {selectedTemplate.id === 'channelvex_volume_spike' && (
                <>
                  <Form.Item
                    name="spikeMultiplier"
                    label={t.monitoring.spikeMultiplier || 'Spike Multiplier'}
                    initialValue={1.5}
                    extra={locale === 'zh-TW' ? '觸發警報的倍數（例如 1.5 = 增加 50%）' : 'Multiplier to trigger alert (e.g., 1.5 = 50% increase)'}
                  >
                    <InputNumber min={1.1} max={10} step={0.1} style={{ width: '100%' }} />
                  </Form.Item>

                  <Form.Item
                    name="comparisonPeriod"
                    label={t.monitoring.comparisonPeriod || 'Comparison Period'}
                    initialValue="previous_month"
                  >
                    <Select>
                      <Select.Option value="previous_month">{t.monitoring.previousMonth || 'Previous Month'}</Select.Option>
                      <Select.Option value="same_month_last_year">{locale === 'zh-TW' ? '去年同月' : 'Same Month Last Year'}</Select.Option>
                    </Select>
                  </Form.Item>
                </>
              )}

              {/* LLM Config for Sentiment Analysis */}
              {selectedTemplate.requiresLlm && (
                <Form.Item
                  name="llmConfigId"
                  label={t.monitoring.llmConfig || 'LLM Configuration'}
                  extra={locale === 'zh-TW' ? '用於情緒分析的 LLM（留空使用預設）' : 'LLM for sentiment analysis (leave empty for default)'}
                >
                  <Select
                    placeholder={t.monitoring.selectLlmConfig || 'Select LLM or use default'}
                    allowClear
                  >
                    {llmConfigs.map((config) => (
                      <Select.Option key={config.id} value={config.id}>
                        <Space>
                          <RobotOutlined style={{ color: '#722ed1' }} />
                          {config.name}
                          <Tag color="purple" style={{ fontSize: 10 }}>{config.provider}</Tag>
                        </Space>
                      </Select.Option>
                    ))}
                  </Select>
                </Form.Item>
              )}
            </>
          ) : (
            <>
              {/* Mode Selector - Standard Custom Template */}
              <Divider orientation="left">{t.monitoring.sqlQueryTitle || 'SQL Query'}</Divider>

              <Form.Item label={t.monitoring.createMode || 'Creation Mode'}>
                <Radio.Group
                  value={createMode}
                  onChange={(e) => {
                    setCreateMode(e.target.value);
                    setGeneratedSql('');
                  }}
                  optionType="button"
                  buttonStyle="solid"
                >
                  <Radio.Button value="question">
                    <Space><RobotOutlined /> {t.monitoring.questionMode || 'From Question'}</Space>
                  </Radio.Button>
                  <Radio.Button value="sql">
                    <Space><CodeOutlined /> {t.monitoring.manualSqlMode || 'Manual SQL'}</Space>
                  </Radio.Button>
                </Radio.Group>
              </Form.Item>

              {/* Question Mode Fields */}
              {createMode === 'question' && (
            <>
              <Alert
                type="info"
                message={t.monitoring.questionModeHint || 'Select a workflow and enter your question. The workflow will generate the SQL query for monitoring.'}
                style={{ marginBottom: 16 }}
                showIcon
              />

              <Form.Item
                name="workflowId"
                label={t.monitoring.workflow || 'Workflow'}
                rules={[{ required: createMode === 'question', message: t.monitoring.workflowRequired || 'Please select a workflow' }]}
              >
                <Select
                  placeholder={t.monitoring.selectWorkflow || 'Select workflow to generate SQL'}
                  showSearch
                  optionFilterProp="children"
                >
                  {workflows.map((wf) => (
                    <Select.Option key={wf.id} value={wf.id}>
                      <Space>
                        <ThunderboltOutlined />
                        {wf.name}
                        {wf.category && <Tag style={{ fontSize: 10 }}>{wf.category}</Tag>}
                      </Space>
                    </Select.Option>
                  ))}
                </Select>
              </Form.Item>

              <Form.Item
                name="question"
                label={t.monitoring.questionLabel || 'Question'}
                rules={[{ required: createMode === 'question', message: t.monitoring.questionRequired || 'Please enter a question' }]}
              >
                <Input.TextArea
                  rows={2}
                  placeholder={t.monitoring.questionPlaceholder || 'e.g., Show me daily sales for the last 7 days grouped by product category'}
                />
              </Form.Item>

              <Form.Item>
                <Button
                  type="dashed"
                  icon={<ThunderboltOutlined />}
                  onClick={handleGenerateSql}
                  loading={generateLoading}
                  block
                >
                  {t.monitoring.generateSql || 'Generate SQL from Question'}
                </Button>
              </Form.Item>

              {generatedSql && (
                <Alert
                  type="success"
                  message={t.monitoring.sqlGeneratedSuccess || 'SQL Generated Successfully'}
                  description={
                    <pre style={{ margin: 0, fontSize: 12, overflow: 'auto', maxHeight: 150 }}>
                      {generatedSql}
                    </pre>
                  }
                  style={{ marginBottom: 16 }}
                />
              )}
            </>
          )}

          <Form.Item
            name="databaseConnectionId"
            label={t.monitoring.databaseConnection || 'Database Connection'}
            rules={[{ required: true, message: t.monitoring.databaseConnectionRequired || 'Please select a database' }]}
          >
            <Select placeholder={t.monitoring.selectDatabase || 'Select database connection'}>
              {dbConnections.map((conn) => (
                <Select.Option key={conn.id} value={conn.id}>
                  <Space>
                    <DatabaseOutlined />
                    {conn.name}
                    {conn.isDefault && <Tag color="blue" style={{ fontSize: 10 }}>Default</Tag>}
                  </Space>
                </Select.Option>
              ))}
            </Select>
          </Form.Item>

          <Form.Item
            name="sqlQuery"
            label={createMode === 'question'
              ? (t.monitoring.generatedSqlEditable || 'SQL Query (editable)')
              : t.monitoring.sqlQuery}
            rules={[{ required: createMode === 'sql', message: t.monitoring.sqlQueryRequired || 'Please enter SQL query' }]}
            extra={createMode === 'question' ? (t.monitoring.sqlEditableHint || 'You can edit the generated SQL if needed') : undefined}
          >
            <Input.TextArea
              rows={5}
              placeholder={createMode === 'question'
                ? (t.monitoring.sqlWillAppearHere || 'Generated SQL will appear here after clicking "Generate SQL"')
                : 'SELECT date, SUM(amount) as total FROM sales WHERE date >= DATE_SUB(CURDATE(), INTERVAL 7 DAY) GROUP BY date'}
              style={{ fontFamily: 'var(--font-mono)' }}
            />
          </Form.Item>

          {/* Dynamic Time Window Selector */}
          {timeWindowOptions && (
            <Form.Item
              label={
                <Space>
                  <ClockCircleOutlined />
                  {locale === 'en' ? 'Dynamic Time Window' : '動態時間窗口'}
                </Space>
              }
              extra={
                <Text type="secondary" style={{ fontSize: 12 }}>
                  {locale === 'en'
                    ? 'AI will automatically adjust date ranges in SQL on each execution'
                    : 'AI 將在每次執行時自動調整 SQL 中的日期範圍'}
                </Text>
              }
            >
              <Select
                value={selectedTimeWindow}
                onChange={(value: DynamicTimeWindow) => setSelectedTimeWindow(value)}
                style={{ width: '100%' }}
              >
                {/* Standard options */}
                <Select.OptGroup label={locale === 'en' ? 'Standard (Regex-based)' : '標準 (正則表達式)'}>
                  {Object.entries(timeWindowOptions)
                    .filter(([key]) => !key.startsWith('ai_'))
                    .map(([key, config]) => (
                      <Select.Option key={key} value={key}>
                        <Space>
                          {config.label[locale === 'en' ? 'en' : 'zh']}
                          {config.recommended && config.recommended.length > 0 && (
                            <Tag color="blue" style={{ fontSize: 10 }}>
                              {config.recommended.join(', ')}
                            </Tag>
                          )}
                        </Space>
                      </Select.Option>
                    ))}
                </Select.OptGroup>
                {/* AI-assisted options */}
                <Select.OptGroup label={locale === 'en' ? 'AI-Assisted (Intelligent)' : 'AI 輔助 (智能轉換)'}>
                  {Object.entries(timeWindowOptions)
                    .filter(([key]) => key.startsWith('ai_'))
                    .map(([key, config]) => (
                      <Select.Option key={key} value={key}>
                        <Space>
                          {config.label[locale === 'en' ? 'en' : 'zh']}
                          <Tag color="purple" style={{ fontSize: 10 }}>AI</Tag>
                        </Space>
                      </Select.Option>
                    ))}
                </Select.OptGroup>
              </Select>
            </Form.Item>
          )}

          {/* Show info about selected AI time window */}
          {selectedTimeWindow && isAiTimeWindow(selectedTimeWindow) && (
            <Alert
              type="info"
              showIcon
              message={locale === 'en'
                ? 'AI will intelligently transform the SQL to use dynamic dates on each execution'
                : 'AI 將在每次執行時智能轉換 SQL 使用動態日期'}
              style={{ marginBottom: 16 }}
            />
          )}
            </>
          )}

          <Divider orientation="left">{t.monitoring.schedule}</Divider>

          <Space style={{ width: '100%' }} align="start">
            <Form.Item
              name="scheduleType"
              label={t.monitoring.scheduleType}
              style={{ marginBottom: 0 }}
            >
              <Select style={{ width: 150 }}>
                <Select.Option value="hourly">{t.monitoring.hourly}</Select.Option>
                <Select.Option value="daily">{t.monitoring.daily}</Select.Option>
                <Select.Option value="weekly">{t.monitoring.weekly}</Select.Option>
              </Select>
            </Form.Item>

            <Form.Item
              name="scheduleTime"
              label={t.monitoring.runTime || 'Run Time'}
              style={{ marginBottom: 0 }}
            >
              <TimePicker format="HH:mm" />
            </Form.Item>

            <Form.Item
              noStyle
              shouldUpdate={(prev, curr) => prev.scheduleType !== curr.scheduleType}
            >
              {({ getFieldValue }) =>
                getFieldValue('scheduleType') === 'weekly' && (
                  <Form.Item
                    name="dayOfWeek"
                    label={t.monitoring.dayOfWeek || 'Day'}
                    style={{ marginBottom: 0 }}
                  >
                    <Select style={{ width: 120 }}>
                      <Select.Option value={0}>{t.monitoring.sunday || 'Sunday'}</Select.Option>
                      <Select.Option value={1}>{t.monitoring.monday || 'Monday'}</Select.Option>
                      <Select.Option value={2}>{t.monitoring.tuesday || 'Tuesday'}</Select.Option>
                      <Select.Option value={3}>{t.monitoring.wednesday || 'Wednesday'}</Select.Option>
                      <Select.Option value={4}>{t.monitoring.thursday || 'Thursday'}</Select.Option>
                      <Select.Option value={5}>{t.monitoring.friday || 'Friday'}</Select.Option>
                      <Select.Option value={6}>{t.monitoring.saturday || 'Saturday'}</Select.Option>
                    </Select>
                  </Form.Item>
                )
              }
            </Form.Item>
          </Space>

          <Divider orientation="left">{t.monitoring.aiFeaturesTitle}</Divider>

          <Form.Item name="aiFeatures">
            <Checkbox.Group style={{ width: '100%' }}>
              <Space direction="vertical">
                <Checkbox value="anomalyDetection">{t.monitoring.anomalyDetection}</Checkbox>
                <Checkbox value="trendPrediction">{t.monitoring.trendPrediction}</Checkbox>
                <Checkbox value="rootCauseAnalysis">{t.monitoring.rootCauseAnalysis}</Checkbox>
                <Checkbox value="actionRecommendation">{t.monitoring.actionRecommendation}</Checkbox>
              </Space>
            </Checkbox.Group>
          </Form.Item>

          <Form.Item
            noStyle
            shouldUpdate={(prev, curr) => prev.aiFeatures !== curr.aiFeatures}
          >
            {({ getFieldValue }) => {
              const features = getFieldValue('aiFeatures') || [];
              const hasRca = features.includes('rootCauseAnalysis');
              return hasRca ? (
                <Form.Item name="useKnowledgeRca" valuePropName="checked" style={{ marginTop: -8 }}>
                  <Space>
                    <Switch />
                    <Typography.Text type="secondary">
                      {t.customer360?.useKnowledgeRca || 'Use Knowledge Base for RCA'}
                    </Typography.Text>
                  </Space>
                </Form.Item>
              ) : null;
            }}
          </Form.Item>

          <Divider orientation="left">{t.monitoring.notificationsTitle}</Divider>

          <Form.Item
            name="notificationChannels"
            label={t.monitoring.notificationChannelsLabel}
          >
            <Checkbox.Group>
              <Space>
                <Checkbox value="email">
                  <Space><MailOutlined /> Email</Space>
                </Checkbox>
                <Checkbox value="slack">
                  <Space><SlackOutlined /> Slack</Space>
                </Checkbox>
              </Space>
            </Checkbox.Group>
          </Form.Item>

          <Form.Item
            noStyle
            shouldUpdate={(prev, curr) =>
              prev.notificationChannels !== curr.notificationChannels
            }
          >
            {({ getFieldValue }) => {
              const channels = getFieldValue('notificationChannels') || [];
              return (
                <>
                  {channels.includes('email') && (
                    <Form.Item
                      name="emails"
                      label={t.monitoring.emailRecipientsLabel}
                    >
                      <Select
                        mode="tags"
                        placeholder={t.monitoring.emailRecipientsPlaceholder}
                        tokenSeparators={[',', ' ']}
                      />
                    </Form.Item>
                  )}
                  {channels.includes('slack') && (
                    <Form.Item
                      name="slackChannels"
                      label={t.monitoring.slackChannelsLabel}
                    >
                      <Select
                        mode="tags"
                        placeholder={t.monitoring.slackChannelPlaceholder}
                        tokenSeparators={[',', ' ']}
                      />
                    </Form.Item>
                  )}
                </>
              );
            }}
          </Form.Item>

          <Form.Item
            name="severityThreshold"
            label={t.monitoring.alertThreshold}
          >
            <Select style={{ width: 200 }}>
              <Select.Option value="low">{t.monitoring.severityLow}</Select.Option>
              <Select.Option value="medium">{t.monitoring.severityMedium}</Select.Option>
              <Select.Option value="high">{t.monitoring.severityHigh}</Select.Option>
              <Select.Option value="critical">{t.monitoring.severityCritical}</Select.Option>
            </Select>
          </Form.Item>

          <Form.Item style={{ marginBottom: 0, marginTop: 24 }}>
            <Space style={{ width: '100%', justifyContent: 'space-between' }}>
              <Button onClick={() => setCreateStep(0)}>
                {t.common.back}
              </Button>
              <Space>
                <Button onClick={() => {
                  setCreateModal(false);
                  form.resetFields();
                }}>
                  {t.monitoring.cancelLabel}
                </Button>
                <Button type="primary" htmlType="submit" loading={createLoading}>
                  {t.monitoring.createMonitor}
                </Button>
              </Space>
            </Space>
          </Form.Item>
        </Form>
        )}
      </Modal>
    </div>
  );
}
