
import { useEffect, useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import {
  Card,
  Button,
  Space,
  Typography,
  Spin,
  Alert,
  Input,
  Checkbox,
  App,
} from 'antd';
import {
  ArrowLeftOutlined,
  UserAddOutlined,
} from '@ant-design/icons';
import { useApp } from '@/contexts/AppContext';
import { isPlatformOperator } from '@/lib/auth/role-helpers';

const { Title, Text } = Typography;

interface Role {
  id: string;
  name: string;
  displayName: string;
  description: string | null;
}

export default function CreateUserPage() {
  const navigate = useNavigate();
  const { locale, t, isDark } = useApp();
  const { message } = App.useApp();

  const [allRoles, setAllRoles] = useState<Role[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  // Form state
  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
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

    fetchRoles();
  }, [navigate, locale]);

  const fetchRoles = async () => {
    try {
      setLoading(true);
      const token = localStorage.getItem('token');

      const response = await fetch('/api/roles', {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (!response.ok) {
        const result = await response.json();
        throw new Error(result.error || t.users.fetchRolesFailed);
      }

      const result = await response.json();
      setAllRoles(result.data);
      setError('');
    } catch (err) {
      console.error('Fetch roles error:', err);
      setError(err instanceof Error ? err.message : t.users.loadRolesFailed);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    // Validation
    if (!email) {
      message.warning(t.users.emailRequired);
      return;
    }

    if (!password) {
      message.warning(t.users.passwordRequired);
      return;
    }

    if (password.length < 8) {
      message.warning(t.users.passwordMinLength);
      return;
    }

    if (password !== confirmPassword) {
      message.warning(t.users.passwordMismatch);
      return;
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      message.warning(t.users.emailInvalid);
      return;
    }

    try {
      setSaving(true);
      const token = localStorage.getItem('token');

      const response = await fetch('/api/users', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          email,
          name: name || null,
          password,
          emailVerified,
          roleIds: selectedRoleIds,
        }),
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || t.users.createUserFailed);
      }

      message.success(t.users.userCreated);
      navigate('/dashboard/users');
    } catch (err) {
      console.error('Create user error:', err);
      message.error(err instanceof Error ? err.message : t.users.createUserFailed);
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

  // Get localized role display name
  const getRoleDisplayName = (role: Role): string => {
    const roleNameMap: Record<string, keyof typeof t.users> = {
      'admin': 'admin',
      'analyst': 'analyst',
      'viewer': 'viewer',
      'user': 'user',
    };

    const key = roleNameMap[role.name];
    if (key && t.users[key]) {
      return t.users[key] as string;
    }

    // Fallback to displayName from database
    return role.displayName;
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
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div>
          <Title level={2}>
            {t.users.createUserTitle}
          </Title>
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
                placeholder="user@example.com"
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
                placeholder={t.users.namePlaceholder}
                style={{ marginTop: 8 }}
              />
            </div>

            {/* Password */}
            <div>
              <Text strong>
                {t.users.password} <Text type="danger">*</Text>
              </Text>
              <Input.Password
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                placeholder={t.users.passwordPlaceholder}
                style={{ marginTop: 8 }}
              />
            </div>

            {/* Confirm Password */}
            <div>
              <Text strong>
                {t.users.confirmPassword}{' '}
                <Text type="danger">*</Text>
              </Text>
              <Input.Password
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                required
                placeholder={t.users.confirmPasswordPlaceholder}
                style={{ marginTop: 8 }}
                status={password && confirmPassword && password !== confirmPassword ? 'error' : ''}
              />
              {password && confirmPassword && password !== confirmPassword && (
                <Text type="danger" style={{ fontSize: 12 }}>
                  {t.users.passwordMismatch}
                </Text>
              )}
            </div>

            {/* Email Verified */}
            <div>
              <Checkbox
                checked={emailVerified}
                onChange={(e) => setEmailVerified(e.target.checked)}
              >
                <Text strong>{t.users.emailVerifiedLabel}</Text>
              </Checkbox>
              <div>
                <Text type="secondary" style={{ fontSize: 12 }}>
                  {t.users.emailVerifiedHint}
                </Text>
              </div>
            </div>

            {/* Roles */}
            <div>
              <Text strong>{t.users.roles}</Text>
              <Card
                size="small"
                style={{ marginTop: 8, backgroundColor: isDark ? '#1f1f1f' : '#fafafa' }}
              >
                {allRoles.length === 0 ? (
                  <Text type="secondary">
                    {t.users.noRolesAvailable}
                  </Text>
                ) : (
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
                            <Text strong>{getRoleDisplayName(role)}</Text>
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
                )}
              </Card>
              <Text type="secondary" style={{ fontSize: 12 }}>
                {t.users.rolesHint}
              </Text>
            </div>

            {/* Submit Buttons */}
            <Space>
              <Button
                type="primary"
                htmlType="submit"
                loading={saving}
                icon={<UserAddOutlined />}
              >
                {t.users.createUserAction}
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
