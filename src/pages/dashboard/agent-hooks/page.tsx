// Admin-only page for managing AgentHook records.
// Manual live verification (requires a running agent session) is intentionally
// deferred — see Wave 2B task-8 notes. This page is admin-open (no feature gate).

import { useEffect, useState } from 'react';
import {
  Button,
  Drawer,
  Empty,
  Form,
  Input,
  InputNumber,
  Popconfirm,
  Select,
  Space,
  Switch,
  Table,
  Tag,
  Tooltip,
  Typography,
  message,
  theme,
} from 'antd';
import type { TableProps } from 'antd';
import {
  ApiOutlined,
  CheckCircleOutlined,
  CloseCircleOutlined,
  DeleteOutlined,
  EditOutlined,
  PlusOutlined,
  ReloadOutlined,
} from '@ant-design/icons';
import { useApp } from '@/contexts/AppContext';
import { isTenantAdminOrPlatform } from '@/lib/auth/role-helpers';
import { agentHookApi } from '@/lib/api';
import { PageHeader } from '@/components/PageHeader';
import NoPermission from '../components/NoPermission';

const { Text } = Typography;
const { TextArea } = Input;

const EVENTS = [
  'user_prompt_submit',
  'pre_tool_use',
  'post_tool_use',
  'pre_compact',
  'agent_stop',
] as const;

const SCOPES = ['global', 'workflow', 'agent'] as const;

const EVENT_COLORS: Record<string, string> = {
  user_prompt_submit: 'blue',
  pre_tool_use: 'gold',
  post_tool_use: 'green',
  pre_compact: 'purple',
  agent_stop: 'red',
};

interface AgentHook {
  id: string;
  event: string;
  command: string;
  args: unknown[];
  env: Record<string, string>;
  scope: string;
  scopeRef?: string | null;
  toolFilter?: string | null;
  enabled: boolean;
  timeoutMs: number;
  priority: number;
  description?: string | null;
  createdAt: string;
  updatedAt: string;
}

