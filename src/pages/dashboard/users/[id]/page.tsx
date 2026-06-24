
import { useEffect, useState } from 'react';
import { useNavigate, useParams, Link } from 'react-router-dom';
import {
  Card,
  Button,
  Tag,
  Space,
  Typography,
  Spin,
  Alert,
  Input,
  Checkbox,
  Descriptions,
  App,
} from 'antd';
import {
  SaveOutlined,
  ArrowLeftOutlined,
  EyeOutlined,
  PlayCircleOutlined,
  EditOutlined,
} from '@ant-design/icons';
import { useApp } from '@/contexts/AppContext';
import { isPlatformOperator } from '@/lib/auth/role-helpers';
import { formatDate } from '@/lib/i18n/utils';

const { Title, Text } = Typography;

interface Role {
  id: string;
  name: string;
  displayName: string;
  description: string | null;
}

interface UserRole {
  id: string;
  name: string;
  displayName: string;
}

interface WorkflowPermission {
  id: string;
  workflowId: string;
  workflowName: string;
  canExecute: boolean;
  canView: boolean;
  canEdit: boolean;
}

interface User {
  id: string;
  email: string;
  name: string | null;
  emailVerified: boolean;
  createdAt: string;
  updatedAt: string;
  lastLoginAt: string | null;
  roles: UserRole[];
  workflowPermissions: WorkflowPermission[];
}

