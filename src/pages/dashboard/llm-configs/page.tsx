import { useEffect, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  Card,
  Table,
  Button,
  Space,
  Typography,
  Modal,
  Form,
  Input,
  Select,
  InputNumber,
  Tag,
  Tabs,
  message,
  Popconfirm,
  Empty,
  Spin,
  Alert,
  Slider,
  Switch,
  Tooltip,
  Divider,
  AutoComplete,
} from 'antd';
import type { TableProps } from 'antd';
import {
  PlusOutlined,
  EditOutlined,
  DeleteOutlined,
  CheckCircleOutlined,
  RobotOutlined,
  ApiOutlined,
  QuestionCircleOutlined,
  StarOutlined,
  GlobalOutlined,
  CloudOutlined,
  SettingOutlined,
} from '@ant-design/icons';
import { useApp } from '@/contexts/AppContext';
import { interpolate } from '@/lib/i18n/utils';
import { isTenantAdminOrPlatform } from '@/lib/auth/role-helpers';
import { llmConfigApi, LlmConfigData, LlmProvider } from '@/lib/api';
import { PageHeader } from '@/components/PageHeader';
import NoPermission from '../components/NoPermission';
import { StopOutlined, DatabaseOutlined } from '@ant-design/icons';
import { lazy, Suspense } from 'react';

const EmbeddingConfigsPanel = lazy(() => import('../embedding-configs/page'));

const { Text } = Typography;
const { TextArea } = Input;

interface LlmConfig {
  id: string;
  name: string;
  provider: string;
  baseUrl?: string;
  model: string;
  temperature?: number;
  maxTokens?: number;
  systemPrompt?: string;
  isGlobal: boolean;
  isDefault: boolean;
  isActive: boolean;
  hasApiKey?: boolean;
  vertexaiEnabled?: boolean;
  vertexaiProject?: string;
  vertexaiLocation?: string;
  hasVertexaiCredentials?: boolean;
  embeddingModel?: string;
  embeddingDimensions?: number;
  microCompactThreshold?: number | null;
  sessionCompactRatio?: number | null;
  sessionL2CycleTrigger?: number | null;
  // Sigtron sidecar integration §2.8 — vendor-specific pass-through body
  extraBody?: Record<string, unknown> | null;
  createdAt: string;
  updatedAt: string;
}

const providerColors: Record<string, string> = {
  ollama: 'green',
  openai: 'blue',
  anthropic: 'orange',
  gemini: 'purple',
  xai: 'red',
};

const providerNames: Record<string, string> = {
  ollama: 'Ollama (Local)',
  openai: 'OpenAI',
  anthropic: 'Anthropic',
  gemini: 'Google Gemini',
  xai: 'xAI (Grok)',
};

