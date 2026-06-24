import { useEffect, useState } from 'react';
import {
  Alert,
  Button,
  Empty,
  Form,
  Input,
  Modal,
  Popconfirm,
  Select,
  Space,
  Switch,
  Table,
  Tag,
  Typography,
  message,
} from 'antd';
import type { TableProps } from 'antd';
import {
  ApiOutlined,
  DeleteOutlined,
  EditOutlined,
  PlusOutlined,
  SendOutlined,
} from '@ant-design/icons';
import { useApp } from '@/contexts/AppContext';
import { agentChannelApi, agentConfigApi } from '@/lib/api';
import WhatsAppPairingControl from './whatsapp-pairing-control';

const { Text, Title } = Typography;

interface ChannelBinding {
  id: string;
  agentConfigId: string;
  agentConfig?: { id: string; name: string };
  channelType: 'whatsapp' | 'telegram';
  provider?: string;
  phoneNumber?: string;
  phoneNumberId?: string;
  accessToken?: string;
  appSecret?: string;
  verifyToken?: string;
  chatId?: string;
  botToken?: string;
  isActive: boolean;
  lastMessageAt?: string;
  createdAt: string;
  updatedAt: string;
}

function maskSecret(value?: string): string {
  if (!value) return '—';
  if (value.length <= 8) return '****';
  return value.slice(0, 4) + '****' + value.slice(-4);
}

