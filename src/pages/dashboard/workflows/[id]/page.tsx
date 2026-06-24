
import { useEffect, useState } from 'react';
import { useNavigate, useParams, Link } from 'react-router-dom';
import {
  Card,
  Form,
  Input,
  Switch,
  Button,
  Space,
  Typography,
  Spin,
  Alert,
  Divider,
  message,
  Tag,
  Descriptions,
  Select,
  Radio,
} from 'antd';
import {
  SaveOutlined,
  ArrowLeftOutlined,
  CheckCircleOutlined,
  CloseCircleOutlined,
  DatabaseOutlined,
  ToolOutlined,
  RobotOutlined,
  SafetyOutlined,
} from '@ant-design/icons';
import { useApp } from '@/contexts/AppContext';
import { formatDate } from '@/lib/i18n/utils';
import type { PrivacyMode, DataSensitivity } from '@/lib/api';
import {
  PrivacyModeSelector,
  DataSensitivitySelector,
  PrivacyWarningModal,
  PrivacyConfigSummary,
} from '../components';

const { Title, Text } = Typography;
const { TextArea } = Input;

interface Workflow {
  id: string;
  name: string;
  description: string | null;
  category: string | null;
  department: string | null;
  isActive: boolean;
  executionCount: number;
  lastExecutedAt: string | null;
  createdAt: string;
  updatedAt: string;
  databaseConnectionId: string | null;
  databaseConnection: {
    id: string;
    name: string;
    type: string;
  } | null;
  engineerModeFlowId: string | null;
  engineerModeEnabled: boolean;
  llmConfigId: string | null;
  llmConfig: {
    id: string;
    name: string;
    provider: string;
    model: string;
  } | null;
  llmPreProcessEnabled: boolean;
  llmPreProcessPrompt: string | null;
  assistantModeEnabled: boolean;
  assistantModePrompt: string | null;
  rulesMarkdown?: string | null;
  // Privacy settings
  privacyMode?: string | null;
  dataSensitivity?: string | null;
  logAiAccess?: boolean;
  showPrivacyWarning?: boolean;
}

interface DatabaseConnection {
  id: string;
  name: string;
  type: string;
  isDefault: boolean;
}

interface LlmConfig {
  id: string;
  name: string;
  provider: string;
  model: string;
  isGlobal: boolean;
  isDefault: boolean;
}

const providerColors: Record<string, string> = {
  ollama: 'green',
  openai: 'blue',
  anthropic: 'orange',
  gemini: 'purple',
  xai: 'red',
};

