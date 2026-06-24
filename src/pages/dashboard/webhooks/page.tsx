import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Table,
  Button,
  Space,
  Typography,
  Modal,
  Form,
  Input,
  Select,
  InputNumber,
  Tag,
  message,
  Popconfirm,
  Empty,
  Spin,
  Alert,
  Switch,
  Tooltip,
  Descriptions,
  Tabs,
} from 'antd';
import type { TableProps } from 'antd';
import {
  PlusOutlined,
  EditOutlined,
  DeleteOutlined,
  CheckCircleOutlined,
  ApiOutlined,
  ExclamationCircleOutlined,
  PlayCircleOutlined,
  HistoryOutlined,
  LinkOutlined,
  StopOutlined,
  CloseCircleOutlined,
} from '@ant-design/icons';
import { useApp } from '@/contexts/AppContext';
import {
  webhookApi,
  monitoringApi,
  WebhookConfig,
  WebhookDeliveryLog,
  WebhookTestResult,
  CreateWebhookPayload,
  AiMonitoringConfig,
} from '@/lib/api';
import { isPlatformOperatorFromStorage } from '@/lib/auth/role-helpers';
import NoPermission from '../components/NoPermission';
import IncomingWebhooksPanel from './IncomingWebhooksPanel';
import dayjs from 'dayjs';

const { Title, Text } = Typography;
const { TextArea } = Input;

const methodColors: Record<string, string> = {
  GET: 'green',
  POST: 'blue',
  PUT: 'orange',
  PATCH: 'purple',
  DELETE: 'red',
};