export default function ChannelBindingSection() {
  const { t, isDark } = useApp();
  const ac = t?.agentChannel;

  const [bindings, setBindings] = useState<ChannelBinding[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [modalVisible, setModalVisible] = useState(false);
  const [editingBinding, setEditingBinding] = useState<ChannelBinding | null>(null);
  const [form] = Form.useForm();
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState<string | null>(null);
  const [selectedChannelType, setSelectedChannelType] = useState<'whatsapp' | 'telegram'>('whatsapp');
  const [availableAgents, setAvailableAgents] = useState<any[]>([]);

  useEffect(() => {
    fetchBindings();
    fetchAgents();
  }, []);

  const fetchBindings = async () => {
    try {
      setLoading(true);
      const res = await agentChannelApi.getBindings();
      const data = res.data?.data || res.data || [];
      setBindings(Array.isArray(data) ? data : []);
      setError('');
    } catch (err: any) {
      setError(err.response?.data?.error || ac?.loadError || 'Failed to load channel bindings');
    } finally {
      setLoading(false);
    }
  };

  const fetchAgents = async () => {
    try {
      const res = await agentConfigApi.getAvailable();
      const data = res.data?.data || res.data || [];
      setAvailableAgents(Array.isArray(data) ? data : []);
    } catch {
      // ignore
    }
  };

  const handleAdd = () => {
    setEditingBinding(null);
    setSelectedChannelType('whatsapp');
    form.resetFields();
    form.setFieldsValue({ channelType: 'whatsapp', provider: 'baileys', isActive: true });
    setModalVisible(true);
  };

  const handleEdit = (binding: ChannelBinding) => {
    setEditingBinding(binding);
    setSelectedChannelType(binding.channelType);
    form.setFieldsValue({
      agentConfigId: binding.agentConfigId,
      channelType: binding.channelType,
      provider: binding.provider || (binding.channelType === 'telegram' ? 'bot' : 'baileys'),
      phoneNumber: binding.phoneNumber,
      phoneNumberId: binding.phoneNumberId,
      accessToken: binding.accessToken,
      appSecret: binding.appSecret,
      verifyToken: binding.verifyToken,
      chatId: binding.chatId,
      botToken: binding.botToken,
      isActive: binding.isActive,
    });
    setModalVisible(true);
  };

  const handleDelete = async (id: string) => {
    try {
      await agentChannelApi.deleteBinding(id);
      fetchBindings();
    } catch (err: any) {
      message.error(err.response?.data?.error || ac?.deleteError || 'Failed to delete binding');
    }
  };

  const handleTest = async (id: string) => {
    setTesting(id);
    try {
      await agentChannelApi.testBinding(id);
      message.success(ac?.testSuccess || 'Test message sent successfully');
    } catch (err: any) {
      message.error(ac?.testFailed || 'Test message failed');
    } finally {
      setTesting(null);
    }
  };

  const handleSave = async () => {
    try {
      const values = await form.validateFields();
      setSaving(true);
      if (editingBinding) {
        await agentChannelApi.updateBinding(editingBinding.id, values);
      } else {
        await agentChannelApi.createBinding(values);
      }
      setModalVisible(false);
      fetchBindings();
    } catch (err: any) {
      if (err?.errorFields) return; // form validation error
      message.error(err.response?.data?.error || ac?.saveError || 'Failed to save binding');
    } finally {
      setSaving(false);
    }
  };

  const totalBindings = bindings.length;
  const activeBindings = bindings.filter(b => b.isActive).length;
  const whatsappCount = bindings.filter(b => b.channelType === 'whatsapp').length;
  const telegramCount = bindings.filter(b => b.channelType === 'telegram').length;

  const columns: TableProps<ChannelBinding>['columns'] = [
    {
      title: ac?.agent || 'Agent',
      key: 'agent',
      render: (_: any, record: ChannelBinding) => (
        <Text style={{ fontWeight: 600 }}>
          {record.agentConfig?.name || record.agentConfigId}
        </Text>
      ),
    },
    {
      title: ac?.channelType || 'Channel Type',
      dataIndex: 'channelType',
      key: 'channelType',
      width: 140,
      render: (type: string) => (
        <Tag color={type === 'whatsapp' ? 'green' : 'blue'}>
          {type === 'whatsapp' ? (ac?.whatsapp || 'WhatsApp') : (ac?.telegram || 'Telegram')}
        </Tag>
      ),
    },
    {
      title: 'Provider',
      key: 'provider',
      width: 160,
      render: (_: any, record: ChannelBinding) => {
        const labels: Record<string, string> = {
          baileys: 'Personal WA',
          business_api: 'Business API',
          bot: 'TG Bot',
        };
        const colors: Record<string, string> = {
          baileys: 'green',
          business_api: 'blue',
          bot: 'cyan',
        };
        const p = record.provider || 'baileys';
        return <Tag color={colors[p] || 'default'}>{labels[p] || p}</Tag>;
      },
    },
    {
      title: ac?.phoneNumber || 'Phone / Chat ID',
      key: 'identifier',
      width: 180,
      render: (_: any, record: ChannelBinding) => {
        const val = record.channelType === 'whatsapp' ? record.phoneNumber : record.chatId;
        return <Text style={{ fontSize: 12, fontFamily: 'monospace' }}>{val || '—'}</Text>;
      },
    },
    {
      title: t?.common?.status || 'Status',
      dataIndex: 'isActive',
      key: 'isActive',
      width: 100,
      align: 'center' as const,
      render: (isActive: boolean) => (
        <Tag color={isActive ? 'success' : 'default'}>
          {isActive ? (ac?.active || 'Active') : (ac?.inactive || 'Inactive')}
        </Tag>
      ),
    },
    {
      title: ac?.lastMessage || 'Last Message',
      dataIndex: 'lastMessageAt',
      key: 'lastMessageAt',
      width: 160,
      render: (val?: string) =>
        val ? (
          <Text style={{ fontSize: 12 }} type="secondary">
            {new Date(val).toLocaleString()}
          </Text>
        ) : (
          <Text type="secondary" style={{ fontSize: 12 }}>—</Text>
        ),
    },
    {
      title: t?.common?.actions || 'Actions',
      key: 'actions',
      width: 120,
      align: 'center' as const,
      render: (_: any, record: ChannelBinding) => (
        <div className="table-actions">
          <button
            className="table-action-btn"
            title={ac?.testMessage || 'Test'}
            onClick={() => handleTest(record.id)}
            disabled={testing === record.id}
          >
            <SendOutlined />
          </button>
          <button
            className="table-action-btn"
            title={t?.common?.edit || 'Edit'}
            onClick={() => handleEdit(record)}
          >
            <EditOutlined />
          </button>
          <Popconfirm
            title={ac?.deleteConfirm || 'Delete this binding?'}
            onConfirm={() => handleDelete(record.id)}
            okText={t?.common?.yes || 'Yes'}
            cancelText={t?.common?.no || 'No'}
          >
            <button className="table-action-btn danger" title={t?.common?.delete || 'Delete'}>
              <DeleteOutlined />
            </button>
          </Popconfirm>
        </div>
      ),
    },
  ];

  if (error) {
    return <Alert message={t?.common?.error || 'Error'} description={error} type="error" showIcon />;
  }

  const baseUrl = window.location.origin;
  const whatsappWebhookUrl = `${baseUrl}/api/v1/agent/channel/webhook/whatsapp`;
  const telegramWebhookUrl = `${baseUrl}/api/v1/agent/channel/webhook/telegram`;

  return (
    <Space direction="vertical" size="large" style={{ width: '100%' }}>
      {/* Section Header */}
      <div className="page-title-section">
        <Title level={3} style={{ margin: 0 }}>
          <ApiOutlined style={{ marginRight: 8 }} />
          {ac?.title || 'Channel Bindings'}
        </Title>
        <Text type="secondary">{ac?.subtitle || 'Connect agents to WhatsApp and Telegram'}</Text>
      </div>

      {/* Webhook URL Info */}
      <Alert
        type="info"
        showIcon
        message={ac?.webhookUrl || 'Webhook URL'}
        description={
          <Space direction="vertical" size={4}>
            <Text style={{ fontSize: 12, fontFamily: 'monospace' }}>{whatsappWebhookUrl}</Text>
            <Text style={{ fontSize: 12, fontFamily: 'monospace' }}>{telegramWebhookUrl}</Text>
          </Space>
        }
      />

      {/* Personal WhatsApp pairing — user-scoped (one QR pairing covers all baileys bindings).
          Business API bindings do not need pairing. */}
      <div style={{ marginTop: 16 }}>
        <WhatsAppPairingControl onPairingChange={fetchBindings} />
      </div>

      {/* B2B Table Container */}
      <div className="b2b-table-container">
        {/* Stats Bar */}
        <div className="b2b-table-stats">
          <div className="b2b-table-stat-item">
            <div className="b2b-table-stat-icon blue"><ApiOutlined /></div>
            <div className="b2b-table-stat-content">
              <div className="b2b-table-stat-value">{totalBindings}</div>
              <div className="b2b-table-stat-label">{t?.common?.total || 'Total'}</div>
            </div>
          </div>
          <div className="b2b-table-stat-item">
            <div className="b2b-table-stat-icon green"><ApiOutlined /></div>
            <div className="b2b-table-stat-content">
              <div className="b2b-table-stat-value">{activeBindings}</div>
              <div className="b2b-table-stat-label">{ac?.active || 'Active'}</div>
            </div>
          </div>
          <div className="b2b-table-stat-item">
            <div className="b2b-table-stat-icon green"><ApiOutlined /></div>
            <div className="b2b-table-stat-content">
              <div className="b2b-table-stat-value">{whatsappCount}</div>
              <div className="b2b-table-stat-label">{ac?.whatsapp || 'WhatsApp'}</div>
            </div>
          </div>
          <div className="b2b-table-stat-item">
            <div className="b2b-table-stat-icon blue"><ApiOutlined /></div>
            <div className="b2b-table-stat-content">
              <div className="b2b-table-stat-value">{telegramCount}</div>
              <div className="b2b-table-stat-label">{ac?.telegram || 'Telegram'}</div>
            </div>
          </div>
        </div>

        {/* Toolbar */}
        <div className="b2b-table-toolbar">
          <div className="b2b-table-toolbar-left">
            <Text type="secondary">{ac?.noBindings || 'No channel bindings configured'}</Text>
          </div>
          <div className="b2b-table-toolbar-right">
            <Button type="primary" icon={<PlusOutlined />} onClick={handleAdd}>
              {ac?.createBinding || 'Create Binding'}
            </Button>
          </div>
        </div>

        {/* Table */}
        {bindings.length === 0 && !loading ? (
          <div style={{ padding: '60px 24px' }}>
            <Empty
              image={Empty.PRESENTED_IMAGE_SIMPLE}
              description={ac?.noBindings || 'No channel bindings configured'}
            >
              <Button type="primary" icon={<PlusOutlined />} onClick={handleAdd}>
                {ac?.createBinding || 'Create Binding'}
              </Button>
            </Empty>
          </div>
        ) : (
          <Table<ChannelBinding>
            className="b2b-table"
            columns={columns}
            dataSource={bindings}
            rowKey="id"
            loading={loading}
            pagination={false}
          />
        )}

        {/* Footer */}
        <div className="b2b-table-footer">
          <div className="b2b-table-footer-info">
            {totalBindings} {ac?.title || 'Channel Bindings'}
          </div>
        </div>
      </div>

      {/* Create/Edit Modal */}
      <Modal
        title={editingBinding ? (ac?.editBinding || 'Edit Binding') : (ac?.createBinding || 'Create Binding')}
        open={modalVisible}
        onCancel={() => setModalVisible(false)}
        footer={[
          <Button key="cancel" onClick={() => setModalVisible(false)}>
            {t?.common?.cancel || 'Cancel'}
          </Button>,
          <Button key="save" type="primary" loading={saving} onClick={handleSave}>
            {t?.common?.save || 'Save'}
          </Button>,
        ]}
        width={600}
        className="b2b-modal"
      >
        <Form form={form} layout="vertical" initialValues={{ channelType: 'whatsapp', isActive: true }}>
          <Form.Item
            label={ac?.agent || 'Agent'}
            name="agentConfigId"
            rules={[{ required: true, message: ac?.agentRequired || 'Agent is required' }]}
          >
            <Select
              placeholder={ac?.selectAgent || 'Select agent'}
              showSearch
              optionFilterProp="children"
            >
              {availableAgents.map(a => (
                <Select.Option key={a.id} value={a.id}>{a.name}</Select.Option>
              ))}
            </Select>
          </Form.Item>

          <Form.Item
            label={ac?.channelType || 'Channel Type'}
            name="channelType"
            rules={[{ required: true }]}
          >
            <Select onChange={(val: 'whatsapp' | 'telegram') => {
                setSelectedChannelType(val);
                form.setFieldsValue({
                  provider: val === 'telegram' ? 'bot' : 'baileys',
                });
              }}>
              <Select.Option value="whatsapp">{ac?.whatsapp || 'WhatsApp'}</Select.Option>
              <Select.Option value="telegram">{ac?.telegram || 'Telegram'}</Select.Option>
            </Select>
          </Form.Item>

          <Form.Item
            label="Provider"
            name="provider"
            rules={[{ required: true, message: 'Provider is required' }]}
          >
            <Select onChange={() => form.validateFields(['provider'])}>
              {form.getFieldValue('channelType') === 'telegram' ? (
                <Select.Option value="bot">Telegram Bot (BotFather)</Select.Option>
              ) : (
                <>
                  <Select.Option value="baileys">Personal WhatsApp (QR Scan)</Select.Option>
                  <Select.Option value="business_api">WhatsApp Business API</Select.Option>
                </>
              )}
            </Select>
          </Form.Item>

          {selectedChannelType === 'whatsapp' && (
            <>
              <div className="modal-section">
                <Text strong style={{ fontSize: 12, textTransform: 'uppercase', opacity: 0.6 }}>
                  WhatsApp
                </Text>
              </div>
              <Form.Item
                label={ac?.phoneNumber || 'Phone Number'}
                name="phoneNumber"
                rules={[{ required: true, message: ac?.phoneRequired || 'Phone number is required' }]}
              >
                <Input placeholder={ac?.phonePlaceholder || '+1234567890'} />
              </Form.Item>
              <Form.Item noStyle shouldUpdate={(prev, curr) => prev.provider !== curr.provider}>
                {() => form.getFieldValue('provider') === 'business_api' && (
                  <>
                    <Form.Item
                      label={ac?.phoneNumberId || 'Phone Number ID'}
                      name="phoneNumberId"
                    >
                      <Input placeholder="WhatsApp Phone Number ID" />
                    </Form.Item>
                    <div className="modal-section">
                      <Text strong style={{ fontSize: 12, textTransform: 'uppercase', opacity: 0.6 }}>
                        {ac?.credentials || 'Credentials'}
                      </Text>
                    </div>
                    <Form.Item
                      label={ac?.accessToken || 'Access Token'}
                      name="accessToken"
                    >
                      <Input.Password placeholder="WhatsApp Access Token" />
                    </Form.Item>
                    <Form.Item
                      label={ac?.appSecret || 'App Secret'}
                      name="appSecret"
                    >
                      <Input.Password placeholder="WhatsApp App Secret" />
                    </Form.Item>
                    <Form.Item
                      label={ac?.verifyToken || 'Verify Token'}
                      name="verifyToken"
                    >
                      <Input placeholder="Webhook Verify Token" />
                    </Form.Item>
                  </>
                )}
              </Form.Item>
            </>
          )}

          {selectedChannelType === 'telegram' && (
            <>
              <div className="modal-section">
                <Text strong style={{ fontSize: 12, textTransform: 'uppercase', opacity: 0.6 }}>
                  Telegram
                </Text>
              </div>
              <Form.Item
                label={ac?.chatId || 'Chat ID'}
                name="chatId"
                rules={[{ required: true, message: ac?.chatIdRequired || 'Chat ID is required' }]}
              >
                <Input placeholder={ac?.chatId || 'Telegram Chat ID'} />
              </Form.Item>
              <div className="modal-section">
                <Text strong style={{ fontSize: 12, textTransform: 'uppercase', opacity: 0.6 }}>
                  {ac?.credentials || 'Credentials'}
                </Text>
              </div>
              <Form.Item
                label={ac?.botToken || 'Bot Token'}
                name="botToken"
                rules={[{ required: true, message: ac?.botTokenRequired || 'Bot token is required' }]}
              >
                <Input.Password placeholder={ac?.botToken || 'Telegram Bot Token'} />
              </Form.Item>
            </>
          )}

          <Form.Item
            label={ac?.active || 'Active'}
            name="isActive"
            valuePropName="checked"
          >
            <Switch
              checkedChildren={ac?.active || 'Active'}
              unCheckedChildren={ac?.inactive || 'Inactive'}
            />
          </Form.Item>
        </Form>
      </Modal>
    </Space>
  );
}
