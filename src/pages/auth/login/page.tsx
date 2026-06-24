

import { useEffect, useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { Form, Input, Button, Card, Typography, Alert, Space, Spin } from 'antd';
import { UserOutlined, LockOutlined, LoginOutlined } from '@ant-design/icons';
import { useApp } from '@/contexts/AppContext';
import { authApi } from '@/lib/api';
import { setAuthSession } from '@/lib/auth/token-store';

const { Title, Text } = Typography;

/**
 * Returns true when localStorage holds a JWT whose `exp` claim is still in
 * the future. Fails OPEN (returns false) on any parse error so a corrupted
 * token never blocks the login form — the user can always re-authenticate.
 */
function hasValidStoredToken(): boolean {
  try {
    const token = localStorage.getItem('token');
    if (!token) return false;
    const parts = token.split('.');
    if (parts.length !== 3) return false;
    const payload = JSON.parse(atob(parts[1]));
    if (typeof payload.exp !== 'number') return true; // no exp → trust it
    return payload.exp * 1000 > Date.now();
  } catch {
    return false;
  }
}

export default function LoginPage() {
  const navigate = useNavigate();
  const { isDark, t } = useApp();
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [redirecting, setRedirecting] = useState(false);
  const [form] = Form.useForm();

  // PR8 Task 8.6 — already-authed redirect. If the user opens /login while
  // already holding a valid JWT, skip the form and bounce them to /workspace
  // (the existing post-signin landing page).
  useEffect(() => {
    if (hasValidStoredToken()) {
      setRedirecting(true);
      navigate('/workspace', { replace: true });
    }
  }, [navigate]);

  const handleSubmit = async (values: { email: string; password: string }) => {
    setError('');
    setLoading(true);

    try {
      const response = await authApi.signin(values.email, values.password);
      const data = response.data;

      if (data.success) {
        setAuthSession(data.data.token, data.data.user);
        navigate('/workspace');
      } else {
        setError(data.error?.message || t.auth.loginFailed);
      }
    } catch (err: any) {
      const errorMsg = err.response?.data?.error?.message || t.messages.networkError;
      setError(errorMsg);
    } finally {
      setLoading(false);
    }
  };

  if (redirecting) {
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
        <Space direction="vertical" align="center" size="large">
          <Spin size="large" />
          <Text type="secondary">
            {t.auth?.loginRedirectingDashboard ||
              'Already signed in. Redirecting to dashboard...'}
          </Text>
        </Space>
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
          {/* Logo and Title */}
          <div style={{ textAlign: 'center' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 12, marginBottom: 8 }}>
              <img src="/icon-192x192.png" alt="InsightVex Logo" style={{ width: 48, height: 48 }} />
              <Title level={2} style={{ margin: 0 }}>
                InsightVex
              </Title>
            </div>
            <Text type="secondary" style={{ display: 'block', marginBottom: 4 }}>
              {t.auth.loginSubtitle}
            </Text>
            <Text type="secondary" style={{ fontSize: 12, fontStyle: 'italic' }}>
              Natural Language. Instant Insights.
            </Text>
          </div>

          {/* Error Alert */}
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

          {/* Login Form */}
          <Form
            form={form}
            layout="vertical"
            onFinish={handleSubmit}
            autoComplete="off"
            size="large"
          >
            <Form.Item
              name="email"
              label={t.auth.email}
              rules={[
                {
                  required: true,
                  message: t.auth.emailRequired,
                },
                {
                  type: 'email',
                  message: t.auth.emailInvalid,
                },
              ]}
            >
              <Input
                prefix={<UserOutlined />}
                placeholder="your@email.com"
              />
            </Form.Item>

            <Form.Item
              name="password"
              label={t.auth.password}
              rules={[
                {
                  required: true,
                  message: t.auth.passwordRequired,
                },
              ]}
            >
              <Input.Password
                prefix={<LockOutlined />}
                placeholder="••••••••"
              />
            </Form.Item>

            <Form.Item>
              <Button
                type="primary"
                htmlType="submit"
                block
                loading={loading}
                icon={<LoginOutlined />}
              >
                {t.auth.signIn}
              </Button>
            </Form.Item>
          </Form>

          {/* Sign Up Link - Disabled for security */}
          {/* Public registration is disabled. New users must be created by admins. */}

          {/* PR8 Task 8.6 — find-workspace discovery link */}
          <div style={{ textAlign: 'center' }}>
            <Text type="secondary" style={{ fontSize: 13 }}>
              {t.auth?.loginForgotWorkspace || 'Forgot your workspace?'}{' '}
              <Link to="/find-workspace">
                {t.auth?.loginFindWorkspaceLink || 'Find workspace'}
              </Link>
            </Text>
          </div>
        </Space>
      </Card>
    </div>
  );
}