export default function AgentHooksPage() {
  const { t, tenantRole, isApexHost } = useApp();
  const { token } = theme.useToken();
  const [hooks, setHooks] = useState<AgentHook[]>([]);
  const [loading, setLoading] = useState(true);
  const [noPermission, setNoPermission] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editingHook, setEditingHook] = useState<AgentHook | null>(null);
  const [saving, setSaving] = useState(false);
  const [form] = Form.useForm();

  const scopeValue = Form.useWatch('scope', form);
  const eventValue = Form.useWatch('event', form);
  const showScopeRef = scopeValue === 'workflow' || scopeValue === 'agent';
  const showToolFilter = eventValue === 'pre_tool_use' || eventValue === 'post_tool_use';

  async function load() {
    setLoading(true);
    try {
      const data = await agentHookApi.getAll();
      setHooks(data ?? []);
    } catch (err: any) {
      const status = err?.response?.status;
      if (status === 403) {
        setNoPermission(true);
        return;
      }
      message.error(t.agentHooks.loadFailed);
    } finally {
      setLoading(false);
    }
  }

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
    load();
  }, [tenantRole, isApexHost]);

  function openCreate() {
    setEditingHook(null);
    form.resetFields();
    form.setFieldsValue({ scope: 'global', enabled: true, timeoutMs: 5000, priority: 100, args: '[]', env: '{}' });
    setDrawerOpen(true);
  }

  function openEdit(hook: AgentHook) {
    setEditingHook(hook);
    form.setFieldsValue({
      event: hook.event,
      command: hook.command,
      args: JSON.stringify(hook.args ?? [], null, 2),
      env: JSON.stringify(hook.env ?? {}, null, 2),
      scope: hook.scope,
      scopeRef: hook.scopeRef ?? '',
      toolFilter: hook.toolFilter ?? '',
      enabled: hook.enabled,
      timeoutMs: hook.timeoutMs,
      priority: hook.priority,
      description: hook.description ?? '',
    });
    setDrawerOpen(true);
  }

  async function handleToggleEnabled(hook: AgentHook, checked: boolean) {
    try {
      await agentHookApi.update(hook.id, { enabled: checked });
      setHooks((prev) => prev.map((h) => h.id === hook.id ? { ...h, enabled: checked } : h));
      message.success(checked ? t.agentHooks.toasts.enabled : t.agentHooks.toasts.disabled);
    } catch {
      message.error(t.agentHooks.toasts.updateFailed);
    }
  }

  async function handleDelete(id: string) {
    try {
      await agentHookApi.delete(id);
      setHooks((prev) => prev.filter((h) => h.id !== id));
      message.success(t.agentHooks.toasts.deleted);
    } catch {
      message.error(t.agentHooks.toasts.deleteFailed);
    }
  }

  async function handleSubmit() {
    let values: Record<string, unknown>;
    try {
      values = await form.validateFields();
    } catch {
      return;
    }

    // Parse JSON fields
    let parsedArgs: unknown[];
    let parsedEnv: Record<string, string>;
    try {
      parsedArgs = JSON.parse((values.args as string) || '[]');
      parsedEnv = JSON.parse((values.env as string) || '{}');
    } catch {
      message.error(t.agentHooks.validation.invalidJson);
      return;
    }

    const payload = {
      event: values.event,
      command: values.command,
      args: parsedArgs,
      env: parsedEnv,
      scope: values.scope,
      scopeRef: (values.scopeRef as string) || null,
      toolFilter: (values.toolFilter as string) || null,
      enabled: values.enabled ?? true,
      timeoutMs: values.timeoutMs,
      priority: values.priority,
      description: (values.description as string) || null,
    };

    setSaving(true);
    try {
      if (editingHook) {
        const updated = await agentHookApi.update(editingHook.id, payload);
        setHooks((prev) => prev.map((h) => h.id === editingHook.id ? updated : h));
        message.success(t.agentHooks.toasts.updateSuccess);
      } else {
        const created = await agentHookApi.create(payload);
        setHooks((prev) => [...prev, created]);
        message.success(t.agentHooks.toasts.createSuccess);
      }
      setDrawerOpen(false);
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
      message.error(msg ?? t.agentHooks.toasts.saveFailed);
    } finally {
      setSaving(false);
    }
  }

  const columns: TableProps<AgentHook>['columns'] = [
    {
      title: t.agentHooks.columns.event,
      dataIndex: 'event',
      width: 180,
      render: (v: string) => <Tag color={EVENT_COLORS[v] ?? 'default'}>{v}</Tag>,
    },
    {
      title: t.agentHooks.columns.scope,
      dataIndex: 'scope',
      width: 90,
      render: (v: string, rec) => (
        <span>{v}{rec.scopeRef ? <Text type="secondary" style={{ fontSize: 11 }}> ({rec.scopeRef})</Text> : null}</span>
      ),
    },
    {
      title: t.agentHooks.columns.command,
      dataIndex: 'command',
      ellipsis: true,
      render: (v: string) => (
        <Tooltip title={v}>
          <Text code style={{ fontSize: 12 }}>{v.length > 48 ? `${v.slice(0, 45)}…` : v}</Text>
        </Tooltip>
      ),
    },
    {
      title: t.agentHooks.columns.toolFilter,
      dataIndex: 'toolFilter',
      width: 110,
      render: (v: string | null) => v ? <Tag>{v}</Tag> : <Text type="secondary">—</Text>,
    },
    {
      title: t.agentHooks.columns.priority,
      dataIndex: 'priority',
      width: 80,
      align: 'center' as const,
    },
    {
      title: t.agentHooks.columns.enabled,
      dataIndex: 'enabled',
      width: 80,
      align: 'center' as const,
      render: (v: boolean, rec) => (
        <Switch size="small" checked={v} onChange={(checked) => handleToggleEnabled(rec, checked)} />
      ),
    },
    {
      title: t.agentHooks.columns.actions,
      key: 'actions',
      width: 90,
      align: 'center' as const,
      render: (_: unknown, rec) => (
        <Space size={4}>
          <Tooltip title={t.agentHooks.actions.edit}>
            <Button
              size="small"
              type="text"
              icon={<EditOutlined />}
              onClick={() => openEdit(rec)}
            />
          </Tooltip>
          <Popconfirm
            title={t.agentHooks.deleteConfirm}
            onConfirm={() => handleDelete(rec.id)}
            okText={t.agentHooks.actions.delete}
            okType="danger"
          >
            <Tooltip title={t.agentHooks.actions.delete}>
              <Button size="small" type="text" danger icon={<DeleteOutlined />} />
            </Tooltip>
          </Popconfirm>
        </Space>
      ),
    },
  ];

  if (noPermission) {
    return <NoPermission />;
  }

  const totalHooks = hooks.length;
  const enabledHooks = hooks.filter((h) => h.enabled === true).length;
  const disabledHooks = hooks.filter((h) => h.enabled === false).length;

  return (
    <Space direction="vertical" size="large" style={{ width: '100%' }}>
      <PageHeader title={t.agentHooks.title} subtitle={t.agentHooks.subtitle} />

      {/* B2B Table Container */}
      <div className="b2b-table-container">
        {/* Stats Bar */}
        <div className="b2b-table-stats">
          <div className="b2b-table-stat-item">
            <div className="b2b-table-stat-icon blue">
              <ApiOutlined />
            </div>
            <div className="b2b-table-stat-content">
              <div className="b2b-table-stat-value">{totalHooks}</div>
              <div className="b2b-table-stat-label">{t.agentHooks.title}</div>
            </div>
          </div>
          <div className="b2b-table-stat-item">
            <div className="b2b-table-stat-icon green">
              <CheckCircleOutlined />
            </div>
            <div className="b2b-table-stat-content">
              <div className="b2b-table-stat-value">{enabledHooks}</div>
              <div className="b2b-table-stat-label">{t.common.active}</div>
            </div>
          </div>
          <div className="b2b-table-stat-item">
            <div className="b2b-table-stat-icon orange">
              <CloseCircleOutlined />
            </div>
            <div className="b2b-table-stat-content">
              <div className="b2b-table-stat-value">{disabledHooks}</div>
              <div className="b2b-table-stat-label" style={{ color: token.colorTextSecondary }}>
                {t.common.disabled}
              </div>
            </div>
          </div>
        </div>

        {/* Toolbar */}
        <div className="b2b-table-toolbar">
          <div className="b2b-table-toolbar-left" />
          <div className="b2b-table-toolbar-right">
            <Button icon={<ReloadOutlined />} onClick={load} loading={loading}>
              {t.agentHooks.actions.refresh}
            </Button>
            <Button type="primary" icon={<PlusOutlined />} onClick={openCreate}>
              {t.agentHooks.newHook}
            </Button>
          </div>
        </div>

        {/* Table */}
        <Table
          rowKey="id"
          columns={columns}
          dataSource={hooks}
          loading={loading}
          pagination={{ pageSize: 20 }}
          size="middle"
          locale={{
            emptyText: <Empty description={t.agentHooks.subtitle} />,
          }}
        />
      </div>

      {/* Create / Edit Drawer */}
      <Drawer
        title={editingHook ? t.agentHooks.editHook : t.agentHooks.newHook}
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        width={typeof window !== 'undefined' && window.innerWidth < 600 ? '100%' : 520}
        style={{ maxWidth: '100vw' }}
        extra={
          <Space>
            <Button onClick={() => setDrawerOpen(false)}>{t.agentHooks.actions.cancel}</Button>
            <Button type="primary" onClick={handleSubmit} loading={saving}>
              {editingHook ? t.agentHooks.actions.save : t.agentHooks.actions.create}
            </Button>
          </Space>
        }
      >
        <Form form={form} layout="vertical">
          <Form.Item name="event" label={t.agentHooks.fields.event} rules={[{ required: true, message: t.agentHooks.validation.eventRequired }]}>
            <Select placeholder={t.agentHooks.placeholders.selectEvent}>
              {EVENTS.map((e) => (
                <Select.Option key={e} value={e}>{e}</Select.Option>
              ))}
            </Select>
          </Form.Item>

          <Form.Item
            name="command"
            label={t.agentHooks.fields.command}
            rules={[
              { required: true, message: t.agentHooks.validation.commandRequired },
              { pattern: /^\//, message: t.agentHooks.validation.commandAbsolutePath },
            ]}
          >
            <Input placeholder={t.agentHooks.placeholders.command} />
          </Form.Item>

          <Form.Item name="args" label={t.agentHooks.fields.args}>
            <TextArea rows={2} placeholder={t.agentHooks.placeholders.args} />
          </Form.Item>

          <Form.Item name="env" label={t.agentHooks.fields.env}>
            <TextArea rows={2} placeholder={t.agentHooks.placeholders.env} />
          </Form.Item>

          <Form.Item name="scope" label={t.agentHooks.fields.scope}>
            <Select>
              {SCOPES.map((s) => (
                <Select.Option key={s} value={s}>{s}</Select.Option>
              ))}
            </Select>
          </Form.Item>

          {showScopeRef && (
            <Form.Item name="scopeRef" label={t.agentHooks.fields.scopeRef}>
              <Input placeholder={t.agentHooks.placeholders.scopeRef} />
            </Form.Item>
          )}

          {showToolFilter && (
            <Form.Item name="toolFilter" label={t.agentHooks.fields.toolFilter}>
              <Input placeholder={t.agentHooks.placeholders.toolFilter} />
            </Form.Item>
          )}

          <Form.Item name="enabled" label={t.agentHooks.fields.enabled} valuePropName="checked">
            <Switch />
          </Form.Item>

          <Form.Item name="timeoutMs" label={t.agentHooks.fields.timeoutMs}>
            <InputNumber min={100} max={30000} step={500} style={{ width: '100%' }} />
          </Form.Item>

          <Form.Item name="priority" label={t.agentHooks.fields.priority}>
            <InputNumber min={0} max={9999} style={{ width: '100%' }} />
          </Form.Item>

          <Form.Item name="description" label={t.agentHooks.fields.description}>
            <TextArea rows={2} placeholder={t.agentHooks.placeholders.description} />
          </Form.Item>
        </Form>
      </Drawer>
    </Space>
  );
}
