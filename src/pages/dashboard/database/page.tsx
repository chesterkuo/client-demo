import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Card,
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
} from 'antd';
import type { TableProps } from 'antd';
import {
  PlusOutlined,
  EditOutlined,
  DeleteOutlined,
  CheckCircleOutlined,
  DatabaseOutlined,
  ApiOutlined,
  ReloadOutlined,
  StarOutlined,
  StopOutlined,
} from '@ant-design/icons';
import { useApp } from '@/contexts/AppContext';
import { isPlatformOperator } from '@/lib/auth/role-helpers';
import NoPermission from '../components/NoPermission';

const { Title, Text } = Typography;

type DatabaseType = 'mssql' | 'mysql' | 'mariadb' | 'postgresql' | 'oracle' | 'snowflake' | 'db2' | 'google-sheets' | 'salesforce' | 'hubspot';

interface DatabaseConnection {
  id: string;
  name: string;
  type: string;
  host: string;
  port: number;
  database: string;
  username: string;
  password?: string;
  isDefault: boolean;
  isActive: boolean;
  // Oracle-specific
  serviceName?: string;
  sid?: string;
  // Snowflake-specific
  account?: string;
  warehouse?: string;
  schema?: string;
  role?: string;
  // Azure SQL / Security options
  encrypt?: boolean;
  trustServerCertificate?: boolean;
  // Google Sheets specific
  googleServiceAccountJson?: string;
  googleSpreadsheetId?: string;
  googleWorksheetName?: string;
  googleHeaderRow?: number;
  // Salesforce specific
  salesforceInstanceUrl?: string;
  salesforceClientId?: string;
  salesforceClientSecret?: string;
  salesforceSecurityToken?: string;
  // HubSpot specific
  hubspotAccessToken?: string;
  // Actionable AI - Write permissions
  allowWrite?: boolean;
  writeWhitelist?: string;
  maxAffectedRows?: number;
  createdAt: string;
  updatedAt: string;
}

interface FormValues {
  name: string;
  type: DatabaseType;
  host: string;
  port: number;
  database: string;
  username: string;
  password: string;
  isDefault: boolean;
  // Oracle-specific
  serviceName?: string;
  sid?: string;
  // Snowflake-specific
  account?: string;
  warehouse?: string;
  schema?: string;
  role?: string;
  // Azure SQL / Security options
  encrypt?: boolean;
  trustServerCertificate?: boolean;
  // Google Sheets specific
  googleServiceAccountJson?: string;
  googleSpreadsheetId?: string;
  googleWorksheetName?: string;
  googleHeaderRow?: number;
  // Salesforce specific
  salesforceInstanceUrl?: string;
  salesforceClientId?: string;
  salesforceClientSecret?: string;
  salesforceSecurityToken?: string;
  // HubSpot specific
  hubspotAccessToken?: string;
  // Actionable AI - Write permissions
  allowWrite?: boolean;
  writeWhitelist?: string;
  maxAffectedRows?: number;
}

const defaultPorts: Record<string, number> = {
  mssql: 1433,
  mysql: 3306,
  mariadb: 3306,
  postgresql: 5432,
  oracle: 1521,
  snowflake: 443,
  db2: 50000,
  'google-sheets': 443,
  salesforce: 443,
  hubspot: 443,
};

const typeColorMap: Record<string, string> = {
  mssql: 'blue',
  mysql: 'orange',
  mariadb: 'green',
  postgresql: 'geekblue',
  oracle: 'red',
  snowflake: 'cyan',
  db2: 'purple',
  'google-sheets': 'lime',
  salesforce: 'volcano',
  hubspot: 'magenta',
};

const typeDisplayMap: Record<string, string> = {
  mssql: 'MSSQL',
  mysql: 'MySQL',
  mariadb: 'MariaDB',
  postgresql: 'PostgreSQL',
  oracle: 'Oracle',
  snowflake: 'Snowflake',
  db2: 'IBM DB2',
  'google-sheets': 'Google Sheets',
  salesforce: 'Salesforce',
  hubspot: 'HubSpot',
};

