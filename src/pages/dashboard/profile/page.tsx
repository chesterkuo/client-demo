

import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  Card,
  Form,
  Input,
  Button,
  Typography,
  Space,
  Tag,
  Descriptions,
  message,
  Spin,
  Alert,
} from 'antd';
import {
  UserOutlined,
  LockOutlined,
  EditOutlined,
  SaveOutlined,
  CheckCircleOutlined,
  CloseCircleOutlined,
  GoogleOutlined,
} from '@ant-design/icons';
import { useApp } from '@/contexts/AppContext';
import { formatDate } from '@/lib/i18n/utils';

const { Title, Text } = Typography;

interface Role {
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

interface UserProfile {
  id: string;
  email: string;
  name: string | null;
  emailVerified: boolean;
  createdAt: string;
  updatedAt: string;
  lastLoginAt: string | null;
  roles: Role[];
  workflowPermissions: WorkflowPermission[];
}

export default function ProfilePage() {
  const navigate = useNavigate();
  const { locale, t } = useApp();
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [isEditingBasic, setIsEditingBasic] = useState(false);
  const [isEditingPassword, setIsEditingPassword] = useState(false);

  const [basicForm] = Form.useForm();
  const [passwordForm] = Form.useForm();

  useEffect(() => {
    const token = localStorage.getItem('token');
    if (!token) {
      navigate('/login');
      return;
    }
    fetchProfile();
  }, [navigate]);

  const fetchProfile = async () => {
    try {
      setLoading(true);
      const token = localStorage.getItem('token');
      const response = await fetch('/api/profile', {
        headers: { Authorization: `Bearer ${token}` },
      });

      const result = await response.json();
      if (!response.ok) {
        throw new Error(result.error || t.profile.fetchFailed);
      }

      setProfile(result.data);
      basicForm.setFieldsValue({ name: result.data.name || '' });
      setError('');
    } catch (err) {
      console.error('Fetch profile error:', err);
      setError(err instanceof Error ? err.message : t.profile.fetchFailed);
    } finally {
      setLoading(false);
    }
  };

  const handleUpdateBasicInfo = async (values: { name: string }) => {
    try {
      setSaving(true);
      const token = localStorage.getItem('token');
      const response = await fetch('/api/profile', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(values),
      });

      const result = await response.json();
      if (!response.ok) {
        throw new Error(result.error || t.profile.updateFailed);
      }

      message.success(t.profile.updateSuccess);
      setIsEditingBasic(false);

      const userData = localStorage.getItem('user');
      if (userData) {
        const user = JSON.parse(userData);
        user.name = values.name;
        localStorage.setItem('user', JSON.stringify(user));
      }
      fetchProfile();
    } catch (err) {
      console.error('Update profile error:', err);
      message.error(err instanceof Error ? err.message : t.profile.updateFailed);
    } finally {
      setSaving(false);
    }
  };