export default function UserDetailPage() {
  const navigate = useNavigate();
  const params = useParams();
  const userId = params.id as string;
  const { locale, t, isDark } = useApp();
  const { message } = App.useApp();

  const [user, setUser] = useState<User | null>(null);
  const [allRoles, setAllRoles] = useState<Role[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  // Form state
  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  const [password, setPassword] = useState('');
  const [emailVerified, setEmailVerified] = useState(false);
  const [selectedRoleIds, setSelectedRoleIds] = useState<string[]>([]);

  useEffect(() => {
    // Check authentication and admin permission
    const token = localStorage.getItem('token');
    const userData = localStorage.getItem('user');

    if (!token || !userData) {
      navigate('/login');
      return;
    }

    const currentUser = JSON.parse(userData);
    const isAdmin = isPlatformOperator(currentUser);
    if (!isAdmin) {
      setError(t.users.noManagePermission);
      setLoading(false);
      return;
    }

    fetchData();
  }, [navigate, userId, locale]);

  const fetchData = async () => {
    try {
      setLoading(true);
      const token = localStorage.getItem('token');

      // Fetch user details
      const userResponse = await fetch(`/api/users/${userId}`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (!userResponse.ok) {
        const result = await userResponse.json();
        throw new Error(result.error || t.users.fetchUserFailed);
      }

      const userResult = await userResponse.json();
      const userData = userResult.data;
      setUser(userData);
      setEmail(userData.email);
      setName(userData.name || '');
      setEmailVerified(userData.emailVerified);
      setSelectedRoleIds(userData.roles.map((r: UserRole) => r.id));

      // Fetch all roles
      const rolesResponse = await fetch('/api/roles', {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (!rolesResponse.ok) {
        const result = await rolesResponse.json();
        throw new Error(result.error || t.users.fetchRolesFailed);
      }

      const rolesResult = await rolesResponse.json();
      setAllRoles(rolesResult.data);
      setError('');
    } catch (err) {
      console.error('Fetch data error:', err);
      setError(err instanceof Error ? err.message : t.users.loadDataFailed);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!email) {
      message.warning(t.users.emailRequired);
      return;
    }

    if (password && password.length < 8) {
      message.warning(t.users.passwordMinLength);
      return;
    }

    try {
      setSaving(true);
      const token = localStorage.getItem('token');

      // Update user info including roles
      const updateData: any = {
        email,
        name: name || null,
        emailVerified,
        roleIds: selectedRoleIds,
      };

      if (password) {
        updateData.password = password;
      }

      const userResponse = await fetch(`/api/users/${userId}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(updateData),
      });

      if (!userResponse.ok) {
        const result = await userResponse.json();
        throw new Error(result.error || t.users.updateUserFailed);
      }

      message.success(t.users.userUpdated);
      navigate('/dashboard/users');
    } catch (err) {
      console.error('Update user error:', err);
      message.error(err instanceof Error ? err.message : t.users.updateUserFailed);
    } finally {
      setSaving(false);
    }
  };

  const toggleRole = (roleId: string) => {
    if (selectedRoleIds.includes(roleId)) {
      setSelectedRoleIds(selectedRoleIds.filter((id) => id !== roleId));
    } else {
      setSelectedRoleIds([...selectedRoleIds, roleId]);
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

  if (error || !user) {
    return (
      <Alert
        message={t.common.error}
        description={error || t.users.userNotFound}
        type="error"
        showIcon
      />
    );
  }

  return (
    <Space direction="vertical" size="large" style={{ width: '100%' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div>
          <Title level={2}>{t.users.editUserTitle}</Title>
        </div>
        <Link to="/dashboard/users">
          <Button icon={<ArrowLeftOutlined />}>
            {t.users.backToUsers}
          </Button>
        </Link>
      </div>

      <Card>
        <form onSubmit={handleSubmit}>
          <Space direction="vertical" size="large" style={{ width: '100%' }}>
            {/* User ID */}
            <div>
              <Text strong>{t.users.userId}</Text>
              <div>
                <Text type="secondary">{user.id}</Text>
              </div>
            </div>

            {/* Email */}
            <div>
              <Text strong>
                Email <Text type="danger">*</Text>
              </Text>
              <Input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                style={{ marginTop: 8 }}
              />
            </div>

            {/* Name */}
            <div>
              <Text strong>{t.users.name}</Text>
              <Input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                style={{ marginTop: 8 }}
              />
            </div>

            {/* Password */}
            <div>
              <Text strong>{t.users.passwordUnchanged}</Text>
              <Input.Password
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={t.users.passwordPlaceholder}
                style={{ marginTop: 8 }}
              />
              <Text type="secondary" style={{ fontSize: 12 }}>
                {t.users.passwordKeepHint}
              </Text>
            </div>

            {/* Email Verified */}
            <div>
              <Checkbox
                checked={emailVerified}
                onChange={(e) => setEmailVerified(e.target.checked)}
              >
                <Text strong>{t.users.emailVerifiedLabel}</Text>
              </Checkbox>
            </div>

            {/* Roles */}
            <div>
              <Text strong>{t.users.roles}</Text>
              <Card
                size="small"
                style={{ marginTop: 8, backgroundColor: isDark ? '#1f1f1f' : '#fafafa' }}
              >
                <Space direction="vertical">
                  {allRoles.map((role) => {
                    // Map role name to description translation key
                    const descriptionKey = `${role.name}Description` as keyof typeof t.users;
                    const roleDescription = t.users[descriptionKey] as string | undefined;
                    return (
                      <Checkbox
                        key={role.id}
                        checked={selectedRoleIds.includes(role.id)}
                        onChange={() => toggleRole(role.id)}
                      >
                        <div>
                          <Text strong>{(t.users[role.name as keyof typeof t.users] as string) || role.displayName}</Text>
                          {roleDescription && (
                            <div>
                              <Text type="secondary" style={{ fontSize: 12 }}>
                                {roleDescription}
                              </Text>
                            </div>
                          )}
                        </div>
                      </Checkbox>
                    );
                  })}
                </Space>
              </Card>
            </div>

            {/* Timestamps */}
            <Descriptions
              bordered
              size="small"
              column={3}
              title={t.users.metadataTitle}
            >
              <Descriptions.Item label={t.common.createdAt}>
                {formatDate(user.createdAt, locale, { hour: 'numeric', minute: 'numeric' })}
              </Descriptions.Item>
              <Descriptions.Item label={t.common.updatedAt}>
                {formatDate(user.updatedAt, locale, { hour: 'numeric', minute: 'numeric' })}
              </Descriptions.Item>
              <Descriptions.Item label={t.users.lastLogin}>
                {user.lastLoginAt
                  ? formatDate(user.lastLoginAt, locale, { hour: 'numeric', minute: 'numeric' })
                  : t.users.never}
              </Descriptions.Item>
            </Descriptions>

            {/* Workflow Permissions */}
            {user.workflowPermissions && user.workflowPermissions.length > 0 && (
              <div>
                <Title level={5}>{t.users.workflowPermissions}</Title>
                <Space direction="vertical" style={{ width: '100%' }}>
                  {user.workflowPermissions.map((perm) => (
                    <Card
                      key={perm.id}
                      size="small"
                      style={{ backgroundColor: isDark ? '#1f1f1f' : '#fafafa' }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <Text strong>{perm.workflowName}</Text>
                        <Space wrap>
                          {perm.canView && (
                            <Tag icon={<EyeOutlined />} color="blue">
                              {t.users.viewPerm}
                            </Tag>
                          )}
                          {perm.canExecute && (
                            <Tag icon={<PlayCircleOutlined />} color="green">
                              {t.users.executePerm}
                            </Tag>
                          )}
                          {perm.canEdit && (
                            <Tag icon={<EditOutlined />} color="purple">
                              {t.users.editPerm}
                            </Tag>
                          )}
                        </Space>
                      </div>
                    </Card>
                  ))}
                </Space>
              </div>
            )}

            {/* Submit Buttons */}
            <Space>
              <Button
                type="primary"
                htmlType="submit"
                loading={saving}
                icon={<SaveOutlined />}
              >
                {t.common.save}
              </Button>
              <Link to="/dashboard/users">
                <Button>
                  {t.common.cancel}
                </Button>
              </Link>
            </Space>
          </Space>
        </form>
      </Card>
    </Space>
  );
}
