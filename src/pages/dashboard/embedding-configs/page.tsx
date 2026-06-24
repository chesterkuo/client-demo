import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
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
  message,
  Popconfirm,
  Empty,
  Spin,
  Alert,
  Switch,
  Tooltip,
} from 'antd';
import type { TableProps } from 'antd';
import {
  PlusOutlined,
  EditOutlined,
  DeleteOutlined,
  CheckCircleOutlined,
  ApiOutlined,
  QuestionCircleOutlined,
  StarOutlined,
  SettingOutlined,
} from '@ant-design/icons';
import { useApp } from '@/contexts/AppContext';
import { isTenantAdminOrPlatform } from '@/lib/auth/role-helpers';
import { embeddingConfigApi, EmbeddingConfigData, EmbeddingProvider } from '@/lib/api';
import NoPermission from '../components/NoPermission';
import { StopOutlined } from '@ant-design/icons';

const { Title, Text } = Typography;

interface EmbeddingConfig {
  id: string;
  name: string;
  provider: string;
  baseUrl?: string;
  model: string;
  dimensions: number;
  isDefault: boolean;
  isActive: boolean;
  hasApiKey?: boolean;
  vertexaiEnabled?: boolean;
  vertexaiProject?: string;
  vertexaiLocation?: string;
  hasVertexaiCredentials?: boolean;
  createdAt: string;
  updatedAt: string;
}

const providerColors: Record<string, string> = {
  gemini: 'purple',
  openai: 'blue',
  ollama: 'green',
  custom: 'orange',
};

const providerNames: Record<string, string> = {
  gemini: 'Google Gemini',
  openai: 'OpenAI',
  ollama: 'Ollama',
  custom: 'Custom API',
};