export default function LlmConfigsPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  // Bug #8 fix (2026-04-30): the voice admin form's "Add a provider →" link
  // navigates here with `?capability=stt|tts` so the operator lands on a
  // dropdown filtered to the relevant providers (Deepgram, ElevenLabs, etc.)
  // and the chat-only fields (temperature/maxTokens/systemPrompt + the Test
  // Connection button) are hidden, since they're noise for voice configs.
  const rawCapability = searchParams.get('capability');
  const capability: 'chat' | 'stt' | 'tts' | null =
    rawCapability === 'stt' || rawCapability === 'tts' || rawCapability === 'chat'
      ? rawCapability
      : null;
  const isChatCapability = capability === null || capability === 'chat';
  const { locale, t, isDark, tenantRole, isApexHost } = useApp();
  const [configs, setConfigs] = useState<LlmConfig[]>([]);
  const [providers, setProviders] = useState<LlmProvider[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [noPermission, setNoPermission] = useState(false);
  const [modalVisible, setModalVisible] = useState(false);
  const [editingConfig, setEditingConfig] = useState<LlmConfig | null>(null);
  const [form] = Form.useForm();
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [testSuccess, setTestSuccess] = useState(false);
  const [testLatency, setTestLatency] = useState<number | null>(null);
  const [selectedProvider, setSelectedProvider] = useState<LlmProvider | null>(null);
  const watchedProvider = Form.useWatch('provider', form);
  const watchedVertexai = Form.useWatch('vertexaiEnabled', form);
  const autoOpenedRef = useRef(false);

  useEffect(() => {
    const token = localStorage.getItem('token');
    if (!token) {
      navigate('/login');
      return;
    }

    // Check role client-side (avoids 403 in console). Per the LlmConfig
    // multi-tenant migration, tenant_admin on a tenant subdomain may manage
    // their own tenant's configs; platform admins keep cross-tenant access.
    try {
      const userStr = localStorage.getItem('user');
      if (userStr) {
        const user = JSON.parse(userStr);
        const allowed = isTenantAdminOrPlatform(user, tenantRole, isApexHost);
        if (!allowed) {
          setNoPermission(true);
          setLoading(false);
          return;
        }
      }
    } catch { /* proceed to fetch */ }

    fetchConfigs();
    fetchProviders();
  }, [navigate, tenantRole, isApexHost]);

  const fetchConfigs = async () => {
    try {
      setLoading(true);
      setNoPermission(false);
      const response = await llmConfigApi.getAll();
      setConfigs(response.data);
      setError('');
    } catch (err: any) {
      // Check if it's a 403 Forbidden error
      if (err.response?.status === 403) {
        setNoPermission(true);
      } else {
        setError(err.response?.data?.error || t.llmConfigs.fetchFailed);
      }
    } finally {
      setLoading(false);
    }
  };

  const fetchProviders = async () => {
    try {
      const response = await llmConfigApi.getProviders(capability ?? undefined);
      setProviders(response.data);
    } catch (err) {
      console.error('Failed to fetch providers:', err);
    }
  };

  const handleAdd = () => {
    setEditingConfig(null);
    setTestSuccess(false);
    setTestLatency(null);
    setSelectedProvider(null);
    form.resetFields();
    // Pick a sensible default provider for the capability the operator is
    // configuring. For STT, prefer Deepgram (commonly used for realtime);
    // for TTS, prefer ElevenLabs; otherwise default to OpenAI.
    const preferredProvider =
      capability === 'stt' ? 'deepgram' : capability === 'tts' ? 'elevenlabs' : 'openai';
    const initialProvider = providers.find((p) => p.provider === preferredProvider) ?? providers[0];
    form.setFieldsValue({
      provider: initialProvider?.provider ?? 'openai',
      // temperature/maxTokens are chat-only fields; harmless to set on voice
      // configs (server validators ignore them) but the Form.Items themselves
      // are hidden via isChatCapability below.
      temperature: 0.7,
      maxTokens: 4096,
      isGlobal: true,
    });
    setSelectedProvider(initialProvider ?? null);
    setModalVisible(true);
  };

  // Auto-open the create modal when arriving via the voice admin form's
  // "Add a provider →" link (which appends `?capability=stt|tts`). Only
  // fires once per page mount to avoid re-opening if the user closes it.
  useEffect(() => {
    if (autoOpenedRef.current) return;
    if (capability === null) return;
    if (loading) return; // wait for fetchConfigs/fetchProviders to land
    if (providers.length === 0) return;
    autoOpenedRef.current = true;
    handleAdd();
    // handleAdd is stable enough for this one-shot effect; lint-disable next line
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [capability, loading, providers]);

  const handleEdit = async (config: LlmConfig) => {
    setEditingConfig(config);
    setTestSuccess(false);
    setTestLatency(null);

    try {
      const response = await llmConfigApi.getById(config.id);
      const data = response.data;

      const provider = providers.find(p => p.provider === data.provider);
      setSelectedProvider(provider || null);

      form.setFieldsValue({
        name: data.name,
        provider: data.provider,
        apiKey: '', // Don't show existing API key
        baseUrl: data.baseUrl,
        model: data.model,
        temperature: data.temperature ?? 0.7,
        maxTokens: data.maxTokens ?? 4096,
        systemPrompt: data.systemPrompt,
        isGlobal: data.isGlobal,
        isDefault: data.isDefault,
        vertexaiEnabled: data.vertexaiEnabled ?? false,
        vertexaiProject: data.vertexaiProject,
        vertexaiLocation: data.vertexaiLocation,
        vertexaiCredentials: '', // Don't show existing credentials
        embeddingModel: data.embeddingModel,
        embeddingDimensions: data.embeddingDimensions,
        microCompactThreshold: data.microCompactThreshold ?? undefined,
        sessionCompactRatioPercent: data.sessionCompactRatio != null
          ? Math.round(data.sessionCompactRatio * 100)
          : undefined,
        sessionL2CycleTrigger: data.sessionL2CycleTrigger ?? undefined,
        // Sigtron sidecar integration §2.8 — JSON object → 文字（編輯時呈現）
        extraBodyText: data.extraBody != null
          ? JSON.stringify(data.extraBody, null, 2)
          : '',
      });
      setModalVisible(true);
    } catch (err) {
      message.error(t.llmConfigs.loadFailed);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await llmConfigApi.delete(id);
      message.success(t.llmConfigs.deleteSuccess);
      fetchConfigs();
    } catch (err: any) {
      message.error(err.response?.data?.error || t.messages.deleteFailed);
    }
  };

  const handleProviderChange = (providerName: string) => {
    const provider = providers.find(p => p.provider === providerName);
    setSelectedProvider(provider || null);
    setTestSuccess(false);
    setTestLatency(null);

    if (provider) {
      form.setFieldsValue({
        baseUrl: provider.defaultBaseUrl || '',
        model: provider.defaultModels[0] || '',
      });
    }
  };

  const handleTestConnection = async () => {
    try {
      const values = await form.validateFields();
      setTesting(true);
      setTestSuccess(false);
      setTestLatency(null);

      const response = await llmConfigApi.testNew(values);

      if (response.data.success) {
        setTestSuccess(true);
        setTestLatency(response.data.latencyMs);
        message.success(t.llmConfigs.connectionSuccess);
      } else {
        setTestSuccess(false);
        message.error(`${t.llmConfigs.connectionFailed}: ${response.data.message}`);
      }
    } catch (err: any) {
      setTestSuccess(false);
      message.error(err.response?.data?.message || t.llmConfigs.testFailed);
    } finally {
      setTesting(false);
    }
  };

  const handleSave = async () => {
    try {
      const values = await form.validateFields();
      setSaving(true);

      // If editing and no new API key provided, don't send empty apiKey
      if (editingConfig && !values.apiKey) {
        delete values.apiKey;
      }
      // Same for Vertex AI credentials
      if (editingConfig && !values.vertexaiCredentials) {
        delete values.vertexaiCredentials;
      }
      // Convert UI-only percent integer → decimal for the server
      if (values.sessionCompactRatioPercent != null) {
        values.sessionCompactRatio = values.sessionCompactRatioPercent / 100;
      }
      delete values.sessionCompactRatioPercent;

      // Sigtron sidecar integration §2.8 — UI 收 JSON 文字，送出前 parse 成 object。
      // 空字串送 null（清空）；非空必須 parse 過（前面 validator 已守，這裡 try/catch 防 race）。
      const rawExtraBody = (values.extraBodyText ?? '').trim();
      delete values.extraBodyText;
      if (rawExtraBody === '') {
        values.extraBody = null;
      } else {
        try {
          const parsed = JSON.parse(rawExtraBody);
          if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) {
            message.error(t.llmConfigs.extraBodyMustBeObject);
            setSaving(false);
            return;
          }
          values.extraBody = parsed;
        } catch {
          message.error(t.llmConfigs.extraBodyInvalidJson);
          setSaving(false);
          return;
        }
      }

      if (editingConfig) {
        await llmConfigApi.update(editingConfig.id, values);
      } else {
        await llmConfigApi.create(values);
      }

      message.success(t.llmConfigs.configSaved);
      setModalVisible(false);
      fetchConfigs();
    } catch (err: any) {
      message.error(err.response?.data?.error || t.llmConfigs.saveFailed);
    } finally {
      setSaving(false);
    }
  };

  // Calculate stats
  const totalConfigs = configs.length;
  const activeConfigs = configs.filter(c => c.isActive).length;
  const globalConfigs = configs.filter(c => c.isGlobal).length;
  const defaultConfig = configs.find(c => c.isDefault);

  const columns: TableProps<LlmConfig>['columns'] = [
    {
      title: t.llmConfigs.name,
      dataIndex: 'name',
      key: 'name',
      render: (name: string, record: LlmConfig) => (
        <div className="user-avatar-cell">
          <div className={`user-avatar ${providerColors[record.provider] || 'blue'}`}>
            <RobotOutlined style={{ fontSize: 16 }} />
          </div>
          <div className="user-info">
            <div className="user-email" style={{ fontWeight: 600 }}>{name}</div>
            <div className="user-name">
              <Space size={4}>
                {record.isDefault && (
                  <span className="role-tag-enhanced admin" style={{ padding: '2px 6px', fontSize: 11 }}>
                    <StarOutlined /> {t.llmConfigs.default}
                  </span>
                )}
                {record.isGlobal && (
                  <span className="role-tag-enhanced supervisor" style={{ padding: '2px 6px', fontSize: 11 }}>
                    <GlobalOutlined /> {t.llmConfigs.global}
                  </span>
                )}
              </Space>
            </div>
          </div>
        </div>
      ),
    },
    {
      title: t.llmConfigs.provider,
      dataIndex: 'provider',
      key: 'provider',
      width: 150,
      render: (provider: string, record: LlmConfig) => (
        <Space size={4}>
          <span className={`role-tag-enhanced ${provider}`} style={{
            background: `rgba(var(--provider-${provider}-rgb, 24, 144, 255), 0.08)`,
          }}>
            {providerNames[provider] || provider}
          </span>
          {record.vertexaiEnabled && <Tag color="cyan" style={{ fontSize: 10, lineHeight: '16px', padding: '0 4px' }}>{t.llmConfigs.vertexaiEnabled}</Tag>}
        </Space>
      ),
    },
    {
      title: t.llmConfigs.model,
      dataIndex: 'model',
      key: 'model',
      render: (model: string) => (
        <Text code style={{ fontSize: 12, padding: '2px 8px' }}>{model}</Text>
      ),
    },
    {
      title: t.llmConfigs.temperature,
      dataIndex: 'temperature',
      key: 'temperature',
      width: 100,
      align: 'center',
      render: (temp: number) => <Text type="secondary">{temp ?? 0.7}</Text>,
    },
    {
      title: t.common.status,
      dataIndex: 'isActive',
      key: 'isActive',
      width: 100,
      align: 'center',
      render: (isActive: boolean) => (
        <span className={`status-badge ${isActive ? 'status-badge-active' : 'status-badge-disabled'}`}>
          {isActive ? t.llmConfigs.active : t.llmConfigs.inactive}
        </span>
      ),
    },
    {
      title: t.common.actions,
      key: 'actions',
      width: 100,
      align: 'center',
      render: (_, record) => (
        <div className="table-actions">
          <button
            className="table-action-btn"
            title={t.common.edit}
            onClick={() => handleEdit(record)}
          >
            <EditOutlined />
          </button>
          <Popconfirm
            title={t.llmConfigs.deleteConfirm}
            onConfirm={() => handleDelete(record.id)}
            okText={t.common.yes}
            cancelText={t.common.no}
          >
            <button className="table-action-btn danger" title={t.common.delete}>
              <DeleteOutlined />
            </button>
          </Popconfirm>
        </div>
      ),
    },
  ];

  if (loading) {
    return (
      <div style={{ textAlign: 'center', padding: '100px 0' }}>
        <Spin size="large" tip={t.common.loading}>
          <div style={{ padding: 50 }} />
        </Spin>
      </div>
    );
  }

  if (noPermission) {
    return <NoPermission />;
  }

  if (error) {
    return (
      <Alert
        message={t.common.error}
        description={error}
        type="error"
        showIcon
      />
    );
  }

  return (
    <Space direction="vertical" size="large" style={{ width: '100%' }}>
      {/* Page Header — subtitle reflects ?capability= so an operator arriving
          via a voice form's "Add a provider →" link sees STT/TTS providers
          listed instead of the chat-only default. */}
      <PageHeader
        title={t.llmConfigs.title}
        subtitle={
          capability === 'stt'
            ? (t.llmConfigs.subtitleStt ?? 'Configure speech-to-text providers (Deepgram, OpenAI, Qwen, Ollama, custom).')
            : capability === 'tts'
            ? (t.llmConfigs.subtitleTts ?? 'Configure text-to-speech providers (ElevenLabs, OpenAI, Edge TTS, Ollama, custom).')
            : t.llmConfigs.subtitle
        }
        tooltip={t.pageTips.llmConfigs}
      />

      <Tabs
        defaultActiveKey="llm"
        items={[
          {
            key: 'llm',
            label: <span><RobotOutlined /> {t.nav?.llmConfigs || 'LLM'}</span>,
            children: (<>

      {/* B2B Table Container */}
      <div className="b2b-table-container">
        {/* Stats Bar */}
        <div className="b2b-table-stats">
          <div className="b2b-table-stat-item">
            <div className="b2b-table-stat-icon blue">
              <RobotOutlined />
            </div>
            <div className="b2b-table-stat-content">
              <div className="b2b-table-stat-value">{totalConfigs}</div>
              <div className="b2b-table-stat-label">{t.llmConfigs.title}</div>
            </div>
          </div>
          <div className="b2b-table-stat-item">
            <div className="b2b-table-stat-icon green">
              <CheckCircleOutlined />
            </div>
            <div className="b2b-table-stat-content">
              <div className="b2b-table-stat-value">{activeConfigs}</div>
              <div className="b2b-table-stat-label">{t.llmConfigs.active}</div>
            </div>
          </div>
          <div className="b2b-table-stat-item">
            <div className="b2b-table-stat-icon purple">
              <GlobalOutlined />
            </div>
            <div className="b2b-table-stat-content">
              <div className="b2b-table-stat-value">{globalConfigs}</div>
              <div className="b2b-table-stat-label">{t.llmConfigs.global}</div>
            </div>
          </div>
          <div className="b2b-table-stat-item">
            <div className="b2b-table-stat-icon orange">
              <StarOutlined />
            </div>
            <div className="b2b-table-stat-content">
              <div className="b2b-table-stat-value">{defaultConfig ? 1 : 0}</div>
              <div className="b2b-table-stat-label">{t.llmConfigs.default}</div>
            </div>
          </div>
        </div>

        {/* Toolbar */}
        <div className="b2b-table-toolbar">
          <div className="b2b-table-toolbar-left">
            <Text type="secondary">{t.llmConfigs.subtitle}</Text>
          </div>
          <div className="b2b-table-toolbar-right">
            <Button type="primary" icon={<PlusOutlined />} onClick={handleAdd}>
              {t.llmConfigs.createConfig}
            </Button>
          </div>
        </div>

        {/* Table */}
        {configs.length === 0 ? (
          <div style={{ padding: '60px 24px' }}>
            <Empty
              image={Empty.PRESENTED_IMAGE_SIMPLE}
              description={t.llmConfigs.noConfigs}
            >
              <Button type="primary" icon={<PlusOutlined />} onClick={handleAdd}>
                {t.llmConfigs.createConfig}
              </Button>
            </Empty>
          </div>
        ) : (
          <Table<LlmConfig>
            className="b2b-table"
            columns={columns}
            dataSource={configs}
            rowKey="id"
            pagination={false}
          />
        )}

        {/* Footer */}
        <div className="b2b-table-footer">
          <div className="b2b-table-footer-info">
            {totalConfigs} {t.llmConfigs.title}
          </div>
        </div>
      </div>

            </>),
          },
          {
            key: 'embedding',
            label: <span><DatabaseOutlined /> {t.nav?.embeddingConfigs || 'Embedding'}</span>,
            children: (
              <Suspense fallback={<Spin size="large" style={{ display: 'block', margin: '60px auto' }} />}>
                <EmbeddingConfigsPanel />
              </Suspense>
            ),
          },
        ]}
      />

      <Modal
        title={editingConfig ? t.llmConfigs.editConfig : t.llmConfigs.createConfig}
        open={modalVisible}
        onCancel={() => setModalVisible(false)}
        footer={[
          <Button key="cancel" onClick={() => setModalVisible(false)}>
            {t.common.cancel}
          </Button>,
          // Bug #8 (2026-04-30): the test endpoint dispatches via createLlmClient
          // which only knows about chat providers. Hide the button for STT/TTS
          // configs to avoid a 500. Voice connection probing happens later via
          // the realtime smoke flow.
          ...(isChatCapability
            ? [
                <Button
                  key="test"
                  icon={<ApiOutlined />}
                  loading={testing}
                  onClick={handleTestConnection}
                >
                  {t.llmConfigs.testConnection}
                </Button>,
              ]
            : []),
          <Button
            key="save"
            type="primary"
            loading={saving}
            onClick={handleSave}
          >
            {t.common.save}
          </Button>,
        ]}
        width={700}
      >
        <Form
          form={form}
          layout="vertical"
          initialValues={{
            provider: 'openai',
            temperature: 0.7,
            maxTokens: 4096,
            isGlobal: true,
          }}
        >
          <Form.Item
            label={t.llmConfigs.configName}
            name="name"
            rules={[{ required: true, message: t.llmConfigs.nameRequired }]}
          >
            <Input placeholder={t.llmConfigs.namePlaceholder} />
          </Form.Item>

          <Form.Item
            label={t.llmConfigs.provider}
            name="provider"
            rules={[{ required: true }]}
          >
            <Select onChange={handleProviderChange}>
              {providers.map(p => (
                <Select.Option key={p.provider} value={p.provider}>
                  <Space>
                    <Tag color={providerColors[p.provider]}>{p.name}</Tag>
                    {p.requiresApiKey && (
                      <Tooltip title={t.llmConfigs.requiresApiKey}>
                        <QuestionCircleOutlined style={{ color: '#999' }} />
                      </Tooltip>
                    )}
                  </Space>
                </Select.Option>
              ))}
            </Select>
          </Form.Item>

          {selectedProvider?.requiresApiKey && (
            <Form.Item
              label={
                <Space>
                  {t.llmConfigs.apiKey}
                  {editingConfig && (
                    <Tooltip title={t.llmConfigs.apiKeyEditHint}>
                      <QuestionCircleOutlined style={{ color: '#999' }} />
                    </Tooltip>
                  )}
                </Space>
              }
              name="apiKey"
              rules={editingConfig ? [] : [{ required: true, message: t.llmConfigs.apiKeyRequired }]}
            >
              <Input.Password
                placeholder={editingConfig ? t.llmConfigs.apiKeyPlaceholder : 'sk-...'}
              />
            </Form.Item>
          )}

          {watchedProvider === 'gemini' && (
            <>
              <Form.Item
                label={t.llmConfigs.vertexaiToggle}
                name="vertexaiEnabled"
                valuePropName="checked"
              >
                <Switch checkedChildren={t.llmConfigs.vertexaiEnabled} unCheckedChildren={t.llmConfigs.vertexaiDisabled} />
              </Form.Item>

              {watchedVertexai && (
                <>
                  <Form.Item
                    label={t.llmConfigs.vertexaiProject}
                    name="vertexaiProject"
                    rules={[{ required: true, message: t.llmConfigs.vertexaiProjectRequired }]}
                  >
                    <Input placeholder={t.llmConfigs.vertexaiProjectPlaceholder} />
                  </Form.Item>

                  <Form.Item
                    label={t.llmConfigs.vertexaiLocation}
                    name="vertexaiLocation"
                    rules={[{ required: true, message: t.llmConfigs.vertexaiLocationRequired }]}
                  >
                    <Select placeholder={t.llmConfigs.vertexaiLocationPlaceholder}>
                      <Select.Option value="us-central1">us-central1</Select.Option>
                      <Select.Option value="us-east1">us-east1</Select.Option>
                      <Select.Option value="us-west1">us-west1</Select.Option>
                      <Select.Option value="europe-west1">europe-west1</Select.Option>
                      <Select.Option value="europe-west4">europe-west4</Select.Option>
                      <Select.Option value="asia-east1">asia-east1</Select.Option>
                      <Select.Option value="asia-northeast1">asia-northeast1</Select.Option>
                      <Select.Option value="asia-southeast1">asia-southeast1</Select.Option>
                    </Select>
                  </Form.Item>

                  <Form.Item
                    label={
                      <Space>
                        {t.llmConfigs.vertexaiCredentials}
                        {editingConfig && (
                          <Tooltip title={t.llmConfigs.vertexaiCredentialsEditHint}>
                            <QuestionCircleOutlined style={{ color: '#999' }} />
                          </Tooltip>
                        )}
                      </Space>
                    }
                    name="vertexaiCredentials"
                    rules={editingConfig ? [] : [{ required: true, message: t.llmConfigs.vertexaiCredentialsRequired }]}
                  >
                    <TextArea
                      rows={4}
                      placeholder={t.llmConfigs.vertexaiCredentialsPlaceholder}
                      style={{ fontFamily: 'monospace', fontSize: 12 }}
                    />
                  </Form.Item>
                </>
              )}
            </>
          )}

          {(selectedProvider?.requiresBaseUrl || selectedProvider?.provider === 'openai') && (
            // 2026-05-27 fix：openai provider 也顯示 Base URL field（optional）。
            // OpenAI 官方 user 留空用 https://api.openai.com/v1；OpenAI-compat
            // vendors（Sigtron / vLLM 自架 / Together / OpenRouter 等）填 vendor
            // 端 base URL。`requiresBaseUrl=true` 時才強制 required (e.g., ollama)。
            <Form.Item
              label={t.llmConfigs.baseUrl}
              name="baseUrl"
              rules={selectedProvider?.requiresBaseUrl
                ? [{ required: true, message: t.llmConfigs.baseUrlRequired }]
                : []}
              extra={selectedProvider?.provider === 'openai' && !selectedProvider?.requiresBaseUrl
                ? '留空使用 OpenAI 官方 API；OpenAI-compat vendors (Sigtron / vLLM / Together) 填 vendor 端 base URL，例如 https://api.sigtron.ai/v1'
                : undefined}
            >
              <Input placeholder={selectedProvider?.defaultBaseUrl || 'http://localhost:11434'} />
            </Form.Item>
          )}

          <Form.Item
            label={t.llmConfigs.model}
            name="model"
            rules={[{ required: true, message: t.llmConfigs.modelRequired }]}
            extra={selectedProvider?.provider === 'openai'
              ? '從下拉挑 OpenAI 官方 model，或直接輸入 OpenAI-compat vendor 的 model 名稱 (例如 Sigtron 的 qwen3.6-35b-a3b-fp8 / vLLM 自架 / Together / OpenRouter)'
              : undefined}
          >
            {/* 2026-05-27 fix：改用 AutoComplete (既能下拉選預設 model 也能 type
                freeform)。原本是 Select 只允許 defaultModels 內選項,OpenAI-compat
                vendor 的 model 名 (Sigtron qwen3.6-... / vLLM 自架名 / Together)
                完全無法輸入,UI form.validateFields() 卡在「model required」。 */}
            <AutoComplete
              allowClear
              placeholder={t.llmConfigs.modelPlaceholder}
              options={(selectedProvider?.defaultModels || []).map(model => ({
                value: model,
                label: model,
              }))}
              filterOption={(input, option) =>
                String(option?.value ?? '').toLowerCase().includes(input.toLowerCase())
              }
            />
          </Form.Item>

          {/* Bug #8 (2026-04-30): chat-only fields. Voice configs (STT/TTS)
              don't use temperature, maxTokens, or systemPrompt — hide for clarity. */}
          {isChatCapability && (
            <>
              <Space style={{ width: '100%' }} size="middle">
                <Form.Item
                  label={
                    <Space>
                      {t.llmConfigs.temperature}
                      <Tooltip title={t.llmConfigs.temperatureHint}>
                        <QuestionCircleOutlined style={{ color: '#999' }} />
                      </Tooltip>
                    </Space>
                  }
                  name="temperature"
                  style={{ flex: 1 }}
                >
                  <Slider min={0} max={2} step={0.1} marks={{ 0: '0', 0.7: '0.7', 1: '1', 2: '2' }} />
                </Form.Item>

                <Form.Item
                  label={t.llmConfigs.maxTokens}
                  name="maxTokens"
                  style={{ width: 150 }}
                >
                  <InputNumber min={100} max={128000} step={100} style={{ width: '100%' }} />
                </Form.Item>
              </Space>

              <Form.Item
                label={
                  <Space>
                    {t.llmConfigs.systemPromptOptional}
                    <Tooltip title={t.llmConfigs.systemPromptHint}>
                      <QuestionCircleOutlined style={{ color: '#999' }} />
                    </Tooltip>
                  </Space>
                }
                name="systemPrompt"
              >
                <TextArea
                  rows={3}
                  placeholder={t.llmConfigs.systemPromptPlaceholder}
                />
              </Form.Item>

              {/* Sigtron sidecar integration §2.8 — vendor-specific extra body
                  pass-through (e.g. `chat_template_kwargs.enable_thinking=false`).
                  UI 收 JSON 文字，handleSave 內 parse 成 object 後送出。 */}
              <Form.Item
                label={
                  <Space>
                    {t.llmConfigs.extraBody}
                    <Tooltip title={t.llmConfigs.extraBodyHint}>
                      <QuestionCircleOutlined style={{ color: '#999' }} />
                    </Tooltip>
                  </Space>
                }
                name="extraBodyText"
                rules={[
                  {
                    validator: (_rule, value: string | undefined) => {
                      const v = (value ?? '').trim();
                      if (v === '') return Promise.resolve();
                      try {
                        const parsed = JSON.parse(v);
                        if (
                          parsed === null ||
                          typeof parsed !== 'object' ||
                          Array.isArray(parsed)
                        ) {
                          return Promise.reject(
                            new Error(t.llmConfigs.extraBodyMustBeObject),
                          );
                        }
                        return Promise.resolve();
                      } catch {
                        return Promise.reject(
                          new Error(t.llmConfigs.extraBodyInvalidJson),
                        );
                      }
                    },
                  },
                ]}
              >
                <TextArea
                  rows={4}
                  placeholder={t.llmConfigs.extraBodyPlaceholder}
                  style={{ fontFamily: 'monospace', fontSize: 12 }}
                />
              </Form.Item>

              <Divider orientation="left" style={{ fontSize: 13 }}>{t.llmConfigs.memorySection}</Divider>

              <Space size="middle" wrap>
                <Form.Item
                  label={
                    <Space>
                      {t.llmConfigs.microCompactThreshold}
                      <Tooltip title={t.llmConfigs.microCompactThresholdHint}>
                        <QuestionCircleOutlined style={{ color: '#999' }} />
                      </Tooltip>
                    </Space>
                  }
                  name="microCompactThreshold"
                  rules={[{ type: 'number', min: 5, max: 50, message: '範圍 5–50' }]}
                >
                  <InputNumber min={5} max={50} precision={0} placeholder="10" style={{ width: 120 }} />
                </Form.Item>

                <Form.Item
                  label={
                    <Space>
                      {t.llmConfigs.sessionCompactRatio}
                      <Tooltip title={t.llmConfigs.sessionCompactRatioHint}>
                        <QuestionCircleOutlined style={{ color: '#999' }} />
                      </Tooltip>
                    </Space>
                  }
                  name="sessionCompactRatioPercent"
                  rules={[{ type: 'number', min: 10, max: 90, message: '範圍 10–90' }]}
                >
                  <InputNumber
                    min={10} max={90} precision={0} placeholder="40"
                    style={{ width: 120 }}
                    formatter={(v) => v != null ? `${v}%` : ''}
                    parser={(v) => Number(String(v ?? '').replace('%', '')) as unknown as 10}
                  />
                </Form.Item>

                <Form.Item
                  label={
                    <Space>
                      {t.llmConfigs.sessionL2CycleTrigger}
                      <Tooltip title={t.llmConfigs.sessionL2CycleTriggerHint}>
                        <QuestionCircleOutlined style={{ color: '#999' }} />
                      </Tooltip>
                    </Space>
                  }
                  name="sessionL2CycleTrigger"
                  rules={[{ type: 'number', min: 1, max: 10, message: '範圍 1–10' }]}
                >
                  <InputNumber min={1} max={10} precision={0} placeholder="2" style={{ width: 120 }} />
                </Form.Item>
              </Space>
            </>
          )}

          <Space size="large">
            <Form.Item
              label={t.llmConfigs.globalLabel}
              name="isGlobal"
              valuePropName="checked"
            >
              <Switch />
            </Form.Item>

            <Form.Item
              label={t.llmConfigs.setAsDefault}
              name="isDefault"
              valuePropName="checked"
            >
              <Switch />
            </Form.Item>
          </Space>

          {testSuccess && (
            <Alert
              message={t.llmConfigs.connectionSuccess}
              description={testLatency ? `${t.llmConfigs.responseTime}: ${testLatency}ms` : undefined}
              type="success"
              showIcon
              icon={<CheckCircleOutlined />}
              style={{ marginTop: 16 }}
            />
          )}
        </Form>
      </Modal>
    </Space>
  );
}