export default function WebhooksPage() {
  const navigate = useNavigate();
  const { t, isDark, isApexHost } = useApp();
  const canAccessIncoming = isApexHost && isPlatformOperatorFromStorage();
  const [webhooks, setWebhooks] = useState<WebhookConfig[]>([]);
  const [monitors, setMonitors] = useState<AiMonitoringConfig[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [noPermission, setNoPermission] = useState(false);
  const [modalVisible, setModalVisible] = useState(false);
  const [editingWebhook, setEditingWebhook] = useState<WebhookConfig | null>(null);
  const [form] = Form.useForm();
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<WebhookTestResult | null>(null);
  const [testModalVisible, setTestModalVisible] = useState(false);
  const [logsModalVisible, setLogsModalVisible] = useState(false);
  const [selectedWebhook, setSelectedWebhook] = useState<WebhookConfig | null>(null);
  const [deliveryLogs, setDeliveryLogs] = useState<WebhookDeliveryLog[]>([]);
  const [logsLoading, setLogsLoading] = useState(false);

  useEffect(() => {
    const token = localStorage.getItem('token');
    if (!token) {
      navigate('/login');
      return;
    }

    fetchWebhooks();
    fetchMonitors();
  }, [navigate]);

  const fetchWebhooks = async () => {
    try {
      setLoading(true);
      setNoPermission(false);
      const response = await webhookApi.getAll();
      if (response.data?.data?.webhooks) {
        setWebhooks(response.data.data.webhooks);
      }
      setError('');
    } catch (err: any) {
      if (err.response?.status === 403) {
        setNoPermission(true);
      } else {
        setError(err.response?.data?.error || t.webhooks?.loadFailed || 'Failed to load webhooks');
      }
    } finally {
      setLoading(false);
    }
  };

  const fetchMonitors = async () => {
    try {
      const response = await monitoringApi.list();
      if (response.data?.data?.monitors) {
        setMonitors(response.data.data.monitors);
      }
    } catch (err) {
      console.error('Failed to fetch monitors:', err);
    }
  };

  const handleAdd = () => {
    setEditingWebhook(null);
    setTestResult(null);
    form.resetFields();
    form.setFieldsValue({
      method: 'POST',
      retryCount: 3,
      retryDelayMs: 1000,
      timeoutMs: 30000,
      triggerOnSeverity: 'all',
      isActive: true,
    });
    setModalVisible(true);
  };

  const handleEdit = async (webhook: WebhookConfig) => {
    setEditingWebhook(webhook);
    setTestResult(null);

    try {
      const response = await webhookApi.getById(webhook.id);
      const data = response.data?.data;
      if (data) {
        form.setFieldsValue({
          name: data.name,
          description: data.description,
          url: data.url,
          method: data.method || 'POST',
          headers: data.headers || '',
          payloadTemplate: data.payloadTemplate || '',
          retryCount: data.retryCount ?? 3,
          retryDelayMs: data.retryDelayMs ?? 1000,
          timeoutMs: data.timeoutMs ?? 30000,
          triggerOnSeverity: data.triggerOnSeverity || 'all',
          monitoringConfigId: data.monitoringConfigId || undefined,
          isActive: data.isActive,
        });
        setModalVisible(true);
      }
    } catch (err) {
      message.error(t.webhooks?.loadFailed || 'Failed to load webhook');
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await webhookApi.delete(id);
      message.success(t.webhooks?.deleted || 'Webhook deleted successfully');
      fetchWebhooks();
    } catch (err: any) {
      message.error(err.response?.data?.error || t.messages.deleteFailed);
    }
  };

  const handleTest = async (webhook: WebhookConfig) => {
    setSelectedWebhook(webhook);
    setTesting(true);
    setTestResult(null);
    setTestModalVisible(true);

    try {
      const response = await webhookApi.test(webhook.id);
      if (response.data?.data) {
        setTestResult(response.data.data);
        if (response.data.data.success) {
          message.success(t.webhooks?.testSuccess || 'Webhook test successful');
        } else {
          message.error(t.webhooks?.testFailed || 'Webhook test failed');
        }
      }
    } catch (err: any) {
      setTestResult({
        success: false,
        error: err.response?.data?.error || t.webhooks?.testFailed || 'Test failed',
      });
      message.error(t.webhooks?.testFailed || 'Webhook test failed');
    } finally {
      setTesting(false);
    }
  };

  const handleViewLogs = async (webhook: WebhookConfig) => {
    setSelectedWebhook(webhook);
    setLogsModalVisible(true);
    setLogsLoading(true);
    setDeliveryLogs([]);

    try {
      const response = await webhookApi.getLogs(webhook.id, { limit: 50 });
      if (response.data?.data?.logs) {
        setDeliveryLogs(response.data.data.logs);
      }
    } catch (err: any) {
      message.error(t.common?.failedToLoadDeliveryLogs || 'Failed to load delivery logs');
    } finally {
      setLogsLoading(false);
    }
  };

  const handleSave = async () => {
    try {
      const values = await form.validateFields();
      setSaving(true);

      const payload: CreateWebhookPayload = {
        name: values.name,
        description: values.description,
        url: values.url,
        method: values.method,
        headers: values.headers,
        payloadTemplate: values.payloadTemplate,
        retryCount: values.retryCount,
        retryDelayMs: values.retryDelayMs,
        timeoutMs: values.timeoutMs,
        triggerOnSeverity: values.triggerOnSeverity === 'all' ? undefined : values.triggerOnSeverity,
        monitoringConfigId: values.monitoringConfigId || undefined,
        isActive: values.isActive,
      };

      if (editingWebhook) {
        await webhookApi.update(editingWebhook.id, payload);
        message.success(t.webhooks?.updated || 'Webhook updated successfully');
      } else {
        await webhookApi.create(payload);
        message.success(t.webhooks?.created || 'Webhook created successfully');
      }

      setModalVisible(false);
      fetchWebhooks();
    } catch (err: any) {
      message.error(err.response?.data?.error || t.messages.saveFailed);
    } finally {
      setSaving(false);
    }
  };

  // State for tracking which webhooks are being toggled
  const [togglingWebhooks, setTogglingWebhooks] = useState<Set<string>>(new Set());

  // Handle toggle webhook active state
  const handleToggleActive = async (webhook: WebhookConfig) => {
    setTogglingWebhooks(prev => new Set(prev).add(webhook.id));
    try {
      await webhookApi.update(webhook.id, { isActive: !webhook.isActive });
      message.success(webhook.isActive ? (t.webhooks?.disabled || 'Webhook disabled') : (t.webhooks?.enabled || 'Webhook enabled'));
      fetchWebhooks();
    } catch (err: any) {
      message.error(err.response?.data?.error || t.messages.updateFailed);
    } finally {
      setTogglingWebhooks(prev => {
        const next = new Set(prev);
        next.delete(webhook.id);
        return next;
      });
    }
  };

  // Calculate stats
  const totalWebhooks = webhooks.length;
  const enabledWebhooks = webhooks.filter(w => w.isActive).length;
  // TODO: Backend needs to provide failed delivery count in last 24 hours per webhook
  // For now, showing 0 as placeholder until API support is added
  const failedIn24h = 0;
  // TODO: Backend needs to provide aggregate delivery stats (total deliveries, successful deliveries)
  // to calculate success rate. For now, showing N/A until API support is added
  const successRate = 'N/A';

  const columns: TableProps<WebhookConfig>['columns'] = [
    {
      title: t.webhooks?.name || 'Name',
      dataIndex: 'name',
      key: 'name',
      render: (name: string, record: WebhookConfig) => (
        <div className="user-avatar-cell">
          <div className={`user-avatar ${record.isActive ? 'blue' : 'gray'}`}>
            <ApiOutlined style={{ fontSize: 16 }} />
          </div>
          <div className="user-info">
            <div className="user-email" style={{ fontWeight: 600 }}>{name}</div>
            {record.description && (
              <div className="user-name" style={{ fontSize: 12, color: isDark ? 'rgba(255,255,255,0.45)' : 'rgba(0,0,0,0.45)' }}>
                {record.description}
              </div>
            )}
          </div>
        </div>
      ),
    },
    {
      title: t.webhooks?.url || 'URL',
      dataIndex: 'url',
      key: 'url',
      ellipsis: true,
      width: 250,
      render: (url: string) => (
        <Tooltip title={url}>
          <Text code style={{ fontSize: 11, maxWidth: 230, display: 'inline-block', overflow: 'hidden', textOverflow: 'ellipsis' }}>
            {url}
          </Text>
        </Tooltip>
      ),
    },
    {
      title: t.webhooks?.method || 'Method',
      dataIndex: 'method',
      key: 'method',
      width: 90,
      align: 'center',
      render: (method: string) => (
        <Tag color={methodColors[method] || 'default'}>{method || 'POST'}</Tag>
      ),
    },
    {
      title: t.webhooks?.activeToggle || 'Active',
      dataIndex: 'isActive',
      key: 'isActive',
      width: 100,
      align: 'center',
      render: (isActive: boolean, record: WebhookConfig) => (
        <Tooltip title={isActive ? (t.webhooks?.clickToDisable || 'Click to disable') : (t.webhooks?.clickToEnable || 'Click to enable')}>
          <Switch
            checked={isActive}
            loading={togglingWebhooks.has(record.id)}
            onChange={() => handleToggleActive(record)}
            size="small"
          />
        </Tooltip>
      ),
    },
    {
      title: t.webhooks?.linkedMonitor || 'Linked Monitor',
      dataIndex: 'monitoringConfig',
      key: 'monitoringConfig',
      width: 160,
      render: (config: { id: string; name: string } | undefined) => (
        config ? (
          <Tag icon={<LinkOutlined />} color="cyan">{config.name}</Tag>
        ) : (
          <Text type="secondary" style={{ fontSize: 12 }}>{t.webhooks?.noMonitor || 'No specific monitor'}</Text>
        )
      ),
    },
    {
      title: t.webhooks?.triggerOnSeverity || 'Severity',
      dataIndex: 'triggerOnSeverity',
      key: 'triggerOnSeverity',
      width: 100,
      align: 'center',
      render: (severity: string | null | undefined) => {
        if (!severity || severity === 'all') {
          return <Tag color="default">{t.webhooks?.allSeverities || 'All'}</Tag>;
        }
        const severityColors: Record<string, string> = {
          low: 'green',
          medium: 'orange',
          high: 'volcano',
          critical: 'red',
        };
        return <Tag color={severityColors[severity] || 'default'}>{severity.toUpperCase()}</Tag>;
      },
    },
    {
      title: t.common.actions,
      key: 'actions',
      width: 150,
      align: 'center',
      render: (_, record) => (
        <div className="table-actions">
          <Tooltip title={t.webhooks?.testWebhook || 'Test'}>
            <button
              className="table-action-btn success"
              onClick={() => handleTest(record)}
            >
              <PlayCircleOutlined />
            </button>
          </Tooltip>
          <Tooltip title={t.webhooks?.viewLogs || 'View Logs'}>
            <button
              className="table-action-btn"
              onClick={() => handleViewLogs(record)}
            >
              <HistoryOutlined />
            </button>
          </Tooltip>
          <Tooltip title={t.common.edit}>
            <button
              className="table-action-btn"
              onClick={() => handleEdit(record)}
            >
              <EditOutlined />
            </button>
          </Tooltip>
          <Popconfirm
            title={t.webhooks?.deleteConfirm || 'Are you sure you want to delete this webhook?'}
            onConfirm={() => handleDelete(record.id)}
            okText={t.common.yes}
            cancelText={t.common.no}
          >
            <Tooltip title={t.common.delete}>
              <button className="table-action-btn danger">
                <DeleteOutlined />
              </button>
            </Tooltip>
          </Popconfirm>
        </div>
      ),
    },
  ];

  const logsColumns: TableProps<WebhookDeliveryLog>['columns'] = [
    {
      title: t.webhooks?.colTime || 'Time',
      dataIndex: 'sentAt',
      key: 'sentAt',
      width: 160,
      render: (date: string) => dayjs(date).format('YYYY-MM-DD HH:mm:ss'),
    },
    {
      title: t.webhooks?.colStatus || 'Status',
      dataIndex: 'status',
      key: 'status',
      width: 100,
      render: (status: string, record: WebhookDeliveryLog) => {
        const color = status === 'success' ? 'green' : status === 'failed' ? 'red' : 'orange';
        return (
          <Space>
            <Tag color={color}>{status.toUpperCase()}</Tag>
            {record.responseStatus && <Text type="secondary">{record.responseStatus}</Text>}
          </Space>
        );
      },
    },
    {
      title: t.webhooks?.colAttempt || 'Attempt',
      dataIndex: 'attempt',
      key: 'attempt',
      width: 80,
      align: 'center',
    },
    {
      title: t.webhooks?.colDuration || 'Duration',
      dataIndex: 'durationMs',
      key: 'durationMs',
      width: 100,
      render: (ms: number | null) => ms ? `${ms}ms` : '-',
    },
    {
      title: t.webhooks?.colError || 'Error',
      dataIndex: 'errorMessage',
      key: 'errorMessage',
      ellipsis: true,
      render: (error: string | null) => error ? <Text type="danger">{error}</Text> : '-',
    },
  ];

  const tabItems = [
    {
      key: 'outgoing',
      label: 'Outgoing',
      children: (
        <div className="b2b-table-container">
          {/* Stats Bar */}
          <div className="b2b-table-stats">
            <div className="b2b-table-stat-item">
              <div className="b2b-table-stat-icon blue">
                <ApiOutlined />
              </div>
              <div className="b2b-table-stat-content">
                <div className="b2b-table-stat-value">{totalWebhooks}</div>
                <div className="b2b-table-stat-label">{t.webhooks?.total || 'Total'}</div>
              </div>
            </div>
            <div className="b2b-table-stat-item">
              <div className="b2b-table-stat-icon green">
                <CheckCircleOutlined />
              </div>
              <div className="b2b-table-stat-content">
                <div className="b2b-table-stat-value">{enabledWebhooks}</div>
                <div className="b2b-table-stat-label">{t.webhooks?.enabled || 'Enabled'}</div>
              </div>
            </div>
            <div className="b2b-table-stat-item">
              <div className="b2b-table-stat-icon orange">
                <ExclamationCircleOutlined />
              </div>
              <div className="b2b-table-stat-content">
                <div className="b2b-table-stat-value">{failedIn24h}</div>
                <div className="b2b-table-stat-label">{t.webhooks?.failed24h || 'Failed (24h)'}</div>
              </div>
            </div>
            <div className="b2b-table-stat-item">
              <div className="b2b-table-stat-icon red">
                <CloseCircleOutlined />
              </div>
              <div className="b2b-table-stat-content">
                <div className="b2b-table-stat-value">{successRate}</div>
                <div className="b2b-table-stat-label">{t.webhooks?.successRate || 'Success Rate'}</div>
              </div>
            </div>
          </div>

          {/* Toolbar */}
          <div className="b2b-table-toolbar">
            <div className="b2b-table-toolbar-left">
              <Text type="secondary">{t.webhooks?.subtitle || 'Configure HTTP webhooks for monitoring alerts'}</Text>
            </div>
            <div className="b2b-table-toolbar-right">
              <Button type="primary" icon={<PlusOutlined />} onClick={handleAdd}>
                {t.webhooks?.createWebhook || 'Create Webhook'}
              </Button>
            </div>
          </div>

          {/* Table */}
          {webhooks.length === 0 ? (
            <div style={{ padding: '60px 24px' }}>
              <Empty
                image={Empty.PRESENTED_IMAGE_SIMPLE}
                description={t.webhooks?.noWebhooks || 'No webhooks configured'}
              >
                <Button type="primary" icon={<PlusOutlined />} onClick={handleAdd}>
                  {t.webhooks?.createWebhook || 'Create Webhook'}
                </Button>
              </Empty>
            </div>
          ) : (
            <Table<WebhookConfig>
              className="b2b-table"
              columns={columns}
              dataSource={webhooks}
              rowKey="id"
              pagination={false}
            />
          )}

          {/* Footer */}
          <div className="b2b-table-footer">
            <div className="b2b-table-footer-info">
              {totalWebhooks} {t.webhooks?.webhooksCount || 'Webhooks'}
            </div>
          </div>
        </div>
      ),
    },
    ...(canAccessIncoming
      ? [{
          key: 'incoming',
          label: 'Incoming',
          children: (
            <div className="b2b-table-container">
              <IncomingWebhooksPanel />
            </div>
          ),
        }]
      : []),
  ];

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
    return (
      <NoPermission
        title={t.webhooks?.noPermission || 'No Permission'}
        description={t.webhooks?.noPermissionDesc || 'This page is only available to platform administrators on the apex host.'}
      />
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
      {/* Page Header */}
      <div className="page-title-section">
        <Title level={2} style={{ margin: 0 }}>{t.webhooks?.title || 'Webhooks'}</Title>
        <Text type="secondary">{t.webhooks?.subtitle || 'Configure HTTP webhooks for monitoring alerts'}</Text>
      </div>

      <Tabs
        defaultActiveKey="outgoing"
        items={tabItems}
      />

      {/* Create/Edit Modal */}
      <Modal
        title={editingWebhook ? (t.webhooks?.editWebhook || 'Edit Webhook') : (t.webhooks?.createWebhook || 'Create Webhook')}
        open={modalVisible}
        onCancel={() => setModalVisible(false)}
        footer={[
          <Button key="cancel" onClick={() => setModalVisible(false)}>
            {t.common.cancel}
          </Button>,
          <Button
            key="save"
            type="primary"
            loading={saving}
            onClick={handleSave}
          >
            {t.common.save}
          </Button>,
        ]}
        width={700}
      >
        <Form
          form={form}
          layout="vertical"
          initialValues={{
            method: 'POST',
            retryCount: 3,
            retryDelayMs: 1000,
            timeoutMs: 30000,
            triggerOnSeverity: 'all',
            isActive: true,
          }}
        >
          <Form.Item
            label={t.webhooks?.name || 'Name'}
            name="name"
            rules={[{ required: true, message: t.validation?.required || 'This field is required' }]}
          >
            <Input placeholder={t.webhooks?.namePlaceholder || 'My Webhook'} />
          </Form.Item>

          <Form.Item
            label={t.webhooks?.description || 'Description'}
            name="description"
          >
            <Input placeholder={t.webhooks?.descriptionPlaceholder || 'Optional description'} />
          </Form.Item>

          <Form.Item
            label={t.webhooks?.url || 'URL'}
            name="url"
            rules={[
              { required: true, message: t.validation?.required || 'This field is required' },
              { type: 'url', message: t.validation?.invalidUrl || 'Please enter a valid URL' },
            ]}
          >
            <Input placeholder={t.webhooks?.urlPlaceholder || 'https://example.com/webhook'} />
          </Form.Item>

          <Space style={{ width: '100%' }} size="middle">
            <Form.Item
              label={t.webhooks?.method || 'Method'}
              name="method"
              style={{ width: 150 }}
            >
              <Select>
                <Select.Option value="GET">GET</Select.Option>
                <Select.Option value="POST">POST</Select.Option>
                <Select.Option value="PUT">PUT</Select.Option>
                <Select.Option value="PATCH">PATCH</Select.Option>
                <Select.Option value="DELETE">DELETE</Select.Option>
              </Select>
            </Form.Item>

            <Form.Item
              label={t.webhooks?.triggerOnSeverity || 'Trigger on Severity'}
              name="triggerOnSeverity"
              style={{ width: 180 }}
            >
              <Select>
                <Select.Option value="all">{t.webhooks?.allSeverities || 'All Severities'}</Select.Option>
                <Select.Option value="low">{t.webhooks?.severityLow || 'Low'}</Select.Option>
                <Select.Option value="medium">{t.webhooks?.severityMedium || 'Medium'}</Select.Option>
                <Select.Option value="high">{t.webhooks?.severityHigh || 'High'}</Select.Option>
                <Select.Option value="critical">{t.webhooks?.severityCritical || 'Critical'}</Select.Option>
              </Select>
            </Form.Item>
          </Space>

          <Form.Item
            label={t.webhooks?.linkedMonitor || 'Linked Monitor'}
            name="monitoringConfigId"
          >
            <Select allowClear placeholder={t.webhooks?.noMonitor || 'No specific monitor'}>
              {monitors.map(m => (
                <Select.Option key={m.id} value={m.id}>{m.name}</Select.Option>
              ))}
            </Select>
          </Form.Item>

          <Form.Item
            label={t.webhooks?.headers || 'Headers (JSON)'}
            name="headers"
          >
            <TextArea
              rows={3}
              placeholder='{"Authorization": "Bearer token", "Content-Type": "application/json"}'
            />
          </Form.Item>

          <Form.Item
            label={
              <Space>
                {t.webhooks?.payloadTemplate || 'Payload Template (JSON)'}
                <Tooltip title={t.webhooks?.variableHelp || 'Use {{variableName}} syntax in payload template'}>
                  <ExclamationCircleOutlined style={{ color: '#999' }} />
                </Tooltip>
              </Space>
            }
            name="payloadTemplate"
          >
            <TextArea
              rows={5}
              placeholder={'{\n  "text": "Alert: {{metricName}} - {{severity}}",\n  "monitor": "{{monitorName}}",\n  "value": {{currentValue}}\n}'}
            />
          </Form.Item>

          <Alert
            type="info"
            showIcon
            style={{ marginBottom: 16 }}
            message={t.webhooks?.availableVariables || 'Available Variables'}
            description={
              <Text type="secondary" style={{ fontSize: 12 }}>
                {'{{monitorId}}, {{monitorName}}, {{executionId}}, {{metricName}}, {{severity}}, {{currentValue}}, {{expectedValue}}, {{description}}, {{timestamp}}'}
              </Text>
            }
          />

          <Space style={{ width: '100%' }} size="middle">
            <Form.Item
              label={t.webhooks?.retryCount || 'Retry Count'}
              name="retryCount"
              style={{ width: 120 }}
            >
              <InputNumber min={0} max={100} />
            </Form.Item>

            <Form.Item
              label={t.webhooks?.retryDelay || 'Retry Delay (ms)'}
              name="retryDelayMs"
              style={{ width: 150 }}
            >
              <InputNumber min={100} max={60000} step={100} />
            </Form.Item>

            <Form.Item
              label={t.webhooks?.timeout || 'Timeout (ms)'}
              name="timeoutMs"
              style={{ width: 150 }}
            >
              <InputNumber min={1000} max={120000} step={1000} />
            </Form.Item>
          </Space>

          <Form.Item
            label={t.webhooks?.enabled || 'Enabled'}
            name="isActive"
            valuePropName="checked"
          >
            <Switch />
          </Form.Item>
        </Form>
      </Modal>

      {/* Test Result Modal */}
      <Modal
        title={`${t.webhooks?.testWebhook || 'Test Webhook'}: ${selectedWebhook?.name}`}
        open={testModalVisible}
        onCancel={() => setTestModalVisible(false)}
        footer={[
          <Button key="close" onClick={() => setTestModalVisible(false)}>
            {t.common.close}
          </Button>,
        ]}
        width={600}
      >
        {testing ? (
          <div style={{ textAlign: 'center', padding: 40 }}>
            <Spin size="large" />
            <div style={{ marginTop: 16 }}>{t.webhooks?.testingWebhook || 'Testing webhook...'}</div>
          </div>
        ) : testResult ? (
          <div>
            <Alert
              type={testResult.success ? 'success' : 'error'}
              message={testResult.success ? (t.webhooks?.testSuccess || 'Test Successful') : (t.webhooks?.testFailed || 'Test Failed')}
              showIcon
              style={{ marginBottom: 16 }}
            />
            <Descriptions column={1} bordered size="small">
              {testResult.statusCode && (
                <Descriptions.Item label={t.webhooks?.statusCode || 'Status Code'}>
                  <Tag color={testResult.statusCode < 400 ? 'green' : 'red'}>{testResult.statusCode}</Tag>
                </Descriptions.Item>
              )}
              {testResult.response && (
                <Descriptions.Item label={t.webhooks?.responseLabelLog || 'Response'}>
                  <pre style={{
                    margin: 0,
                    padding: 8,
                    background: isDark ? '#1f1f1f' : '#f5f5f5',
                    borderRadius: 4,
                    maxHeight: 200,
                    overflow: 'auto',
                    fontSize: 12,
                  }}>
                    {testResult.response}
                  </pre>
                </Descriptions.Item>
              )}
              {testResult.error && (
                <Descriptions.Item label={t.webhooks?.colError || 'Error'}>
                  <Text type="danger">{testResult.error}</Text>
                </Descriptions.Item>
              )}
            </Descriptions>
          </div>
        ) : null}
      </Modal>

      {/* Delivery Logs Modal */}
      <Modal
        title={`${t.webhooks?.deliveryLogs || 'Delivery Logs'}: ${selectedWebhook?.name}`}
        open={logsModalVisible}
        onCancel={() => setLogsModalVisible(false)}
        footer={[
          <Button key="close" onClick={() => setLogsModalVisible(false)}>
            {t.common.close}
          </Button>,
        ]}
        width={900}
      >
        {logsLoading ? (
          <div style={{ textAlign: 'center', padding: 40 }}>
            <Spin size="large" />
          </div>
        ) : deliveryLogs.length === 0 ? (
          <Empty description={t.webhooks?.noDeliveryLogs || 'No delivery logs'} />
        ) : (
          <Table
            columns={logsColumns}
            dataSource={deliveryLogs}
            rowKey="id"
            size="small"
            pagination={{ pageSize: 10 }}
          />
        )}
      </Modal>
    </Space>
  );
}
