/**
 * ListenME Settings Page
 *
 * Configuration UI for the ListenME integration:
 *  - Connection Config (API Key, API Secret, Base URLs)
 *  - Sync Settings (auto-sync toggle, interval, manual sync)
 */

import { useState, useEffect, useCallback } from 'react';
import {
  Card,
  Form,
  Input,
  Button,
  Switch,
  Select,
  Tag,
  Space,
  Divider,
  Typography,
  Spin,
  App,
  Row,
  Col,
  Tooltip,
  Empty,
} from 'antd';
import {
  SoundOutlined,
  ApiOutlined,
  SyncOutlined,
  CheckCircleOutlined,
  CloseCircleOutlined,
  EyeOutlined,
  EyeInvisibleOutlined,
  SaveOutlined,
  LinkOutlined,
  QuestionCircleOutlined,
} from '@ant-design/icons';
import { useApp } from '@/contexts/AppContext';
import { listenmeApi } from '@/lib/api';
import dayjs from 'dayjs';
import relativeTime from 'dayjs/plugin/relativeTime';

dayjs.extend(relativeTime);

const { Title, Text } = Typography;

interface ListenmeConfig {
  id?: string;
  apiKey: string | null;
  apiSecret: string | null;
  walletBaseUrl: string;
  aiBaseUrl: string;
  syncEnabled: boolean;
  syncInterval: number;
  lastSyncAt: string | null;
  createdAt?: string;
  updatedAt?: string;
}