export default function WorkflowDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { locale, t } = useApp();
  const [form] = Form.useForm();
  const [workflow, setWorkflow] = useState<Workflow | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [databaseConnections, setDatabaseConnections] = useState<DatabaseConnection[]>([]);
  const [loadingConnections, setLoadingConnections] = useState(false);
  const [llmConfigs, setLlmConfigs] = useState<LlmConfig[]>([]);
  const [loadingLlmConfigs, setLoadingLlmConfigs] = useState(false);

  // Privacy settings state
  const [showPrivacyWarning, setShowPrivacyWarning] = useState(false);
  const [pendingPrivacyMode, setPendingPrivacyMode] = useState<PrivacyMode | null>(null);
  const [currentPrivacyMode, setCurrentPrivacyMode] = useState<PrivacyMode>('summary_only');
  const [currentSensitivity, setCurrentSensitivity] = useState<DataSensitivity>('internal');

  useEffect(() => {
    if (id) {
      fetchWorkflow();
      fetchDatabaseConnections();
      fetchLlmConfigs();
    }
  }, [id]);

  const fetchDatabaseConnections = async () => {
    try {
      setLoadingConnections(true);
      const token = localStorage.getItem('token');
      if (!token) return;

      const response = await fetch('/api/database-connections', {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      const result = await response.json();
      if (result.success) {
        setDatabaseConnections(result.data);
      }
    } catch (err) {
      console.error('Fetch database connections error:', err);
    } finally {
      setLoadingConnections(false);
    }
  };

  const fetchLlmConfigs = async () => {
    try {
      setLoadingLlmConfigs(true);
      const token = localStorage.getItem('token');
      if (!token) return;

      const response = await fetch('/api/llm-configs', {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      const result = await response.json();
      if (Array.isArray(result)) {
        setLlmConfigs(result);
      }
    } catch (err) {
      console.error('Fetch LLM configs error:', err);
    } finally {
      setLoadingLlmConfigs(false);
    }
  };

  const fetchWorkflow = async () => {
    try {
      setLoading(true);
      const token = localStorage.getItem('token');
      if (!token) {
        navigate('/login');
        return;
      }

      const response = await fetch(`/api/workflows/${id}`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error?.message || t.workflows.workflowFetchFailed);
      }

      setWorkflow(result.data);
      const privacyMode = (result.data.privacyMode || 'summary_only') as PrivacyMode;
      const dataSensitivity = (result.data.dataSensitivity || 'internal') as DataSensitivity;
      setCurrentPrivacyMode(privacyMode);
      setCurrentSensitivity(dataSensitivity);
      form.setFieldsValue({
        name: result.data.name,
        description: result.data.description,
        category: result.data.category,
        department: result.data.department,
        isActive: result.data.isActive,
        databaseConnectionId: result.data.databaseConnectionId || undefined,
        engineerModeFlowId: result.data.engineerModeFlowId || undefined,
        engineerModeEnabled: result.data.engineerModeEnabled || false,
        llmConfigId: result.data.llmConfigId || undefined,
        llmPreProcessEnabled: result.data.llmPreProcessEnabled || false,
        llmPreProcessPrompt: result.data.llmPreProcessPrompt || undefined,
        assistantModeEnabled: result.data.assistantModeEnabled || false,
        assistantModePrompt: result.data.assistantModePrompt || undefined,
        rulesMarkdown: result.data.rulesMarkdown || undefined,
        // Privacy settings
        privacyMode: privacyMode,
        dataSensitivity: dataSensitivity,
        logAiAccess: result.data.logAiAccess ?? true,
        showPrivacyWarning: result.data.showPrivacyWarning ?? true,
        // Native Pipeline Engine
        runtimeMode: result.data.runtimeMode || 'flowise',
        nativePipeline: result.data.nativePipeline || undefined,
        nativeLlmConfig: result.data.nativeLlmConfig || undefined,
      });
      setError('');
    } catch (err) {
      console.error('Fetch workflow error:', err);
      setError(err instanceof Error ? err.message : t.workflows.workflowFetchFailed);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (values: any) => {
    try {
      setSaving(true);
      const token = localStorage.getItem('token');

      const response = await fetch(`/api/workflows/${id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(values),
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error?.message || t.workflows.workflowUpdateFailed);
      }

      message.success(t.workflows.workflowUpdated);
      fetchWorkflow();
    } catch (err) {
      console.error('Update workflow error:', err);
      message.error(err instanceof Error ? err.message : t.workflows.workflowUpdateFailed);
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div style={{ textAlign: 'center', padding: '100px 0' }}>
        <Spin size="large" tip={t.common.loading}>
          <div style={{ padding: 50 }} />
        </Spin>
      </div>
    );
  }

  if (error || !workflow) {
    return (
      <Space direction="vertical" size="large" style={{ width: '100%' }}>
        <Link to="/dashboard/workflows">
          <Button icon={<ArrowLeftOutlined />}>
            {t.workflows.backToWorkflows}
          </Button>
        </Link>
        <Alert
          message={t.common.error}
          description={error || t.workflows.workflowNotFound}
          type="error"
          showIcon
        />
      </Space>
    );
  }

  return (
    <div>
      {/* Page Header */}
      <div className="page-title-section" style={{ marginBottom: 24 }}>
        <Link to="/dashboard/workflows">
          <Button icon={<ArrowLeftOutlined />} style={{ marginBottom: 16 }}>
            {t.workflows.backToWorkflows}
          </Button>
        </Link>
        <Title level={2} style={{ margin: 0 }}>{workflow.name}</Title>
        <Text type="secondary">{t.workflows.configureWorkflowSettings}</Text>
      </div>

      {/* Workflow Info Card */}
      <Card
        title={
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div style={{
              width: 32,
              height: 32,
              borderRadius: 8,
              background: 'linear-gradient(135deg, #1890ff, #69c0ff)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}>
              <DatabaseOutlined style={{ color: '#fff', fontSize: 16 }} />
            </div>
            <span>{t.workflows.workflowInfo}</span>
          </div>
        }
        style={{ marginBottom: 24, borderRadius: 16 }}
      >
        <Descriptions column={2} bordered>
          <Descriptions.Item label="ID">
            <Text code copyable={{ text: workflow.id }}>
              {workflow.id}
            </Text>
          </Descriptions.Item>
          <Descriptions.Item label={t.common.status}>
            <Tag
              icon={workflow.isActive ? <CheckCircleOutlined /> : <CloseCircleOutlined />}
              color={workflow.isActive ? 'success' : 'default'}
            >
              {workflow.isActive ? t.workflows.active : t.workflows.inactive}
            </Tag>
          </Descriptions.Item>
          <Descriptions.Item label={t.workflows.executionCount}>
            {workflow.executionCount}
          </Descriptions.Item>
          <Descriptions.Item label={t.workflows.lastExecuted}>
            {workflow.lastExecutedAt ? formatDate(workflow.lastExecutedAt, locale) : '-'}
          </Descriptions.Item>
          <Descriptions.Item label={t.common.createdAt}>
            {formatDate(workflow.createdAt, locale)}
          </Descriptions.Item>
          <Descriptions.Item label={t.common.updatedAt}>
            {formatDate(workflow.updatedAt, locale)}
          </Descriptions.Item>
          <Descriptions.Item label={t.nav.database} span={2}>
            {workflow.databaseConnection ? (
              <Space>
                <Tag color={workflow.databaseConnection.type === 'mssql' ? 'blue' : workflow.databaseConnection.type === 'mysql' ? 'orange' : 'green'}>
                  {workflow.databaseConnection.type.toUpperCase()}
                </Tag>
                <Text>{workflow.databaseConnection.name}</Text>
              </Space>
            ) : (
              <Text type="secondary">{t.workflows.usingDefaultConnection}</Text>
            )}
          </Descriptions.Item>
          <Descriptions.Item label={t.workflows.trainingMode}>
            <Tag
              icon={workflow.engineerModeEnabled ? <ToolOutlined /> : <CloseCircleOutlined />}
              color={workflow.engineerModeEnabled ? 'purple' : 'default'}
            >
              {workflow.engineerModeEnabled ? t.workflows.enabled : t.workflows.disabled}
            </Tag>
          </Descriptions.Item>
          <Descriptions.Item label={t.workflows.trainingModeFlowId}>
            {workflow.engineerModeFlowId ? (
              <Text code copyable={{ text: workflow.engineerModeFlowId }}>
                {workflow.engineerModeFlowId}
              </Text>
            ) : (
              <Text type="secondary">-</Text>
            )}
          </Descriptions.Item>
        </Descriptions>
      </Card>

      {/* Edit Form */}
      <Card
        title={
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div style={{
              width: 32,
              height: 32,
              borderRadius: 8,
              background: 'linear-gradient(135deg, #52c41a, #95de64)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}>
              <SaveOutlined style={{ color: '#fff', fontSize: 16 }} />
            </div>
            <span>{t.workflows.editWorkflow}</span>
          </div>
        }
        style={{ borderRadius: 16 }}
      >
        <Form
          form={form}
          layout="vertical"
          onFinish={handleSubmit}
          autoComplete="off"
        >
          <Form.Item
            label={t.workflows.workflowName}
            name="name"
            rules={[
              { required: true, message: t.workflows.workflowNameRequired },
            ]}
          >
            <Input size="large" />
          </Form.Item>

          <Form.Item
            label={t.common.description}
            name="description"
          >
            <TextArea rows={4} />
          </Form.Item>

          <Form.Item
            label={t.workflows.category}
            name="category"
          >
            <Input placeholder={t.workflows.categoryPlaceholder} />
          </Form.Item>

          <Form.Item
            label={t.workflows.department}
            name="department"
          >
            <Input />
          </Form.Item>

          <Form.Item
            label={t.workflows.activeStatus}
            name="isActive"
            valuePropName="checked"
          >
            <Switch
              checkedChildren={t.workflows.active}
              unCheckedChildren={t.workflows.inactive}
            />
          </Form.Item>

          <Form.Item
            label={
              <Space>
                <DatabaseOutlined />
                <span>{t.nav.database}</span>
              </Space>
            }
            name="databaseConnectionId"
            tooltip={t.workflows.dbConnectionTooltip}
          >
            <Select
              placeholder={t.workflows.useDefaultConnection}
              allowClear
              loading={loadingConnections}
              options={[
                ...databaseConnections.map(conn => ({
                  value: conn.id,
                  label: (
                    <Space>
                      <Tag color={conn.type === 'mssql' ? 'blue' : conn.type === 'mysql' ? 'orange' : 'green'}>
                        {conn.type.toUpperCase()}
                      </Tag>
                      <span>{conn.name}</span>
                      {conn.isDefault && (
                        <Tag color="cyan">{t.workflows.defaultLabel}</Tag>
                      )}
                    </Space>
                  ),
                })),
              ]}
            />
          </Form.Item>

          {/* Training mode section is Flowise-specific (separate chatflow id).
              For native engine, the runtimeMode + nativePipeline picker above
              already exposes user-mode / engineer-mode, so this section is
              hidden. Mirrors the create page's same conditional. */}
          <Form.Item
            noStyle
            shouldUpdate={(prev, curr) => prev.runtimeMode !== curr.runtimeMode}
          >
            {({ getFieldValue }) => getFieldValue('runtimeMode') === 'flowise' && (
              <>
                <Divider>
                  <Space>
                    <ToolOutlined />
                    {t.workflows.trainingMode}
                  </Space>
                </Divider>

                <Form.Item
                  label={t.workflows.enableTrainingMode}
                  name="engineerModeEnabled"
                  valuePropName="checked"
                  extra={
                    <Text type="secondary">
                      {t.workflows.enableTrainingModeDesc}
                    </Text>
                  }
                >
                  <Switch
                    checkedChildren={t.workflows.enabled}
                    unCheckedChildren={t.workflows.disabled}
                  />
                </Form.Item>
              </>
            )}
          </Form.Item>

          <Form.Item
            noStyle
            shouldUpdate={(prevValues, currentValues) =>
              prevValues.engineerModeEnabled !== currentValues.engineerModeEnabled ||
              prevValues.runtimeMode !== currentValues.runtimeMode
            }
          >
            {({ getFieldValue }) => {
              const isFlowise = getFieldValue('runtimeMode') === 'flowise';
              const showField = isFlowise && getFieldValue('engineerModeEnabled');
              return (
              <Form.Item
                label={t.workflows.trainingModeFlowIdLabel}
                name="engineerModeFlowId"
                rules={
                  showField
                    ? [
                        {
                          required: true,
                          message: t.workflows.trainingModeFlowIdRequired,
                        },
                        {
                          pattern: /^[a-zA-Z0-9-_]+$/,
                          message: t.workflows.trainingModeFlowIdInvalid
                        },
                      ]
                    : []
                }
                extra={
                  <Text type="secondary">
                    {t.workflows.trainingModeFlowIdDesc}
                  </Text>
                }
                style={{ display: showField ? 'block' : 'none' }}
              >
                <Input
                  placeholder="e.g., b1c2d3e4-f5g6-7h8i-9j0k-l1m2n3o4p5q6"
                  disabled={!showField}
                />
              </Form.Item>
              );
            }}
          </Form.Item>

          <Divider>
            <Space>
              <RobotOutlined />
              {t.workflows.llmPreProcessing}
            </Space>
          </Divider>

          <Form.Item
            label={t.workflows.enableLlmPreProcess}
            name="llmPreProcessEnabled"
            valuePropName="checked"
            extra={
              <Text type="secondary">
                {t.workflows.enableLlmPreProcessDesc}
              </Text>
            }
          >
            <Switch
              checkedChildren={t.workflows.enabled}
              unCheckedChildren={t.workflows.disabled}
            />
          </Form.Item>

          <Form.Item
            noStyle
            shouldUpdate={(prevValues, currentValues) => prevValues.llmPreProcessEnabled !== currentValues.llmPreProcessEnabled}
          >
            {({ getFieldValue }) => (
              <>
                <Form.Item
                  label={
                    <Space>
                      <RobotOutlined />
                      <span>{t.workflows.llmConfiguration}</span>
                    </Space>
                  }
                  name="llmConfigId"
                  tooltip={t.workflows.llmConfigTooltip}
                  style={{ display: getFieldValue('llmPreProcessEnabled') ? 'block' : 'none' }}
                  rules={
                    getFieldValue('llmPreProcessEnabled')
                      ? [{ required: true, message: t.workflows.selectLlmConfigRequired }]
                      : []
                  }
                >
                  <Select
                    placeholder={t.workflows.selectLlmConfig}
                    allowClear
                    loading={loadingLlmConfigs}
                    disabled={!getFieldValue('llmPreProcessEnabled')}
                    options={[
                      ...llmConfigs.map(config => ({
                        value: config.id,
                        label: (
                          <Space>
                            <Tag color={providerColors[config.provider] || 'default'}>
                              {config.provider.toUpperCase()}
                            </Tag>
                            <span>{config.name}</span>
                            <Text type="secondary">({config.model})</Text>
                            {config.isDefault && (
                              <Tag color="gold">{t.workflows.defaultLabel}</Tag>
                            )}
                          </Space>
                        ),
                      })),
                    ]}
                  />
                </Form.Item>

                <Form.Item
                  label={t.workflows.customPreProcessPrompt}
                  name="llmPreProcessPrompt"
                  style={{ display: getFieldValue('llmPreProcessEnabled') ? 'block' : 'none' }}
                  extra={
                    <Text type="secondary">
                      {t.workflows.customPreProcessPromptDesc}
                    </Text>
                  }
                >
                  <TextArea
                    rows={4}
                    placeholder={t.workflows.customPreProcessPromptPlaceholder}
                    disabled={!getFieldValue('llmPreProcessEnabled')}
                  />
                </Form.Item>
              </>
            )}
          </Form.Item>

          <Divider>
            <Space>
              <RobotOutlined />
              <span>{t.workflows.executionEngine}</span>
            </Space>
          </Divider>

          <Form.Item
            label={t.workflows.runtimeMode}
            name="runtimeMode"
            extra={
              <Text type="secondary">
                {t.workflows.runtimeModeDesc}
              </Text>
            }
          >
            <Radio.Group>
              <Radio value="flowise">{t.workflows.runtimeModeFlowise}</Radio>
              <Radio value="native">{t.workflows.runtimeModeNative}</Radio>
            </Radio.Group>
          </Form.Item>

          <Form.Item
            noStyle
            shouldUpdate={(prevValues, currentValues) => prevValues.runtimeMode !== currentValues.runtimeMode}
          >
            {({ getFieldValue }) =>
              getFieldValue('runtimeMode') === 'native' ? (
                <>
                  <Form.Item
                    label={t.workflows.nativePipeline}
                    name="nativePipeline"
                    extra={
                      <Text type="secondary">
                        {t.workflows.nativePipelineDesc}
                      </Text>
                    }
                  >
                    <Select
                      placeholder={t.workflows.nativePipelinePlaceholder}
                      allowClear
                      options={[
                        { value: 'user-mode', label: t.workflows.nativePipelineUserMode },
                        { value: 'engineer-mode', label: t.workflows.nativePipelineEngineerMode },
                      ]}
                    />
                  </Form.Item>

                  <Form.Item
                    label={t.workflows.sqlGenerationLlm}
                    name={['nativeLlmConfig', 'sqlGen']}
                    extra={
                      <Text type="secondary">
                        {t.workflows.sqlGenerationLlmDesc}
                      </Text>
                    }
                  >
                    <Select
                      placeholder={t.workflows.useDefaultLlm}
                      allowClear
                      loading={loadingLlmConfigs}
                      options={llmConfigs.map(config => ({
                        value: config.id,
                        label: (
                          <Space>
                            <Tag color={providerColors[config.provider] || 'default'}>
                              {config.provider.toUpperCase()}
                            </Tag>
                            <span>{config.name}</span>
                            <Text type="secondary">({config.model})</Text>
                          </Space>
                        ),
                      }))}
                    />
                  </Form.Item>

                  <Form.Item
                    label={t.workflows.sqlCorrectionLlm}
                    name={['nativeLlmConfig', 'sqlFix']}
                    extra={
                      <Text type="secondary">
                        {t.workflows.sqlCorrectionLlmDesc}
                      </Text>
                    }
                  >
                    <Select
                      placeholder={t.workflows.useDefaultLlm}
                      allowClear
                      loading={loadingLlmConfigs}
                      options={llmConfigs.map(config => ({
                        value: config.id,
                        label: (
                          <Space>
                            <Tag color={providerColors[config.provider] || 'default'}>
                              {config.provider.toUpperCase()}
                            </Tag>
                            <span>{config.name}</span>
                            <Text type="secondary">({config.model})</Text>
                          </Space>
                        ),
                      }))}
                    />
                  </Form.Item>

                  <Form.Item
                    label={t.workflows.guidelineGenerationLlm}
                    name={['nativeLlmConfig', 'guidelineGen']}
                    extra={
                      <Text type="secondary">
                        {t.workflows.guidelineGenerationLlmDesc}
                      </Text>
                    }
                  >
                    <Select
                      placeholder={t.workflows.useDefaultLlm}
                      allowClear
                      loading={loadingLlmConfigs}
                      options={llmConfigs.map(config => ({
                        value: config.id,
                        label: (
                          <Space>
                            <Tag color={providerColors[config.provider] || 'default'}>
                              {config.provider.toUpperCase()}
                            </Tag>
                            <span>{config.name}</span>
                            <Text type="secondary">({config.model})</Text>
                          </Space>
                        ),
                      }))}
                    />
                  </Form.Item>

                  <Form.Item
                    label={t.workflows.embeddingModel}
                    name={['nativeLlmConfig', 'embeddingModel']}
                    extra={
                      <Text type="secondary">
                        {t.workflows.embeddingModelDesc}
                      </Text>
                    }
                  >
                    <Select
                      placeholder="gemini-embedding-001"
                      allowClear
                      options={[
                        { value: 'gemini-embedding-001', label: 'Gemini Embedding 001 (stable)' },
                        { value: 'gemini-embedding-2-preview', label: 'Gemini Embedding 2 (preview)' },
                      ]}
                    />
                  </Form.Item>

                  <Form.Item
                    label={t.workflows.embeddingVectorSize}
                    name={['nativeLlmConfig', 'embeddingVectorSize']}
                    extra={
                      <Text type="secondary">
                        {t.workflows.embeddingVectorSizeDesc}
                      </Text>
                    }
                  >
                    <Select
                      placeholder="768"
                      allowClear
                      options={[
                        { value: 256, label: '256' },
                        { value: 384, label: '384' },
                        { value: 512, label: '512' },
                        { value: 768, label: '768 (default)' },
                        { value: 1024, label: '1024' },
                        { value: 3072, label: '3072' },
                      ]}
                    />
                  </Form.Item>
                </>
              ) : null
            }
          </Form.Item>

          <Form.Item
            noStyle
            shouldUpdate={(prevValues, currentValues) =>
              prevValues.llmConfigId !== currentValues.llmConfigId ||
              prevValues.databaseConnectionId !== currentValues.databaseConnectionId ||
              prevValues.assistantModeEnabled !== currentValues.assistantModeEnabled
            }
          >
            {({ getFieldValue, setFieldsValue }) => {
              const hasLlmConfig = !!getFieldValue('llmConfigId');
              const hasDbConnection = !!getFieldValue('databaseConnectionId');
              const canEnableAssistantMode = hasLlmConfig && hasDbConnection;

              // Auto-disable assistant mode if required configs are removed
              if (!canEnableAssistantMode && getFieldValue('assistantModeEnabled')) {
                setTimeout(() => setFieldsValue({ assistantModeEnabled: false }), 0);
              }

              return (
                <>
                  <Divider>
                    <Space>
                      <RobotOutlined style={{ opacity: canEnableAssistantMode ? 1 : 0.5 }} />
                      <span style={{ opacity: canEnableAssistantMode ? 1 : 0.5 }}>
                        {t.workflows.llmAssistantMode}
                      </span>
                    </Space>
                  </Divider>

                  {!canEnableAssistantMode && (
                    <Alert
                      type="info"
                      showIcon
                      style={{ marginBottom: 16 }}
                      message={t.workflows.configRequired}
                      description={`${t.workflows.configRequiredBoth}${!hasLlmConfig ? t.workflows.configRequiredLlm : ''}${!hasLlmConfig && !hasDbConnection ? ' & ' : ''}${!hasDbConnection ? t.workflows.configRequiredDb : ''}`}
                    />
                  )}

                  <Form.Item
                    label={t.workflows.enableAssistantMode}
                    name="assistantModeEnabled"
                    valuePropName="checked"
                    extra={
                      <Text type="secondary">
                        {t.workflows.enableAssistantModeDesc}
                      </Text>
                    }
                  >
                    <Switch
                      checkedChildren={t.workflows.enabled}
                      unCheckedChildren={t.workflows.disabled}
                      disabled={!canEnableAssistantMode}
                    />
                  </Form.Item>

                  {getFieldValue('assistantModeEnabled') && canEnableAssistantMode && (
                    <Form.Item
                      label={t.workflows.customDecomposePrompt}
                      name="assistantModePrompt"
                      extra={
                        <Text type="secondary">
                          {t.workflows.customDecomposePromptDesc}
                        </Text>
                      }
                    >
                      <TextArea
                        rows={6}
                        placeholder={t.workflows.customDecomposePromptPlaceholder}
                      />
                    </Form.Item>
                  )}
                </>
              );
            }}
          </Form.Item>

          <Divider>
            <Space>
              <RobotOutlined />
              <span>Workflow Rules</span>
            </Space>
          </Divider>

          <Form.Item
            label="Workflow Rules (Markdown)"
            name="rulesMarkdown"
            extra={
              <Text type="secondary">
                Authoritative rules injected into the agent system prompt as a cacheable
                system-reminder for chat sessions bound to this workflow. Supports Markdown.
                Leave empty to inject nothing.
              </Text>
            }
          >
            <TextArea
              rows={12}
              placeholder={
                '# Example rules\n\n' +
                '- Always cite the source table and column name.\n' +
                '- Never execute SQL that modifies data.\n' +
                '- Respond in the user\'s language (English / 繁體中文).'
              }
            />
          </Form.Item>

          <Divider>
            <Space>
              <SafetyOutlined />
              {t.workflows.privacyAndSecurity}
            </Space>
          </Divider>

          {/* Privacy Configuration Summary */}
          {workflow && (
            <div style={{ marginBottom: 24 }}>
              <PrivacyConfigSummary workflowId={workflow.id} />
            </div>
          )}

          <Form.Item
            label={t.workflows.dataSensitivityLevel}
            name="dataSensitivity"
            tooltip={t.workflows.dataSensitivityTooltip}
            extra={
              <Text type="secondary">
                {t.workflows.dataSensitivityHint}
              </Text>
            }
          >
            <DataSensitivitySelector
              value={currentSensitivity}
              onChange={(val) => {
                setCurrentSensitivity(val);
                form.setFieldsValue({ dataSensitivity: val });
              }}
            />
          </Form.Item>

          <Form.Item
            label={t.workflows.privacyMode}
            name="privacyMode"
            tooltip={t.workflows.privacyModeTooltip}
          >
            <PrivacyModeSelector
              value={currentPrivacyMode}
              dataSensitivity={currentSensitivity}
              onChange={(newMode) => {
                // Check if this is a less restrictive change
                const modeRisk: Record<PrivacyMode, number> = {
                  zero_data: 1,
                  summary_only: 2,
                  full_ai: 3,
                };
                if (modeRisk[newMode] > modeRisk[currentPrivacyMode]) {
                  setPendingPrivacyMode(newMode);
                  setShowPrivacyWarning(true);
                } else {
                  setCurrentPrivacyMode(newMode);
                  form.setFieldsValue({ privacyMode: newMode });
                }
              }}
            />
          </Form.Item>

          <Form.Item
            label={t.workflows.logAiAccess}
            name="logAiAccess"
            valuePropName="checked"
            extra={
              <Text type="secondary">
                {t.workflows.logAiAccessHint}
              </Text>
            }
          >
            <Switch
              checkedChildren={t.workflows.enabled}
              unCheckedChildren={t.workflows.disabled}
            />
          </Form.Item>

          <Form.Item
            label={t.workflows.showPrivacyWarning}
            name="showPrivacyWarning"
            valuePropName="checked"
            extra={
              <Text type="secondary">
                {t.workflows.showPrivacyWarningHint}
              </Text>
            }
          >
            <Switch
              checkedChildren={t.workflows.enabled}
              unCheckedChildren={t.workflows.disabled}
            />
          </Form.Item>

          <Divider />

          <Form.Item>
            <Space>
              <Button
                type="primary"
                htmlType="submit"
                icon={<SaveOutlined />}
                loading={saving}
                size="large"
              >
                {t.workflows.saveChanges}
              </Button>
              <Button
                size="large"
                onClick={() => navigate('/dashboard/workflows')}
              >
                {t.common.cancel}
              </Button>
            </Space>
          </Form.Item>
        </Form>
      </Card>

      {/* Privacy Warning Modal */}
      <PrivacyWarningModal
        open={showPrivacyWarning}
        currentMode={currentPrivacyMode}
        newMode={pendingPrivacyMode || 'summary_only'}
        dataSensitivity={currentSensitivity}
        workflowName={workflow?.name}
        onConfirm={() => {
          if (pendingPrivacyMode) {
            setCurrentPrivacyMode(pendingPrivacyMode);
            form.setFieldsValue({ privacyMode: pendingPrivacyMode });
          }
          setShowPrivacyWarning(false);
          setPendingPrivacyMode(null);
        }}
        onCancel={() => {
          setShowPrivacyWarning(false);
          setPendingPrivacyMode(null);
        }}
      />
    </div>
  );
}
