import { useEffect, useMemo, useState } from 'react';
import {
  Button,
  Empty,
  Form,
  Input,
  Modal,
  Popconfirm,
  Select,
  Space,
  Spin,
  Switch,
  Table,
  Tag,
  Typography,
  Alert,
} from 'antd';
import type { TableProps } from 'antd';
import {
  CheckCircleOutlined,
  DeleteOutlined,
  EditOutlined,
  PlusOutlined,
  ReloadOutlined,
  RobotOutlined,
  StopOutlined,
} from '@ant-design/icons';
import { useApp } from '@/contexts/AppContext';
import { isTenantAdminOrPlatform } from '@/lib/auth/role-helpers';
import { adminTenantsApi, agentConfigApi, agentSkillsApi, llmConfigApi, workflowApi, databaseConnectionsApi } from '@/lib/api';
import NoPermission from '../components/NoPermission';
import ChannelBindingSection from './channel-binding';
import CommunicationMatrix from './communication-matrix';

const { Title, Text } = Typography;
const { TextArea } = Input;

// Tenant Industry Pack Phase 5.5: tool names available for `enabledTools` Select.
// Kept as a top-level constant so we can map() them with per-tenant pool gating.
// Used as a fallback when the tenant pool fetch is loading or fails (apex host /
// 403 / 5xx) so the page stays usable.
const ENABLED_TOOL_NAMES = [
  'ask_agent', 'ask_agent_async', 'schedule_task', 'list_scheduled_tasks',
  'rca_analysis', 'execute_workflow', 'search_documents', 'memory_recall',
  'load_memory', 'load_skill', 'run_skill_script', 'list_resources',
  'deep_document_query', 'compact_conversation', 'task_create', 'task_list',
  'task_approve', 'task_status', 'read_task_result',
] as const;

// Tenant Industry Pack F.3: loop-critical tools are always-on at runtime and
// must NEVER appear in the enabledTools dropdown — they cannot be selected
// (or deselected) by admins.
const LOOP_CRITICAL_TOOL_NAMES = new Set<string>([
  'tool_search', 'read_tool_result', 'enter_plan_mode', 'exit_plan_mode',
]);

interface AgentConfig {
  id: string;
  name: string;
  description?: string;
  type: 'master' | 'child';
  parentId?: string;
  parent?: { id: string; name: string };
  isActive: boolean;
  llmConfigId?: string;
  llmConfig?: { id: string; name: string };
  systemPrompt?: string;
  canAccessDocuments: boolean;
  documentScope?: string[];
  documentScopeAll?: boolean;
  workflowIds: string[];
  databaseIds: string[];
  skillIds: string[];
  autoExecuteTasks: boolean;
  enabledTools?: string[] | null;
  _count?: { workflows: number; databases: number };
  createdAt: string;
  updatedAt: string;
}

