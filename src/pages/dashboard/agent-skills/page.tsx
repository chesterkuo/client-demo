import { useEffect, useState } from 'react';
import {
  Button,
  Drawer,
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
  Tabs,
  Tag,
  Tooltip,
  Typography,
  Alert,
  message,
} from 'antd';
import type { TableProps } from 'antd';
import {
  BulbOutlined,
  CheckCircleOutlined,
  CloudDownloadOutlined,
  DeleteOutlined,
  EditOutlined,
  GithubOutlined,
  PlusOutlined,
  StopOutlined,
  SyncOutlined,
} from '@ant-design/icons';
import { useApp } from '@/contexts/AppContext';
import { isTenantAdminOrPlatform } from '@/lib/auth/role-helpers';
import { agentSkillsApi } from '@/lib/api';
import NoPermission from '../components/NoPermission';

const { Title, Text } = Typography;
const { TextArea } = Input;

interface AgentSkill {
  id: string;
  name: string;
  displayName: string;
  description?: string;
  content?: string;
  category: string;
  isActive: boolean;
  _count?: { agentAssignments: number };
  createdAt: string;
  updatedAt: string;
  sourceType?: string;
  sourceUrl?: string;
  scriptsApproved?: boolean;
  skillPath?: string;
  // Wave 3B unified Skill table
  scope?: 'global' | 'tenant' | 'workflow' | 'user';
  scopeRef?: string | null;
}

const CATEGORY_COLORS: Record<string, string> = {
  finance: 'gold',
  operations: 'blue',
  coordination: 'purple',
  general: 'default',
};

const SCOPE_COLORS: Record<string, string> = {
  global: 'blue',
  tenant: 'purple',
  workflow: 'green',
  user: 'orange',
};