export default function EmbeddingConfigsPage() {
  const navigate = useNavigate();
  const { locale, t, isDark, tenantRole, isApexHost } = useApp();
  const [configs, setConfigs] = useState<EmbeddingConfig[]>([]);
  const [providers, setProviders] = useState<EmbeddingProvider[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [noPermission, setNoPermission] = useState(false);
  const [modalVisible, setModalVisible] = useState(false);
  const [editingConfig, setEditingConfig] = useState<EmbeddingConfig | null>(null);
  const [form] = Form.useForm();
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [testSuccess, setTestSuccess] = useState(false);
  const [testLatency, setTestLatency] = useState<number | null>(null);
  const [selectedProvider, setSelectedProvider] = useState<EmbeddingProvider | null>(null);
  const watchedProvider = Form.useWatch('provider', form);
  const watchedVertexai = Form.useWatch('vertexaiEnabled', form);

  useEffect(() => {
    const token = localStorage.getItem('token');
    if (!token) {
      navigate('/login');
      return;
    }

    // Embedding configs are tenant-scoped (queries already filtered by
    // tenantId). Allow tenant_admin on subdomain + platform admins on apex.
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
      const response = await embeddingConfigApi.getAll();
      setConfigs(response.data);
      setError('');
    } catch (err: any) {
      if (err.response?.status === 403) {
        setNoPermission(true);
      } else {
        setError(err.response?.data?.error || (t.embeddingConfigs?.fetchFailed || 'Failed to load embedding configurations'));
      }
    } finally {
      setLoading(false);
    }
  };

  const fetchProviders = async () => {
    try {
      const response = await embeddingConfigApi.getProviders();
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
    form.setFieldsValue({
      provider: 'gemini',
      model: 'gemini-embedding-001',
      dimensions: 3072,
    });
    const geminiProvider = providers.find(p => p.provider === 'gemini');
    setSelectedProvider(geminiProvider || null);
    setModalVisible(true);
  };

  const handleEdit = async (config: EmbeddingConfig) => {
    setEditingConfig(config);
    setTestSuccess(false);
    setTestLatency(null);

    try {
      const response = await embeddingConfigApi.getById(config.id);
      const data = response.data;

      const provider = providers.find(p => p.provider === data.provider);
      setSelectedProvider(provider || null);

      form.setFieldsValue({
        name: data.name,
        provider: data.provider,
        apiKey: '', // Don't show existing API key
        baseUrl: data.baseUrl,
        model: data.model,
        dimensions: data.dimensions ?? 3072,
        isDefault: data.isDefault,
        vertexaiEnabled: data.vertexaiEnabled ?? false,
        vertexaiProject: data.vertexaiProject,
        vertexaiLocation: data.vertexaiLocation,
        vertexaiCredentials: '', // Don't show existing credentials
      });
      setModalVisible(true);
    } catch (err) {
      message.error(t.embeddingConfigs?.loadFailed || 'Failed to load configuration');
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await embeddingConfigApi.delete(id);
      message.success(t.embeddingConfigs?.deleteSuccess || 'Configuration deleted');
      fetchConfigs();
    } catch (err: any) {
      message.error(err.response?.data?.error || (t.messages?.deleteFailed || 'Delete failed'));
    }
  };

  const handleProviderChange = (providerName: string) => {
    const provider = providers.find(p => p.provider === providerName);
    setSelectedProvider(provider || null);
    setTestSuccess(false);
    setTestLatency(null);

    // Set defaults from provider metadata
    if (provider) {
      const firstModel = provider.defaultModels?.[0] as any;
      form.setFieldsValue({
        model: firstModel?.model || '',
        baseUrl: (provider as any).defaultBaseUrl || '',
        dimensions: firstModel?.dimensions || provider.defaultDimensions || 3072,
        vertexaiEnabled: false,
      });
    }
  };

  const handleTestConnection = async () => {
    try {
      const values = await form.validateFields();
      setTesting(true);
      setTestSuccess(false);
      setTestLatency(null);

      const response = await embeddingConfigApi.testNew(values);

      if (response.data.success) {
        setTestSuccess(true);
        setTestLatency(response.data.latencyMs);
        message.success(t.embeddingConfigs?.connectionSuccess || 'Connection successful');
      } else {
        setTestSuccess(false);
        message.error(`${t.embeddingConfigs?.connectionFailed || 'Connection failed'}: ${response.data.message}`);
      }
    } catch (err: any) {
      setTestSuccess(false);
      message.error(err.response?.data?.message || (t.embeddingConfigs?.testFailed || 'Test failed'));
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

      if (editingConfig) {
        await embeddingConfigApi.update(editingConfig.id, values);
      } else {
        await embeddingConfigApi.create(values);
      }

      message.success(t.embeddingConfigs?.configSaved || 'Configuration saved');
      setModalVisible(false);
      fetchConfigs();
    } catch (err: any) {
      message.error(err.response?.data?.error || (t.embeddingConfigs?.saveFailed || 'Save failed'));
    } finally {
      setSaving(false);
    }
  };

  // Calculate stats
  const totalConfigs = configs.length;
  const activeConfigs = configs.filter(c => c.isActive).length;
  const defaultConfig = configs.find(c => c.isDefault);

  const columns: TableProps<EmbeddingConfig>['columns'] = [
    {
      title: t.embeddingConfigs?.configName || 'Name',
      dataIndex: 'name',
      key: 'name',
      render: (name: string, record: EmbeddingConfig) => (
        <div className="user-avatar-cell">
          <div className={`user-avatar ${providerColors[record.provider] || 'blue'}`}>
            <SettingOutlined style={{ fontSize: 16 }} />
          </div>
          <div className="user-info">
            <div className="user-email" style={{ fontWeight: 600 }}>{name}</div>
            <div className="user-name">
              <Space size={4}>
                {record.isDefault && (
                  <span className="role-tag-enhanced admin" style={{ padding: '2px 6px', fontSize: 11 }}>
                    <StarOutlined /> {t.embeddingConfigs?.default || 'Default'}
                  </span>
                )}
              </Space>
            </div>
          </div>
        </div>
      ),
    },
    {
      title: t.embeddingConfigs?.provider || 'Provider',
      dataIndex: 'provider',
      key: 'provider',
      width: 150,
      render: (provider: string, record: EmbeddingConfig) => (
        <Space size={4}>
          <span className={`role-tag-enhanced ${provider}`} style={{
            background: `rgba(var(--provider-${provider}-rgb, 24, 144, 255), 0.08)`,
          }}>
            {providerNames[provider] || provider}
          </span>
          {record.vertexaiEnabled && <Tag color="cyan" style={{ fontSize: 10, lineHeight: '16px', padding: '0 4px' }}>{t.embeddingConfigs?.vertexaiEnabled || 'Vertex AI'}</Tag>}
        </Space>
      ),
    },
    {
      title: t.embeddingConfigs?.model || 'Model',
      dataIndex: 'model',
      key: 'model',
      render: (model: string) => (
        <Text code style={{ fontSize: 12, padding: '2px 8px' }}>{model}</Text>
      ),
    },
    {
      title: t.embeddingConfigs?.dimensions || 'Dimensions',
      dataIndex: 'dimensions',
      key: 'dimensions',
      width: 120,
      align: 'center',
      render: (dims: number) => <Text type="secondary">{dims}</Text>,
    },
    {
      title: t.common?.status || 'Status',
      dataIndex: 'isActive',
      key: 'isActive',
      width: 100,
      align: 'center',
      render: (isActive: boolean) => (
        <span className={`status-badge ${isActive ? 'status-badge-active' : 'status-badge-disabled'}`}>
          {isActive ? (t.embeddingConfigs?.active || 'Active') : (t.embeddingConfigs?.inactive || 'Inactive')}
        </span>
      ),
    },
    {
      title: t.common?.actions || 'Actions',
      key: 'actions',
      width: 100,
      align: 'center',
      render: (_, record) => (
        <div className="table-actions">
          <button
            className="table-action-btn"
            title={t.common?.edit || 'Edit'}
            onClick={() => handleEdit(record)}
          >
            <EditOutlined />
          </button>
          <Popconfirm
            title={t.embeddingConfigs?.deleteConfirm || 'Are you sure you want to delete this configuration?'}
            onConfirm={() => handleDelete(record.id)}
            okText={t.common?.yes || 'Yes'}
            cancelText={t.common?.no || 'No'}
          >
            <button className="table-action-btn danger" title={t.common?.delete || 'Delete'}>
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
        <Spin size="large" tip={t.common?.loading || 'Loading...'}>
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
        message={t.common?.error || 'Error'}
        description={error}
        type="error"
        showIcon
      />
    );
  }

  return (
    <Space direction="vertical" size="large" style={{ width: '100%' }}>
      {/* Page Header */}
      <div className="page-title-section">
        <Title level={2} style={{ margin: 0 }}>
          {t.embeddingConfigs?.title || 'Embedding Configurations'}
          <Tooltip title={t.pageTips?.embeddingConfigs || 'Configure embedding models for vector search and document processing.'}>
            <QuestionCircleOutlined style={{ marginLeft: 8, fontSize: 16, color: '#999', cursor: 'help' }} />
          </Tooltip>
        </Title>
        <Text type="secondary">{t.embeddingConfigs?.subtitle || 'Manage embedding model configurations for vector search'}</Text>
      </div>

      {/* B2B Table Container */}
      <div className="b2b-table-container">
        {/* Stats Bar */}
        <div className="b2b-table-stats">
          <div className="b2b-table-stat-item">
            <div className="b2b-table-stat-icon blue">
              <SettingOutlined />
            </div>
            <div className="b2b-table-stat-content">
              <div className="b2b-table-stat-value">{totalConfigs}</div>
              <div className="b2b-table-stat-label">{t.embeddingConfigs?.title || 'Total'}</div>
            </div>
          </div>
          <div className="b2b-table-stat-item">
            <div className="b2b-table-stat-icon green">
              <CheckCircleOutlined />
            </div>
            <div className="b2b-table-stat-content">
              <div className="b2b-table-stat-value">{activeConfigs}</div>
              <div className="b2b-table-stat-label">{t.embeddingConfigs?.active || 'Active'}</div>
            </div>
          </div>
          <div className="b2b-table-stat-item">
            <div className="b2b-table-stat-icon orange">
              <StarOutlined />
            </div>
            <div className="b2b-table-stat-content">
              <div className="b2b-table-stat-value">{defaultConfig ? 1 : 0}</div>
              <div className="b2b-table-stat-label">{t.embeddingConfigs?.default || 'Default'}</div>
            </div>
          </div>
        </div>

        {/* Toolbar */}
        <div className="b2b-table-toolbar">
          <div className="b2b-table-toolbar-left">
            <Text type="secondary">{t.embeddingConfigs?.subtitle || 'Manage embedding model configurations for vector search'}</Text>
          </div>
          <div className="b2b-table-toolbar-right">
            <Button type="primary" icon={<PlusOutlined />} onClick={handleAdd}>
              {t.embeddingConfigs?.createConfig || 'New Embedding Config'}
            </Button>
          </div>
        </div>

        {/* Table */}
        {configs.length === 0 ? (
          <div style={{ padding: '60px 24px' }}>
            <Empty
              image={Empty.PRESENTED_IMAGE_SIMPLE}
              description={t.embeddingConfigs?.noConfigs || 'No embedding configurations yet'}
            >
              <Button type="primary" icon={<PlusOutlined />} onClick={handleAdd}>
                {t.embeddingConfigs?.createConfig || 'New Embedding Config'}
              </Button>
            </Empty>
          </div>
        ) : (
          <Table<EmbeddingConfig>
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
            {totalConfigs} {t.embeddingConfigs?.title || 'Embedding Configurations'}
          </div>
        </div>
      </div>

      <Modal
        title={editingConfig ? (t.embeddingConfigs?.editConfig || 'Edit Embedding Config') : (t.embeddingConfigs?.createConfig || 'New Embedding Config')}
        open={modalVisible}
        onCancel={() => setModalVisible(false)}
        footer={[
          <Button key="cancel" onClick={() => setModalVisible(false)}>
            {t.common?.cancel || 'Cancel'}
          </Button>,
          <Button
            key="test"
            icon={<ApiOutlined />}
            loading={testing}
            onClick={handleTestConnection}
          >
            {t.embeddingConfigs?.testConnection || 'Test Connection'}
          </Button>,
          <Button
            key="save"
            type="primary"
            loading={saving}
            onClick={handleSave}
          >
            {t.common?.save || 'Save'}
          </Button>,
        ]}
        width={700}
      >
        <Form
          form={form}
          layout="vertical"
          initialValues={{
            provider: 'gemini',
            dimensions: 3072,
          }}
        >
          <Form.Item
            label={t.embeddingConfigs?.configName || 'Configuration Name'}
            name="name"
            rules={[{ required: true, message: t.embeddingConfigs?.nameRequired || 'Please enter a name' }]}
          >
            <Input placeholder={t.embeddingConfigs?.namePlaceholder || 'e.g., Production Embedding'} />
          </Form.Item>

          <Form.Item
            label={t.embeddingConfigs?.provider || 'Provider'}
            name="provider"
            rules={[{ required: true }]}
          >
            <Select onChange={handleProviderChange}>
              {providers.map(p => (
                <Select.Option key={p.provider} value={p.provider}>
                  <Space>
                    <Tag color={providerColors[p.provider]}>{p.name}</Tag>
                    {p.requiresApiKey && (
                      <Tooltip title={t.embeddingConfigs?.apiKeyRequired || 'Requires API key'}>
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
                  {t.embeddingConfigs?.apiKey || 'API Key'}
                  {editingConfig && (
                    <Tooltip title={t.embeddingConfigs?.apiKeyEditHint || 'Leave blank to keep existing key'}>
                      <QuestionCircleOutlined style={{ color: '#999' }} />
                    </Tooltip>
                  )}
                </Space>
              }
              name="apiKey"
              rules={editingConfig ? [] : [{ required: true, message: t.embeddingConfigs?.apiKeyRequired || 'API key is required' }]}
            >
              <Input.Password
                placeholder={editingConfig ? (t.embeddingConfigs?.apiKeyPlaceholder || 'Leave blank to keep existing') : 'sk-...'}
              />
            </Form.Item>
          )}

          {/* Custom provider also shows optional API key */}
          {watchedProvider === 'custom' && !selectedProvider?.requiresApiKey && (
            <Form.Item
              label={
                <Space>
                  {t.embeddingConfigs?.apiKey || 'API Key'}
                  <Tooltip title={t.embeddingConfigs?.apiKeyEditHint || 'Optional for custom providers'}>
                    <QuestionCircleOutlined style={{ color: '#999' }} />
                  </Tooltip>
                </Space>
              }
              name="apiKey"
            >
              <Input.Password
                placeholder={editingConfig ? (t.embeddingConfigs?.apiKeyPlaceholder || 'Leave blank to keep existing') : 'sk-... (optional)'}
              />
            </Form.Item>
          )}

          {selectedProvider?.requiresBaseUrl && (
            <Form.Item
              label={t.embeddingConfigs?.baseUrl || 'Base URL'}
              name="baseUrl"
              rules={[{ required: true, message: t.embeddingConfigs?.baseUrlRequired || 'Base URL is required' }]}
            >
              <Input placeholder={
                watchedProvider === 'ollama'
                  ? 'http://localhost:11434'
                  : watchedProvider === 'custom'
                    ? 'https://api.example.com/v1/embeddings'
                    : selectedProvider?.defaultBaseUrl || 'http://localhost:11434'
              } />
            </Form.Item>
          )}

          {watchedProvider === 'gemini' && (
            <>
              <Form.Item
                label={t.embeddingConfigs?.vertexaiToggle || 'Vertex AI Mode'}
                name="vertexaiEnabled"
                valuePropName="checked"
              >
                <Switch
                  checkedChildren={t.embeddingConfigs?.vertexaiEnabled || 'Vertex AI'}
                  unCheckedChildren={t.embeddingConfigs?.vertexaiDisabled || 'Standard API'}
                />
              </Form.Item>

              {watchedVertexai && (
                <>
                  <Form.Item
                    label={t.embeddingConfigs?.vertexaiProject || 'Vertex AI Project'}
                    name="vertexaiProject"
                    rules={[{ required: true, message: t.embeddingConfigs?.vertexaiProjectRequired || 'Project ID is required' }]}
                  >
                    <Input placeholder={t.embeddingConfigs?.vertexaiProjectPlaceholder || 'your-gcp-project-id'} />
                  </Form.Item>

                  <Form.Item
                    label={t.embeddingConfigs?.vertexaiLocation || 'Vertex AI Location'}
                    name="vertexaiLocation"
                    rules={[{ required: true, message: t.embeddingConfigs?.vertexaiLocationRequired || 'Location is required' }]}
                  >
                    <Select placeholder={t.embeddingConfigs?.vertexaiLocationPlaceholder || 'Select a region'}>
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
                        {t.embeddingConfigs?.vertexaiCredentials || 'Vertex AI Credentials (JSON)'}
                        {editingConfig && (
                          <Tooltip title={t.embeddingConfigs?.vertexaiCredentialsEditHint || 'Leave blank to keep existing credentials'}>
                            <QuestionCircleOutlined style={{ color: '#999' }} />
                          </Tooltip>
                        )}
                      </Space>
                    }
                    name="vertexaiCredentials"
                    rules={editingConfig ? [] : [{ required: true, message: t.embeddingConfigs?.vertexaiCredentialsRequired || 'Credentials JSON is required' }]}
                  >
                    <Input.TextArea
                      rows={4}
                      placeholder={t.embeddingConfigs?.vertexaiCredentialsPlaceholder || '{ "type": "service_account", ... }'}
                      style={{ fontFamily: 'monospace', fontSize: 12 }}
                    />
                  </Form.Item>
                </>
              )}
            </>
          )}

          <Form.Item
            label={t.embeddingConfigs?.model || 'Model'}
            name="model"
            rules={[{ required: true, message: t.embeddingConfigs?.modelPlaceholder || 'Model is required' }]}
          >
            {selectedProvider?.defaultModels && selectedProvider.defaultModels.length > 0 ? (
              <Select
                showSearch
                allowClear
                placeholder={t.embeddingConfigs?.modelPlaceholder || 'Select embedding model'}
                onChange={(value: string) => {
                  const modelInfo = selectedProvider?.defaultModels?.find((m: any) => m.model === value);
                  if (modelInfo) {
                    form.setFieldsValue({ dimensions: modelInfo.dimensions });
                  }
                }}
              >
                {selectedProvider.defaultModels.map((m: any) => (
                  <Select.Option key={m.model} value={m.model}>
                    {m.model} — {m.description}
                  </Select.Option>
                ))}
              </Select>
            ) : (
              <Input placeholder={t.embeddingConfigs?.modelPlaceholder || 'Enter model name'} />
            )}
          </Form.Item>

          <Form.Item
            label={t.embeddingConfigs?.dimensions || 'Dimensions'}
            name="dimensions"
            rules={[{ required: true, message: t.embeddingConfigs?.dimensionsPlaceholder || 'Dimensions is required' }]}
          >
            <InputNumber
              min={1}
              max={65536}
              style={{ width: '100%' }}
              placeholder={t.embeddingConfigs?.dimensionsPlaceholder || 'e.g., 3072'}
            />
          </Form.Item>

          <Form.Item
            label={t.embeddingConfigs?.isDefault || 'Set as Default'}
            name="isDefault"
            valuePropName="checked"
          >
            <Switch />
          </Form.Item>

          {testSuccess && (
            <Alert
              message={t.embeddingConfigs?.connectionSuccess || 'Connection successful'}
              description={testLatency ? `${t.embeddingConfigs?.responseTime || 'Response time'}: ${testLatency}ms` : undefined}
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