export default function AgentConfigPage() {
  const { t, isDark, tenantRole, isApexHost, activeTenantId } = useApp();
  const ac = t?.agentConfig;

  const [configs, setConfigs] = useState<AgentConfig[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [noPermission, setNoPermission] = useState(false);
  const [modalVisible, setModalVisible] = useState(false);
  const [editingConfig, setEditingConfig] = useState<AgentConfig | null>(null);
  const [form] = Form.useForm();
  const [saving, setSaving] = useState(false);
  const [selectedType, setSelectedType] = useState<'master' | 'child'>('master');

  const [masterConfigs, setMasterConfigs] = useState<AgentConfig[]>([]);
  const [workflows, setWorkflows] = useState<any[]>([]);
  const [databases, setDatabases] = useState<any[]>([]);
  const [llmConfigs, setLlmConfigs] = useState<any[]>([]);
  const [skills, setSkills] = useState<any[]>([]);
  // Tenant Industry Pack Phase 5.5: resolved tool pool for current tenant.
  // Empty Set = loading or fetch failed → no red flags shown (don't block editing).
  const [tenantPool, setTenantPool] = useState<Set<string>>(new Set());
  // Full registry (pool ∪ availableForAddition). On apex host the platform admin
  // edits configs across tenants, so the dropdown should expose every registered
  // tool — not just the apex-sentinel tenant's pool, which is core-only.
  const [allRegisteredTools, setAllRegisteredTools] = useState<Set<string>>(new Set());
  // Tenant Industry Pack F.4: bumped to manually re-fetch the pool when an
  // admin saves industry-tool changes in another tab.
  const [poolRefreshNonce, setPoolRefreshNonce] = useState(0);

  useEffect(() => {
    try {
      const userStr = localStorage.getItem('user');
      if (userStr) {
        const user = JSON.parse(userStr);
        const hasAccess = isTenantAdminOrPlatform(user, tenantRole, isApexHost);
        if (!hasAccess) {
          setNoPermission(true);
          setLoading(false);
          return;
        }
      }
    } catch { /* proceed */ }

    fetchConfigs();
    fetchSupportingData();
  }, [tenantRole, isApexHost]);

  // Tenant Industry Pack Phase 5.5: fetch resolved tool pool to red-flag
  // `enabledTools` entries that fall outside the current tenant's pool.
  useEffect(() => {
    const tid = activeTenantId ?? 'default';
    let cancelled = false;
    adminTenantsApi
      .getIndustryTools(tid)
      .then((r) => {
        if (cancelled) return;
        const envelope = r.data?.data ?? r.data;
        const poolList: Array<{ name: string }> = envelope?.pool ?? [];
        const availList: Array<{ name: string }> = envelope?.availableForAddition ?? [];
        const poolNames = poolList.map((tool) => tool.name);
        const allNames = [...poolNames, ...availList.map((t) => t.name)];
        setTenantPool(new Set<string>(poolNames));
        setAllRegisteredTools(new Set<string>(allNames));
      })
      .catch(() => {
        // API failure (e.g. non-admin viewer somehow on this page, or 5xx):
        // leave both empty so no red flags are shown — don't block editing.
        if (!cancelled) {
          setTenantPool(new Set());
          setAllRegisteredTools(new Set());
        }
      });
    return () => {
      cancelled = true;
    };
  }, [activeTenantId, poolRefreshNonce]);

  // Tenant Industry Pack F.3: dropdown options derived from the tool registry,
  // excluding loop-critical tools. Source picked by host context:
  //   - apex (activeTenantId === null) → full registry, so a platform admin
  //     editing a config bound to any tenant can pick industry-tagged tools
  //     (e.g. query_competitor_courses for an education-industry agent).
  //     Tools outside the apex sentinel's pool are still red-flagged so the
  //     admin sees they won't apply to that specific tenant at runtime.
  //   - tenant subdomain → the tenant's resolved pool only.
  // Falls back to ENABLED_TOOL_NAMES (sorted to match the pool path) when both
  // sets are empty (loading / fetch failed) so the page stays usable.
  const enabledToolOptions = useMemo<string[]>(() => {
    const fallback = [...ENABLED_TOOL_NAMES].sort();
    if (tenantPool.size === 0 && allRegisteredTools.size === 0) return fallback;
    const source = activeTenantId == null ? allRegisteredTools : tenantPool;
    if (source.size === 0) return fallback;
    return Array.from(source)
      .filter((n) => !LOOP_CRITICAL_TOOL_NAMES.has(n))
      .sort();
  }, [tenantPool, allRegisteredTools, activeTenantId]);

  const fetchConfigs = async () => {
    try {
      setLoading(true);
      const res = await agentConfigApi.getAll();
      const data = res.data?.data || res.data || [];
      setConfigs(Array.isArray(data) ? data : []);
      setMasterConfigs((Array.isArray(data) ? data : []).filter((c: AgentConfig) => c.type === 'master' && c.isActive));
      setError('');
    } catch (err: any) {
      if (err.response?.status === 403) {
        setNoPermission(true);
      } else {
        setError(err.response?.data?.error || ac?.loadError || 'Failed to load agent configs');
      }
    } finally {
      setLoading(false);
    }
  };

  const fetchSupportingData = async () => {
    try {
      const [wfRes, dbRes, llmRes, skRes] = await Promise.allSettled([
        workflowApi.getAll(),
        databaseConnectionsApi.getAll(),
        llmConfigApi.getAll(),
        agentSkillsApi.getAll(),
      ]);
      if (wfRes.status === 'fulfilled') {
        const wfData = wfRes.value.data?.data || wfRes.value.data || [];
        setWorkflows(Array.isArray(wfData) ? wfData : []);
      }
      if (dbRes.status === 'fulfilled') {
        const dbData = dbRes.value.data?.data || dbRes.value.data || [];
        setDatabases(Array.isArray(dbData) ? dbData : []);
      }
      if (llmRes.status === 'fulfilled') {
        const llmData = llmRes.value.data?.data || llmRes.value.data || [];
        setLlmConfigs(Array.isArray(llmData) ? llmData : []);
      }
      if (skRes.status === 'fulfilled') {
        const skData = skRes.value.data?.data || skRes.value.data || [];
        setSkills(Array.isArray(skData) ? skData : []);
      }
    } catch { /* ignore */ }
  };

  const handleAdd = () => {
    setEditingConfig(null);
    setSelectedType('master');
    form.resetFields();
    form.setFieldsValue({ type: 'master', isActive: true, canAccessDocuments: true, autoExecuteTasks: false, skillIds: [], documentScope: [], documentScopeAll: false });
    setModalVisible(true);
  };

  const handleEdit = (config: AgentConfig) => {
    setEditingConfig(config);
    setSelectedType(config.type);
    form.setFieldsValue({
      name: config.name,
      description: config.description,
      type: config.type,
      parentId: config.parentId,
      isActive: config.isActive,
      canAccessDocuments: config.canAccessDocuments,
      llmConfigId: config.llmConfigId,
      systemPrompt: config.systemPrompt,
      workflowIds: config.workflowIds || [],
      databaseIds: config.databaseIds || [],
      skillIds: config.skillIds || [],
      autoExecuteTasks: config.autoExecuteTasks ?? false,
      documentScope: config.documentScope || [],
      documentScopeAll: config.documentScopeAll ?? false,
      enabledTools: config.enabledTools ?? undefined,
    });
    setModalVisible(true);
  };

  const handleDelete = async (id: string) => {
    try {
      await agentConfigApi.delete(id);
      fetchConfigs();
    } catch (err: any) {
      console.error('Failed to delete agent config:', err);
    }
  };

  const handleToggleActive = async (config: AgentConfig) => {
    try {
      await agentConfigApi.update(config.id, { isActive: !config.isActive });
      fetchConfigs();
    } catch (err: any) {
      console.error('Failed to toggle agent config status:', err);
    }
  };

  const handleSave = async () => {
    try {
      const values = await form.validateFields();
      setSaving(true);

      if (editingConfig) {
        await agentConfigApi.update(editingConfig.id, values);
      } else {
        await agentConfigApi.create(values);
      }

      setModalVisible(false);
      fetchConfigs();
    } catch (err: any) {
      console.error('Failed to save agent config:', err);
    } finally {
      setSaving(false);
    }
  };

  const totalConfigs = configs.length;
  const activeConfigs = configs.filter(c => c.isActive).length;
  const masterCount = configs.filter(c => c.type === 'master').length;
  const childCount = configs.filter(c => c.type === 'child').length;

  const columns: TableProps<AgentConfig>['columns'] = [
    {
      title: ac?.name || 'Name',
      dataIndex: 'name',
      key: 'name',
      render: (name: string, record: AgentConfig) => (
        <div className="user-avatar-cell">
          <div className={`user-avatar ${record.type === 'master' ? 'purple' : 'blue'}`}>
            <RobotOutlined style={{ fontSize: 16 }} />
          </div>
          <div className="user-info">
            <div className="user-email" style={{ fontWeight: 600 }}>{name}</div>
            {record.description && (
              <div className="user-name" style={{ color: isDark ? 'rgba(255,255,255,0.45)' : 'rgba(0,0,0,0.45)', fontSize: 12 }}>
                {record.description}
              </div>
            )}
          </div>
        </div>
      ),
    },
    {
      title: ac?.type || 'Type',
      dataIndex: 'type',
      key: 'type',
      width: 120,
      render: (type: string) => (
        <Tag color={type === 'master' ? 'purple' : 'blue'}>
          {type === 'master' ? (ac?.master || 'Master') : (ac?.child || 'Child')}
        </Tag>
      ),
    },
    {
      title: ac?.parent || 'Parent',
      key: 'parent',
      width: 160,
      render: (_: any, record: AgentConfig) => (
        record.parent ? (
          <Text type="secondary" style={{ fontSize: 12 }}>{record.parent.name}</Text>
        ) : (
          <Text type="secondary" style={{ fontSize: 12 }}>—</Text>
        )
      ),
    },
    {
      title: ac?.workflows || 'Workflows',
      key: 'workflows',
      width: 100,
      align: 'center',
      render: (_: any, record: AgentConfig) => (
        <Tag>{record._count?.workflows ?? (record.workflowIds?.length ?? 0)}</Tag>
      ),
    },
    {
      title: ac?.databases || 'Databases',
      key: 'databases',
      width: 100,
      align: 'center',
      render: (_: any, record: AgentConfig) => (
        <Tag>{record._count?.databases ?? (record.databaseIds?.length ?? 0)}</Tag>
      ),
    },
    {
      title: ac?.llmConfig || 'LLM Config',
      key: 'llmConfig',
      width: 160,
      render: (_: any, record: AgentConfig) => (
        record.llmConfig ? (
          <Text style={{ fontSize: 12 }}>{record.llmConfig.name}</Text>
        ) : (
          <Text type="secondary" style={{ fontSize: 12 }}>—</Text>
        )
      ),
    },
    {
      title: t?.common?.status || 'Status',
      dataIndex: 'isActive',
      key: 'isActive',
      width: 110,
      align: 'center',
      render: (isActive: boolean, record: AgentConfig) => (
        <Switch
          size="small"
          checked={isActive}
          onChange={() => handleToggleActive(record)}
          checkedChildren={ac?.active || 'Active'}
          unCheckedChildren={ac?.inactive || 'Inactive'}
        />
      ),
    },
    {
      title: t?.documentScope?.scopeTags || 'Doc Scope',
      key: 'docScope',
      width: 160,
      render: (_: any, record: AgentConfig) => {
        if (!record.canAccessDocuments) return <Text type="secondary">—</Text>;
        if (record.documentScopeAll) return <Tag color="blue">{t?.documentScope?.all || 'All'}</Tag>;
        const tags = record.documentScope || [];
        if (tags.length === 0) return <Tag>{t?.documentScope?.global || 'Global'}</Tag>;
        return <Space wrap size={4}>{tags.map((tag: string) => <Tag key={tag} color="green">{tag}</Tag>)}</Space>;
      },
    },
    {
      title: t?.common?.actions || 'Actions',
      key: 'actions',
      width: 90,
      align: 'center',
      render: (_, record) => (
        <div className="table-actions">
          <button
            className="table-action-btn"
            title={t?.common?.edit || 'Edit'}
            onClick={() => handleEdit(record)}
          >
            <EditOutlined />
          </button>
          <Popconfirm
            title={ac?.deleteConfirm || 'Delete this agent?'}
            onConfirm={() => handleDelete(record.id)}
            okText={t?.common?.yes || 'Yes'}
            cancelText={t?.common?.no || 'No'}
          >
            <button className="table-action-btn danger" title={t?.common?.delete || 'Delete'}>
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
        <Spin size="large" tip={t?.common?.loading || 'Loading...'}>
          <div style={{ padding: 50 }} />
        </Spin>
      </div>
    );
  }

  if (noPermission) {
    return <NoPermission />;
  }

  if (error) {
    return <Alert message={t?.common?.error || 'Error'} description={error} type="error" showIcon />;
  }

  return (
    <Space direction="vertical" size="large" style={{ width: '100%' }}>
      {/* Page Header */}
      <div className="page-title-section">
        <Title level={2} style={{ margin: 0 }}>
          <RobotOutlined style={{ marginRight: 8 }} />
          {ac?.title || 'Agent Config'}
        </Title>
        <Text type="secondary">{ac?.subtitle || 'Manage master and child agent configurations'}</Text>
      </div>

      {/* B2B Table Container */}
      <div className="b2b-table-container">
        {/* Stats Bar */}
        <div className="b2b-table-stats">
          <div className="b2b-table-stat-item">
            <div className="b2b-table-stat-icon blue"><RobotOutlined /></div>
            <div className="b2b-table-stat-content">
              <div className="b2b-table-stat-value">{totalConfigs}</div>
              <div className="b2b-table-stat-label">{ac?.total || 'Total'}</div>
            </div>
          </div>
          <div className="b2b-table-stat-item">
            <div className="b2b-table-stat-icon green"><CheckCircleOutlined /></div>
            <div className="b2b-table-stat-content">
              <div className="b2b-table-stat-value">{activeConfigs}</div>
              <div className="b2b-table-stat-label">{ac?.active || 'Active'}</div>
            </div>
          </div>
          <div className="b2b-table-stat-item">
            <div className="b2b-table-stat-icon purple"><RobotOutlined /></div>
            <div className="b2b-table-stat-content">
              <div className="b2b-table-stat-value">{masterCount}</div>
              <div className="b2b-table-stat-label">{ac?.master || 'Master'}</div>
            </div>
          </div>
          <div className="b2b-table-stat-item">
            <div className="b2b-table-stat-icon orange"><RobotOutlined /></div>
            <div className="b2b-table-stat-content">
              <div className="b2b-table-stat-value">{childCount}</div>
              <div className="b2b-table-stat-label">{ac?.child || 'Child'}</div>
            </div>
          </div>
        </div>

        {/* Toolbar */}
        <div className="b2b-table-toolbar">
          <div className="b2b-table-toolbar-left">
            <Text type="secondary">{ac?.emptyHint || 'Configure agents for multi-agent orchestration'}</Text>
          </div>
          <div className="b2b-table-toolbar-right">
            <Button type="primary" icon={<PlusOutlined />} onClick={handleAdd}>
              {ac?.createAgent || 'Create Agent'}
            </Button>
          </div>
        </div>

        {/* Table */}
        {configs.length === 0 ? (
          <div style={{ padding: '60px 24px' }}>
            <Empty
              image={Empty.PRESENTED_IMAGE_SIMPLE}
              description={ac?.noAgents || 'No agents configured'}
            >
              <Button type="primary" icon={<PlusOutlined />} onClick={handleAdd}>
                {ac?.createAgent || 'Create Agent'}
              </Button>
            </Empty>
          </div>
        ) : (
          <Table<AgentConfig>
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
            {totalConfigs} {ac?.title || 'Agent Configs'}
          </div>
        </div>
      </div>

      {/* Channel Binding Section */}
      <div style={{ marginTop: 24 }}>
        <ChannelBindingSection />
      </div>

      {/* Communication Matrix Section */}
      <div style={{ marginTop: 24 }}>
        <CommunicationMatrix />
      </div>

      {/* Create/Edit Modal */}
      <Modal
        title={editingConfig ? (ac?.editAgent || 'Edit Agent') : (ac?.createAgent || 'Create Agent')}
        open={modalVisible}
        onCancel={() => setModalVisible(false)}
        footer={[
          <Button key="cancel" onClick={() => setModalVisible(false)}>
            {t?.common?.cancel || 'Cancel'}
          </Button>,
          <Button key="save" type="primary" loading={saving} onClick={handleSave}>
            {t?.common?.save || 'Save'}
          </Button>,
        ]}
        width={680}
        className="b2b-modal"
      >
        <Form form={form} layout="vertical" initialValues={{ type: 'master', isActive: true, canAccessDocuments: true, autoExecuteTasks: false, skillIds: [] }}>
          <Form.Item
            label={ac?.name || 'Name'}
            name="name"
            rules={[{ required: true, message: ac?.nameRequired || 'Name is required' }]}
          >
            <Input placeholder={ac?.namePlaceholder || 'e.g. Data Analysis Agent'} />
          </Form.Item>

          <Form.Item label={ac?.description || 'Description'} name="description">
            <TextArea rows={2} placeholder={ac?.descriptionPlaceholder || 'Optional description'} />
          </Form.Item>

          <Form.Item
            label={ac?.type || 'Type'}
            name="type"
            rules={[{ required: true }]}
          >
            <Select onChange={(v) => setSelectedType(v)}>
              <Select.Option value="master">{ac?.master || 'Master Agent'}</Select.Option>
              <Select.Option value="child">{ac?.child || 'Child Agent'}</Select.Option>
            </Select>
          </Form.Item>

          {selectedType === 'child' && (
            <Form.Item label={ac?.parent || 'Parent Agent'} name="parentId">
              <Select allowClear placeholder={ac?.selectParent || 'Select parent agent'}>
                {masterConfigs.map(m => (
                  <Select.Option key={m.id} value={m.id}>{m.name}</Select.Option>
                ))}
              </Select>
            </Form.Item>
          )}

          <Form.Item label={ac?.workflows || 'Workflows'} name="workflowIds">
            <Select mode="multiple" allowClear placeholder={ac?.selectWorkflows || 'Select workflows'} optionFilterProp="children">
              {workflows.map(w => (
                <Select.Option key={w.id} value={w.id}>{w.name}</Select.Option>
              ))}
            </Select>
          </Form.Item>

          <Form.Item label={ac?.databases || 'Databases'} name="databaseIds">
            <Select mode="multiple" allowClear placeholder={ac?.selectDatabases || 'Select databases'} optionFilterProp="children">
              {databases.map(d => (
                <Select.Option key={d.id} value={d.id}>{d.name}</Select.Option>
              ))}
            </Select>
          </Form.Item>

          <Form.Item label={ac?.llmConfig || 'LLM Config'} name="llmConfigId">
            <Select allowClear placeholder={ac?.selectLlmConfig || 'Select LLM config'}>
              {llmConfigs.map(l => (
                <Select.Option key={l.id} value={l.id}>{l.name}</Select.Option>
              ))}
            </Select>
          </Form.Item>

          <Form.Item label={ac?.systemPrompt || 'System Prompt'} name="systemPrompt">
            <TextArea rows={4} placeholder={ac?.systemPromptPlaceholder || 'Optional system prompt override'} />
          </Form.Item>

          <Form.Item
            label={
              <Space>
                <span>{ac?.enabledToolsLabel ?? 'Enabled Tools'}</span>
                <Button
                  type="text"
                  size="small"
                  icon={<ReloadOutlined />}
                  title={ac?.refreshToolsTooltip ?? 'Refresh tool pool from server'}
                  onClick={() => setPoolRefreshNonce((n) => n + 1)}
                />
              </Space>
            }
            name="enabledTools"
            help={
              ac?.enabledToolsHelp ??
              'Leave empty to allow all tools (current behaviour). Selecting tools restricts the agent to those tools + always-on loop tools (tool_search, read_tool_result, enter_plan_mode, exit_plan_mode).'
            }
          >
            <Select
              mode="multiple"
              allowClear
              placeholder={ac?.enabledToolsPlaceholder ?? 'All tools (no restriction)'}
              options={enabledToolOptions.map((name) => {
                // Empty pool (loading or fetch failed) = no red flags.
                const inPool = tenantPool.size === 0 || tenantPool.has(name);
                const tooltip = ac?.toolNotInPool ?? 'Not in tenant pool — will be ignored at runtime';
                return {
                  value: name,
                  label: inPool ? (
                    name
                  ) : (
                    <span style={{ color: '#ff4d4f' }} title={tooltip}>
                      {name} ⚠
                    </span>
                  ),
                };
              })}
            />
          </Form.Item>

          <Form.Item label={t?.agentSkills?.title || 'Skills'} name="skillIds">
            <Select mode="multiple" allowClear placeholder={t?.agentSkills?.noSkills || 'Select skills'} optionFilterProp="children">
              {skills.map(s => (
                <Select.Option key={s.id} value={s.id}>{s.displayName || s.name}</Select.Option>
              ))}
            </Select>
          </Form.Item>

          <Space size="large">
            <Form.Item
              label={ac?.documents || 'Document Access'}
              name="canAccessDocuments"
              valuePropName="checked"
            >
              <Switch />
            </Form.Item>

            <Form.Item
              label={t?.agentTasks?.autoExecute || 'Auto-execute Tasks'}
              name="autoExecuteTasks"
              valuePropName="checked"
            >
              <Switch />
            </Form.Item>

            <Form.Item
              label={ac?.active || 'Active'}
              name="isActive"
              valuePropName="checked"
            >
              <Switch />
            </Form.Item>
          </Space>

          <Form.Item noStyle shouldUpdate={(prev, curr) => prev.canAccessDocuments !== curr.canAccessDocuments || prev.documentScopeAll !== curr.documentScopeAll}>
            {() => form.getFieldValue('canAccessDocuments') && (
              <>
                <Form.Item
                  label={t?.documentScope?.scopeAll || 'See All Documents'}
                  name="documentScopeAll"
                  valuePropName="checked"
                >
                  <Switch />
                </Form.Item>

                {!form.getFieldValue('documentScopeAll') && (
                  <Form.Item
                    label={t?.documentScope?.scopeTags || 'Scope Tags'}
                    name="documentScope"
                    extra={t?.documentScope?.scopeHelp || 'Documents without tags are visible to all agents'}
                  >
                    <Select
                      mode="tags"
                      placeholder={t?.documentScope?.scopePlaceholder || 'e.g., Store A, Store B'}
                      tokenSeparators={[',']}
                    />
                  </Form.Item>
                )}
              </>
            )}
          </Form.Item>
        </Form>
      </Modal>
    </Space>
  );
}