export default function AgentSkillsPage() {
  const { t, isDark, tenantRole, isApexHost } = useApp();
  const sk = t?.agentSkills;

  const [skills, setSkills] = useState<AgentSkill[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [noPermission, setNoPermission] = useState(false);
  const [modalVisible, setModalVisible] = useState(false);
  const [editingSkill, setEditingSkill] = useState<AgentSkill | null>(null);
  const [form] = Form.useForm();
  const [saving, setSaving] = useState(false);
  const [categoryFilter, setCategoryFilter] = useState<string | null>(null);
  const [scopeFilter, setScopeFilter] = useState<string | null>(null);
  const [isSupervisor, setIsSupervisor] = useState(false);
  const [importModalVisible, setImportModalVisible] = useState(false);
  const [importUrl, setImportUrl] = useState('');
  const [importLoading, setImportLoading] = useState(false);
  const [browseRepo, setBrowseRepo] = useState('');
  const [browseResults, setBrowseResults] = useState<any[]>([]);
  const [browseLoading, setBrowseLoading] = useState(false);
  const [modal, contextHolder] = Modal.useModal();

  // G9: Assignment drawer — per-assignment isActive + preload toggles
  const [assignmentSkill, setAssignmentSkill] = useState<AgentSkill | null>(null);
  const [assignmentRows, setAssignmentRows] = useState<Array<{
    agentConfigId: string;
    agentName: string;
    agentType: string;
    isActive: boolean;
    preload: boolean;
  }>>([]);
  const [assignmentDrawerLoading, setAssignmentDrawerLoading] = useState(false);

  useEffect(() => {
    try {
      const userStr = localStorage.getItem('user');
      if (userStr) {
        const user = JSON.parse(userStr);
        const hasAccess = isTenantAdminOrPlatform(user, tenantRole, isApexHost);
        const hasSupervisor = user.roles?.some((r: any) => r.name === 'supervisor');
        setIsSupervisor(!!hasSupervisor);
        if (!hasAccess) {
          setNoPermission(true);
          setLoading(false);
          return;
        }
      }
    } catch { /* proceed */ }

    fetchSkills();
  }, [tenantRole, isApexHost]);

  const fetchSkills = async () => {
    try {
      setLoading(true);
      const res = await agentSkillsApi.getAll();
      const data = res.data?.data || res.data || [];
      setSkills(Array.isArray(data) ? data : []);
      setError('');
    } catch (err: any) {
      if (err.response?.status === 403) {
        setNoPermission(true);
      } else {
        setError(err.response?.data?.error || 'Failed to load agent skills');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleAdd = () => {
    setEditingSkill(null);
    form.resetFields();
    form.setFieldsValue({
      isActive: true,
      category: 'general',
      scope: isSupervisor ? 'global' : 'tenant',
    });
    setModalVisible(true);
  };

  const handleEdit = (skill: AgentSkill) => {
    setEditingSkill(skill);
    form.setFieldsValue({
      name: skill.name,
      displayName: skill.displayName,
      description: skill.description,
      content: skill.content,
      category: skill.category,
      isActive: skill.isActive,
      scope: skill.scope ?? 'global',
      scopeRef: skill.scopeRef ?? undefined,
    });
    setModalVisible(true);
  };

  const handleDelete = async (id: string) => {
    try {
      await agentSkillsApi.delete(id);
      fetchSkills();
    } catch (err: any) {
      console.error('Failed to delete skill:', err);
    }
  };

  const handleToggleActive = async (skill: AgentSkill) => {
    try {
      // T14: tenant_admin can flip enabled via dedicated PATCH endpoint
      // (no platform-admin requirement). Server requires the new value in the
      // body; without it the request 400's silently and the switch snaps back.
      await agentSkillsApi.toggleEnabled(skill.id, !skill.isActive);
      fetchSkills();
    } catch (err: any) {
      console.error('Failed to toggle skill status:', err);
      const serverMsg = err.response?.data?.error?.message || err.response?.data?.error;
      message.error(typeof serverMsg === 'string' && serverMsg ? serverMsg : (sk?.toggleFailed || 'Failed to toggle skill status'));
    }
  };

  // G9: open the assignment drawer for a skill — loads its assignments with
  // per-agent isActive + preload flags so admins can flip them inline.
  const openAssignmentDrawer = async (skill: AgentSkill) => {
    setAssignmentSkill(skill);
    setAssignmentDrawerLoading(true);
    try {
      const res = await agentSkillsApi.getById(skill.id);
      const detail = res.data?.data ?? res.data;
      const rows = (detail.agentAssignments ?? []).map((a: any) => ({
        agentConfigId: a.agentConfigId,
        agentName: a.agentConfig?.name ?? a.agentConfigId,
        agentType: a.agentConfig?.type ?? '',
        isActive: !!a.isActive,
        preload: !!a.preload,
      }));
      setAssignmentRows(rows);
    } catch (err: any) {
      console.error('Failed to load skill assignments:', err);
      message.error(sk?.assignmentsLoadFailed || 'Failed to load assignments');
      setAssignmentRows([]);
    } finally {
      setAssignmentDrawerLoading(false);
    }
  };

  const handlePatchAssignment = async (
    agentConfigId: string,
    patch: { isActive?: boolean; preload?: boolean },
  ) => {
    if (!assignmentSkill) return;
    // Optimistic update — revert on error.
    setAssignmentRows((prev) =>
      prev.map((r) => (r.agentConfigId === agentConfigId ? { ...r, ...patch } : r)),
    );
    try {
      await agentSkillsApi.patchAssignment(assignmentSkill.id, agentConfigId, patch);
    } catch (err: any) {
      console.error('Failed to patch assignment:', err);
      message.error(sk?.assignmentPatchFailed || 'Failed to update assignment');
      // Revert by re-fetching rather than tracking prior state.
      openAssignmentDrawer(assignmentSkill);
    }
  };

  const handleSave = async () => {
    try {
      const values = await form.validateFields();
      setSaving(true);

      if (editingSkill) {
        await agentSkillsApi.update(editingSkill.id, values);
      } else {
        await agentSkillsApi.create(values);
      }

      setModalVisible(false);
      fetchSkills();
    } catch (err: any) {
      console.error('Failed to save skill:', err);
    } finally {
      setSaving(false);
    }
  };

  const handleImportFromUrl = async () => {
    if (!importUrl.trim()) return;
    try {
      setImportLoading(true);
      await agentSkillsApi.importFromUrl(importUrl.trim());
      message.success(t?.skillImport?.importSuccess || 'Skill imported successfully');
      setImportUrl('');
      setImportModalVisible(false);
      fetchSkills();
    } catch (err: any) {
      message.error(err.response?.data?.error?.message || err.response?.data?.error || t?.skillImport?.importError || 'Import failed');
    } finally {
      setImportLoading(false);
    }
  };

  const handleBrowseRepo = async () => {
    if (!browseRepo.trim()) return;
    try {
      setBrowseLoading(true);
      const res = await agentSkillsApi.browseRepo(browseRepo.trim());
      setBrowseResults(res.data?.data || []);
    } catch (err: any) {
      const errMsg = err.response?.data?.error?.message || err.response?.data?.error || t?.skillImport?.importError || 'Browse failed';
      message.error(typeof errMsg === 'string' ? errMsg : 'Browse failed');
    } finally {
      setBrowseLoading(false);
    }
  };

  const handleApproveScripts = (record: AgentSkill) => {
    modal.confirm({
      title: t?.skillImport?.approveScripts || 'Approve Scripts',
      content: t?.skillImport?.approveConfirm || 'Approved scripts can execute on the server. Are you sure?',
      onOk: async () => {
        await agentSkillsApi.approveScripts(record.id);
        fetchSkills();
      },
    });
  };

  const handleUpdateFromSource = async (record: AgentSkill) => {
    try {
      await agentSkillsApi.updateFromSource(record.id);
      message.success(t?.skillImport?.updateSuccess || 'Skill updated from source');
      fetchSkills();
    } catch (err: any) {
      message.error(err.response?.data?.error?.message || err.response?.data?.error || t?.skillImport?.importError || 'Update failed');
    }
  };

  const getCategoryLabel = (category: string) => {
    const map: Record<string, string> = {
      finance: sk?.finance || 'Finance',
      operations: sk?.operations || 'Operations',
      coordination: sk?.coordination || 'Coordination',
      general: sk?.general || 'General',
    };
    return map[category] || category;
  };

  const filteredSkills = skills.filter(s => {
    if (categoryFilter && s.category !== categoryFilter) return false;
    if (scopeFilter && (s.scope ?? 'global') !== scopeFilter) return false;
    return true;
  });
  const totalSkills = skills.length;
  const activeSkills = skills.filter(s => s.isActive).length;

  const columns: TableProps<AgentSkill>['columns'] = [
    {
      title: sk?.name || 'Name',
      key: 'name',
      render: (_: any, record: AgentSkill) => (
        <div className="user-avatar-cell">
          <div className="user-avatar blue">
            <BulbOutlined style={{ fontSize: 16 }} />
          </div>
          <div className="user-info">
            <div className="user-email" style={{ fontWeight: 600 }}>{record.displayName}</div>
            <div className="user-name" style={{ color: isDark ? 'rgba(255,255,255,0.45)' : 'rgba(0,0,0,0.45)', fontSize: 12, fontFamily: 'monospace' }}>
              {record.name}
            </div>
          </div>
        </div>
      ),
    },
    {
      title: sk?.scope || 'Scope',
      key: 'scope',
      width: 120,
      render: (_: any, record: AgentSkill) => {
        const scope = record.scope ?? 'global';
        const tag = <Tag color={SCOPE_COLORS[scope] || 'default'}>{scope}</Tag>;
        return record.scopeRef
          ? <Tooltip title={`${sk?.scopeRef || 'Scope ID'}: ${record.scopeRef}`}>{tag}</Tooltip>
          : tag;
      },
    },
    {
      title: sk?.category || 'Category',
      dataIndex: 'category',
      key: 'category',
      width: 140,
      render: (category: string) => (
        <Tag color={CATEGORY_COLORS[category] || 'default'}>
          {getCategoryLabel(category)}
        </Tag>
      ),
    },
    {
      title: t?.skillImport?.source || 'Source',
      key: 'source',
      width: 100,
      render: (_: any, record: AgentSkill) => {
        const colors: Record<string, string> = { manual: 'blue', github: 'green', filesystem: 'default' };
        const labels: Record<string, string> = {
          manual: t?.skillImport?.manual || 'Manual',
          github: t?.skillImport?.github || 'GitHub',
          filesystem: t?.skillImport?.filesystem || 'Filesystem',
        };
        return <Tag color={colors[record.sourceType || 'manual'] || 'default'}>{labels[record.sourceType || 'manual'] || record.sourceType}</Tag>;
      },
    },
    {
      title: t?.skillImport?.scriptsStatus || 'Scripts',
      key: 'scripts',
      width: 120,
      render: (_: any, record: AgentSkill) => {
        if (!record.skillPath) return <Tag>{t?.skillImport?.noScripts || 'None'}</Tag>;
        if (record.scriptsApproved) return <Tag color="green">{t?.skillImport?.approved || 'Approved'}</Tag>;
        return <Tag color="orange">{t?.skillImport?.pending || 'Pending'}</Tag>;
      },
    },
    {
      title: sk?.description || 'Description',
      dataIndex: 'description',
      key: 'description',
      render: (desc: string) => (
        <Text type="secondary" style={{ fontSize: 12 }}>
          {desc || '—'}
        </Text>
      ),
    },
    {
      title: sk?.assignedAgents || 'Assigned Agents',
      key: 'assignedAgents',
      width: 130,
      align: 'center',
      render: (_: any, record: AgentSkill) => {
        const count = record._count?.agentAssignments ?? 0;
        return (
          <Tooltip title={sk?.manageAssignments || 'Manage assignments'}>
            <Tag
              color={count > 0 ? 'blue' : undefined}
              style={{ cursor: 'pointer' }}
              onClick={() => openAssignmentDrawer(record)}
            >
              {count}
            </Tag>
          </Tooltip>
        );
      },
    },
    {
      title: t?.common?.status || 'Status',
      dataIndex: 'isActive',
      key: 'isActive',
      width: 110,
      align: 'center',
      render: (isActive: boolean, record: AgentSkill) => (
        <Switch
          size="small"
          checked={isActive}
          onChange={() => handleToggleActive(record)}
          checkedChildren={sk?.active || 'Active'}
          unCheckedChildren={sk?.inactive || 'Inactive'}
        />
      ),
    },
    {
      title: t?.common?.actions || 'Actions',
      key: 'actions',
      width: 90,
      align: 'center',
      render: (_: any, record: AgentSkill) => {
        // T14: skill CRUD (create/update/delete/import) is restricted to
        // platform admin (apex host); tenant_admin can only toggle enabled.
        // Hide Edit/Delete buttons entirely for non-apex users — the toggle
        // switch in the previous column is their only mutation surface.
        if (!isApexHost) {
          return (
            <div className="table-actions">
              {record.sourceType === 'github' && (
                <Tooltip title="Platform admin only">
                  <button
                    className="table-action-btn"
                    style={{ opacity: 0.4, cursor: 'not-allowed' }}
                    disabled
                  >
                    <SyncOutlined />
                  </button>
                </Tooltip>
              )}
            </div>
          );
        }
        return (
        <div className="table-actions">
          <button
            className="table-action-btn"
            title={t?.common?.edit || 'Edit'}
            onClick={() => handleEdit(record)}
          >
            <EditOutlined />
          </button>
          <Popconfirm
            title={sk?.deleteConfirm || 'Delete this skill?'}
            onConfirm={() => handleDelete(record.id)}
            okText={t?.common?.yes || 'Yes'}
            cancelText={t?.common?.no || 'No'}
          >
            <button
              className="table-action-btn danger"
              title={t?.common?.delete || 'Delete'}
            >
              <DeleteOutlined />
            </button>
          </Popconfirm>
          {record.skillPath && !record.scriptsApproved && (
            <Tooltip title={t?.skillImport?.approveScripts || 'Approve Scripts'}>
              <button className="table-action-btn success" onClick={() => handleApproveScripts(record)}>
                <CheckCircleOutlined />
              </button>
            </Tooltip>
          )}
          {record.sourceType === 'github' && (
            <Tooltip title={t?.skillImport?.update || 'Update from Source'}>
              <button className="table-action-btn" onClick={() => handleUpdateFromSource(record)}>
                <SyncOutlined />
              </button>
            </Tooltip>
          )}
        </div>
        );
      },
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
          <BulbOutlined style={{ marginRight: 8 }} />
          {sk?.title || 'Agent Skills'}
        </Title>
        <Text type="secondary">{sk?.subtitle || 'Manage knowledge and expertise for agents'}</Text>
      </div>

      {/* B2B Table Container */}
      <div className="b2b-table-container">
        {/* Stats Bar */}
        <div className="b2b-table-stats">
          <div className="b2b-table-stat-item">
            <div className="b2b-table-stat-icon blue"><BulbOutlined /></div>
            <div className="b2b-table-stat-content">
              <div className="b2b-table-stat-value">{totalSkills}</div>
              <div className="b2b-table-stat-label">{t?.common?.total || 'Total'}</div>
            </div>
          </div>
          <div className="b2b-table-stat-item">
            <div className="b2b-table-stat-icon green"><CheckCircleOutlined /></div>
            <div className="b2b-table-stat-content">
              <div className="b2b-table-stat-value">{activeSkills}</div>
              <div className="b2b-table-stat-label">{sk?.active || 'Active'}</div>
            </div>
          </div>
        </div>

        {/* Toolbar */}
        <div className="b2b-table-toolbar">
          <div className="b2b-table-toolbar-left">
            <Text type="secondary">{sk?.subtitle || 'Manage knowledge and expertise for agents'}</Text>
          </div>
          <div className="b2b-table-toolbar-right">
            <Select
              allowClear
              placeholder={sk?.scope || 'Filter by scope'}
              value={scopeFilter}
              onChange={(val) => setScopeFilter(val || null)}
              style={{ minWidth: 140 }}
            >
              <Select.Option value="global">Global</Select.Option>
              <Select.Option value="tenant">Tenant</Select.Option>
              <Select.Option value="workflow">Workflow</Select.Option>
              <Select.Option value="user">User</Select.Option>
            </Select>
            <Select
              allowClear
              placeholder={sk?.category || 'Filter by category'}
              value={categoryFilter}
              onChange={(val) => setCategoryFilter(val || null)}
              style={{ minWidth: 160 }}
            >
              <Select.Option value="finance">{sk?.finance || 'Finance'}</Select.Option>
              <Select.Option value="operations">{sk?.operations || 'Operations'}</Select.Option>
              <Select.Option value="coordination">{sk?.coordination || 'Coordination'}</Select.Option>
              <Select.Option value="general">{sk?.general || 'General'}</Select.Option>
            </Select>
            {/* T14: Create / Import are platform-admin-only on the server. */}
            {isApexHost && (
              <>
                <Button icon={<GithubOutlined />} onClick={() => setImportModalVisible(true)}>
                  {t?.skillImport?.importFromGithub || 'Import from GitHub'}
                </Button>
                <Button type="primary" icon={<PlusOutlined />} onClick={handleAdd}>
                  {sk?.createSkill || 'Create Skill'}
                </Button>
              </>
            )}
          </div>
        </div>

        {/* Table */}
        {filteredSkills.length === 0 ? (
          <div style={{ padding: '60px 24px' }}>
            <Empty
              image={Empty.PRESENTED_IMAGE_SIMPLE}
              description={sk?.noSkills || 'No skills configured'}
            >
              <Button type="primary" icon={<PlusOutlined />} onClick={handleAdd}>
                {sk?.createSkill || 'Create Skill'}
              </Button>
            </Empty>
          </div>
        ) : (
          <Table<AgentSkill>
            className="b2b-table"
            columns={columns}
            dataSource={filteredSkills}
            rowKey="id"
            pagination={false}
          />
        )}

        {/* Footer */}
        <div className="b2b-table-footer">
          <div className="b2b-table-footer-info">
            {totalSkills} {sk?.title || 'Agent Skills'}
          </div>
        </div>
      </div>

      {/* Create/Edit Modal */}
      <Modal
        title={editingSkill ? (sk?.editSkill || 'Edit Skill') : (sk?.createSkill || 'Create Skill')}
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
        width={720}
        className="b2b-modal"
      >
        <Form form={form} layout="vertical" initialValues={{ isActive: true, category: 'general' }}>
          <Form.Item
            label={sk?.name || 'Name'}
            name="name"
            rules={[
              { required: true, message: sk?.nameRequired || 'Name is required' },
              { pattern: /^[a-z0-9_-]+$/, message: sk?.nameFormat || 'Slug format: lowercase letters, numbers, hyphens, underscores' },
            ]}
          >
            <Input placeholder={sk?.namePlaceholder || 'e.g. financial-analysis'} style={{ fontFamily: 'monospace' }} />
          </Form.Item>

          <Form.Item
            label={sk?.displayName || 'Display Name'}
            name="displayName"
            rules={[{ required: true, message: sk?.displayNameRequired || 'Display name is required' }]}
          >
            <Input placeholder={sk?.displayNamePlaceholder || 'e.g. Financial Analysis'} />
          </Form.Item>

          <Form.Item label={sk?.category || 'Category'} name="category" rules={[{ required: true }]}>
            <Select>
              <Select.Option value="finance">{sk?.finance || 'Finance'}</Select.Option>
              <Select.Option value="operations">{sk?.operations || 'Operations'}</Select.Option>
              <Select.Option value="coordination">{sk?.coordination || 'Coordination'}</Select.Option>
              <Select.Option value="general">{sk?.general || 'General'}</Select.Option>
              <Select.Option value="custom">{t?.common?.custom || 'Custom'}</Select.Option>
            </Select>
          </Form.Item>

          {/* Wave 3B: scope dropdown — only supervisors can create global skills.
              Scope is immutable after creation, so disabled when editing. */}
          <Form.Item
            label={sk?.scope || 'Scope'}
            name="scope"
            rules={[{ required: true, message: 'Scope is required' }]}
            tooltip={editingSkill ? 'Scope is immutable after creation' : undefined}
          >
            <Select disabled={!!editingSkill}>
              {isSupervisor && <Select.Option value="global">Global</Select.Option>}
              <Select.Option value="tenant">Tenant</Select.Option>
              <Select.Option value="workflow">Workflow</Select.Option>
              <Select.Option value="user">User</Select.Option>
            </Select>
          </Form.Item>

          <Form.Item
            noStyle
            shouldUpdate={(prev, curr) => prev.scope !== curr.scope}
          >
            {({ getFieldValue }) => {
              const scope = getFieldValue('scope');
              if (!scope || scope === 'global') return null;
              const label =
                scope === 'tenant' ? (sk?.scopeRefTenant || 'Tenant ID')
                : scope === 'workflow' ? (sk?.scopeRefWorkflow || 'Workflow ID')
                : (sk?.scopeRefUser || 'User ID');
              return (
                <Form.Item
                  label={label}
                  name="scopeRef"
                  rules={[{ required: true, message: `${label} is required` }]}
                  tooltip={editingSkill ? 'Scope ID is immutable after creation' : undefined}
                >
                  <Input
                    placeholder={sk?.scopeRefPlaceholder || 'Paste target ID'}
                    style={{ fontFamily: 'monospace' }}
                    disabled={!!editingSkill}
                  />
                </Form.Item>
              );
            }}
          </Form.Item>

          <Form.Item label={sk?.description || 'Description'} name="description">
            <Input placeholder={sk?.descriptionPlaceholder || 'Brief one-line description'} />
          </Form.Item>

          <Form.Item label={sk?.content || 'Content'} name="content">
            <TextArea
              rows={12}
              placeholder={sk?.contentPlaceholder || 'Markdown content — guidelines, knowledge, examples...'}
              style={{ fontFamily: 'monospace', fontSize: 13 }}
            />
          </Form.Item>

          <Form.Item
            label={sk?.active || 'Global Active'}
            name="isActive"
            valuePropName="checked"
          >
            <Switch />
          </Form.Item>
        </Form>
      </Modal>
      {contextHolder}

      {/* Import from GitHub Modal */}
      <Modal
        title={t?.skillImport?.importFromGithub || 'Import from GitHub'}
        open={importModalVisible}
        onCancel={() => { setImportModalVisible(false); setBrowseResults([]); }}
        footer={null}
        width={720}
        className="b2b-modal"
      >
        <Tabs items={[
          {
            key: 'url',
            label: t?.skillImport?.pasteUrl || 'Paste URL',
            children: (
              <Space direction="vertical" style={{ width: '100%' }} size="middle">
                <Input
                  placeholder={t?.skillImport?.urlPlaceholder || 'https://github.com/owner/repo/tree/main/skills/my-skill'}
                  value={importUrl}
                  onChange={e => setImportUrl(e.target.value)}
                  onPressEnter={handleImportFromUrl}
                />
                <Button type="primary" loading={importLoading} onClick={handleImportFromUrl} icon={<CloudDownloadOutlined />}>
                  {importLoading ? (t?.skillImport?.importing || 'Importing...') : (t?.common?.import || 'Import')}
                </Button>
              </Space>
            ),
          },
          {
            key: 'browse',
            label: t?.skillImport?.browseRepo || 'Browse Repository',
            children: (
              <Space direction="vertical" style={{ width: '100%' }} size="middle">
                <Space.Compact style={{ width: '100%' }}>
                  <Input
                    placeholder={t?.skillImport?.repoPlaceholder || 'owner/repo (e.g., anthropics/skills)'}
                    value={browseRepo}
                    onChange={e => setBrowseRepo(e.target.value)}
                    onPressEnter={handleBrowseRepo}
                  />
                  <Button type="primary" loading={browseLoading} onClick={handleBrowseRepo}>
                    {t?.skillImport?.browseRepo || 'Browse'}
                  </Button>
                </Space.Compact>
                {browseResults.length > 0 && (
                  <Table
                    size="small"
                    dataSource={browseResults}
                    rowKey="name"
                    pagination={false}
                    columns={[
                      { title: t?.skillImport?.browseName || 'Name', dataIndex: 'name', key: 'name' },
                      { title: t?.skillImport?.browseDescription || 'Description', dataIndex: 'description', key: 'description', render: (d: string) => d || '—' },
                      {
                        title: t?.skillImport?.browseScripts || 'Scripts',
                        dataIndex: 'hasScripts',
                        key: 'hasScripts',
                        width: 80,
                        render: (v: boolean) => v ? <Tag color="orange">{t?.skillImport?.browseYes || 'Yes'}</Tag> : <Tag>{t?.skillImport?.browseNo || 'No'}</Tag>,
                      },
                      {
                        title: '',
                        key: 'action',
                        width: 100,
                        render: (_: any, record: any) => record.alreadyImported
                          ? <Tag color="green">{t?.skillImport?.browseImported || 'Imported'}</Tag>
                          : <Button size="small" type="primary" onClick={async () => {
                              try {
                                await agentSkillsApi.importFromUrl(record.url);
                                message.success(t?.skillImport?.importedMessage?.replace('{name}', record.name) || `Imported ${record.name}`);
                                handleBrowseRepo(); // Refresh browse results
                                fetchSkills();
                              } catch (err: any) {
                                message.error(err.response?.data?.error?.message || err.response?.data?.error || t?.skillImport?.importError || 'Import failed');
                              }
                            }}>{t?.skillImport?.browseImportBtn || 'Import'}</Button>,
                      },
                    ]}
                  />
                )}
                {browseResults.length === 0 && !browseLoading && browseRepo && (
                  <Empty description={t?.skillImport?.noSkillsFound || 'No skills found'} image={Empty.PRESENTED_IMAGE_SIMPLE} />
                )}
              </Space>
            ),
          },
        ]} />
      </Modal>

      {/* G9: Assignment drawer — per-agent isActive + preload toggles */}
      <Drawer
        title={
          assignmentSkill
            ? `${sk?.manageAssignments || 'Manage assignments'} — ${assignmentSkill.displayName || assignmentSkill.name}`
            : ''
        }
        width={720}
        open={!!assignmentSkill}
        onClose={() => { setAssignmentSkill(null); setAssignmentRows([]); }}
        destroyOnClose
      >
        {assignmentDrawerLoading ? (
          <Spin />
        ) : assignmentRows.length === 0 ? (
          <Empty description={sk?.noAssignments || 'No agents assigned yet'} />
        ) : (
          <>
            <Alert
              type="info"
              showIcon
              style={{ marginBottom: 16 }}
              message={
                sk?.preloadInfo ||
                  'Preload injects the skill content at conversation start so the agent sees it from turn one. Use sparingly — it costs tokens every turn.'
              }
            />
            <Table
              rowKey="agentConfigId"
              dataSource={assignmentRows}
              pagination={false}
              size="small"
              columns={[
                {
                  title: sk?.agent || 'Agent',
                  key: 'agent',
                  render: (_: any, record) => (
                    <Space size={8}>
                      <Text strong>{record.agentName}</Text>
                      {record.agentType && (
                        <Tag color={record.agentType === 'master' ? 'purple' : 'blue'}>
                          {record.agentType}
                        </Tag>
                      )}
                    </Space>
                  ),
                },
                {
                  title: sk?.active || 'Active',
                  key: 'isActive',
                  width: 110,
                  align: 'center',
                  render: (_: any, record) => (
                    <Switch
                      size="small"
                      checked={record.isActive}
                      onChange={(checked) =>
                        handlePatchAssignment(record.agentConfigId, { isActive: checked })
                      }
                    />
                  ),
                },
                {
                  title: sk?.preload || 'Preload',
                  key: 'preload',
                  width: 150,
                  align: 'center',
                  render: (_: any, record) => (
                    <Tooltip
                      title={
                        sk?.preloadTooltip ||
                          'When on, the skill content is injected at conversation start as a system-scope message.'
                      }
                    >
                      <Switch
                        size="small"
                        checked={record.preload}
                        disabled={!record.isActive}
                        onChange={(checked) =>
                          handlePatchAssignment(record.agentConfigId, { preload: checked })
                        }
                      />
                    </Tooltip>
                  ),
                },
              ]}
            />
          </>
        )}
      </Drawer>
    </Space>
  );
}
