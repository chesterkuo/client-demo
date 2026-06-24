/**
 * Platform-admin Tenant detail page (PR7 Task 7.7).
 *
 * Three-tab layout:
 *   - 基本資料: editable name/description/isActive form. Subdomain is shown
 *     read-only because the server rejects PATCH on subdomain (immutable
 *     per spec — bookmarks/cookie-domains break otherwise).
 *   - 成員管理: memberships table with role-change + remove + add modal.
 *   - 稽核日誌: paginated TenantAuditLog list (limit=50).
 *
 * Bottom action: "停用此 Tenant" → DELETE (soft-disable). Disabled when
 * the tenant is already inactive.
 */

import { useEffect, useState, useCallback } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  Tabs,
  Form,
  Input,
  Switch,
  Button,
  Space,
  Table,
  Tag,
  Modal,
  Select,
  Typography,
  Spin,
  Alert,
  App,
  Card,
  Descriptions,
  Pagination,
} from 'antd';
import type { TableProps } from 'antd';
import {
  StopOutlined,
  ArrowLeftOutlined,
  PlusOutlined,
  DeleteOutlined,
  EditOutlined,
} from '@ant-design/icons';
import { useApp } from '@/contexts/AppContext';
import { adminTenantsApi } from '@/lib/api';
import { formatDate } from '@/lib/i18n/utils';
import { IndustryToolsTab } from '../IndustryToolsTab';

const { Title, Text } = Typography;

interface Membership {
  userId: string;
  email: string;
  name: string | null;
  role: string;
  joinedAt: string;
}

interface TenantDetail {
  id: string;
  name: string;
  subdomain: string;
  description: string | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

interface AuditLog {
  id: string;
  actorId: string | null;
  actorEmail: string | null;
  action: string;
  payload: unknown;
  createdAt: string;
}

const TENANT_ROLES = ['tenant_admin', 'tenant_member', 'tenant_viewer'] as const;
const AUDIT_PAGE_SIZE = 50;

export default function TenantDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { locale, isDark, t } = useApp();
  const { modal, message } = App.useApp();
  const tt = t.tenants;

  const [tenant, setTenant] = useState<TenantDetail | null>(null);
  const [memberships, setMemberships] = useState<Membership[]>([]);
  const [channelVexEnabled, setChannelVexEnabled] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [noPermission, setNoPermission] = useState(false);
  const [savingInfo, setSavingInfo] = useState(false);

  // Audit log state
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  const [auditTotal, setAuditTotal] = useState(0);
  const [auditPage, setAuditPage] = useState(1);
  const [auditLoading, setAuditLoading] = useState(false);

  // Modals
  const [addMemberOpen, setAddMemberOpen] = useState(false);
  const [addMemberLoading, setAddMemberLoading] = useState(false);
  const [addMemberForm] = Form.useForm();
  const [infoForm] = Form.useForm();

  const [activeTab, setActiveTab] = useState<
    'info' | 'members' | 'audit' | 'industryTools'
  >('info');