export default function ListenmeSettingsPage() {
  const { t, activeTenantId } = useApp();

  const syncIntervalOptions = [
    { value: 1, label: t.listenme.hour },
    { value: 6, label: t.listenme.hours.replace('{count}', '6') },
    { value: 12, label: t.listenme.hours.replace('{count}', '12') },
    { value: 24, label: t.listenme.hours.replace('{count}', '24') },
  ];
  const { message: messageApi } = App.useApp();
  const [form] = Form.useForm();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [config, setConfig] = useState<ListenmeConfig | null>(null);
  const [notConfigured, setNotConfigured] = useState(false);
  const [connectionStatus, setConnectionStatus] = useState<'idle' | 'success' | 'error'>('idle');
  const [connectionError, setConnectionError] = useState<string | null>(null);
  const [showApiKey, setShowApiKey] = useState(false);
  const [showApiSecret, setShowApiSecret] = useState(false);

  // Fetch current config
  const fetchConfig = useCallback(async () => {
    try {
      setLoading(true);
      setNotConfigured(false);
      const response = await listenmeApi.getConfig();
      const data = response.data?.data;
      setConfig(data);

      if (data) {
        form.setFieldsValue({
          apiKey: data.apiKey || '',
          apiSecret: data.apiSecret || '',
          walletBaseUrl: data.walletBaseUrl || 'https://api-wallet.boxtradex.io',
          aiBaseUrl: data.aiBaseUrl || 'https://api-ai.boxtradex.io',
          syncEnabled: data.syncEnabled ?? false,
          syncInterval: data.syncInterval ?? 24,
        });
      } else {
        form.setFieldsValue({
          apiKey: '',
          apiSecret: '',
          walletBaseUrl: 'https://api-wallet.boxtradex.io',
          aiBaseUrl: 'https://api-ai.boxtradex.io',
          syncEnabled: false,
          syncInterval: 24,
        });
      }
    } catch (error: any) {
      const status = error?.response?.status;
      const code = error?.response?.data?.error?.code;
      if (status === 404 && code === 'LISTENME_NOT_CONFIGURED') {
        setNotConfigured(true);
        setConfig(null);
        form.setFieldsValue({
          apiKey: '',
          apiSecret: '',
          walletBaseUrl: 'https://api-wallet.boxtradex.io',
          aiBaseUrl: 'https://api-ai.boxtradex.io',
          syncEnabled: false,
          syncInterval: 24,
        });
      } else {
        messageApi.error(error.response?.data?.error?.message || error.message || t.common.error);
      }
    } finally {
      setLoading(false);
    }
  }, [form, messageApi, t]);

  useEffect(() => {
    fetchConfig();
  }, [fetchConfig]);

  // Save config
  const handleSave = async () => {
    try {
      const values = await form.validateFields();
      setSaving(true);

      const response = await listenmeApi.updateConfig(values);
      const data = response.data?.data;
      setConfig(data);
      messageApi.success(t.listenme.configSaved);

      // Reset connection status since config changed
      setConnectionStatus('idle');
      setConnectionError(null);
    } catch (error: any) {
      if (error.errorFields) return; // form validation
      messageApi.error(error.response?.data?.error?.message || error.message || t.common.error);
    } finally {
      setSaving(false);
    }
  };

  // Test connection
  const handleTestConnection = async () => {
    try {
      setTesting(true);
      setConnectionStatus('idle');
      setConnectionError(null);

      const response = await listenmeApi.testConnection();
      const data = response.data?.data;

      if (data?.connected) {
        setConnectionStatus('success');
        setConnectionError(null);
        messageApi.success(t.listenme.connectionSuccess);
      } else {
        setConnectionStatus('error');
        setConnectionError(data?.error || t.listenme.connectionFailed);
        messageApi.error(data?.error || t.listenme.connectionFailed);
      }
    } catch (error: any) {
      setConnectionStatus('error');
      const msg = error.response?.data?.error?.message || error.message || t.listenme.connectionFailed;
      setConnectionError(msg);
      messageApi.error(msg);
    } finally {
      setTesting(false);
    }
  };

  // Manual sync
  const handleSync = async () => {
    try {
      setSyncing(true);
      await listenmeApi.sync();
      messageApi.success(t.listenme.syncSuccess);
      // Refresh config to get updated lastSyncAt
      await fetchConfig();
    } catch (error: any) {
      messageApi.error(error.response?.data?.error?.message || error.message || t.common.error);
    } finally {
      setSyncing(false);
    }
  };

  if (loading) {
    return (
      <div style={{ textAlign: 'center', padding: 80 }}>
        <Spin size="large" />
      </div>
    );
  }

  return (
    <Space direction="vertical" size="large" style={{ width: '100%' }}>
      {/* Page Header */}
      <div className="page-title-section">
        <Title level={2} style={{ margin: 0 }}>
          <SoundOutlined style={{ marginRight: 8 }} />
          {t.listenme.settings}
          <Tooltip title={t.pageTips.listenmeSettings}>
            <QuestionCircleOutlined style={{ marginLeft: 8, fontSize: 16, color: '#999', cursor: 'help' }} />
          </Tooltip>
        </Title>
        <Text type="secondary">
          {t.listenme.settingsDescription}
        </Text>
      </div>

      <div style={{ marginBottom: 0 }}>
        <Tag color="blue">
          {t.listenme.tenantBadge}: {activeTenantId ?? '—'}
        </Tag>
      </div>

      {notConfigured && (
        <Empty
          description={t.listenme.notConfigured}
          image={Empty.PRESENTED_IMAGE_SIMPLE}
        >
          <Button
            type="primary"
            onClick={() => {
              setNotConfigured(false);
              // Scroll to / focus the form
              document.querySelector<HTMLInputElement>('input[id$="apiKey"]')?.focus();
            }}
          >
            {t.listenme.setupNow}
          </Button>
        </Empty>
      )}

      <Form
        form={form}
        layout="vertical"
        autoComplete="off"
      >
        {/* Connection Config Card */}
        <Card
          title={
            <Space>
              <ApiOutlined style={{ color: '#1890ff' }} />
              <span>{t.listenme.connectionConfig}</span>
            </Space>
          }
          style={{ marginBottom: 24 }}
        >
          <Row gutter={24}>
            <Col xs={24} sm={12}>
              <Form.Item
                label={t.listenme.apiKey}
                name="apiKey"
                rules={[{ required: !config, message: t.listenme.apiKeyRequired }]}
              >
                <Input.Password
                  placeholder={t.listenme.apiKeyPlaceholder}
                  visibilityToggle={{
                    visible: showApiKey,
                    onVisibleChange: setShowApiKey,
                  }}
                  iconRender={(visible) => visible ? <EyeOutlined /> : <EyeInvisibleOutlined />}
                />
              </Form.Item>
            </Col>
            <Col xs={24} sm={12}>
              <Form.Item
                label={t.listenme.apiSecret}
                name="apiSecret"
                rules={[{ required: !config, message: t.listenme.apiSecretRequired }]}
              >
                <Input.Password
                  placeholder={t.listenme.apiSecretPlaceholder}
                  visibilityToggle={{
                    visible: showApiSecret,
                    onVisibleChange: setShowApiSecret,
                  }}
                  iconRender={(visible) => visible ? <EyeOutlined /> : <EyeInvisibleOutlined />}
                />
              </Form.Item>
            </Col>
          </Row>

          <Row gutter={24}>
            <Col xs={24} sm={12}>
              <Form.Item
                label={
                  <Space>
                    <LinkOutlined />
                    <span>{t.listenme.walletBaseUrl}</span>
                  </Space>
                }
                name="walletBaseUrl"
              >
                <Input placeholder="https://api-wallet.boxtradex.io" />
              </Form.Item>
            </Col>
            <Col xs={24} sm={12}>
              <Form.Item
                label={
                  <Space>
                    <LinkOutlined />
                    <span>{t.listenme.aiBaseUrl}</span>
                  </Space>
                }
                name="aiBaseUrl"
              >
                <Input placeholder="https://api-ai.boxtradex.io" />
              </Form.Item>
            </Col>
          </Row>

          <Divider style={{ margin: '16px 0' }} />

          {/* Connection Test */}
          <Space size={16} align="center">
            <Button
              type="default"
              icon={<ApiOutlined />}
              loading={testing}
              onClick={handleTestConnection}
            >
              {t.listenme.testConnection}
            </Button>

            {connectionStatus === 'success' && (
              <Tag icon={<CheckCircleOutlined />} color="success">
                {t.listenme.connected}
              </Tag>
            )}
            {connectionStatus === 'error' && (
              <Tag icon={<CloseCircleOutlined />} color="error">
                {connectionError || t.listenme.connectionFailed}
              </Tag>
            )}
          </Space>

          <Divider style={{ margin: '16px 0' }} />

          <Button
            type="primary"
            icon={<SaveOutlined />}
            loading={saving}
            onClick={handleSave}
          >
            {t.common.save}
          </Button>
        </Card>

        {/* Sync Settings Card */}
        <Card
          title={
            <Space>
              <SyncOutlined style={{ color: '#52c41a' }} />
              <span>{t.listenme.syncSettings}</span>
            </Space>
          }
        >
          <Row gutter={24} align="middle">
            <Col xs={24} sm={8}>
              <Form.Item
                label={t.listenme.syncEnabled}
                name="syncEnabled"
                valuePropName="checked"
              >
                <Switch />
              </Form.Item>
            </Col>
            <Col xs={24} sm={8}>
              <Form.Item
                label={t.listenme.syncInterval}
                name="syncInterval"
              >
                <Select options={syncIntervalOptions} />
              </Form.Item>
            </Col>
            <Col xs={24} sm={8}>
              <div style={{ marginBottom: 24 }}>
                <Text type="secondary" style={{ display: 'block', marginBottom: 8 }}>
                  {t.listenme.lastSync}
                </Text>
                {config?.lastSyncAt ? (
                  <Space>
                    <Tag color="blue">
                      {dayjs(config.lastSyncAt).format('YYYY-MM-DD HH:mm')}
                    </Tag>
                    <Text type="secondary" style={{ fontSize: 12 }}>
                      ({dayjs(config.lastSyncAt).fromNow()})
                    </Text>
                  </Space>
                ) : (
                  <Tag>{t.listenme.neverSynced}</Tag>
                )}
              </div>
            </Col>
          </Row>

          <Divider style={{ margin: '8px 0 16px' }} />

          <Space size={16}>
            <Button
              type="primary"
              icon={<SyncOutlined />}
              loading={syncing}
              onClick={handleSync}
            >
              {t.listenme.syncNow}
            </Button>
            <Button
              icon={<SaveOutlined />}
              loading={saving}
              onClick={handleSave}
            >
              {t.listenme.saveSyncSettings}
            </Button>
          </Space>
        </Card>
      </Form>
    </Space>
  );
}