  const handleUpdatePassword = async (values: { currentPassword: string; newPassword: string }) => {
    try {
      setSaving(true);
      const token = localStorage.getItem('token');
      const response = await fetch('/api/profile', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(values),
      });

      const result = await response.json();
      if (!response.ok) {
        throw new Error(result.error || t.profile.passwordChangeFailed);
      }

      message.success(t.profile.passwordChanged);
      setIsEditingPassword(false);
      passwordForm.resetFields();
    } catch (err) {
      console.error('Update password error:', err);
      message.error(err instanceof Error ? err.message : t.profile.passwordChangeFailed);
    } finally {
      setSaving(false);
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

  if (error || !profile) {
    return (
      <Alert
        message={t.common.error}
        description={error || t.profile.loadFailed}
        type="error"
        showIcon
      />
    );
  }

  return (
    <Space direction="vertical" size="large" style={{ width: '100%' }}>
      <div>
        <Title level={2}>{t.common.profile}</Title>
        <Text type="secondary">
          {t.profile.manageAccountSettings}
        </Text>
      </div>

      {/* Basic Information */}
      <Card
        title={t.profile.basicInformation}
        extra={
          !isEditingBasic && (
            <Button
              type="link"
              icon={<EditOutlined />}
              onClick={() => setIsEditingBasic(true)}
            >
              {t.common.edit}
            </Button>
          )
        }
      >
        {isEditingBasic ? (
          <Form
            form={basicForm}
            layout="vertical"
            onFinish={handleUpdateBasicInfo}
          >
            <Form.Item
              name="name"
              label={t.profile.name}
              rules={[
                {
                  required: true,
                  message: t.profile.nameRequired,
                },
              ]}
            >
              <Input prefix={<UserOutlined />} />
            </Form.Item>

            <Form.Item>
              <Space>
                <Button
                  type="primary"
                  htmlType="submit"
                  loading={saving}
                  icon={<SaveOutlined />}
                >
                  {t.common.save}
                </Button>
                <Button
                  onClick={() => {
                    setIsEditingBasic(false);
                    basicForm.setFieldsValue({ name: profile.name || '' });
                  }}
                >
                  {t.common.cancel}
                </Button>
              </Space>
            </Form.Item>
          </Form>
        ) : (
          <Descriptions column={1}>
            <Descriptions.Item label="Email">
              <Space>
                {profile.email}
                <Text type="secondary" style={{ fontSize: 12 }}>
                  ({t.profile.emailCannotChange})
                </Text>
              </Space>
            </Descriptions.Item>
            <Descriptions.Item label={t.profile.name}>
              {profile.name || '-'}
            </Descriptions.Item>
            <Descriptions.Item label={t.profile.emailVerification}>
              {profile.emailVerified ? (
                <Tag icon={<CheckCircleOutlined />} color="success">
                  {t.profile.verified}
                </Tag>
              ) : (
                <Tag icon={<CloseCircleOutlined />} color="default">
                  {t.profile.notVerified}
                </Tag>
              )}
            </Descriptions.Item>
          </Descriptions>
        )}
      </Card>

      {/* Password Change */}
      <Card
        title={t.profile.changePassword}
        extra={
          !isEditingPassword && (
            <Button
              type="link"
              icon={<LockOutlined />}
              onClick={() => setIsEditingPassword(true)}
            >
              {t.profile.changePasswordButton}
            </Button>
          )
        }
      >
        {isEditingPassword ? (
          <Form
            form={passwordForm}
            layout="vertical"
            onFinish={handleUpdatePassword}
          >
            <Form.Item
              name="currentPassword"
              label={t.profile.currentPassword}
              rules={[
                {
                  required: true,
                  message: t.profile.currentPasswordRequired,
                },
              ]}
            >
              <Input.Password prefix={<LockOutlined />} />
            </Form.Item>

            <Form.Item
              name="newPassword"
              label={t.profile.newPassword}
              rules={[
                {
                  required: true,
                  message: t.profile.newPasswordRequired,
                },
                {
                  min: 8,
                  message: t.profile.passwordMinLength,
                },
              ]}
            >
              <Input.Password prefix={<LockOutlined />} />
            </Form.Item>

            <Form.Item
              name="confirmPassword"
              label={t.profile.confirmNewPassword}
              dependencies={['newPassword']}
              rules={[
                {
                  required: true,
                  message: t.profile.confirmPasswordRequired,
                },
                ({ getFieldValue }) => ({
                  validator(_, value) {
                    if (!value || getFieldValue('newPassword') === value) {
                      return Promise.resolve();
                    }
                    return Promise.reject(
                      new Error(t.profile.passwordsDoNotMatch)
                    );
                  },
                }),
              ]}
            >
              <Input.Password prefix={<LockOutlined />} />
            </Form.Item>

            <Form.Item>
              <Space>
                <Button
                  type="primary"
                  htmlType="submit"
                  loading={saving}
                  icon={<SaveOutlined />}
                >
                  {t.profile.changePasswordButton}
                </Button>
                <Button
                  onClick={() => {
                    setIsEditingPassword(false);
                    passwordForm.resetFields();
                  }}
                >
                  {t.common.cancel}
                </Button>
              </Space>
            </Form.Item>
          </Form>
        ) : (
          <Text type="secondary">
            {t.profile.changePasswordHint}
          </Text>
        )}
      </Card>

      {/* Account Information */}
      <Card title={t.profile.accountInformation}>
        <Descriptions column={{ xs: 1, sm: 1, md: 2 }}>
          <Descriptions.Item label={t.profile.userId} span={2}>
            <Text code copyable>
              {profile.id}
            </Text>
          </Descriptions.Item>
          <Descriptions.Item label={t.profile.roles} span={2}>
            <Space wrap>
              {profile.roles.length > 0 ? (
                profile.roles.map((role) => {
                  // Map role name to translation key
                  const roleKey = role.name as keyof typeof t.users;
                  const translatedName = t.users[roleKey] || role.displayName;
                  return (
                    <Tag key={role.id} color="blue">
                      {translatedName}
                    </Tag>
                  );
                })
              ) : (
                <Text type="secondary">{t.profile.noRoles}</Text>
              )}
            </Space>
          </Descriptions.Item>
          <Descriptions.Item label={t.profile.createdAt}>
            {formatDate(profile.createdAt, locale, {
              year: 'numeric',
              month: 'short',
              day: 'numeric',
              hour: '2-digit',
              minute: '2-digit'
            })}
          </Descriptions.Item>
          <Descriptions.Item label={t.profile.updatedAt}>
            {formatDate(profile.updatedAt, locale, {
              year: 'numeric',
              month: 'short',
              day: 'numeric',
              hour: '2-digit',
              minute: '2-digit'
            })}
          </Descriptions.Item>
          <Descriptions.Item label={t.profile.lastLogin}>
            {profile.lastLoginAt
              ? formatDate(profile.lastLoginAt, locale, {
                  year: 'numeric',
                  month: 'short',
                  day: 'numeric',
                  hour: '2-digit',
                  minute: '2-digit'
                })
              : t.profile.never}
          </Descriptions.Item>
        </Descriptions>
      </Card>

      {/* Google Calendar (ChannelVex) */}
      <GoogleCalendarSection />

      {/* Workflow Permissions */}
      {profile.workflowPermissions.length > 0 && (
        <Card title={t.profile.workflowPermissions}>
          <Space direction="vertical" style={{ width: '100%' }} size="middle">
            {profile.workflowPermissions.map((perm) => (
              <Card
                key={perm.id}
                size="small"
                type="inner"
                title={perm.workflowName}
              >
                <Space wrap>
                  {perm.canView && (
                    <Tag color="blue">{t.profile.permView}</Tag>
                  )}
                  {perm.canExecute && (
                    <Tag color="green">{t.profile.permExecute}</Tag>
                  )}
                  {perm.canEdit && (
                    <Tag color="purple">{t.profile.permEdit}</Tag>
                  )}
                </Space>
              </Card>
            ))}
          </Space>
        </Card>
      )}
    </Space>
  );
}

interface CalendarStatus {
  connected: boolean;
  email: string | null;
  connectedAt: string | null;
}

function GoogleCalendarSection() {
  const { t } = useApp();
  const [status, setStatus] = useState<CalendarStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [working, setWorking] = useState(false);
  const [searchParams, setSearchParams] = useSearchParams();

  const fetchStatus = async () => {
    try {
      setLoading(true);
      const token = localStorage.getItem('token');
      const res = await fetch('/api/v1/channelvex/calendar/oauth/status', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const data = (await res.json()) as CalendarStatus;
        setStatus(data);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchStatus();
    const cal = searchParams.get('calendar');
    if (cal === 'connected') {
      message.success(t.calendar.connectedToast);
      searchParams.delete('calendar');
      setSearchParams(searchParams, { replace: true });
    } else if (cal === 'error') {
      message.error(`${t.calendar.connectError}: ${searchParams.get('reason') ?? ''}`);
      searchParams.delete('calendar');
      searchParams.delete('reason');
      setSearchParams(searchParams, { replace: true });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleConnect = async () => {
    try {
      setWorking(true);
      const token = localStorage.getItem('token');
      const res = await fetch('/api/v1/channelvex/calendar/oauth/init-url', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.error || `${t.calendar.initError} (${res.status})`);
      }
      const data = (await res.json()) as { url: string };
      window.location.href = data.url;
    } catch (err: any) {
      message.error(`${t.calendar.initError}: ${err.message}`);
      setWorking(false);
    }
  };

  const handleDisconnect = async () => {
    try {
      setWorking(true);
      const token = localStorage.getItem('token');
      const res = await fetch('/api/v1/channelvex/calendar/oauth', {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) throw new Error(t.calendar.disconnectError);
      message.success(t.calendar.disconnectedToast);
      await fetchStatus();
    } catch (err: any) {
      message.error(err.message);
    } finally {
      setWorking(false);
    }
  };

  return (
    <Card title={<Space><GoogleOutlined /> {t.calendar.title}</Space>}>
      {loading ? (
        <Spin />
      ) : status?.connected ? (
        <Space direction="vertical">
          <div>
            {t.calendar.statusLabel} <Tag color="green">{t.calendar.statusConnected}</Tag>
          </div>
          <div>
            {t.calendar.accountLabel} <strong>{status.email}</strong>
          </div>
          <Button danger onClick={handleDisconnect} loading={working}>
            {t.calendar.disconnectButton}
          </Button>
        </Space>
      ) : (
        <Space direction="vertical">
          <div>
            {t.calendar.statusLabel} <Tag>{t.calendar.statusNotConnected}</Tag>
          </div>
          <div>{t.calendar.helpText}</div>
          <Button type="primary" icon={<GoogleOutlined />} onClick={handleConnect} loading={working}>
            {t.calendar.connectButton}
          </Button>
        </Space>
      )}
    </Card>
  );
}
