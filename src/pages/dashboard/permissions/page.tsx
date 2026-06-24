
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Select,
  Table,
  Button,
  Checkbox,
  Space,
  Typography,
  Spin,
  Alert,
  Tooltip,
  Modal,
  App,
  Tabs,
  Tag,
  Switch,
  Input,
} from 'antd';
import type { TableProps } from 'antd';
import {
  PlusOutlined,
  DeleteOutlined,
  SafetyOutlined,
  EyeOutlined,
  PlayCircleOutlined,
  EditOutlined,
  ToolOutlined,
  TeamOutlined,
  CheckCircleOutlined,
  StopOutlined,
  AlertOutlined,
  SettingOutlined,
  UndoOutlined,
} from '@ant-design/icons';
import { useApp } from '@/contexts/AppContext';
import { isPlatformOperator, isTenantAdminOrPlatform } from '@/lib/auth/role-helpers';
import NoPermission from '../components/NoPermission';
import {
  permissionsApi,
  type MonitoringPermissionUser,
  type MonitoringPermissions,
  type FeaturePermissionUser,
  type FeaturePermission,
  type FeatureDefinition,
} from '@/lib/api';

// Features that tenant_admin can manage (mirrors server-side TENANT_SCOPED_FEATURES)
const TENANT_SCOPED_FEATURES = new Set([
  'ai_chat', 'docreview', 'channelvex', 'knowledge_base',
  'listenme', 'insightvex_query', 'analytics', 'messaging',
]);

const { Title, Text } = Typography;
const { Option } = Select;

interface Workflow {
  id: string;
  name: string;
  description: string | null;
}

interface Permission {
  id: string;
  workflowId: string;
  userId: string;
  userEmail: string;
  userName: string | null;
  userRoles: Array<{ id: string; name: string; displayName: string }>;
  canView: boolean;
  canExecute: boolean;
  canEdit: boolean;
  canEngineer: boolean;
  canAction: boolean;
  createdAt: string;
}

interface User {
  id: string;
  email: string;
  name: string | null;
}

