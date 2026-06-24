// client/src/pages/dashboard/memory/page.tsx

import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Card,
  Table,
  Button,
  Space,
  Tag,
  Popconfirm,
  message,
  Tabs,
  Statistic,
  Row,
  Col,
  Select,
  Form,
  InputNumber,
  Input,
  Switch,
  Spin,
  Alert,
  Typography,
  Tooltip,
} from 'antd';
import {
  DeleteOutlined,
  EyeInvisibleOutlined,
  EyeOutlined,
  ReloadOutlined,
  DatabaseOutlined,
  UserOutlined,
  AppstoreOutlined,
  SettingOutlined,
  SaveOutlined,
  ClearOutlined,
  QuestionCircleOutlined,
} from '@ant-design/icons';
import { useApp } from '../../../contexts/AppContext';
import { isPlatformOperator } from '../../../lib/auth/role-helpers';
import { memoryApi, workflowApi, llmConfigApi } from '../../../lib/api';

const { Title, Text } = Typography;

interface MemoryFact {
  id: string;
  content: string;
  factType: string;
  accessCount: number;
  isExcluded: boolean;
  createdAt: string;
  lastAccessedAt: string | null;
  sourceSessionId: string | null;
}

interface MemoryStats {
  totalFacts: number;
  userFacts: number;
  workflowFacts: number;
  pendingJobs: number;
}

interface MemoryConfig {
  id?: string;
  llmConfigId: string;
  embeddingModel: string;
  maxMemoriesPerUser: number;
  maxMemoriesPerWorkflow: number;
  pruneThresholdDays: number;
  minAccessCount: number;
  isActive: boolean;
  llmConfig?: {
    id: string;
    name: string;
    provider: string;
    model: string;
  };
}

interface LlmConfig {
  id: string;
  name: string;
  provider: string;
  model: string;
}

