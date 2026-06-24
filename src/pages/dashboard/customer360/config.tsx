/**
 * Customer 360 Configuration Management Page
 *
 * Features:
 * - List all Customer 360 configurations
 * - Create/Edit/Delete configurations
 * - Configure data sources (Chat, Customer Info, Orders)
 * - Field mappings for dynamic display
 */

import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Card,
  Table,
  Button,
  Space,
  Tag,
  Modal,
  Form,
  Input,
  Select,
  Switch,
  message,
  Tooltip,
  Popconfirm,
  Divider,
  Typography,
  Empty,
  Collapse,
  Spin,
} from 'antd';
import {
  PlusOutlined,
  EditOutlined,
  DeleteOutlined,
  StarOutlined,
  StarFilled,
  DatabaseOutlined,
  ApiOutlined,
  TableOutlined,
  MinusCircleOutlined,
  StopOutlined,
} from '@ant-design/icons';
import { useApp } from '@/contexts/AppContext';
import { isPlatformOperator } from '@/lib/auth/role-helpers';
import {
  customer360Api,
  databaseConnectionsApi,
  llmConfigApi,
  type Customer360Config,
  type Customer360ConfigInput,
  type FieldMapping,
} from '@/lib/api';

const { Title, Text } = Typography;
const { TextArea } = Input;
const { Panel } = Collapse;

interface DatabaseConnection {
  id: string;
  name: string;
  type: string;
}

interface LlmConfig {
  id: string;
  name: string;
  provider: string;
}