export default function PermissionsPage() {
  const navigate = useNavigate();
  const { locale, isDark, t, tenantRole, isApexHost } = useApp();
  const { modal, message } = App.useApp();

  // Tab state
  const [activeTab, setActiveTab] = useState<'workflow' | 'monitoring' | 'features'>('workflow');

  // Workflow permissions state
  const [workflows, setWorkflows] = useState<Workflow[]>([]);
  const [selectedWorkflowId, setSelectedWorkflowId] = useState<string>('');
  const [permissions, setPermissions] = useState<Permission[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [noPermission, setNoPermission] = useState(false);

  // Workflow modal state
  const [showAddModal, setShowAddModal] = useState(false);
  const [selectedUserId, setSelectedUserId] = useState('');
  const [canView, setCanView] = useState(true);
  const [canExecute, setCanExecute] = useState(false);
  const [canEdit, setCanEdit] = useState(false);
  const [canEngineer, setCanEngineer] = useState(false);
  const [canAction, setCanAction] = useState(false);
  const [saving, setSaving] = useState(false);

  // Monitoring permissions state
  const [monitoringUsers, setMonitoringUsers] = useState<MonitoringPermissionUser[]>([]);
  const [monitoringLoading, setMonitoringLoading] = useState(false);
  const [monitoringUpdating, setMonitoringUpdating] = useState<string | null>(null);

  // Feature permissions state
  const [featureUsers, setFeatureUsers] = useState<FeaturePermissionUser[]>([]);
  const [availableFeatures, setAvailableFeatures] = useState<FeatureDefinition[]>([]);
  const [selectedFeatureFilter, setSelectedFeatureFilter] = useState<string>('all');
  const [featureSearchText, setFeatureSearchText] = useState('');
  const [featureLoading, setFeatureLoading] = useState(false);
  const [addFeaturePermModalOpen, setAddFeaturePermModalOpen] = useState(false);
  const [addFeaturePermUser, setAddFeaturePermUser] = useState<string>('');
  const [addFeaturePermFeature, setAddFeaturePermFeature] = useState<string>('');

  useEffect(() => {
    // Check authentication and admin permission
    const token = localStorage.getItem('token');
    const userData = localStorage.getItem('user');

    if (!token || !userData) {
      navigate('/login');
      return;
    }

    const user = JSON.parse(userData);
    if (!isTenantAdminOrPlatform(user, tenantRole, isApexHost)) {
      setNoPermission(true);
      setLoading(false);
      return;
    }

    fetchWorkflows();
    fetchUsers();
  }, [navigate, locale, tenantRole, isApexHost]);

  useEffect(() => {
    if (selectedWorkflowId) {
      fetchPermissions(selectedWorkflowId);
    }
  }, [selectedWorkflowId]);

  const fetchWorkflows = async () => {
    try {
      setLoading(true);
      const token = localStorage.getItem('token');

      const response = await fetch('/api/workflows', {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || t.permissions.fetchWorkflowsFailed);
      }

      setWorkflows(result.data);
      if (result.data.length > 0) {
        setSelectedWorkflowId(result.data[0].id);
      }
    } catch (err) {
      console.error('Fetch workflows error:', err);
      setError(err instanceof Error ? err.message : t.permissions.fetchWorkflowsFailed);
    } finally {
      setLoading(false);
    }
  };

  const fetchPermissions = async (workflowId: string) => {
    try {
      const token = localStorage.getItem('token');

      const response = await fetch(`/api/workflows/${workflowId}/permissions`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || t.permissions.fetchPermissionsFailed);
      }

      setPermissions(result.data.permissions);
    } catch (err) {
      console.error('Fetch permissions error:', err);
      setError(err instanceof Error ? err.message : t.permissions.fetchPermissionsFailed);
    }
  };

  const fetchUsers = async () => {
    try {
      const token = localStorage.getItem('token');

      const response = await fetch('/api/users?pageSize=1000', {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || t.permissions.fetchUsersFailed);
      }

      setUsers(result.data);
    } catch (err) {
      console.error('Fetch users error:', err);
    }
  };

  const handleAddPermission = async () => {
    if (!selectedWorkflowId) {
      message.warning(t.permissions.selectWorkflowFirst);
      return;
    }

    if (!selectedUserId) {
      message.warning(t.permissions.selectUserFirst);
      return;
    }

    try {
      setSaving(true);
      const token = localStorage.getItem('token');

      const response = await fetch(`/api/workflows/${selectedWorkflowId}/permissions`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          userId: selectedUserId,
          canView,
          canExecute,
          canEdit,
          canEngineer,
          canAction,
        }),
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || t.permissions.addFailed);
      }

      message.success(t.permissions.addSuccess);
      setShowAddModal(false);
      setSelectedUserId('');
      setCanView(true);
      setCanExecute(false);
      setCanEdit(false);
      setCanEngineer(false);
      fetchPermissions(selectedWorkflowId);
    } catch (err) {
      console.error('Add permission error:', err);
      message.error(err instanceof Error ? err.message : t.permissions.addFailed);
    } finally {
      setSaving(false);
    }
  };

  const handleTogglePermission = async (
    permissionId: string,
    field: 'canView' | 'canExecute' | 'canEdit' | 'canEngineer' | 'canAction',
    currentValue: boolean
  ) => {
    try {
      const token = localStorage.getItem('token');

      const response = await fetch(`/api/permissions/${permissionId}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          [field]: !currentValue,
        }),
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || t.permissions.updateFailed);
      }

      message.success(t.permissions.updateSuccess);
      fetchPermissions(selectedWorkflowId);
    } catch (err) {
      console.error('Update permission error:', err);
      message.error(err instanceof Error ? err.message : t.permissions.updateFailed);
    }
  };

  const handleDeletePermission = async (permissionId: string) => {
    modal.confirm({
      title: t.permissions.deleteTitle,
      content: t.permissions.deleteConfirm,
      okText: t.common.delete,
      okType: 'danger',
      cancelText: t.common.cancel,
      onOk: async () => {
        try {
          const token = localStorage.getItem('token');

          const response = await fetch(`/api/permissions/${permissionId}`, {
            method: 'DELETE',
            headers: {
              Authorization: `Bearer ${token}`,
            },
          });

          const result = await response.json();

          if (!response.ok) {
            throw new Error(result.error || t.permissions.deleteFailed);
          }

          message.success(t.permissions.deleteSuccess);
          fetchPermissions(selectedWorkflowId);
        } catch (err) {
          console.error('Delete permission error:', err);
          message.error(err instanceof Error ? err.message : t.permissions.deleteFailed);
        }
      },
    });
  };

  // Fetch monitoring permissions when tab changes
  useEffect(() => {
    if (activeTab === 'monitoring' && monitoringUsers.length === 0) {
      fetchMonitoringPermissions();
    }
  }, [activeTab]);

  // Fetch feature permissions when tab changes
  useEffect(() => {
    if (activeTab === 'features') {
      if (availableFeatures.length === 0) {
        fetchAvailableFeatures();
      }
      fetchFeaturePermissions();
    }
  }, [activeTab]);

  const fetchMonitoringPermissions = async () => {
    try {
      setMonitoringLoading(true);
      const response = await permissionsApi.getMonitoringPermissions();
      if (response.data?.data) {
        // Defensive check: ensure data is an array
        const usersData = Array.isArray(response.data.data) ? response.data.data : [];
        setMonitoringUsers(usersData);
      }
    } catch (err) {
      console.error('Fetch monitoring permissions error:', err);
      message.error(t.permissions.fetchPermissionsFailed || 'Failed to fetch permissions');
    } finally {
      setMonitoringLoading(false);
    }
  };

  const handleUpdateMonitoringPermission = async (
    userId: string,
    field: keyof MonitoringPermissions,
    value: boolean
  ) => {
    try {
      setMonitoringUpdating(userId);
      const user = monitoringUsers.find(u => u.id === userId);
      if (!user) return;

      const updatedPermissions = {
        ...user.permissions,
        [field]: value,
      };

      await permissionsApi.updateMonitoringPermission(userId, updatedPermissions);
      message.success(t.permissions.updateSuccess || 'Permission updated');

      // Update local state
      setMonitoringUsers(prev =>
        prev.map(u =>
          u.id === userId
            ? { ...u, permissions: updatedPermissions, hasCustomPermissions: true }
            : u
        )
      );
    } catch (err) {
      console.error('Update monitoring permission error:', err);
      message.error(t.permissions.updateFailed || 'Failed to update permission');
    } finally {
      setMonitoringUpdating(null);
    }
  };

  const handleResetMonitoringPermission = async (userId: string) => {
    modal.confirm({
      title: t.permissions.resetToDefault || 'Reset to Default',
      content: t.permissions.resetToDefaultConfirm || 'This will reset the user permissions to role-based defaults. Continue?',
      okText: t.common.confirm || 'Confirm',
      cancelText: t.common.cancel,
      onOk: async () => {
        try {
          setMonitoringUpdating(userId);
          await permissionsApi.resetMonitoringPermission(userId);
          message.success(t.permissions.resetSuccess || 'Permission reset to default');
          fetchMonitoringPermissions();
        } catch (err) {
          console.error('Reset monitoring permission error:', err);
          message.error(t.permissions.resetFailed || 'Failed to reset permission');
        } finally {
          setMonitoringUpdating(null);
        }
      },
    });
  };

  // Feature permissions functions
  const fetchAvailableFeatures = async () => {
    try {
      const response = await permissionsApi.getAvailableFeatures();
      if (response.data?.data) {
        const all = response.data.data;
        // On subdomain (tenant context) hide platform-only features — mirror server TENANT_SCOPED_FEATURES filter
        const filtered = !isApexHost
          ? all.filter((f: FeatureDefinition) => TENANT_SCOPED_FEATURES.has(f.id))
          : all;
        setAvailableFeatures(filtered);
      }
    } catch (err) {
      console.error('Fetch available features error:', err);
    }
  };

  const fetchFeaturePermissions = async () => {
    try {
      setFeatureLoading(true);
      const response = await permissionsApi.getFeaturePermissions();
      if (response.data?.data) {
        let usersData: FeaturePermissionUser[] = Array.isArray(response.data.data) ? response.data.data : [];
        // On subdomain: strip platform-only feature entries from each user's featurePermissions map
        if (!isApexHost) {
          usersData = usersData.map((u) => ({
            ...u,
            featurePermissions: Object.fromEntries(
              Object.entries(u.featurePermissions).filter(([feat]) => TENANT_SCOPED_FEATURES.has(feat))
            ),
          }));
        }
        setFeatureUsers(usersData);
      }
    } catch (err) {
      console.error('Fetch feature permissions error:', err);
      message.error(t.permissions.fetchPermissionsFailed || 'Failed to fetch permissions');
    } finally {
      setFeatureLoading(false);
    }
  };

  const handleFeatureToggle = async (userId: string, feature: string, flag: string, value: boolean) => {
    try {
      await permissionsApi.updateFeaturePermission(userId, feature, { [flag]: value } as Partial<FeaturePermission>);
      message.success(t.permissions.updateSuccess || 'Permission updated');
      fetchFeaturePermissions();
    } catch (err: unknown) {
      const response = (err as { response?: { status?: number; data?: { error?: { code?: string } } } })?.response;
      const status = response?.status;
      const code = response?.data?.error?.code;
      if (code === 'INDUSTRY_CONTROLLED_FEATURE') {
        message.error((t.permissions as any).industryControlledTooltip || 'Controlled by tenant industry');
      } else if (status === 403) {
        message.error((t.permissions as any).platformOnlyFeature || 'Cannot grant platform-only feature');
      } else {
        message.error(t.permissions.updateFailed || 'Failed to update permission');
      }
    }
  };

  const handleRevokeFeaturePermission = async (userId: string, feature: string) => {
    modal.confirm({
      title: (t.permissions as any).revokePermission || 'Revoke Permission',
      content: (t.permissions as any).revokePermissionConfirm || 'Are you sure you want to revoke this permission?',
      okText: t.common.confirm || 'Confirm',
      okType: 'danger',
      cancelText: t.common.cancel,
      onOk: async () => {
        try {
          await permissionsApi.revokeFeaturePermission(userId, feature);
          message.success((t.permissions as any).revokeSuccess || 'Permission revoked');
          fetchFeaturePermissions();
        } catch {
          message.error((t.permissions as any).revokeFailed || 'Failed to revoke permission');
        }
      },
    });
  };

  const handleAddFeaturePermission = async () => {
    if (!addFeaturePermUser || !addFeaturePermFeature) {
      message.warning(t.permissions.selectUserFirst || 'Please select a user and feature');
      return;
    }
    try {
      await permissionsApi.updateFeaturePermission(addFeaturePermUser, addFeaturePermFeature, { canView: true });
      message.success(t.permissions.addSuccess || 'Permission added');
      setAddFeaturePermModalOpen(false);
      setAddFeaturePermUser('');
      setAddFeaturePermFeature('');
      fetchFeaturePermissions();
    } catch (err: unknown) {
      const status = (err as { response?: { status?: number } })?.response?.status;
      if (status === 403) {
        message.error((t.permissions as any).platformOnlyFeature || 'Cannot grant platform-only feature');
      } else {
        message.error(t.permissions.addFailed || 'Failed to add permission');
      }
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

  if (noPermission) {
    return <NoPermission />;
  }

  if (error && workflows.length === 0) {
    return (
      <Alert
        message={t.common.error}
        description={error}
        type="error"
        showIcon
      />
    );
  }

  const selectedWorkflow = workflows.find((w) => w.id === selectedWorkflowId);

  // Derive platform-operator status for inner tab gates (computed once per render)
  const isCurrentUserPlatformOperator = isPlatformOperator(JSON.parse(localStorage.getItem('user') || 'null'));

  // Get users who don't have permission yet
  const availableUsers = users.filter(
    (user) => !permissions.some((perm) => perm.userId === user.id)
  );

  // Helper function to get avatar color based on email
  const getAvatarColor = (email: string) => {
    const colors = ['blue', 'green', 'purple', 'orange', 'cyan', 'magenta'];
    const index = email.charCodeAt(0) % colors.length;
    return colors[index];
  };

  // Helper function to get initials
  const getInitials = (email: string, name: string | null) => {
    if (name) {
      const parts = name.split(' ');
      return parts.length > 1
        ? `${parts[0][0]}${parts[1][0]}`.toUpperCase()
        : name.substring(0, 2).toUpperCase();
    }
    return email.substring(0, 2).toUpperCase();
  };

  // Calculate stats
  const totalPermissions = permissions.length;
  const viewCount = permissions.filter(p => p.canView).length;
  const executeCount = permissions.filter(p => p.canExecute).length;
  const editCount = permissions.filter(p => p.canEdit).length;

  const columns: TableProps<Permission>['columns'] = [
    {
      title: t.common.user,
      dataIndex: 'userEmail',
      key: 'userEmail',
      render: (email: string, record: Permission) => (
        <div className="user-avatar-cell">
          <div className={`user-avatar ${getAvatarColor(email)}`}>
            {getInitials(email, record.userName)}
          </div>
          <div className="user-info">
            <div className="user-email">{email}</div>
            <div className="user-name">{record.userName || '-'}</div>
          </div>
        </div>
      ),
    },
    {
      title: t.permissions.roles,
      dataIndex: 'userRoles',
      key: 'userRoles',
      render: (roles: Permission['userRoles']) => (
        <Space wrap size={4}>
          {roles.length > 0 ? (
            roles.map((role) => {
              const roleKey = role.name as keyof typeof t.users;
              const translatedName = t.users[roleKey] || role.displayName;
              return (
                <span key={role.id} className={`role-tag-enhanced ${role.name}`}>
                  {translatedName}
                </span>
              );
            })
          ) : (
            <Text type="secondary">{t.common.none}</Text>
          )}
        </Space>
      ),
    },
    {
      title: t.permissions.view,
      dataIndex: 'canView',
      key: 'canView',
      align: 'center',
      width: 100,
      render: (canView: boolean, record: Permission) => (
        <Checkbox
          checked={canView}
          onChange={() => handleTogglePermission(record.id, 'canView', canView)}
        />
      ),
    },
    {
      title: t.permissions.execute,
      dataIndex: 'canExecute',
      key: 'canExecute',
      align: 'center',
      width: 100,
      render: (canExecute: boolean, record: Permission) => (
        <Checkbox
          checked={canExecute}
          onChange={() => handleTogglePermission(record.id, 'canExecute', canExecute)}
        />
      ),
    },
    {
      title: t.permissions.edit,
      dataIndex: 'canEdit',
      key: 'canEdit',
      align: 'center',
      width: 100,
      render: (canEdit: boolean, record: Permission) => (
        <Checkbox
          checked={canEdit}
          onChange={() => handleTogglePermission(record.id, 'canEdit', canEdit)}
        />
      ),
    },
    {
      title: t.permissions.training,
      dataIndex: 'canEngineer',
      key: 'canEngineer',
      align: 'center',
      width: 100,
      render: (canEngineer: boolean, record: Permission) => (
        <Checkbox
          checked={canEngineer}
          onChange={() => handleTogglePermission(record.id, 'canEngineer', canEngineer)}
        />
      ),
    },
    {
      title: t?.actionable?.canAction || 'Write Action',
      dataIndex: 'canAction',
      key: 'canAction',
      align: 'center',
      width: 100,
      render: (canAction: boolean, record: Permission) => (
        <Checkbox
          checked={canAction}
          onChange={() => handleTogglePermission(record.id, 'canAction', canAction)}
        />
      ),
    },
    {
      title: t.common.actions,
      key: 'action',
      width: 80,
      align: 'center',
      render: (_, record: Permission) => (
        <div className="table-actions">
          <button
            className="table-action-btn danger"
            title={t.common.delete}
            onClick={() => handleDeletePermission(record.id)}
          >
            <DeleteOutlined />
          </button>
        </div>
      ),
    },
  ];

  // Monitoring permissions columns
  const monitoringColumns: TableProps<MonitoringPermissionUser>['columns'] = [
    {
      title: t.common.user,
      dataIndex: 'email',
      key: 'email',
      render: (email: string, record: MonitoringPermissionUser) => (
        <div className="user-avatar-cell">
          <div className={`user-avatar ${getAvatarColor(email)}`}>
            {getInitials(email, record.name)}
          </div>
          <div className="user-info">
            <div className="user-email">{email}</div>
            <div className="user-name">{record.name || '-'}</div>
          </div>
        </div>
      ),
    },
    {
      title: t.permissions.roles,
      dataIndex: 'roles',
      key: 'roles',
      render: (roles: MonitoringPermissionUser['roles']) => (
        <Space wrap size={4}>
          {roles.length > 0 ? (
            roles.map((role) => {
              const roleKey = role.name as keyof typeof t.users;
              const translatedName = t.users[roleKey] || role.displayName;
              return (
                <span key={role.id} className={`role-tag-enhanced ${role.name}`}>
                  {translatedName}
                </span>
              );
            })
          ) : (
            <Text type="secondary">{t.common.none}</Text>
          )}
        </Space>
      ),
    },
    {
      title: t.permissions.monitoringCreate || 'Create',
      dataIndex: ['permissions', 'canCreate'],
      key: 'canCreate',
      align: 'center',
      width: 90,
      render: (_: any, record: MonitoringPermissionUser) => (
        <Switch
          size="small"
          checked={record.permissions.canCreate}
          loading={monitoringUpdating === record.id}
          onChange={(checked) => handleUpdateMonitoringPermission(record.id, 'canCreate', checked)}
        />
      ),
    },
    {
      title: t.permissions.monitoringViewAll || 'View All',
      dataIndex: ['permissions', 'canViewAll'],
      key: 'canViewAll',
      align: 'center',
      width: 90,
      render: (_: any, record: MonitoringPermissionUser) => (
        <Switch
          size="small"
          checked={record.permissions.canViewAll}
          loading={monitoringUpdating === record.id}
          onChange={(checked) => handleUpdateMonitoringPermission(record.id, 'canViewAll', checked)}
        />
      ),
    },
    {
      title: t.permissions.monitoringEditAll || 'Edit All',
      dataIndex: ['permissions', 'canEditAll'],
      key: 'canEditAll',
      align: 'center',
      width: 90,
      render: (_: any, record: MonitoringPermissionUser) => (
        <Switch
          size="small"
          checked={record.permissions.canEditAll}
          loading={monitoringUpdating === record.id}
          onChange={(checked) => handleUpdateMonitoringPermission(record.id, 'canEditAll', checked)}
        />
      ),
    },
    {
      title: t.permissions.monitoringExecute || 'Execute',
      dataIndex: ['permissions', 'canExecute'],
      key: 'canExecute',
      align: 'center',
      width: 90,
      render: (_: any, record: MonitoringPermissionUser) => (
        <Switch
          size="small"
          checked={record.permissions.canExecute}
          loading={monitoringUpdating === record.id}
          onChange={(checked) => handleUpdateMonitoringPermission(record.id, 'canExecute', checked)}
        />
      ),
    },
    {
      title: t.permissions.monitoringDelete || 'Delete',
      dataIndex: ['permissions', 'canDelete'],
      key: 'canDelete',
      align: 'center',
      width: 90,
      render: (_: any, record: MonitoringPermissionUser) => (
        <Switch
          size="small"
          checked={record.permissions.canDelete}
          loading={monitoringUpdating === record.id}
          onChange={(checked) => handleUpdateMonitoringPermission(record.id, 'canDelete', checked)}
        />
      ),
    },
    {
      title: t.common.actions,
      key: 'action',
      width: 80,
      align: 'center',
      render: (_: any, record: MonitoringPermissionUser) => (
        <div className="table-actions">
          {record.hasCustomPermissions && (
            <Tooltip title={t.permissions.resetToDefault || 'Reset to Default'}>
              <button
                className="table-action-btn"
                onClick={() => handleResetMonitoringPermission(record.id)}
                disabled={monitoringUpdating === record.id}
              >
                <UndoOutlined />
              </button>
            </Tooltip>
          )}
          {record.isSupervisorOrAdmin && !record.hasCustomPermissions && (
            <Tag color="blue" style={{ margin: 0, fontSize: 10 }}>
              {t.permissions.roleDefault || 'Role Default'}
            </Tag>
          )}
        </div>
      ),
    },
  ];

  // Calculate monitoring stats
  const monitoringCreateCount = monitoringUsers.filter(u => u.permissions.canCreate).length;
  const monitoringViewAllCount = monitoringUsers.filter(u => u.permissions.canViewAll).length;
  const monitoringCustomCount = monitoringUsers.filter(u => u.hasCustomPermissions).length;

  // Feature permissions: NOT_APPLICABLE map — flags that don't apply to certain features
  const NOT_APPLICABLE: Record<string, string[]> = {
    ai_chat: ['canCreate'],
    insightvex_query: ['canCreate', 'canEdit', 'canManage'],
    analytics: ['canCreate', 'canEdit', 'canDelete', 'canExecute'],
    vector_maintenance: ['canCreate', 'canEdit', 'canDelete'],
    privacy_audit: ['canCreate', 'canEdit', 'canDelete'],
  };

  // Feature name map using i18n keys
  const featureNameMap: Record<string, string> = {
    ai_chat: (t.permissions as any).featureAiChat || 'AI Chat',
    docreview: (t.permissions as any).featureDocreview || 'DocReview',
    knowledge_base: (t.permissions as any).featureKnowledgeBase || 'Knowledge Base',
    listenme: (t.permissions as any).featureListenme || 'ListenME',
    channelvex: (t.permissions as any).featureChannelvex || 'ChannelVex',

    insightvex_query: (t.permissions as any).featureInsightvexQuery || 'InsightVex Query',
    analytics: (t.permissions as any).featureAnalytics || 'Analytics & Logs',
    vector_maintenance: (t.permissions as any).featureVectorMaintenance || 'Vector Maintenance',
    privacy_audit: (t.permissions as any).featurePrivacyAudit || 'Privacy Audit',
  };

  // Feature permissions: flatten users into rows
  interface FeaturePermissionRow {
    key: string;
    userId: string;
    email: string;
    name: string | null;
    roles: Array<{ id: string; name: string; displayName: string }>;
    feature: string;
    featureName: string;
    isSupervisorOrAdmin: boolean;
    canView: boolean;
    canCreate: boolean;
    canEdit: boolean;
    canDelete: boolean;
    canManage: boolean;
    canExecute: boolean;
    /** Phase 7: industry-controlled features cannot be granted via per-user UI. */
    industryControlled: boolean;
  }

  // Phase 7: which features are auto-resolved from Tenant.industry?
  const industryControlledFeatures = new Set<string>(
    availableFeatures.filter((f) => f.industryControlled).map((f) => f.id),
  );

  const featurePermissionRows: FeaturePermissionRow[] = (() => {
    const rows: FeaturePermissionRow[] = [];
    for (const user of featureUsers) {
      const entries = Object.entries(user.featurePermissions);
      for (const [feature, perm] of entries) {
        if (selectedFeatureFilter !== 'all' && feature !== selectedFeatureFilter) continue;
        rows.push({
          key: `${user.id}:${feature}`,
          userId: user.id,
          email: user.email,
          name: user.name,
          roles: user.roles,
          feature,
          featureName: featureNameMap[feature] || feature,
          isSupervisorOrAdmin: user.isSupervisorOrAdmin,
          canView: perm.canView,
          canCreate: perm.canCreate,
          canEdit: perm.canEdit,
          canDelete: perm.canDelete,
          canManage: perm.canManage,
          canExecute: perm.canExecute,
          industryControlled: industryControlledFeatures.has(feature),
        });
      }
    }
    return rows;
  })();

  // Apply search filter
  const filteredFeatureRows = featurePermissionRows.filter(row => {
    if (!featureSearchText) return true;
    const search = featureSearchText.toLowerCase();
    return (
      row.email.toLowerCase().includes(search) ||
      (row.name && row.name.toLowerCase().includes(search)) ||
      row.featureName.toLowerCase().includes(search)
    );
  });

  // Feature permissions columns for the matrix table
  const FLAG_COLUMNS: Array<{ key: string; label: string }> = [
    { key: 'canView', label: t.permissions.view || 'View' },
    { key: 'canCreate', label: (t.permissions as any).create || 'Create' },
    { key: 'canEdit', label: t.permissions.edit || 'Edit' },
    { key: 'canDelete', label: (t.permissions as any).deleteLabel || 'Delete' },
    { key: 'canManage', label: t.permissions.manage || 'Manage' },
    { key: 'canExecute', label: t.permissions.execute || 'Execute' },
  ];

  const featureMatrixColumns: TableProps<FeaturePermissionRow>['columns'] = [
    {
      title: (t.permissions as any).featureColumn || 'Feature',
      dataIndex: 'featureName',
      key: 'featureName',
      width: 160,
      render: (name: string) => <Text strong>{name}</Text>,
    },
    {
      title: t.common.user,
      key: 'user',
      width: 220,
      render: (_: any, record: FeaturePermissionRow) => (
        <div className="user-avatar-cell">
          <div className={`user-avatar ${getAvatarColor(record.email)}`}>
            {getInitials(record.email, record.name)}
          </div>
          <div className="user-info">
            <div className="user-email">{record.email}</div>
            <div className="user-name">
              {record.name || '-'}
              {record.roles.length > 0 && (
                <span style={{ marginLeft: 4 }}>
                  {record.roles.map((role) => {
                    const roleKey = role.name as keyof typeof t.users;
                    const translatedName = t.users[roleKey] || role.displayName;
                    return (
                      <Tag key={role.id} style={{ fontSize: 10, lineHeight: '16px', padding: '0 4px', margin: '0 2px' }}>
                        {translatedName}
                      </Tag>
                    );
                  })}
                </span>
              )}
            </div>
          </div>
        </div>
      ),
    },
    ...FLAG_COLUMNS.map(({ key, label }) => ({
      title: label,
      key,
      align: 'center' as const,
      width: 80,
      render: (_: any, record: FeaturePermissionRow) => {
        const na = NOT_APPLICABLE[record.feature]?.includes(key);
        if (na) {
          return <Text type="secondary">-</Text>;
        }
        if (record.isSupervisorOrAdmin) {
          return (
            <Tooltip title={(t.permissions as any).adminAccess || 'Admin access'}>
              <Checkbox checked disabled />
            </Tooltip>
          );
        }
        if (record.industryControlled) {
          return (
            <Tooltip title={(t.permissions as any).industryControlledTooltip || 'Controlled by tenant industry — change tenant industry to grant'}>
              <Checkbox checked={(record as any)[key]} disabled />
            </Tooltip>
          );
        }
        return (
          <Checkbox
            checked={(record as any)[key]}
            onChange={(e) => handleFeatureToggle(record.userId, record.feature, key, e.target.checked)}
          />
        );
      },
    })),
    {
      title: t.common.actions,
      key: 'action',
      width: 80,
      align: 'center',
      render: (_: any, record: FeaturePermissionRow) => {
        if (record.isSupervisorOrAdmin) {
          return (
            <Tag color="blue" style={{ margin: 0, fontSize: 10 }}>
              {(t.permissions as any).roleDefault || 'Role Default'}
            </Tag>
          );
        }
        if (record.industryControlled) {
          return (
            <Tooltip title={(t.permissions as any).industryControlledTooltip || 'Controlled by tenant industry — change tenant industry to grant'}>
              <Tag color="purple" style={{ margin: 0, fontSize: 10 }}>
                {(t.permissions as any).industryControlled || 'Industry-controlled'}
              </Tag>
            </Tooltip>
          );
        }
        return (
          <Tooltip title={(t.permissions as any).revokePermission || 'Revoke'}>
            <button
              className="table-action-btn danger"
              onClick={() => handleRevokeFeaturePermission(record.userId, record.feature)}
            >
              <DeleteOutlined />
            </button>
          </Tooltip>
        );
      },
    },
  ];

  // Feature stats
  const featureTotalRows = filteredFeatureRows.length;
  const featureAdminRows = filteredFeatureRows.filter(r => r.isSupervisorOrAdmin).length;
  const featureCustomRows = filteredFeatureRows.filter(r => !r.isSupervisorOrAdmin).length;

  // Workflow tab content
  const workflowTabContent = (
    <>
      {/* Workflow Selector Card */}
      <div className="b2b-table-container" style={{ marginBottom: 16 }}>
        <div style={{ padding: '20px 24px', borderBottom: '1px solid rgba(0, 0, 0, 0.04)' }}>
          <div style={{ marginBottom: 8 }}>
            <Text strong>{t.permissions.selectWorkflow}</Text>
          </div>
          <Select
            value={selectedWorkflowId}
            onChange={setSelectedWorkflowId}
            style={{ width: '100%', maxWidth: 500 }}
            size="large"
          >
            {workflows.map((workflow) => (
              <Option key={workflow.id} value={workflow.id}>
                {workflow.name}
                {workflow.description && ` - ${workflow.description}`}
              </Option>
            ))}
          </Select>
        </div>
      </div>

      {/* B2B Table Container */}
      <div className="b2b-table-container">
        {/* Stats Bar */}
        <div className="b2b-table-stats">
          <div className="b2b-table-stat-item">
            <div className="b2b-table-stat-icon blue">
              <TeamOutlined />
            </div>
            <div className="b2b-table-stat-content">
              <div className="b2b-table-stat-value">{totalPermissions}</div>
              <div className="b2b-table-stat-label">{t.permissions.totalPermissions || 'Total Permissions'}</div>
            </div>
          </div>
          <div className="b2b-table-stat-item">
            <div className="b2b-table-stat-icon green">
              <EyeOutlined />
            </div>
            <div className="b2b-table-stat-content">
              <div className="b2b-table-stat-value">{viewCount}</div>
              <div className="b2b-table-stat-label">{t.permissions.view}</div>
            </div>
          </div>
          <div className="b2b-table-stat-item">
            <div className="b2b-table-stat-icon purple">
              <PlayCircleOutlined />
            </div>
            <div className="b2b-table-stat-content">
              <div className="b2b-table-stat-value">{executeCount}</div>
              <div className="b2b-table-stat-label">{t.permissions.execute}</div>
            </div>
          </div>
          <div className="b2b-table-stat-item">
            <div className="b2b-table-stat-icon orange">
              <EditOutlined />
            </div>
            <div className="b2b-table-stat-content">
              <div className="b2b-table-stat-value">{editCount}</div>
              <div className="b2b-table-stat-label">{t.permissions.edit}</div>
            </div>
          </div>
        </div>

        {/* Toolbar */}
        <div className="b2b-table-toolbar">
          <div className="b2b-table-toolbar-left">
            <Title level={4} style={{ margin: 0 }}>
              {selectedWorkflow?.name} {t.permissions.workflowPermissions}
            </Title>
          </div>
          <div className="b2b-table-toolbar-right">
            <Tooltip
              title={
                availableUsers.length === 0
                  ? t.permissions.allUsersAlreadyHavePermission
                  : ''
              }
            >
              <Button
                type="primary"
                icon={<PlusOutlined />}
                onClick={() => setShowAddModal(true)}
                disabled={availableUsers.length === 0}
              >
                {t.permissions.addPermission}
              </Button>
            </Tooltip>
          </div>
        </div>

        {/* Info message when no users available */}
        {availableUsers.length === 0 && users.length > 0 && (
          <div style={{ padding: '0 24px' }}>
            <Alert
              message={t.permissions.allUsersHavePermissions}
              description={t.permissions.allUsersHavePermissionsDesc}
              type="info"
              showIcon
              closable
            />
          </div>
        )}

        {/* Permissions Table */}
        <Table
          className="b2b-table"
          columns={columns}
          dataSource={permissions}
          rowKey="id"
          pagination={false}
          locale={{
            emptyText: t.permissions.noPermissions,
          }}
        />

        {/* Footer */}
        <div className="b2b-table-footer">
          <div className="b2b-table-footer-info">
            {totalPermissions} {t.permissions.totalPermissions || 'permissions'} {t.permissions.forWorkflow || 'for this workflow'}
          </div>
        </div>
      </div>
    </>
  );

  // Monitoring tab content — platform admins only; tenant_admin sees a notice
  const monitoringTabContent = !isCurrentUserPlatformOperator ? (
    <Alert
      type="warning"
      showIcon
      message={(t.permissions as any).monitoringPlatformOnly || 'Monitoring permissions are managed by platform administrators only'}
      style={{ margin: '24px 0' }}
    />
  ) : (
    <div className="b2b-table-container">
      {/* Stats Bar */}
      <div className="b2b-table-stats">
        <div className="b2b-table-stat-item">
          <div className="b2b-table-stat-icon blue">
            <TeamOutlined />
          </div>
          <div className="b2b-table-stat-content">
            <div className="b2b-table-stat-value">{monitoringUsers.length}</div>
            <div className="b2b-table-stat-label">{t.permissions.totalUsers || 'Total Users'}</div>
          </div>
        </div>
        <div className="b2b-table-stat-item">
          <div className="b2b-table-stat-icon green">
            <PlusOutlined />
          </div>
          <div className="b2b-table-stat-content">
            <div className="b2b-table-stat-value">{monitoringCreateCount}</div>
            <div className="b2b-table-stat-label">{t.permissions.canCreateLabel || 'Can Create'}</div>
          </div>
        </div>
        <div className="b2b-table-stat-item">
          <div className="b2b-table-stat-icon purple">
            <EyeOutlined />
          </div>
          <div className="b2b-table-stat-content">
            <div className="b2b-table-stat-value">{monitoringViewAllCount}</div>
            <div className="b2b-table-stat-label">{t.permissions.canViewAllLabel || 'Can View All'}</div>
          </div>
        </div>
        <div className="b2b-table-stat-item">
          <div className="b2b-table-stat-icon orange">
            <SettingOutlined />
          </div>
          <div className="b2b-table-stat-content">
            <div className="b2b-table-stat-value">{monitoringCustomCount}</div>
            <div className="b2b-table-stat-label">{t.permissions.customPermissions || 'Custom'}</div>
          </div>
        </div>
      </div>

      {/* Toolbar */}
      <div className="b2b-table-toolbar">
        <div className="b2b-table-toolbar-left">
          <Title level={4} style={{ margin: 0 }}>
            {t.permissions.monitoringPermissionsTitle || 'AI Monitoring Permissions'}
          </Title>
        </div>
        <div className="b2b-table-toolbar-right">
          <Button
            icon={<UndoOutlined />}
            onClick={fetchMonitoringPermissions}
            loading={monitoringLoading}
          >
            {t.common.refresh || 'Refresh'}
          </Button>
        </div>
      </div>

      {/* Info Alert */}
      <div style={{ padding: '0 24px 16px' }}>
        <Alert
          message={t.permissions.monitoringPermissionsInfo || 'Monitoring Permissions Info'}
          description={t.permissions.monitoringPermissionsDesc || 'Supervisor and Admin roles have all permissions by default. Toggle switches to override with custom permissions. Use the reset button to revert to role-based defaults.'}
          type="info"
          showIcon
        />
      </div>

      {/* Monitoring Permissions Table */}
      {monitoringLoading ? (
        <div style={{ textAlign: 'center', padding: 50 }}>
          <Spin size="large" />
        </div>
      ) : (
        <Table
          className="b2b-table"
          columns={monitoringColumns}
          dataSource={monitoringUsers}
          rowKey="id"
          pagination={false}
          locale={{
            emptyText: t.permissions.noUsers || 'No users found',
          }}
        />
      )}

      {/* Footer */}
      <div className="b2b-table-footer">
        <div className="b2b-table-footer-info">
          {monitoringUsers.length} {t.permissions.usersTotal || 'users'}
        </div>
      </div>
    </div>
  );

  // Feature tab content
  const featureTabContent = (
    <div className="b2b-table-container">
      {/* Stats Bar */}
      <div className="b2b-table-stats">
        <div className="b2b-table-stat-item">
          <div className="b2b-table-stat-icon blue">
            <TeamOutlined />
          </div>
          <div className="b2b-table-stat-content">
            <div className="b2b-table-stat-value">{featureTotalRows}</div>
            <div className="b2b-table-stat-label">{(t.permissions as any).totalPermissions || 'Total Permissions'}</div>
          </div>
        </div>
        <div className="b2b-table-stat-item">
          <div className="b2b-table-stat-icon green">
            <CheckCircleOutlined />
          </div>
          <div className="b2b-table-stat-content">
            <div className="b2b-table-stat-value">{featureCustomRows}</div>
            <div className="b2b-table-stat-label">{(t.permissions as any).customPermissions || 'Custom'}</div>
          </div>
        </div>
        <div className="b2b-table-stat-item">
          <div className="b2b-table-stat-icon purple">
            <SafetyOutlined />
          </div>
          <div className="b2b-table-stat-content">
            <div className="b2b-table-stat-value">{featureAdminRows}</div>
            <div className="b2b-table-stat-label">{(t.permissions as any).adminAccess || 'Admin Access'}</div>
          </div>
        </div>
        <div className="b2b-table-stat-item">
          <div className="b2b-table-stat-icon orange">
            <SettingOutlined />
          </div>
          <div className="b2b-table-stat-content">
            <div className="b2b-table-stat-value">{availableFeatures.length}</div>
            <div className="b2b-table-stat-label">{(t.permissions as any).featuresCount || 'Features'}</div>
          </div>
        </div>
      </div>

      {/* Toolbar */}
      <div className="b2b-table-toolbar">
        <div className="b2b-table-toolbar-left" style={{ display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
          <Select
            value={selectedFeatureFilter}
            onChange={setSelectedFeatureFilter}
            style={{ width: 200 }}
          >
            <Option value="all">{(t.permissions as any).allFeatures || 'All Features'}</Option>
            {availableFeatures.map(f => (
              <Option key={f.id} value={f.id}>{featureNameMap[f.id] || f.name}</Option>
            ))}
          </Select>
          <Input.Search
            placeholder={t.common.search || 'Search'}
            value={featureSearchText}
            onChange={(e) => setFeatureSearchText(e.target.value)}
            style={{ width: 200 }}
            allowClear
          />
        </div>
        <div className="b2b-table-toolbar-right">
          <Button
            type="primary"
            icon={<PlusOutlined />}
            onClick={() => setAddFeaturePermModalOpen(true)}
          >
            {(t.permissions as any).addUserToFeature || 'Add User to Feature'}
          </Button>
          <Button
            icon={<UndoOutlined />}
            onClick={fetchFeaturePermissions}
            loading={featureLoading}
            style={{ marginLeft: 8 }}
          >
            {t.common.refresh || 'Refresh'}
          </Button>
        </div>
      </div>

      {/* Feature Permissions Table */}
      {featureLoading ? (
        <div style={{ textAlign: 'center', padding: 50 }}>
          <Spin size="large" />
        </div>
      ) : (
        <Table
          className="b2b-table"
          columns={featureMatrixColumns}
          dataSource={filteredFeatureRows}
          rowKey="key"
          size="small"
          pagination={{ pageSize: 20 }}
          locale={{
            emptyText: (t.permissions as any).noUsers || 'No users found',
          }}
        />
      )}

      {/* Footer */}
      <div className="b2b-table-footer">
        <div className="b2b-table-footer-info">
          {filteredFeatureRows.length} {(t.permissions as any).totalPermissions || 'permissions'}
        </div>
      </div>
    </div>
  );

  return (
    <Space direction="vertical" size="large" style={{ width: '100%' }}>
      {/* Page Header */}
      <div className="page-title-section">
        <Title level={2} style={{ margin: 0 }}>{t.permissions.title}</Title>
        <Text type="secondary">{t.permissions.subtitle || 'Manage workflow and monitoring permissions for users'}</Text>
      </div>

      {/* Tabs */}
      <Tabs
        activeKey={activeTab}
        onChange={(key) => setActiveTab(key as 'workflow' | 'monitoring' | 'features')}
        items={[
          {
            key: 'workflow',
            label: (
              <Space>
                <SafetyOutlined />
                {t.permissions.workflowTab || 'Workflow Permissions'}
              </Space>
            ),
            children: workflowTabContent,
          },
          {
            key: 'monitoring',
            label: (
              <Space>
                <AlertOutlined />
                {t.permissions.monitoringTab || 'Monitoring Permissions'}
              </Space>
            ),
            children: monitoringTabContent,
          },
          {
            key: 'features',
            label: (
              <Space>
                <SettingOutlined />
                {t.permissions.featuresTab}
              </Space>
            ),
            children: featureTabContent,
          },
        ]}
      />

      {/* Add Permission Modal (for workflows) */}
      <Modal
        title={t.permissions.addPermission}
        open={showAddModal}
        onOk={handleAddPermission}
        onCancel={() => {
          setShowAddModal(false);
          setSelectedUserId('');
          setCanView(true);
          setCanExecute(false);
          setCanEdit(false);
          setCanEngineer(false);
        }}
        confirmLoading={saving}
        okText={t.common.add}
        cancelText={t.common.cancel}
      >
        <Space direction="vertical" size="middle" style={{ width: '100%' }}>
          <div>
            <Text strong>
              {t.permissions.selectUser} <Text type="danger">*</Text>
            </Text>
            <Select
              value={selectedUserId}
              onChange={setSelectedUserId}
              style={{ width: '100%', marginTop: 8 }}
              placeholder={t.permissions.pleaseSelect}
            >
              {availableUsers.map((user) => (
                <Option key={user.id} value={user.id}>
                  {user.email} {user.name && `(${user.name})`}
                </Option>
              ))}
            </Select>
          </div>

          <Space direction="vertical">
            <Checkbox
              checked={canView}
              onChange={(e) => setCanView(e.target.checked)}
            >
              {t.permissions.viewPermission}
            </Checkbox>

            <Checkbox
              checked={canExecute}
              onChange={(e) => setCanExecute(e.target.checked)}
            >
              {t.permissions.executePermission}
            </Checkbox>

            <Checkbox
              checked={canEdit}
              onChange={(e) => setCanEdit(e.target.checked)}
            >
              {t.permissions.editPermission}
            </Checkbox>

            <Checkbox
              checked={canEngineer}
              onChange={(e) => setCanEngineer(e.target.checked)}
            >
              {t.permissions.trainingModePermission}
            </Checkbox>

            <Checkbox
              checked={canAction}
              onChange={(e) => setCanAction(e.target.checked)}
            >
              {t?.actionable?.canActionLabel || 'Write Action'}
            </Checkbox>
          </Space>
        </Space>
      </Modal>

      {/* Add Feature Permission Modal */}
      <Modal
        title={(t.permissions as any).addUserToFeature || 'Add User to Feature'}
        open={addFeaturePermModalOpen}
        onOk={handleAddFeaturePermission}
        onCancel={() => {
          setAddFeaturePermModalOpen(false);
          setAddFeaturePermUser('');
          setAddFeaturePermFeature('');
        }}
        okText={t.common.add || 'Add'}
        cancelText={t.common.cancel}
      >
        <Space direction="vertical" size="middle" style={{ width: '100%' }}>
          <div>
            <Text strong>
              {t.permissions.selectUser || 'Select User'} <Text type="danger">*</Text>
            </Text>
            <Select
              value={addFeaturePermUser || undefined}
              onChange={setAddFeaturePermUser}
              style={{ width: '100%', marginTop: 8 }}
              placeholder={(t.permissions as any).pleaseSelect || 'Please select'}
              showSearch
              optionFilterProp="children"
            >
              {users.map((user) => (
                <Option key={user.id} value={user.id}>
                  {user.email} {user.name && `(${user.name})`}
                </Option>
              ))}
            </Select>
          </div>
          <div>
            <Text strong>
              {(t.permissions as any).selectFeature || 'Select Feature'} <Text type="danger">*</Text>
            </Text>
            <Select
              value={addFeaturePermFeature || undefined}
              onChange={setAddFeaturePermFeature}
              style={{ width: '100%', marginTop: 8 }}
              placeholder={(t.permissions as any).pleaseSelect || 'Please select'}
            >
              {availableFeatures.map((f) => (
                <Option key={f.id} value={f.id}>
                  {featureNameMap[f.id] || f.name} - {f.description}
                </Option>
              ))}
            </Select>
          </div>
        </Space>
      </Modal>
    </Space>
  );
}