export default function MemoryPage() {
  const navigate = useNavigate();
  const { t, canAccessFeature } = useApp();

  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState<MemoryStats | null>(null);
  const [userMemories, setUserMemories] = useState<MemoryFact[]>([]);
  const [workflowMemories, setWorkflowMemories] = useState<MemoryFact[]>([]);
  const [workflows, setWorkflows] = useState<any[]>([]);
  const [selectedWorkflow, setSelectedWorkflow] = useState<string | null>(null);
  const [userPagination, setUserPagination] = useState({ current: 1, pageSize: 20, total: 0 });
  const [workflowPagination, setWorkflowPagination] = useState({ current: 1, pageSize: 20, total: 0 });
  const [isAdmin, setIsAdmin] = useState(false);

  // Settings state
  const [config, setConfig] = useState<MemoryConfig | null>(null);
  const [llmConfigs, setLlmConfigs] = useState<LlmConfig[]>([]);
  const [configLoading, setConfigLoading] = useState(false);
  const [savingConfig, setSavingConfig] = useState(false);
  const [pruning, setPruning] = useState(false);

  const [form] = Form.useForm();

  useEffect(() => {
    checkAuth();
    fetchStats();
    fetchUserMemories();
    fetchWorkflows();
  }, []);

  useEffect(() => {
    if (isAdmin) {
      fetchConfig();
      fetchLlmConfigs();
    }
  }, [isAdmin]);

  const checkAuth = () => {
    const token = localStorage.getItem('token');
    const userStr = localStorage.getItem('user');
    if (!token || !userStr) {
      navigate('/login');
      return;
    }
    const user = JSON.parse(userStr);
    const hasAdminRole = user.roles?.some((r: any) =>
      ['admin', 'supervisor'].includes(r.name)
    );
    setIsAdmin(hasAdminRole);
  };

  const fetchStats = async () => {
    try {
      const res = await memoryApi.getStats();
      if (res.data.success) {
        setStats(res.data.data);
      }
    } catch (error) {
      console.error('Failed to fetch stats:', error);
    }
  };

  const fetchUserMemories = async (page = 1) => {
    setLoading(true);
    try {
      const res = await memoryApi.getUserMemories({ page, limit: 20 });
      if (res.data.success) {
        setUserMemories(res.data.data);
        setUserPagination({
          current: res.data.metadata.page,
          pageSize: res.data.metadata.limit,
          total: res.data.metadata.total,
        });
      }
    } catch (error) {
      message.error(t.memory.loadError);
    } finally {
      setLoading(false);
    }
  };

  const fetchWorkflows = async () => {
    if (!canAccessFeature('ai_chat')) return;
    try {
      const res = await workflowApi.getAll();
      if (res.data.success) {
        setWorkflows(res.data.data);
      }
    } catch {
      // silently skip
    }
  };

  const fetchWorkflowMemories = async (workflowId: string, page = 1) => {
    if (!workflowId) return;
    setLoading(true);
    try {
      const res = await memoryApi.getWorkflowMemories(workflowId, { page, limit: 20 });
      if (res.data.success) {
        setWorkflowMemories(res.data.data);
        setWorkflowPagination({
          current: res.data.metadata.page,
          pageSize: res.data.metadata.limit,
          total: res.data.metadata.total,
        });
      }
    } catch (error) {
      message.error(t.memory.loadError);
    } finally {
      setLoading(false);
    }
  };

  const fetchConfig = async () => {
    setConfigLoading(true);
    try {
      const res = await memoryApi.getConfig();
      if (res.data.success && res.data.data) {
        setConfig(res.data.data);
        form.setFieldsValue(res.data.data);
      }
    } catch (error) {
      console.error('Failed to fetch memory config:', error);
    } finally {
      setConfigLoading(false);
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
      const res = await llmConfigApi.getAll();
      if (Array.isArray(res.data)) {
        setLlmConfigs(res.data);
      } else if (res.data.success) {
        setLlmConfigs(res.data.data);
      }
    } catch {
      // silently skip
    }
  };

  const handleSaveConfig = async (values: any) => {
    setSavingConfig(true);
    try {
      const res = await memoryApi.updateConfig(values);
      if (res.data.success) {
        message.success(t.memory.settings.saveSuccess);
        setConfig(res.data.data);
      }
    } catch (error) {
      message.error(t.memory.settings.saveError);
    } finally {
      setSavingConfig(false);
    }
  };

  const handlePrune = async () => {
    setPruning(true);
    try {
      const res = await memoryApi.triggerPrune();
      if (res.data.success) {
        const result = res.data.data;
        message.success(t.memory.settings.pruneSuccess.replace('{count}', result.prunedCount));
        fetchStats();
        fetchUserMemories(1);
      }
    } catch (error) {
      message.error(t.memory.settings.pruneError);
    } finally {
      setPruning(false);
    }
  };

  const handleDelete = async (factId: string) => {
    try {
      await memoryApi.deleteFact(factId);
      message.success(t.memory.deleteSuccess);
      fetchUserMemories(userPagination.current);
      fetchStats();
    } catch (error) {
      message.error(t.memory.deleteError);
    }
  };

  const handleToggleExclude = async (factId: string) => {
    try {
      await memoryApi.toggleExclude(factId);
      message.success(t.memory.updateSuccess);
      fetchUserMemories(userPagination.current);
    } catch (error) {
      message.error(t.memory.updateError);
    }
  };

  // Wave 3C Phase 2 — MemoryFactType enum: user / feedback / project / reference / unclassified
  const factTypeColors: Record<string, string> = {
    user: 'blue',
    feedback: 'orange',
    project: 'purple',
    reference: 'green',
    unclassified: 'default',
  };

  const getFactTypeLabel = (type: string): string => {
    const labels: Record<string, string> = {
      user: t.memory.factTypes.user,
      feedback: t.memory.factTypes.feedback,
      project: t.memory.factTypes.project,
      reference: t.memory.factTypes.reference,
      unclassified: t.memory.factTypes.unclassified,
    };
    return labels[type] || type;
  };

  const columns = [
    {
      title: t.memory.content,
      dataIndex: 'content',
      key: 'content',
      ellipsis: true,
      width: '35%',
    },
    {
      title: t.memory.type,
      dataIndex: 'factType',
      key: 'factType',
      width: 100,
      render: (type: string) => (
        <Tag color={factTypeColors[type] || 'default'}>
          {getFactTypeLabel(type)}
        </Tag>
      ),
    },
    {
      title: t.memory.sourceSession || 'Session',
      dataIndex: 'sourceSessionId',
      key: 'sourceSessionId',
      width: 100,
      render: (sessionId: string | null) => {
        if (!sessionId) return '-';
        // Show last 8 characters of session ID as a short identifier
        const shortId = sessionId.slice(-8);
        return (
          <Tag color="blue" style={{ fontFamily: 'monospace', fontSize: '11px' }}>
            {shortId}
          </Tag>
        );
      },
    },
    {
      title: t.memory.accessCount,
      dataIndex: 'accessCount',
      key: 'accessCount',
      width: 80,
      sorter: true,
    },
    {
      title: t.memory.created,
      dataIndex: 'createdAt',
      key: 'createdAt',
      width: 140,
      render: (date: string) => {
        const d = new Date(date);
        return `${d.toLocaleDateString()} ${d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;
      },
    },
    {
      title: t.memory.actions,
      key: 'actions',
      width: 100,
      render: (_: any, record: MemoryFact) => (
        <Space>
          <Button
            type="text"
            icon={record.isExcluded ? <EyeOutlined /> : <EyeInvisibleOutlined />}
            onClick={() => handleToggleExclude(record.id)}
            title={record.isExcluded ? t.memory.include : t.memory.exclude}
          />
          <Popconfirm
            title={t.memory.deleteConfirm}
            onConfirm={() => handleDelete(record.id)}
          >
            <Button type="text" danger icon={<DeleteOutlined />} />
          </Popconfirm>
        </Space>
      ),
    },
  ];

  const renderSettingsTab = () => (
    <Spin spinning={configLoading}>
      {!config && !configLoading && (
        <Alert
          message={t.memory.settings.notConfigured}
          description={t.memory.settings.notConfiguredDesc}
          type="info"
          showIcon
          style={{ marginBottom: 24 }}
        />
      )}
      <Form
        form={form}
        layout="vertical"
        onFinish={handleSaveConfig}
        initialValues={{
          embeddingModel: 'gemini-embedding-001',
          maxMemoriesPerUser: 1000,
          maxMemoriesPerWorkflow: 5000,
          pruneThresholdDays: 90,
          minAccessCount: 2,
          isActive: true,
        }}
      >
        <Row gutter={24}>
          <Col span={12}>
            <Form.Item
              name="llmConfigId"
              label={t.memory.settings.llmConfig}
              rules={[{ required: true, message: t.memory.settings.llmConfigRequired }]}
            >
              <Select
                placeholder={t.memory.settings.selectLlmConfig}
                options={llmConfigs.map((c) => ({
                  label: `${c.name} (${c.provider} - ${c.model})`,
                  value: c.id,
                }))}
              />
            </Form.Item>
          </Col>
          <Col span={12}>
            <Form.Item
              name="embeddingModel"
              label={t.memory.settings.embeddingModel}
              rules={[{ required: true }]}
              tooltip={t.memory.settings.embeddingModelTooltip}
            >
              <Input placeholder="gemini-embedding-001" />
            </Form.Item>
          </Col>
        </Row>

        <Row gutter={24}>
          <Col span={12}>
            <Form.Item
              name="maxMemoriesPerUser"
              label={t.memory.settings.maxPerUser}
              rules={[{ required: true, type: 'number', min: 1 }]}
            >
              <InputNumber style={{ width: '100%' }} min={1} max={10000} />
            </Form.Item>
          </Col>
          <Col span={12}>
            <Form.Item
              name="maxMemoriesPerWorkflow"
              label={t.memory.settings.maxPerWorkflow}
              rules={[{ required: true, type: 'number', min: 1 }]}
            >
              <InputNumber style={{ width: '100%' }} min={1} max={50000} />
            </Form.Item>
          </Col>
        </Row>

        <Row gutter={24}>
          <Col span={12}>
            <Form.Item
              name="pruneThresholdDays"
              label={t.memory.settings.pruneThreshold}
              rules={[{ required: true, type: 'number', min: 1 }]}
              tooltip={t.memory.settings.pruneThresholdTooltip}
            >
              <InputNumber style={{ width: '100%' }} min={1} max={365} addonAfter={t.memory.settings.days} />
            </Form.Item>
          </Col>
          <Col span={12}>
            <Form.Item
              name="minAccessCount"
              label={t.memory.settings.minAccessCount}
              rules={[{ required: true, type: 'number', min: 0 }]}
              tooltip={t.memory.settings.minAccessCountTooltip}
            >
              <InputNumber style={{ width: '100%' }} min={0} max={100} />
            </Form.Item>
          </Col>
        </Row>

        <Form.Item
          name="isActive"
          label={t.memory.settings.enabled}
          valuePropName="checked"
        >
          <Switch />
        </Form.Item>

        <Form.Item>
          <Space>
            <Button
              type="primary"
              htmlType="submit"
              icon={<SaveOutlined />}
              loading={savingConfig}
            >
              {t.memory.settings.save}
            </Button>
            <Popconfirm
              title={t.memory.settings.pruneConfirm}
              onConfirm={handlePrune}
            >
              <Button
                icon={<ClearOutlined />}
                loading={pruning}
              >
                {t.memory.settings.prune}
              </Button>
            </Popconfirm>
          </Space>
        </Form.Item>
      </Form>
    </Spin>
  );

  return (
    <div style={{ padding: 24 }}>
      <div className="page-title-section" style={{ marginBottom: 24 }}>
        <Title level={2} style={{ margin: 0 }}>
          <DatabaseOutlined style={{ marginRight: 8 }} />
          {t.memory.title}
          <Tooltip title={t.pageTips.memory}>
            <QuestionCircleOutlined style={{ marginLeft: 8, fontSize: 16, color: '#999', cursor: 'help' }} />
          </Tooltip>
        </Title>
        <Text type="secondary">{t.memory.subtitle}</Text>
      </div>

      {stats && (
        <Row gutter={16} style={{ marginBottom: 24 }}>
          <Col span={6}>
            <Card>
              <Statistic
                title={t.memory.totalMemories}
                value={stats.totalFacts}
                prefix={<DatabaseOutlined />}
              />
            </Card>
          </Col>
          <Col span={6}>
            <Card>
              <Statistic
                title={t.memory.yourMemories}
                value={stats.userFacts}
                prefix={<UserOutlined />}
                valueStyle={{ color: '#1890ff' }}
              />
            </Card>
          </Col>
          <Col span={6}>
            <Card>
              <Statistic
                title={t.memory.workflowMemories}
                value={stats.workflowFacts}
                prefix={<AppstoreOutlined />}
                valueStyle={{ color: '#52c41a' }}
              />
            </Card>
          </Col>
          <Col span={6}>
            <Card>
              <Statistic
                title={t.memory.pendingJobs}
                value={stats.pendingJobs}
                valueStyle={{ color: stats.pendingJobs > 0 ? '#faad14' : '#52c41a' }}
              />
            </Card>
          </Col>
        </Row>
      )}

      <Card>
        <Tabs
          items={[
            {
              key: 'user',
              label: t.memory.myMemories,
              children: (
                <>
                  <div style={{ marginBottom: 16 }}>
                    <Button
                      icon={<ReloadOutlined />}
                      onClick={() => fetchUserMemories(1)}
                    >
                      {t.memory.refresh}
                    </Button>
                  </div>
                  <Table
                    columns={columns}
                    dataSource={userMemories}
                    rowKey="id"
                    loading={loading}
                    pagination={{
                      ...userPagination,
                      onChange: (page) => fetchUserMemories(page),
                    }}
                  />
                </>
              ),
            },
            ...(isAdmin
              ? [
                  {
                    key: 'workflow',
                    label: t.memory.workflowMemories,
                    children: (
                      <>
                        <div style={{ marginBottom: 16 }}>
                          <Space>
                            <Select
                              placeholder={t.memory.selectWorkflow}
                              style={{ width: 300 }}
                              onChange={(value) => {
                                setSelectedWorkflow(value);
                                fetchWorkflowMemories(value);
                              }}
                              options={workflows.map((w) => ({
                                label: w.name,
                                value: w.id,
                              }))}
                            />
                            <Button
                              icon={<ReloadOutlined />}
                              onClick={() =>
                                selectedWorkflow && fetchWorkflowMemories(selectedWorkflow, 1)
                              }
                              disabled={!selectedWorkflow}
                            >
                              {t.memory.refresh}
                            </Button>
                          </Space>
                        </div>
                        <Table
                          columns={columns}
                          dataSource={workflowMemories}
                          rowKey="id"
                          loading={loading}
                          pagination={{
                            ...workflowPagination,
                            onChange: (page) =>
                              selectedWorkflow && fetchWorkflowMemories(selectedWorkflow, page),
                          }}
                        />
                      </>
                    ),
                  },
                  {
                    key: 'settings',
                    label: (
                      <span>
                        <SettingOutlined /> {t.memory.settings.title}
                      </span>
                    ),
                    children: renderSettingsTab(),
                  },
                ]
              : []),
          ]}
        />
      </Card>
    </div>
  );
}
