import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Form, Input, Button, Card, Typography, Alert, Space } from 'antd';
import { MailOutlined, SendOutlined, ArrowLeftOutlined } from '@ant-design/icons';
import { useApp } from '@/contexts/AppContext';
import { authApi } from '@/lib/api';

const { Title, Text } = Typography;

/**
 * PR8 Task 8.4 — /find-workspace page.
 *
 * Anonymous user enters their email; the server runs a fire-and-forget lookup
 * and emails the workspace list IF the email is registered. The endpoint
 * ALWAYS returns 200 with a generic message so attackers cannot enumerate
 * registered emails. UI never differentiates between "found" and "not found".
 */
export default function FindWorkspacePage() {
  const { isDark, t } = useApp();
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [form] = Form.useForm();

  const handleSubmit = async (values: { email: string }) => {
    setError('');
    setLoading(true);

    try {
      await authApi.findWorkspace(values.email);
      // Server always returns 200 — show generic success regardless.
      setSubmitted(true);
    } catch (err: any) {
      // Only surface true network/server errors; allow retry.
      const errorMsg =
        err.response?.data?.error?.message || t.messages.networkError;
      setError(errorMsg);
    } finally {
      setLoading(false);
    }
  };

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
              {t.auth?.findWorkspace?.title || 'Find Your Workspace'}
            </Title>
            <Text type="secondary">
              {t.auth?.findWorkspace?.subtitle ||
                "Enter your email and we'll send you a list of your workspaces"}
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

          {submitted ? (
            <>
              <Alert
                message={
                  t.auth?.findWorkspace?.successMessage ||
                  'If that email is registered, we have sent your workspace list.'
                }
                type="success"
                showIcon
              />
              <div style={{ textAlign: 'center' }}>
                <Link to="/login">
                  <Button type="link" icon={<ArrowLeftOutlined />}>
                    {t.auth?.findWorkspace?.backToLogin || 'Back to Login'}
                  </Button>
                </Link>
              </div>
            </>
          ) : (
            <Form
              form={form}
              layout="vertical"
              onFinish={handleSubmit}
              autoComplete="off"
              size="large"
            >
              <Form.Item
                name="email"
                label={t.auth?.findWorkspace?.emailLabel || 'Email Address'}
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
                  prefix={<MailOutlined />}
                  placeholder={
                    t.auth?.findWorkspace?.emailPlaceholder || 'your@email.com'
                  }
                />
              </Form.Item>

              <Form.Item>
                <Button
                  type="primary"
                  htmlType="submit"
                  block
                  loading={loading}
                  icon={<SendOutlined />}
                >
                  {t.auth?.findWorkspace?.submit || 'Send My Workspaces'}
                </Button>
              </Form.Item>

              <div style={{ textAlign: 'center' }}>
                <Link to="/login">
                  <Button type="link" icon={<ArrowLeftOutlined />}>
                    {t.auth?.findWorkspace?.backToLogin || 'Back to Login'}
                  </Button>
                </Link>
              </div>
            </Form>
          )}
        </Space>
      </Card>
    </div>
  );
}