  const fetchDetail = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    setError('');
    try {
      const res = await adminTenantsApi.get(id);
      const data = res.data?.data ?? res.data ?? {};
      setTenant(data.tenant ?? null);
      setMemberships(Array.isArray(data.memberships) ? data.memberships : []);
      setChannelVexEnabled(Boolean(data.channelVexEnabled));
      setNoPermission(false);
      if (data.tenant) {
        infoForm.setFieldsValue({
          name: data.tenant.name,
          description: data.tenant.description ?? '',
          isActive: data.tenant.isActive,
        });
      }
    } catch (err: unknown) {
      const status = (err as { response?: { status?: number } })?.response?.status;
      if (status === 403 || status === 401) {
        setNoPermission(true);
      } else if (status === 404) {
        setError('Tenant not found');
      } else {
        const msg =
          (err as { response?: { data?: { error?: string } } })?.response?.data?.error ||
          (err as Error)?.message ||
          t.common.error;
        setError(msg);
      }
    } finally {
      setLoading(false);
    }
  }, [id, infoForm, t.common]);

  const fetchAuditLogs = useCallback(
    async (page: number) => {
      if (!id) return;
      setAuditLoading(true);
      try {
        const res = await adminTenantsApi.auditLogs(id, {
          limit: AUDIT_PAGE_SIZE,
          offset: (page - 1) * AUDIT_PAGE_SIZE,
        });
        const data = res.data?.data ?? res.data ?? {};
        setAuditLogs(Array.isArray(data.logs) ? data.logs : []);
        setAuditTotal(typeof data.total === 'number' ? data.total : 0);
      } catch (err: unknown) {
        console.error('Failed to load audit logs', err);
      } finally {
        setAuditLoading(false);
      }
    },
    [id],
  );

  useEffect(() => {
    fetchDetail();
  }, [fetchDetail]);

  useEffect(() => {
    if (activeTab === 'audit' && id) {
      fetchAuditLogs(auditPage);
    }
  }, [activeTab, auditPage, id, fetchAuditLogs]);

  // ── Info form submit ─────────────────────────────────────────────────────
  const handleSaveInfo = async (values: {
    name: string;
    description: string;
    isActive: boolean;
  }) => {
    if (!id) return;
    setSavingInfo(true);
    try {
      const res = await adminTenantsApi.patch(id, {
        name: values.name?.trim(),
        description: values.description?.trim() || null,
        isActive: values.isActive,
      });
      const data = res.data?.data ?? res.data ?? {};
      if (data.tenant) {
        setTenant(data.tenant);
      }
      message.success(tt?.updateSuccess || 'Updated');
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { error?: string } } })?.response?.data?.error ||
        (err as Error)?.message ||
        tt?.updateFailed ||
        'Update failed';
      message.error(msg);
    } finally {
      setSavingInfo(false);
    }
  };

  // ── Memberships ──────────────────────────────────────────────────────────
  const handleAddMember = async (values: { userEmail: string; role: string }) => {
    if (!id) return;
    setAddMemberLoading(true);
    try {
      const res = await adminTenantsApi.addMember(id, {
        userEmail: values.userEmail.trim().toLowerCase(),
        role: values.role,
      });
      const data = res.data?.data ?? res.data ?? {};
      if (data.invitationSent) {
        message.success(tt?.invitationSent || 'Invitation sent');
      } else {
        message.success(tt?.memberAddSuccess || 'Member added');
      }
      setAddMemberOpen(false);
      addMemberForm.resetFields();
      fetchDetail();
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { error?: string } } })?.response?.data?.error ||
        (err as Error)?.message ||
        tt?.memberAddFailed ||
        'Failed to add member';
      message.error(msg);
    } finally {
      setAddMemberLoading(false);
    }
  };

  const handleChangeRole = (member: Membership) => {
    let newRole = member.role;
    modal.confirm({
      title: tt?.changeRoleTitle || 'Change Role',
      icon: <EditOutlined />,
      content: (
        <Select
          defaultValue={member.role}
          style={{ width: '100%', marginTop: 12 }}
          onChange={(v) => {
            newRole = v;
          }}
        >
          {TENANT_ROLES.map((r) => (
            <Select.Option key={r} value={r}>
              {r}
            </Select.Option>
          ))}
        </Select>
      ),
      okText: tt?.actions.changeRole || 'Change Role',
      cancelText: t.common.cancel,
      onOk: async () => {
        if (!id || newRole === member.role) return;
        try {
          await adminTenantsApi.changeMemberRole(id, member.userId, newRole);
          message.success(tt?.memberRoleChanged || 'Role changed');
          fetchDetail();
        } catch (err: unknown) {
          const msg =
            (err as { response?: { data?: { error?: string } } })?.response?.data
              ?.error ||
            (err as Error)?.message ||
            tt?.updateFailed ||
            'Update failed';
          message.error(msg);
        }
      },
    });
  };

  const handleRemoveMember = (member: Membership) => {
    modal.confirm({
      title: tt?.actions.removeMember || 'Remove Member',
      content: tt?.removeMemberConfirm || 'Are you sure?',
      okText: tt?.actions.removeMember || 'Remove',
      okType: 'danger',
      cancelText: t.common.cancel,
      onOk: async () => {
        if (!id) return;
        try {
          await adminTenantsApi.removeMember(id, member.userId);
          message.success(tt?.memberRemoved || 'Member removed');
          fetchDetail();
        } catch (err: unknown) {
          const msg =
            (err as { response?: { data?: { error?: string } } })?.response?.data
              ?.error ||
            (err as Error)?.message ||
            tt?.updateFailed ||
            'Failed';
          message.error(msg);
        }
      },
    });
  };

  // ── Disable tenant ───────────────────────────────────────────────────────
  const handleDisableTenant = () => {
    if (!id || !tenant) return;
    modal.confirm({
      title: tt?.disableTenantTitle || 'Disable Tenant',
      content: tt?.disableTenantConfirm || 'Disable this tenant?',
      okText: tt?.actions.disable || 'Disable',
      okType: 'danger',
      cancelText: t.common.cancel,
      onOk: async () => {
        try {
          await adminTenantsApi.delete(id);
          message.success(tt?.deleteSuccess || 'Disabled');
          fetchDetail();
        } catch (err: unknown) {
          const msg =
            (err as { response?: { data?: { error?: string } } })?.response?.data
              ?.error ||
            (err as Error)?.message ||
            tt?.deleteFailed ||
            'Disable failed';
          message.error(msg);
        }
      },
    });
  };

  if (loading && !tenant) {
    return (
      <div style={{ textAlign: 'center', padding: '100px 0' }}>
        <Spin size="large" tip={t.common.loading}>
          <div style={{ padding: 50 }} />
        </Spin>
      </div>
    );
  }

  if (noPermission) {
    return (
      <div style={{ padding: '60px 20px', textAlign: 'center' }}>
        <div
          style={{
            fontSize: 64,
            color: isDark ? 'rgba(255,255,255,0.15)' : 'rgba(0,0,0,0.15)',
            marginBottom: 24,
          }}
        >
          <StopOutlined />
        </div>
        <Title level={4} style={{ marginBottom: 8 }}>
          {tt?.noPermission || 'No Permission'}
        </Title>
        <Text type="secondary">
          {tt?.noPermissionDesc || 'Platform admin only'}
        </Text>
      </div>
    );
  }

  if (error || !tenant) {
    return (
      <Alert
        message={t.common.error}
        description={error || 'Tenant not found'}
        type="error"
        showIcon
      />
    );
  }

  // ── Membership table ─────────────────────────────────────────────────────
  const memberColumns: TableProps<Membership>['columns'] = [
    {
      title: 'User ID',
      dataIndex: 'userId',
      key: 'userId',
      width: 220,
      render: (id: string) => <Text code>{id}</Text>,
    },
    { title: 'Email', dataIndex: 'email', key: 'email' },
    {
      title: t.common.name,
      dataIndex: 'name',
      key: 'name',
      render: (name: string | null) => name || <Text type="secondary">-</Text>,
    },
    {
      title: tt?.fields.role || 'Role',
      dataIndex: 'role',
      key: 'role',
      render: (role: string) => <Tag color="blue">{role}</Tag>,
    },
    {
      title: 'Joined',
      dataIndex: 'joinedAt',
      key: 'joinedAt',
      width: 180,
      render: (joinedAt: string) => (
        <Text type="secondary">
          {formatDate(joinedAt, locale, {
            year: 'numeric',
            month: 'short',
            day: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
          })}
        </Text>
      ),
    },
    {
      title: t.common.actions,
      key: 'actions',
      width: 200,
      align: 'center',
      render: (_: unknown, m: Membership) => (
        <Space size={4}>
          <Button size="small" icon={<EditOutlined />} onClick={() => handleChangeRole(m)}>
            {tt?.actions.changeRole || 'Change Role'}
          </Button>
          <Button
            size="small"
            danger
            icon={<DeleteOutlined />}
            onClick={() => handleRemoveMember(m)}
          >
            {tt?.actions.removeMember || 'Remove'}
          </Button>
        </Space>
      ),
    },
  ];

  // ── Audit log table ──────────────────────────────────────────────────────
  const auditColumns: TableProps<AuditLog>['columns'] = [
    {
      title: tt?.auditTime || 'Time',
      dataIndex: 'createdAt',
      key: 'createdAt',
      width: 200,
      render: (createdAt: string) => (
        <Text type="secondary">
          {formatDate(createdAt, locale, {
            year: 'numeric',
            month: 'short',
            day: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit',
          } as Intl.DateTimeFormatOptions)}
        </Text>
      ),
    },
    {
      title: tt?.auditAction || 'Action',
      dataIndex: 'action',
      key: 'action',
      width: 220,
      render: (action: string) => <Tag>{action}</Tag>,
    },
    {
      title: tt?.auditActor || 'Actor',
      dataIndex: 'actorEmail',
      key: 'actorEmail',
      width: 240,
      render: (email: string | null, row) =>
        email || (row.actorId ? <Text code>{row.actorId}</Text> : <Text type="secondary">system</Text>),
    },
    {
      title: tt?.auditPayload || 'Payload',
      dataIndex: 'payload',
      key: 'payload',
      render: (payload: unknown) => (
        <Text code style={{ fontSize: 12, whiteSpace: 'pre-wrap' }}>
          {payload === null || payload === undefined ? '-' : JSON.stringify(payload)}
        </Text>
      ),
    },
  ];

  return (
    <Space direction="vertical" size="large" style={{ width: '100%' }}>
      <div className="page-title-section">
        <Space size={12} align="center">
          <Button
            type="text"
            icon={<ArrowLeftOutlined />}
            onClick={() => navigate('/dashboard/tenants')}
          />
          <Title level={2} style={{ margin: 0 }}>
            {tenant.name}
          </Title>
          <Text code>{tenant.subdomain}</Text>
          {tenant.isActive ? (
            <Tag color="green">{t.common.active}</Tag>
          ) : (
            <Tag color="red">{tt?.inactive || t.common.disabled}</Tag>
          )}
          {channelVexEnabled && (
            <Tag color="purple">{tt?.channelVexEnabled || 'ChannelVex Enabled'}</Tag>
          )}
        </Space>
      </div>

      <Tabs
        activeKey={activeTab}
        onChange={(k) =>
          setActiveTab(k as 'info' | 'members' | 'audit' | 'industryTools')
        }
        items={[
          {
            key: 'info',
            label: tt?.tabs.info || 'Info',
            children: (
              <Card>
                <Descriptions column={1} bordered size="small" style={{ marginBottom: 16 }}>
                  <Descriptions.Item label={tt?.fields.subdomain || 'Subdomain'}>
                    <Space>
                      <Text code>{tenant.subdomain}</Text>
                      <Tag color="default">{tt?.immutable || 'Immutable'}</Tag>
                    </Space>
                  </Descriptions.Item>
                  <Descriptions.Item label={tt?.fields.createdAt || 'Created'}>
                    {formatDate(tenant.createdAt, locale, {
                      year: 'numeric',
                      month: 'short',
                      day: 'numeric',
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </Descriptions.Item>
                </Descriptions>

                <Form
                  form={infoForm}
                  layout="vertical"
                  onFinish={handleSaveInfo}
                  initialValues={{
                    name: tenant.name,
                    description: tenant.description ?? '',
                    isActive: tenant.isActive,
                  }}
                >
                  <Form.Item
                    name="name"
                    label={tt?.fields.name || 'Name'}
                    rules={[{ required: true, message: t.common.required || 'Required' }]}
                  >
                    <Input />
                  </Form.Item>
                  <Form.Item name="description" label={tt?.fields.description || 'Description'}>
                    <Input.TextArea rows={3} />
                  </Form.Item>
                  <Form.Item
                    name="isActive"
                    label={tt?.fields.isActive || 'Active'}
                    valuePropName="checked"
                  >
                    <Switch />
                  </Form.Item>
                  <Form.Item>
                    <Button type="primary" htmlType="submit" loading={savingInfo}>
                      {t.common.save || 'Save'}
                    </Button>
                  </Form.Item>
                </Form>
              </Card>
            ),
          },
          {
            key: 'members',
            label: `${tt?.tabs.members || 'Members'} (${memberships.length})`,
            children: (
              <Card>
                <div style={{ marginBottom: 12, textAlign: 'right' }}>
                  <Button
                    type="primary"
                    icon={<PlusOutlined />}
                    onClick={() => setAddMemberOpen(true)}
                    disabled={!tenant.isActive}
                  >
                    {tt?.actions.addMember || 'Add Member'}
                  </Button>
                </div>
                <Table
                  className="b2b-table"
                  columns={memberColumns}
                  dataSource={memberships}
                  rowKey="userId"
                  pagination={false}
                  size="small"
                />
              </Card>
            ),
          },
          {
            key: 'audit',
            label: tt?.tabs.audit || 'Audit',
            children: (
              <Card>
                <Table
                  className="b2b-table"
                  columns={auditColumns}
                  dataSource={auditLogs}
                  rowKey="id"
                  loading={auditLoading}
                  pagination={false}
                  size="small"
                />
                <div style={{ marginTop: 12, textAlign: 'right' }}>
                  <Pagination
                    current={auditPage}
                    pageSize={AUDIT_PAGE_SIZE}
                    total={auditTotal}
                    showSizeChanger={false}
                    onChange={(p) => setAuditPage(p)}
                  />
                </div>
              </Card>
            ),
          },
          {
            key: 'industryTools',
            label: tt?.tabs.industryTools ?? 'Industry & Tools',
            children: id ? <IndustryToolsTab tenantId={id} /> : null,
          },
        ]}
      />

      <Card>
        <Space style={{ width: '100%', justifyContent: 'flex-end' }}>
          <Button
            danger
            icon={<StopOutlined />}
            onClick={handleDisableTenant}
            disabled={!tenant.isActive}
          >
            {tt?.disableTenantTitle || 'Disable Tenant'}
          </Button>
        </Space>
      </Card>

      <Modal
        title={tt?.addMemberTitle || 'Add Member'}
        open={addMemberOpen}
        onOk={() => addMemberForm.submit()}
        onCancel={() => {
          setAddMemberOpen(false);
          addMemberForm.resetFields();
        }}
        confirmLoading={addMemberLoading}
      >
        <Form
          form={addMemberForm}
          layout="vertical"
          onFinish={handleAddMember}
          initialValues={{ role: 'tenant_member' }}
        >
          <Form.Item
            name="userEmail"
            label={'Email'}
            rules={[
              { required: true, message: t.common.required || 'Required' },
              { type: 'email', message: 'Invalid email' },
            ]}
          >
            <Input placeholder="user@example.com" />
          </Form.Item>
          <Form.Item
            name="role"
            label={tt?.fields.role || 'Role'}
            rules={[{ required: true, message: t.common.required || 'Required' }]}
          >
            <Select>
              {TENANT_ROLES.map((r) => (
                <Select.Option key={r} value={r}>
                  {r}
                </Select.Option>
              ))}
            </Select>
          </Form.Item>
        </Form>
      </Modal>
    </Space>
  );
}
