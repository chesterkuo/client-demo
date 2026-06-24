

import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { Form, Input, Button, Card, Typography, Alert, Space, Divider } from 'antd';
import { UserOutlined, LockOutlined, MailOutlined, UserAddOutlined } from '@ant-design/icons';
import { useApp } from '@/contexts/AppContext';
import { authApi } from '@/lib/api';
import { setAuthSession } from '@/lib/auth/token-store';

const { Title, Text } = Typography;

export default function SignupPage() {
  const navigate = useNavigate();
  const { isDark, t } = useApp();
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [form] = Form.useForm();

  const handleSubmit = async (values: { name: string; email: string; password: string }) => {
    setError('');
    setLoading(true);

    try {
      const response = await authApi.signup(values.email, values.password, values.name);
      const data = response.data;

      if (data.success) {
        setAuthSession(data.data.token, data.data.user);
        navigate('/dashboard');
      } else {
        if (data.error?.details?.errors) {
          setError(data.error.details.errors.join(', '));
        } else {
          setError(data.error?.message || t.auth.signupFailed);
        }
      }
    } catch (err: any) {
      const errorData = err.response?.data?.error;
      if (errorData?.details?.errors) {
        setError(errorData.details.errors.join(', '));
      } else {
        const errorMsg = errorData?.message || t.messages.networkError;
        setError(errorMsg);
      }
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
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 12, marginBottom: 8 }}>
              <img src="/icon-192x192.png" alt="InsightVex Logo" style={{ width: 48, height: 48 }} />
              <Title level={2} style={{ margin: 0 }}>
                InsightVex
              </Title>
            </div>
            <Text type="secondary" style={{ display: 'block', marginBottom: 4 }}>
              {t.auth.signupSubtitle}
            </Text>
            <Text type="secondary" style={{ fontSize: 12, fontStyle: 'italic' }}>
              Your Data Speaks Your Language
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

          {/* Signup Form */}
          <Form
            form={form}
            layout="vertical"
            onFinish={handleSubmit}
            autoComplete="off"
            size="large"
          >
            <Form.Item
              name="name"
              label={t.common.name}
              rules={[
                {
                  required: true,
                  message: t.validation.required,
                },
              ]}
            >
              <Input
                prefix={<UserOutlined />}
                placeholder="John Doe"
              />
            </Form.Item>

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
                prefix={<MailOutlined />}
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
                {
                  min: 8,
                  message: t.auth.passwordTooShort,
                },
                {
                  pattern: /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/,
                  message: t.validation.invalidFormat,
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
                icon={<UserAddOutlined />}
              >
                {t.auth.signUp}
              </Button>
            </Form.Item>
          </Form>

          {/* Login Link */}
          <Divider />
          <div style={{ textAlign: 'center' }}>
            <Text type="secondary">
              {t.auth.haveAccount}{' '}
              <Link to="/login" style={{ color: '#1890ff', fontWeight: 500 }}>
                {t.auth.signIn}
              </Link>
            </Text>
          </div>
        </Space>
      </Card>
    </div>
  );
}
