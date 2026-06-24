import { useEffect, useState } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import {
  Form,
  Input,
  Button,
  Card,
  Typography,
  Alert,
  Space,
  Result,
} from 'antd';
import {
  LockOutlined,
  UserOutlined,
  CheckCircleOutlined,
  ArrowLeftOutlined,
} from '@ant-design/icons';
import { useApp } from '@/contexts/AppContext';
import { authApi } from '@/lib/api';
import { interpolate } from '@/lib/i18n/utils';

const { Title, Text } = Typography;

interface AcceptResponse {
  success: boolean;
  data?: {
    redirectUrl: string;
    tenant: { id: string; name: string; subdomain: string };
    user: { id: string; email: string; name: string | null };
  };
  error?: { code?: string; message?: string };
}

/**
 * PR8 Task 8.5 — /invite/accept page.
 *
 * Anonymous user lands here from an invitation email containing
 * `?token=<INVITE_TOKEN>`. They set a password (and optional display name),
 * then we POST to /api/auth/invitations/accept and redirect (cross-origin)
 * to the resulting tenant subdomain login URL via window.location.
 *
 * The accept endpoint does NOT echo tenant info back without the token, so we
 * cannot show "Welcome to <tenant>" until AFTER successful acceptance.
 */
export default function InviteAcceptPage() {
  const { isDark, t } = useApp();
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token');

  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState<AcceptResponse['data'] | null>(null);
  const [form] = Form.useForm();

  // Auto-redirect 2s after successful submit (cross-origin to tenant subdomain)
  useEffect(() => {
    if (success?.redirectUrl) {
      const timer = window.setTimeout(() => {
        window.location.href = success.redirectUrl;
      }, 2000);
      return () => window.clearTimeout(timer);
    }
  }, [success]);

  const handleSubmit = async (values: {
    password: string;
    passwordConfirm: string;
    name?: string;
  }) => {
    if (!token) return;
    setError('');
    setLoading(true);

    try {
      const response = await authApi.acceptInvitation(
        token,
        values.password,
        values.name?.trim() || undefined
      );
      const data: AcceptResponse = response.data;

      if (data.success && data.data) {
        setSuccess(data.data);
      } else {
        setError(data.error?.message || t.messages.networkError);
      }
    } catch (err: any) {
      const code = err.response?.data?.error?.code;
      const serverMsg = err.response?.data?.error?.message;
      if (code === 'INVALID_INVITATION') {
        setError(
          t.auth?.invite?.accept?.invalidToken ||
            'Invalid or expired invitation link'
        );
      } else if (code === 'WEAK_PASSWORD') {
        setError(
          serverMsg ||
            t.auth?.invite?.accept?.weakPassword ||
            'Password is too weak'
        );
      } else {
        setError(serverMsg || t.messages.networkError);
      }
    } finally {
      setLoading(false);
    }
  };

  // No token in the URL — show error state immediately, no form.
  if (!token) {
    return (
      <div
        style={{
          minHeight: '100vh',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          background: isDark ? '#141414' : '#f5f5f5',
          padding: '20px',
        }}
      >
        <Card
          style={{
            width: '100%',
            maxWidth: 450,
            boxShadow: '0 10px 40px rgba(0,0,0,0.1)',
          }}
        >
          <Result
            status="error"
            title={
              t.auth?.invite?.accept?.invalidToken ||
              'Invalid or expired invitation link'
            }
            extra={
              <Link to="/login">
                <Button type="primary" icon={<ArrowLeftOutlined />}>
                  {t.auth?.findWorkspace?.backToLogin || 'Back to Login'}
                </Button>
              </Link>
            }
          />
        </Card>
      </div>
    );
  }

  return (
    <div
      style={{
        minHeight: '100vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: isDark ? '#141414' : '#f5f5f5',
        padding: '20px',
      }}
    >
      <Card
        style={{
          width: '100%',
          maxWidth: 450,
          boxShadow: '0 10px 40px rgba(0,0,0,0.1)',
        }}
      >
        <Space direction="vertical" size="large" style={{ width: '100%' }}>
          <div style={{ textAlign: 'center' }}>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 12,
                marginBottom: 8,
              }}
            >
              <img
                src="/icon-192x192.png"
                alt="InsightVex Logo"
                style={{ width: 48, height: 48 }}
              />
              <Title level={2} style={{ margin: 0 }}>
                InsightVex
              </Title>
            </div>
            <Title level={4} style={{ marginTop: 16, marginBottom: 4 }}>
              {t.auth?.invite?.accept?.title || 'Accept Invitation'}
            </Title>
          </div>

          {error && (
            <Alert
              message={t.common.error}
              description={error}
              type="error"
              showIcon
              closable
              onClose={() => setError('')}
            />
          )}

          {success ? (
            <Alert
              type="success"
              showIcon
              icon={<CheckCircleOutlined />}
              message={interpolate(
                t.auth?.invite?.accept?.welcome || 'Welcome to {tenantName}',
                { tenantName: success.tenant.name }
              )}
              description={
                t.auth?.loginRedirectingDashboard ||
                'Redirecting to your workspace...'
              }
            />
          ) : (
            <Form
              form={form}
              layout="vertical"
              onFinish={handleSubmit}
              autoComplete="off"
              size="large"
            >
              <Form.Item
                name="password"
                label={t.auth?.invite?.accept?.passwordLabel || 'Set Password'}
                rules={[
                  {
                    required: true,
                    message: t.auth.passwordRequired,
                  },
                  {
                    min: 8,
                    message:
                      t.auth?.invite?.accept?.passwordHint ||
                      'Password must be at least 8 characters with letters and numbers',
                  },
                  {
                    validator(_, value) {
                      if (!value) return Promise.resolve();
                      const hasLetter = /[A-Za-z]/.test(value);
                      const hasNumber = /[0-9]/.test(value);
                      if (hasLetter && hasNumber) return Promise.resolve();
                      return Promise.reject(
                        new Error(
                          t.auth?.invite?.accept?.passwordHint ||
                            'Password must include both letters and numbers'
                        )
                      );
                    },
                  },
                ]}
                hasFeedback
              >
                <Input.Password
                  prefix={<LockOutlined />}
                  placeholder={
                    t.auth?.invite?.accept?.passwordPlaceholder ||
                    'At least 8 characters with letters and numbers'
                  }
                />
              </Form.Item>

              <Form.Item
                name="passwordConfirm"
                label={
                  t.auth?.invite?.accept?.passwordConfirmLabel ||
                  'Confirm Password'
                }
                dependencies={['password']}
                hasFeedback
                rules={[
                  {
                    required: true,
                    message: t.auth.passwordRequired,
                  },
                  ({ getFieldValue }) => ({
                    validator(_, value) {
                      if (!value || getFieldValue('password') === value) {
                        return Promise.resolve();
                      }
                      return Promise.reject(
                        new Error(
                          t.auth?.invite?.accept?.passwordMismatch ||
                            t.auth.passwordMismatch ||
                            'Passwords do not match'
                        )
                      );
                    },
                  }),
                ]}
              >
                <Input.Password
                  prefix={<LockOutlined />}
                  placeholder="••••••••"
                />
              </Form.Item>

              <Form.Item
                name="name"
                label={
                  <span>
                    {t.auth?.invite?.accept?.nameLabel || 'Display Name'}{' '}
                    <Text type="secondary" style={{ fontSize: 12 }}>
                      {t.auth?.invite?.accept?.nameOptional || '(optional)'}
                    </Text>
                  </span>
                }
              >
                <Input prefix={<UserOutlined />} placeholder="Your name" />
              </Form.Item>

              <Form.Item>
                <Button
                  type="primary"
                  htmlType="submit"
                  block
                  loading={loading}
                >
                  {t.auth?.invite?.accept?.submit || 'Create Account'}
                </Button>
              </Form.Item>
            </Form>
          )}
        </Space>
      </Card>
    </div>
  );
}