export default function Customer360ConfigPage() {
  const navigate = useNavigate();
  const { t, isDark } = useApp();
  const [loading, setLoading] = useState(true);
  const [noPermission, setNoPermission] = useState(false);
  const [configs, setConfigs] = useState<Customer360Config[]>([]);
  const [modalVisible, setModalVisible] = useState(false);
  const [editingConfig, setEditingConfig] = useState<Customer360Config | null>(null);
  const [form] = Form.useForm();

  // Reference data
  const [googleSheetsConnections, setGoogleSheetsConnections] = useState<DatabaseConnection[]>([]);
  const [databaseConnections, setDatabaseConnections] = useState<DatabaseConnection[]>([]);
  const [llmConfigs, setLlmConfigs] = useState<LlmConfig[]>([]);

  useEffect(() => {
    // Check authentication and admin permission
    const token = localStorage.getItem('token');
    const userData = localStorage.getItem('user');

    if (!token || !userData) {
      navigate('/login');
      return;
    }

    const user = JSON.parse(userData);

    // Check if user is admin or supervisor
    const isAdmin = isPlatformOperator(user);
    if (!isAdmin) {
      setNoPermission(true);
      setLoading(false);
      return;
    }

    loadData();
  }, [navigate]);

  const loadData = async () => {
    setLoading(true);
    try {
      const [configsRes, connectionsRes, llmRes] = await Promise.all([
        customer360Api.getConfigs(),
        databaseConnectionsApi.getAll(),
        llmConfigApi.getAll(),
      ]);

      if (configsRes.data?.data?.configs) {
        setConfigs(configsRes.data.data.configs);
      }

      if (connectionsRes.data?.data) {
        const connections = connectionsRes.data.data as DatabaseConnection[];
        setGoogleSheetsConnections(connections.filter(c => c.type === 'google-sheets'));
        setDatabaseConnections(connections.filter(c => c.type !== 'google-sheets'));
      }

      if (llmRes.data?.data) {
        setLlmConfigs(llmRes.data.data as LlmConfig[]);
      }
    } catch (error: any) {
      message.error(t.customer360?.loadFailed || 'Failed to load data');
    } finally {
      setLoading(false);
    }
  };

  const openCreateModal = () => {
    setEditingConfig(null);
    form.resetFields();
    form.setFieldsValue({
      chatCustomerIdField: '平台 UserID / ChatID',
      useDefaultLlm: true,
      customerEnabled: false,
      ordersEnabled: false,
      customerFields: [],
      ordersFields: [],
    });
    setModalVisible(true);
  };

  const openEditModal = (config: Customer360Config) => {
    setEditingConfig(config);
    form.setFieldsValue({
      name: config.name,
      description: config.description,
      chatConnectionId: config.chatConnectionId,
      chatCustomerIdField: config.chatCustomerIdField,
      customerEnabled: config.customerEnabled,
      customerConnectionId: config.customerConnectionId,
      customerTable: config.customerTable,
      customerIdColumn: config.customerIdColumn,
      customerFields: config.customerFields ? JSON.parse(config.customerFields) : [],
      ordersEnabled: config.ordersEnabled,
      ordersConnectionId: config.ordersConnectionId,
      ordersTable: config.ordersTable,
      ordersCustomerIdColumn: config.ordersCustomerIdColumn,
      ordersFields: config.ordersFields ? JSON.parse(config.ordersFields) : [],
      llmConfigId: config.llmConfigId,
      useDefaultLlm: config.useDefaultLlm,
      useKnowledgeRca: config.useKnowledgeRca,
      isDefault: config.isDefault,
    });
    setModalVisible(true);
  };

  const handleSubmit = async () => {
    try {
      const values = await form.validateFields();

      const input: Customer360ConfigInput = {
        name: values.name,
        description: values.description,
        chatConnectionId: values.chatConnectionId,
        chatCustomerIdField: values.chatCustomerIdField,
        customerEnabled: values.customerEnabled,
        customerConnectionId: values.customerConnectionId,
        customerTable: values.customerTable,
        customerIdColumn: values.customerIdColumn,
        customerFields: values.customerFields,
        ordersEnabled: values.ordersEnabled,
        ordersConnectionId: values.ordersConnectionId,
        ordersTable: values.ordersTable,
        ordersCustomerIdColumn: values.ordersCustomerIdColumn,
        ordersFields: values.ordersFields,
        llmConfigId: values.llmConfigId,
        useDefaultLlm: values.useDefaultLlm,
        useKnowledgeRca: values.useKnowledgeRca,
        isDefault: values.isDefault,
      };

      if (editingConfig) {
        await customer360Api.updateConfig(editingConfig.id, input);
        message.success(t.customer360?.configUpdated || 'Configuration updated');
      } else {
        await customer360Api.createConfig(input);
        message.success(t.customer360?.configCreated || 'Configuration created');
      }

      setModalVisible(false);
      loadData();
    } catch (error: any) {
      if (error.errorFields) {
        return; // Form validation error
      }
      message.error(error.response?.data?.error?.message || 'Operation failed');
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await customer360Api.deleteConfig(id);
      message.success(t.customer360?.configDeleted || 'Configuration deleted');
      loadData();
    } catch (error: any) {
      message.error(t.customer360?.deleteFailed || 'Delete failed');
    }
  };

  const handleSetDefault = async (config: Customer360Config) => {
    try {
      await customer360Api.updateConfig(config.id, { isDefault: true });
      message.success(t.common?.setAsDefault || 'Set as default');
      loadData();
    } catch (error) {
      message.error(t.common?.failedToSetDefault || 'Failed to set default');
    }
  };

  const columns = [
    {
      title: t.common?.name || 'Name',
      dataIndex: 'name',
      key: 'name',
      render: (name: string, record: Customer360Config) => (
        <Space>
          <Text strong>{name}</Text>
          {record.isDefault && (
            <Tag color="gold" icon={<StarFilled />}>
              {t.customer360?.isDefault || 'Default'}
            </Tag>
          )}
        </Space>
      ),
    },
    {
      title: t.customer360?.dataSources || 'Data Sources',
      key: 'sources',
      render: (_: any, record: Customer360Config) => (
        <Space>
          <Tooltip title="Chat (Google Sheets)">
            <Tag icon={<TableOutlined />} color="green">Chat</Tag>
          </Tooltip>
          {record.customerEnabled && (
            <Tooltip title="Customer Info">
              <Tag icon={<DatabaseOutlined />} color="blue">CRM</Tag>
            </Tooltip>
          )}
          {record.ordersEnabled && (
            <Tooltip title="Orders">
              <Tag icon={<ApiOutlined />} color="orange">Orders</Tag>
            </Tooltip>
          )}
        </Space>
      ),
    },
    {
      title: t.common?.createdAt || 'Created',
      dataIndex: 'createdAt',
      key: 'createdAt',
      render: (date: string) => new Date(date).toLocaleDateString(),
    },
    {
      title: t.common?.actions || 'Actions',
      key: 'actions',
      render: (_: any, record: Customer360Config) => (
        <Space>
          {!record.isDefault && (
            <Tooltip title={t.customer360?.setAsDefault || 'Set as Default'}>
              <Button
                type="text"
                icon={<StarOutlined />}
                onClick={() => handleSetDefault(record)}
              />
            </Tooltip>
          )}
          <Tooltip title={t.common?.edit || 'Edit'}>
            <Button
              type="text"
              icon={<EditOutlined />}
              onClick={() => openEditModal(record)}
            />
          </Tooltip>
          <Popconfirm
            title={t.customer360?.deleteConfirmConfig || 'Delete this configuration?'}
            onConfirm={() => handleDelete(record.id)}
            okText={t.common?.yes || 'Yes'}
            cancelText={t.common?.no || 'No'}
          >
            <Tooltip title={t.common?.delete || 'Delete'}>
              <Button type="text" danger icon={<DeleteOutlined />} />
            </Tooltip>
          </Popconfirm>
        </Space>
      ),
    },
  ];

  const renderFieldMappingList = (name: string) => (
    <Form.List name={name}>
      {(fields, { add, remove }) => (
        <>
          {fields.map(({ key, name: fieldName, ...restField }) => (
            <Space key={key} style={{ display: 'flex', marginBottom: 8 }} align="baseline">
              <Form.Item
                {...restField}
                name={[fieldName, 'column']}
                rules={[{ required: true, message: 'Required' }]}
              >
                <Input placeholder={t.customer360?.columnName || 'Column'} style={{ width: 150 }} />
              </Form.Item>
              <Form.Item
                {...restField}
                name={[fieldName, 'label']}
                rules={[{ required: true, message: 'Required' }]}
              >
                <Input placeholder={t.customer360?.displayLabel || 'Label'} style={{ width: 150 }} />
              </Form.Item>
              <Form.Item {...restField} name={[fieldName, 'type']}>
                <Select placeholder={t.customer360?.fieldType || 'Type'} style={{ width: 100 }} allowClear>
                  <Select.Option value="string">String</Select.Option>
                  <Select.Option value="number">Number</Select.Option>
                  <Select.Option value="date">Date</Select.Option>
                  <Select.Option value="currency">Currency</Select.Option>
                  <Select.Option value="tag">Tag</Select.Option>
                </Select>
              </Form.Item>
              <MinusCircleOutlined onClick={() => remove(fieldName)} />
            </Space>
          ))}
          <Button type="dashed" onClick={() => add()} block icon={<PlusOutlined />}>
            {t.customer360?.addField || 'Add Field'}
          </Button>
        </>
      )}
    </Form.List>
  );

  // Show loading spinner while checking permissions
  if (loading && !noPermission && configs.length === 0) {
    return (
      <div style={{ textAlign: 'center', padding: '100px 0' }}>
        <Spin size="large" tip={t.common?.loading || 'Loading...'}>
          <div style={{ padding: 50 }} />
        </Spin>
      </div>
    );
  }

  // Show no permission message for non-admin/supervisor users
  if (noPermission) {
    return (
      <div style={{ padding: '60px 20px', textAlign: 'center' }}>
        <div style={{
          fontSize: 64,
          color: isDark ? 'rgba(255,255,255,0.15)' : 'rgba(0,0,0,0.15)',
          marginBottom: 24
        }}>
          <StopOutlined />
        </div>
        <Title level={4} style={{ marginBottom: 8 }}>
          {t.users?.noPermission || 'No Permission'}
        </Title>
        <Text type="secondary" style={{ display: 'block', marginBottom: 24 }}>
          {t.users?.noPermissionDesc || 'This page is only accessible to administrators and supervisors.'}
        </Text>
      </div>
    );
  }

  return (
    <div className="customer360-config-page">
      <div className="page-title-section" style={{ marginBottom: 24 }}>
        <Title level={4} style={{ margin: 0 }}>
          <DatabaseOutlined style={{ marginRight: 8 }} />
          {t.customer360?.configs || 'Customer 360 Configurations'}
        </Title>
        <Text type="secondary">{t.customer360?.subtitle || 'Configure data sources for customer views'}</Text>
      </div>

      <Card>
        <div style={{ marginBottom: 16, display: 'flex', justifyContent: 'flex-end' }}>
          <Button type="primary" icon={<PlusOutlined />} onClick={openCreateModal}>
            {t.customer360?.createConfig || 'Create Configuration'}
          </Button>
        </div>

        <Table
          columns={columns}
          dataSource={configs}
          rowKey="id"
          loading={loading}
          locale={{
            emptyText: (
              <Empty
                description={t.customer360?.noConfigs || 'No configurations yet'}
              />
            ),
          }}
        />
      </Card>

      <Modal
        title={editingConfig ? (t.customer360?.editConfig || 'Edit Configuration') : (t.customer360?.createConfig || 'Create Configuration')}
        open={modalVisible}
        onOk={handleSubmit}
        onCancel={() => setModalVisible(false)}
        width={700}
        okText={t.common?.save || 'Save'}
        cancelText={t.common?.cancel || 'Cancel'}
      >
        <Form form={form} layout="vertical">
          {/* Basic Info */}
          <Form.Item
            name="name"
            label={t.customer360?.configName || 'Configuration Name'}
            rules={[{ required: true, message: 'Name is required' }]}
          >
            <Input placeholder={t.customer360?.configNamePlaceholder || 'e.g., Gaming Customer View'} />
          </Form.Item>

          <Form.Item
            name="description"
            label={t.customer360?.configDescription || 'Description'}
          >
            <TextArea
              placeholder={t.customer360?.configDescriptionPlaceholder || 'Optional description...'}
              rows={2}
            />
          </Form.Item>

          <Divider>{t.customer360?.dataSources || 'Data Sources'}</Divider>

          {/* Chat Source (Required) */}
          <Card size="small" title={t.customer360?.chatSource || 'Chat Source (Google Sheets)'} style={{ marginBottom: 16 }}>
            <Form.Item
              name="chatConnectionId"
              label={t.database?.connectionName || 'Connection'}
              rules={[{ required: true, message: t.customer360?.chatSourceRequired || 'Chat source is required' }]}
            >
              <Select placeholder="Select Google Sheets connection">
                {googleSheetsConnections.map(conn => (
                  <Select.Option key={conn.id} value={conn.id}>
                    {conn.name}
                  </Select.Option>
                ))}
              </Select>
            </Form.Item>

            <Form.Item
              name="chatCustomerIdField"
              label={t.customer360?.customerIdField || 'Customer ID Field'}
            >
              <Input placeholder={t.customer360?.customerIdFieldPlaceholder || 'e.g., 平台 UserID / ChatID'} />
            </Form.Item>
          </Card>

          {/* Customer Info Source (Optional) */}
          <Collapse ghost style={{ marginBottom: 16 }}>
            <Panel
              header={
                <Space>
                  <Form.Item name="customerEnabled" valuePropName="checked" noStyle>
                    <Switch size="small" />
                  </Form.Item>
                  <span>{t.customer360?.customerInfoSource || 'Customer Info Source'}</span>
                </Space>
              }
              key="customer"
            >
              <Form.Item name="customerConnectionId" label={t.database?.connectionName || 'Connection'}>
                <Select placeholder="Select database connection" allowClear>
                  {databaseConnections.map(conn => (
                    <Select.Option key={conn.id} value={conn.id}>
                      {conn.name} ({conn.type})
                    </Select.Option>
                  ))}
                </Select>
              </Form.Item>

              <Space style={{ width: '100%' }}>
                <Form.Item name="customerTable" label={t.customer360?.customerInfoTable || 'Table'} style={{ flex: 1 }}>
                  <Input placeholder="e.g., customers" />
                </Form.Item>
                <Form.Item name="customerIdColumn" label={t.customer360?.customerInfoIdColumn || 'ID Column'} style={{ flex: 1 }}>
                  <Input placeholder="e.g., customer_id" />
                </Form.Item>
              </Space>

              <Form.Item label={t.customer360?.fieldMappings || 'Field Mappings'}>
                {renderFieldMappingList('customerFields')}
              </Form.Item>
            </Panel>

            {/* Orders Source (Optional) */}
            <Panel
              header={
                <Space>
                  <Form.Item name="ordersEnabled" valuePropName="checked" noStyle>
                    <Switch size="small" />
                  </Form.Item>
                  <span>{t.customer360?.ordersSource || 'Orders Source'}</span>
                </Space>
              }
              key="orders"
            >
              <Form.Item name="ordersConnectionId" label={t.database?.connectionName || 'Connection'}>
                <Select placeholder="Select database connection" allowClear>
                  {databaseConnections.map(conn => (
                    <Select.Option key={conn.id} value={conn.id}>
                      {conn.name} ({conn.type})
                    </Select.Option>
                  ))}
                </Select>
              </Form.Item>

              <Space style={{ width: '100%' }}>
                <Form.Item name="ordersTable" label={t.customer360?.ordersTable || 'Table'} style={{ flex: 1 }}>
                  <Input placeholder="e.g., orders" />
                </Form.Item>
                <Form.Item name="ordersCustomerIdColumn" label={t.customer360?.ordersIdColumn || 'ID Column'} style={{ flex: 1 }}>
                  <Input placeholder="e.g., customer_id" />
                </Form.Item>
              </Space>

              <Form.Item label={t.customer360?.fieldMappings || 'Field Mappings'}>
                {renderFieldMappingList('ordersFields')}
              </Form.Item>
            </Panel>
          </Collapse>

          <Divider>{t.customer360?.aiSettings || 'AI Settings'}</Divider>

          <Form.Item name="useDefaultLlm" valuePropName="checked">
            <Switch checkedChildren={t.customer360?.useDefaultLlm || 'Use Default LLM'} unCheckedChildren="Custom LLM" />
          </Form.Item>

          <Form.Item
            noStyle
            shouldUpdate={(prevValues, currentValues) => prevValues.useDefaultLlm !== currentValues.useDefaultLlm}
          >
            {({ getFieldValue }) =>
              !getFieldValue('useDefaultLlm') && (
                <Form.Item name="llmConfigId" label={t.customer360?.selectLlm || 'Select LLM'}>
                  <Select placeholder="Select LLM configuration" allowClear>
                    {llmConfigs.map(llm => (
                      <Select.Option key={llm.id} value={llm.id}>
                        {llm.name} ({llm.provider})
                      </Select.Option>
                    ))}
                  </Select>
                </Form.Item>
              )
            }
          </Form.Item>

          <Form.Item name="useKnowledgeRca" valuePropName="checked">
            <Switch />
            <Text type="secondary" style={{ marginLeft: 8 }}>
              {t.customer360?.useKnowledgeRca || 'Use Knowledge Base for RCA'}
            </Text>
          </Form.Item>

          <Divider />

          <Form.Item name="isDefault" valuePropName="checked">
            <Switch />
            <Text type="secondary" style={{ marginLeft: 8 }}>
              {t.customer360?.setAsDefault || 'Set as Default'}
            </Text>
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}