export default function DatabaseConnectionsPage() {
  const navigate = useNavigate();
  const { isDark, t, tenantRole } = useApp();
  const [connections, setConnections] = useState<DatabaseConnection[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [noPermission, setNoPermission] = useState(false);
  const [modalVisible, setModalVisible] = useState(false);
  const [editingConnection, setEditingConnection] = useState<DatabaseConnection | null>(null);
  const [form] = Form.useForm();
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [testSuccess, setTestSuccess] = useState(false);
  const [selectedType, setSelectedType] = useState<DatabaseType>('mysql');
  const [serviceAccountEmail, setServiceAccountEmail] = useState<string>('');

  useEffect(() => {
    const token = localStorage.getItem('token');
    const userData = localStorage.getItem('user');

    if (!token || !userData) {
      navigate('/login');
      return;
    }

    // DatabaseConnections are tenant-scoped post the DatabaseConnection
    // multi-tenant migration (2026-05-10). Allow platform admins on apex AND
    // tenant_admins on their subdomain — both can manage connections in
    // their own scope. The route layer enforces the same rule via
    // requireTenantAdminOrPlatform.
    const user = JSON.parse(userData);
    const canManage = isPlatformOperator(user) || tenantRole === 'tenant_admin';

    if (!canManage) {
      setNoPermission(true);
      setLoading(false);
      return;
    }

    fetchConnections();
  }, [navigate, tenantRole]);

  const fetchConnections = async () => {
    try {
      setLoading(true);
      const token = localStorage.getItem('token');

      const response = await fetch('/api/database-connections', {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      const data = await response.json();

      if (data.success) {
        setConnections(data.data);
        setError('');
      } else {
        setError(data.error?.message || t.messages.loadFailed);
      }
    } catch {
      setError(t.messages.networkError);
    } finally {
      setLoading(false);
    }
  };

  const handleAdd = () => {
    setEditingConnection(null);
    setTestSuccess(false);
    setSelectedType('mysql');
    form.resetFields();
    form.setFieldsValue({ type: 'mysql', port: 3306, encrypt: true, trustServerCertificate: false });
    setModalVisible(true);
  };

  const handleEdit = async (connection: DatabaseConnection) => {
    setEditingConnection(connection);
    setTestSuccess(false);

    // Fetch full connection details including password
    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`/api/database-connections/${connection.id}`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });
      const data = await response.json();

      if (data.success) {
        setSelectedType(data.data.type as DatabaseType);
        form.setFieldsValue({
          name: data.data.name,
          type: data.data.type,
          host: data.data.host,
          port: data.data.port,
          database: data.data.database,
          username: data.data.username,
          password: data.data.password,
          isDefault: data.data.isDefault,
          // Oracle-specific
          serviceName: data.data.serviceName,
          sid: data.data.sid,
          // Snowflake-specific
          account: data.data.account,
          warehouse: data.data.warehouse,
          schema: data.data.schema,
          role: data.data.role,
          // Azure SQL / Security options
          encrypt: data.data.encrypt ?? true,
          trustServerCertificate: data.data.trustServerCertificate ?? false,
          // Salesforce specific
          salesforceInstanceUrl: data.data.salesforceInstanceUrl,
          salesforceClientId: data.data.salesforceClientId,
          salesforceClientSecret: data.data.salesforceClientSecret,
          salesforceSecurityToken: data.data.salesforceSecurityToken,
          // HubSpot specific
          hubspotAccessToken: data.data.hubspotAccessToken,
        });
        setModalVisible(true);
      }
    } catch {
      message.error(t.messages.loadFailed);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`/api/database-connections/${id}`, {
        method: 'DELETE',
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      const data = await response.json();

      if (data.success) {
        message.success(t.messages.deleteSuccess);
        fetchConnections();
      } else {
        message.error(data.error?.message || t.messages.deleteFailed);
      }
    } catch {
      message.error(t.messages.networkError);
    }
  };

  const handleSetDefault = async (id: string) => {
    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`/api/database-connections/${id}/set-default`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      const data = await response.json();

      if (data.success) {
        message.success(t.messages.updateSuccess);
        fetchConnections();
      } else {
        message.error(data.error?.message || t.messages.operationFailed);
      }
    } catch {
      message.error(t.messages.networkError);
    }
  };

  const handleTestConnection = async () => {
    try {
      const values = await form.validateFields();
      setTesting(true);
      setTestSuccess(false);

      const token = localStorage.getItem('token');
      const response = await fetch('/api/database-connections/test', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(values),
      });

      const data = await response.json();

      if (data.success) {
        setTestSuccess(true);
        message.success(t.database.testSuccess);
      } else {
        setTestSuccess(false);
        message.error(`${t.database.testFailed}: ${data.error?.message || ''}`);
      }
    } catch {
      setTestSuccess(false);
      message.error(t.database.testFailed);
    } finally {
      setTesting(false);
    }
  };

  const handleSave = async () => {
    if (!testSuccess) {
      message.warning(t.database.connectionRequired);
      return;
    }

    try {
      const values = await form.validateFields();
      setSaving(true);

      const token = localStorage.getItem('token');
      const url = editingConnection
        ? `/api/database-connections/${editingConnection.id}`
        : '/api/database-connections';
      const method = editingConnection ? 'PUT' : 'POST';

      const response = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(values),
      });

      const data = await response.json();

      if (data.success) {
        message.success(t.messages.saveSuccess);
        setModalVisible(false);
        fetchConnections();
      } else {
        message.error(data.error?.message || t.messages.saveFailed);
      }
    } catch {
      message.error(t.messages.saveFailed);
    } finally {
      setSaving(false);
    }
  };

  const handleTypeChange = (type: string) => {
    setSelectedType(type as DatabaseType);
    form.setFieldsValue({ port: defaultPorts[type] || 3306 });
    // Clear type-specific fields when switching types
    if (type !== 'oracle') {
      form.setFieldsValue({ serviceName: undefined, sid: undefined });
    }
    if (type !== 'snowflake') {
      form.setFieldsValue({ account: undefined, warehouse: undefined, schema: undefined, role: undefined });
    }
    if (type !== 'google-sheets') {
      form.setFieldsValue({ googleServiceAccountJson: undefined, googleSpreadsheetId: undefined, googleWorksheetName: undefined, googleHeaderRow: undefined });
      setServiceAccountEmail('');
    }
    if (type !== 'salesforce') {
      form.setFieldsValue({ salesforceInstanceUrl: undefined, salesforceClientId: undefined, salesforceClientSecret: undefined, salesforceSecurityToken: undefined });
    }
    if (type !== 'hubspot') {
      form.setFieldsValue({ hubspotAccessToken: undefined });
    }
    // Set default encryption settings for MSSQL
    if (type === 'mssql') {
      form.setFieldsValue({ encrypt: true, trustServerCertificate: false });
    }
  };

  const columns: TableProps<DatabaseConnection>['columns'] = [
    {
      title: t.database.connectionName,
      dataIndex: 'name',
      key: 'name',
      render: (name: string, record: DatabaseConnection) => (
        <Space>
          <DatabaseOutlined />
          <Text strong>{name}</Text>
          {record.isDefault && (
            <Tag color="blue" icon={<CheckCircleOutlined />}>
              {t.database.isDefault}
            </Tag>
          )}
        </Space>
      ),
    },
    {
      title: t.database.databaseType,
      dataIndex: 'type',
      key: 'type',
      width: 120,
      render: (type: string) => (
        <Tag color={typeColorMap[type] || 'default'}>
          {typeDisplayMap[type] || type.toUpperCase()}
        </Tag>
      ),
    },
    {
      title: t.database.host,
      dataIndex: 'host',
      key: 'host',
      render: (host: string, record: DatabaseConnection) => {
        // Google Sheets uses spreadsheet ID instead of host
        if (record.type === 'google-sheets' && record.googleSpreadsheetId) {
          const shortId = record.googleSpreadsheetId.length > 20
            ? record.googleSpreadsheetId.substring(0, 20) + '...'
            : record.googleSpreadsheetId;
          return <Text code title={record.googleSpreadsheetId}>{shortId}</Text>;
        }
        // Snowflake uses account instead of host
        if (record.type === 'snowflake' && record.account) {
          return <Text code>{record.account}</Text>;
        }
        // Salesforce shows instance URL
        if (record.type === 'salesforce' && record.salesforceInstanceUrl) {
          return <Text code>{record.salesforceInstanceUrl}</Text>;
        }
        // HubSpot uses API endpoint
        if (record.type === 'hubspot') {
          return <Text code>api.hubapi.com</Text>;
        }
        return <Text code>{host}:{record.port}</Text>;
      },
    },
    {
      title: t.database.databaseName,
      dataIndex: 'database',
      key: 'database',
      render: (database: string, record: DatabaseConnection) => {
        // Google Sheets shows worksheet name
        if (record.type === 'google-sheets') {
          return <Text code>{record.googleWorksheetName || 'All Worksheets'}</Text>;
        }
        // Salesforce/HubSpot don't use traditional database name
        if (record.type === 'salesforce') {
          return <Text code>CRM Objects</Text>;
        }
        if (record.type === 'hubspot') {
          return <Text code>CRM Objects</Text>;
        }
        return <Text code>{database}</Text>;
      },
    },
    {
      title: t.database.username,
      dataIndex: 'username',
      key: 'username',
      render: (username: string, record: DatabaseConnection) => {
        // Google Sheets and HubSpot don't have username
        if (record.type === 'google-sheets' || record.type === 'hubspot') {
          return <Text type="secondary">-</Text>;
        }
        return username;
      },
    },
    {
      title: t.common.status,
      dataIndex: 'isActive',
      key: 'isActive',
      width: 100,
      render: (isActive: boolean) => (
        <Tag color={isActive ? 'success' : 'default'}>
          {isActive ? t.common.active : t.common.disabled}
        </Tag>
      ),
    },
    {
      title: t.common.actions,
      key: 'actions',
      width: 120,
      align: 'center' as const,
      render: (_, record) => (
        <div className="table-actions">
          {!record.isDefault && (
            <button
              className="table-action-btn success"
              title={t.database.setDefault}
              onClick={() => handleSetDefault(record.id)}
            >
              <StarOutlined />
            </button>
          )}
          <button
            className="table-action-btn"
            title={t.common.edit}
            onClick={() => handleEdit(record)}
          >
            <EditOutlined />
          </button>
          <Popconfirm
            title={t.database.deleteConfirm}
            onConfirm={() => handleDelete(record.id)}
            okText={t.common.confirm}
            cancelText={t.common.cancel}
          >
            <button className="table-action-btn danger" title={t.common.delete}>
              <DeleteOutlined />
            </button>
          </Popconfirm>
        </div>
      ),
    },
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
    return <NoPermission />;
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

  // Calculate stats
  const activeConnections = connections.filter(c => c.isActive).length;
  const defaultConnection = connections.find(c => c.isDefault);
  // Count by type groups
  const sqlServerCount = connections.filter(c => c.type === 'mssql').length;
  const mysqlCount = connections.filter(c => c.type === 'mysql' || c.type === 'mariadb').length;
  const postgresCount = connections.filter(c => c.type === 'postgresql').length;
  const enterpriseCount = connections.filter(c => c.type === 'oracle' || c.type === 'snowflake' || c.type === 'db2').length;

  return (
    <div>
      {/* Page Header */}
      <div className="page-title-section" style={{ marginBottom: 24 }}>
        <Title level={2} style={{ margin: 0 }}>
          <DatabaseOutlined style={{ marginRight: 8 }} />
          {t.database.title}
        </Title>
        <Text type="secondary">
          {t.database.subtitle}
        </Text>
      </div>

      {/* B2B Table Container */}
      <div className="b2b-table-container">
        {/* Stats Bar */}
        <div className="b2b-table-stats">
          <div className="b2b-table-stat-item">
            <div className="b2b-table-stat-icon blue">
              <DatabaseOutlined />
            </div>
            <div className="b2b-table-stat-content">
              <div className="b2b-table-stat-value">{connections.length}</div>
              <div className="b2b-table-stat-label">{t.database.totalConnections}</div>
            </div>
          </div>
          <div className="b2b-table-stat-item">
            <div className="b2b-table-stat-icon green">
              <CheckCircleOutlined />
            </div>
            <div className="b2b-table-stat-content">
              <div className="b2b-table-stat-value">{activeConnections}</div>
              <div className="b2b-table-stat-label">{t.common.active}</div>
            </div>
          </div>
          <div className="b2b-table-stat-item">
            <div className="b2b-table-stat-icon orange">
              <StarOutlined />
            </div>
            <div className="b2b-table-stat-content">
              <div className="b2b-table-stat-value">{defaultConnection ? 1 : 0}</div>
              <div className="b2b-table-stat-label">{t.database.isDefault}</div>
            </div>
          </div>
          <div className="b2b-table-stat-item">
            <div className="b2b-table-stat-icon blue">
              <ApiOutlined />
            </div>
            <div className="b2b-table-stat-content">
              <div className="b2b-table-stat-value">{sqlServerCount + mysqlCount + postgresCount + enterpriseCount}</div>
              <div className="b2b-table-stat-label">{t.database.databaseTypes}</div>
            </div>
          </div>
        </div>

        {/* Toolbar */}
        <div className="b2b-table-toolbar">
          <div className="b2b-table-toolbar-left">
            <Button
              icon={<ReloadOutlined />}
              onClick={fetchConnections}
              loading={loading}
            >
              {t.common.refresh}
            </Button>
          </div>
          <div className="b2b-table-toolbar-right">
            <Button type="primary" icon={<PlusOutlined />} onClick={handleAdd}>
              {t.database.addConnection}
            </Button>
          </div>
        </div>

        {/* Table */}
        {connections.length === 0 ? (
          <Empty
            image={Empty.PRESENTED_IMAGE_SIMPLE}
            style={{ padding: '60px 0' }}
            description={t.database.noConnections}
          />
        ) : (
          <Table<DatabaseConnection>
            className="b2b-table"
            columns={columns}
            dataSource={connections}
            rowKey="id"
            pagination={false}
          />
        )}

        {/* Footer */}
        {connections.length > 0 && (
          <div className="b2b-table-footer">
            <div className="b2b-table-footer-info">
              {t.database.connectionsConfigured.replace('{count}', String(connections.length))}
            </div>
          </div>
        )}
      </div>

      <Modal
        title={
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <div style={{
              width: 40,
              height: 40,
              borderRadius: 10,
              background: 'linear-gradient(135deg, #1890ff, #69c0ff)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}>
              <DatabaseOutlined style={{ color: '#fff', fontSize: 18 }} />
            </div>
            <div>
              <div style={{ fontSize: 16, fontWeight: 600 }}>
                {editingConnection ? t.database.editConnection : t.database.addConnection}
              </div>
              <Text type="secondary" style={{ fontSize: 12 }}>
                {t.database.configureConnection}
              </Text>
            </div>
          </div>
        }
        open={modalVisible}
        onCancel={() => setModalVisible(false)}
        footer={[
          <Button key="cancel" onClick={() => setModalVisible(false)}>
            {t.common.cancel}
          </Button>,
          <Button
            key="test"
            icon={<ApiOutlined />}
            loading={testing}
            onClick={handleTestConnection}
          >
            {t.database.testConnection}
          </Button>,
          <Button
            key="save"
            type="primary"
            loading={saving}
            disabled={!testSuccess}
            onClick={handleSave}
          >
            {t.common.save}
          </Button>,
        ]}
        width={600}
        className="b2b-modal"
      >
        <Form
          form={form}
          layout="vertical"
          initialValues={{ type: 'mysql', port: 3306, encrypt: true, trustServerCertificate: false }}
        >
          <Form.Item
            label={t.database.connectionName}
            name="name"
            rules={[{ required: true, message: t.validation.required }]}
          >
            <Input />
          </Form.Item>

          <Form.Item
            label={t.database.databaseType}
            name="type"
            rules={[{ required: true }]}
          >
            <Select onChange={handleTypeChange}>
              <Select.Option value="mssql">Microsoft SQL Server</Select.Option>
              <Select.Option value="mysql">MySQL</Select.Option>
              <Select.Option value="mariadb">MariaDB</Select.Option>
              <Select.Option value="postgresql">PostgreSQL</Select.Option>
              <Select.Option value="oracle">Oracle Database</Select.Option>
              <Select.Option value="snowflake">Snowflake</Select.Option>
              <Select.Option value="db2">IBM DB2</Select.Option>
              <Select.Option value="google-sheets">Google Sheets</Select.Option>
              <Select.Option value="salesforce">Salesforce</Select.Option>
              <Select.Option value="hubspot">HubSpot</Select.Option>
            </Select>
          </Form.Item>

          {/* Host and Port - Not required for Snowflake, Google Sheets, Salesforce, or HubSpot */}
          {selectedType !== 'snowflake' && selectedType !== 'google-sheets' && selectedType !== 'salesforce' && selectedType !== 'hubspot' && (
            <Space style={{ width: '100%' }} size="middle">
              <Form.Item
                label={t.database.host}
                name="host"
                rules={[{ required: true, message: t.validation.required }]}
                style={{ flex: 2 }}
              >
                <Input placeholder="192.168.1.100" />
              </Form.Item>

              <Form.Item
                label={t.database.port}
                name="port"
                rules={[{ required: true, message: t.validation.required }]}
                style={{ flex: 1 }}
              >
                <InputNumber style={{ width: '100%' }} min={1} max={65535} />
              </Form.Item>
            </Space>
          )}

          {/* Oracle-specific fields */}
          {selectedType === 'oracle' && (
            <Space style={{ width: '100%' }} size="middle">
              <Form.Item
                label={t.database.serviceName}
                name="serviceName"
                style={{ flex: 1 }}
                tooltip={t.database.oracleServiceNameTooltip}
              >
                <Input placeholder="ORCL" />
              </Form.Item>

              <Form.Item
                label={t.database.sid}
                name="sid"
                style={{ flex: 1 }}
                tooltip={t.database.oracleSidTooltip}
              >
                <Input placeholder="ORCL" />
              </Form.Item>
            </Space>
          )}

          {/* Snowflake-specific fields */}
          {selectedType === 'snowflake' && (
            <>
              <Form.Item
                label={t.database.account}
                name="account"
                rules={[{ required: true, message: t.validation.required }]}
                tooltip={t.database.snowflakeAccountTooltip}
              >
                <Input placeholder={t.database.snowflakeAccountPlaceholder} />
              </Form.Item>

              <Form.Item
                label={t.database.warehouse}
                name="warehouse"
                rules={[{ required: true, message: t.validation.required }]}
                tooltip={t.database.snowflakeWarehouseTooltip}
              >
                <Input placeholder={t.database.snowflakeWarehousePlaceholder} />
              </Form.Item>

              <Space style={{ width: '100%' }} size="middle">
                <Form.Item
                  label={t.database.schema}
                  name="schema"
                  style={{ flex: 1 }}
                  tooltip={t.database.snowflakeSchemaTooltip}
                >
                  <Input placeholder={t.database.snowflakeSchemaPlaceholder} />
                </Form.Item>

                <Form.Item
                  label={t.database.role}
                  name="role"
                  style={{ flex: 1 }}
                  tooltip={t.database.snowflakeRoleTooltip}
                >
                  <Input placeholder={t.database.snowflakeRolePlaceholder} />
                </Form.Item>
              </Space>
            </>
          )}

          {/* Google Sheets specific fields */}
          {selectedType === 'google-sheets' && (
            <>
              <Form.Item
                label={t.database.serviceAccountJson}
                name="googleServiceAccountJson"
                rules={[{ required: true, message: t.database.serviceAccountJsonRequired }]}
                tooltip={t.database.serviceAccountJsonTooltip}
              >
                <Input.TextArea
                  rows={6}
                  placeholder='{"type": "service_account", "project_id": "...", ...}'
                  onChange={(e) => {
                    try {
                      const parsed = JSON.parse(e.target.value);
                      setServiceAccountEmail(parsed.client_email || '');
                    } catch {
                      setServiceAccountEmail('');
                    }
                  }}
                />
              </Form.Item>

              {serviceAccountEmail && (
                <Alert
                  type="info"
                  message={t.database.shareWithServiceAccount}
                  description={serviceAccountEmail}
                  showIcon
                  style={{ marginBottom: 16 }}
                />
              )}

              <Form.Item
                label={t.database.spreadsheetId}
                name="googleSpreadsheetId"
                rules={[{ required: true, message: t.database.spreadsheetIdRequired }]}
                tooltip={t.database.spreadsheetIdTooltip}
              >
                <Input placeholder="1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs74OgvE2upms" />
              </Form.Item>

              <Form.Item
                label={t.database.worksheetName}
                name="googleWorksheetName"
                tooltip={t.database.worksheetNameTooltip}
              >
                <Input placeholder="Sheet1" />
              </Form.Item>

              <Form.Item
                label={t.database.headerRow}
                name="googleHeaderRow"
                initialValue={1}
                tooltip={t.database.headerRowTooltip}
              >
                <InputNumber min={1} max={100} />
              </Form.Item>
            </>
          )}

          {/* Salesforce specific fields */}
          {selectedType === 'salesforce' && (
            <>
              <Form.Item
                label={t.database.salesforceInstanceUrl}
                name="salesforceInstanceUrl"
                initialValue="https://login.salesforce.com"
                tooltip={t.database.salesforceInstanceUrlTooltip}
              >
                <Input placeholder="https://login.salesforce.com" />
              </Form.Item>

              <Form.Item
                label={t.database.salesforceClientId}
                name="salesforceClientId"
                rules={[{ required: true, message: t.validation.required }]}
              >
                <Input placeholder="Connected App Consumer Key" />
              </Form.Item>

              <Form.Item
                label={t.database.salesforceClientSecret}
                name="salesforceClientSecret"
                rules={[{ required: true, message: t.validation.required }]}
              >
                <Input.Password placeholder="Connected App Consumer Secret" />
              </Form.Item>

              <Form.Item
                label={t.database.salesforceSecurityToken}
                name="salesforceSecurityToken"
                tooltip={t.database.salesforceSecurityTokenTooltip}
              >
                <Input.Password placeholder="Optional security token" />
              </Form.Item>

              <Form.Item
                label={t.database.username}
                name="username"
                rules={[{ required: true, message: t.validation.required }]}
              >
                <Input placeholder="your@email.com" />
              </Form.Item>

              <Form.Item
                label={t.database.password}
                name="password"
                rules={[{ required: true, message: t.validation.required }]}
              >
                <Input.Password />
              </Form.Item>
            </>
          )}

          {/* HubSpot specific fields */}
          {selectedType === 'hubspot' && (
            <>
              <Form.Item
                label={t.database.hubspotAccessToken}
                name="hubspotAccessToken"
                rules={[{ required: true, message: t.database.hubspotAccessTokenRequired }]}
                tooltip={t.database.hubspotAccessTokenTooltip}
              >
                <Input.Password placeholder="pat-na1-..." />
              </Form.Item>

              <Alert
                type="info"
                message={t.database.hubspotQueryInfo}
                showIcon
                style={{ marginBottom: 16 }}
              />
            </>
          )}

          {/* Traditional database fields - Not for Google Sheets, Salesforce, or HubSpot */}
          {selectedType !== 'google-sheets' && selectedType !== 'salesforce' && selectedType !== 'hubspot' && (
            <>
              <Form.Item
                label={t.database.databaseName}
                name="database"
                rules={[{ required: true, message: t.validation.required }]}
              >
                <Input />
              </Form.Item>

              <Form.Item
                label={t.database.username}
                name="username"
                rules={[{ required: true, message: t.validation.required }]}
              >
                <Input />
              </Form.Item>

              <Form.Item
                label={t.database.password}
                name="password"
                rules={[{ required: true, message: t.validation.required }]}
              >
                <Input.Password />
              </Form.Item>
            </>
          )}

          {/* Azure SQL / Security options - shown for MSSQL */}
          {selectedType === 'mssql' && (
            <div className="form-section-box">
              <div className="form-section-title">
                {t.database.securityOptions}
              </div>
              <Space direction="vertical" style={{ width: '100%' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span>
                    {t.database.encrypt}
                    <Text type="secondary" style={{ marginLeft: 8, fontSize: 12 }}>
                      ({t.database.encryptHint})
                    </Text>
                  </span>
                  <Form.Item name="encrypt" valuePropName="checked" noStyle>
                    <Switch />
                  </Form.Item>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span>
                    {t.database.trustServerCertificate}
                    <Text type="secondary" style={{ marginLeft: 8, fontSize: 12 }}>
                      ({t.database.trustServerCertificateHint})
                    </Text>
                  </span>
                  <Form.Item name="trustServerCertificate" valuePropName="checked" noStyle>
                    <Switch />
                  </Form.Item>
                </div>
              </Space>
            </div>
          )}

          {/* Actionable AI - Write Permission Settings */}
          {selectedType !== 'google-sheets' && selectedType !== 'hubspot' && (
            <div className="form-section-box">
              <div className="form-section-title">
                {t?.actionable?.writePermissions || 'Write Permissions (Actionable AI)'}
              </div>
              <Space direction="vertical" style={{ width: '100%' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span>
                    {t?.actionable?.allowWrite || 'Allow Write Operations'}
                    <Typography.Text type="secondary" style={{ marginLeft: 8, fontSize: 12 }}>
                      ({t?.actionable?.allowWriteHint || 'Enable INSERT/UPDATE/DELETE from AI chat'})
                    </Typography.Text>
                  </span>
                  <Form.Item name="allowWrite" valuePropName="checked" noStyle>
                    <Switch />
                  </Form.Item>
                </div>
                <Form.Item
                  label={t?.actionable?.writeWhitelist || 'Table Whitelist'}
                  name="writeWhitelist"
                  extra={t?.actionable?.writeWhitelistHint || 'Comma-separated list of table names allowed for writes. Leave empty to allow all.'}
                >
                  <Input placeholder="orders, products, inventory" />
                </Form.Item>
                <Form.Item
                  label={t?.actionable?.maxAffectedRows || 'Max Affected Rows'}
                  name="maxAffectedRows"
                  extra={t?.actionable?.maxAffectedRowsHint || 'Maximum number of rows that can be affected per action'}
                >
                  <InputNumber min={1} max={10000} style={{ width: '100%' }} />
                </Form.Item>
              </Space>
            </div>
          )}

          {testSuccess && (
            <Alert
              message={t.database.testSuccess}
              type="success"
              showIcon
              style={{ marginBottom: 16 }}
            />
          )}
        </Form>
      </Modal>
    </div>
  );
}
