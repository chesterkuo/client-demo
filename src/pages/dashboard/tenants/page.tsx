/**
 * Platform-admin Tenants list page (PR7 Task 7.6).
 *
 * Lists all tenants from `GET /api/v1/admin/tenants` with row-level
 * edit/disable actions. Platform-admin-only — non-platform JWTs are rejected
 * by the server with 403, which the page surfaces as a "no permission" state.
 */

import { useEffect, useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import {
  Table,
  Button,
  Tag,
  Space,
  Typography,
  Spin,
  Alert,
  App,
  Tooltip,
} from 'antd';
import type { TableProps } from 'antd';
import {
  PlusOutlined,
  EditOutlined,
  StopOutlined,
  TeamOutlined,
  CheckCircleOutlined,
  CloseCircleOutlined,
  QuestionCircleOutlined,
} from '@ant-design/icons';
import { useApp } from '@/contexts/AppContext';
import { adminTenantsApi } from '@/lib/api';
import { formatDate } from '@/lib/i18n/utils';

const { Title, Text } = Typography;

interface AdminTenantRow {
  id: string;
  name: string;
  subdomain: string;
  description: string | null;
  isActive: boolean;
  memberCount: number;
  createdAt: string;
  updatedAt: string;
}

export default function TenantsListPage() {
  const navigate = useNavigate();
  const { locale, isDark, t } = useApp();
  const { modal, message } = App.useApp();
  const tt = t.tenants;

  const [rows, setRows] = useState<AdminTenantRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [noPermission, setNoPermission] = useState(false);

  useEffect(() => {
    fetchTenants();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const fetchTenants = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await adminTenantsApi.list();
      const data = res.data?.data ?? res.data ?? {};
      setRows(Array.isArray(data.tenants) ? data.tenants : []);
      setNoPermission(false);
    } catch (err: unknown) {
      const status = (err as { response?: { status?: number } })?.response?.status;
      if (status === 403 || status === 401) {
        setNoPermission(true);
      } else {
        const msg =
          (err as { response?: { data?: { error?: string } } })?.response?.data?.error ||
          (err as Error)?.message ||
          t.common.error;
        setError(msg);
      }
    } finally {
      setLoading(false);
    }
  };

  const handleDisable = async (row: AdminTenantRow) => {
    modal.confirm({
      title: tt?.disableTenantTitle || 'Disable Tenant',
      content: tt?.disableTenantConfirm || 'Disable this tenant?',
      okText: tt?.actions.disable || 'Disable',
      okType: 'danger',
      cancelText: t.common.cancel,
      onOk: async () => {
        try {
          await adminTenantsApi.delete(row.id);
          message.success(tt?.deleteSuccess || 'Disabled');
          fetchTenants();
        } catch (err: unknown) {
          const msg =
            (err as { response?: { data?: { error?: string } } })?.response?.data
              ?.error ||
            (err as Error)?.message ||
            tt?.deleteFailed ||
            'Disable failed';
          message.error(msg);
        }
      },
    });
  };

  if (loading && rows.length === 0) {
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
      <div style={{ padding: '60px 20px', textAlign: 'center' }}>
        <div
          style={{
            fontSize: 64,
            color: isDark ? 'rgba(255,255,255,0.15)' : 'rgba(0,0,0,0.15)',
            marginBottom: 24,
          }}
        >
          <StopOutlined />
        </div>
        <Title level={4} style={{ marginBottom: 8 }}>
          {tt?.noPermission || 'No Permission'}
        </Title>
        <Text type="secondary" style={{ display: 'block', marginBottom: 24 }}>
          {tt?.noPermissionDesc || 'This page is only available to platform administrators'}
        </Text>
      </div>
    );
  }

  if (error && rows.length === 0) {
    return (
      <Alert message={t.common.error} description={error} type="error" showIcon />
    );
  }

  // Inactive rows render in a dimmer/italic style.
  const dimStyle = (row: AdminTenantRow): React.CSSProperties =>
    row.isActive
      ? {}
      : {
          opacity: 0.55,
          fontStyle: 'italic',
        };

  const columns: TableProps<AdminTenantRow>['columns'] = [
    {
      title: tt?.fields.subdomain || 'Subdomain',
      dataIndex: 'subdomain',
      key: 'subdomain',
      render: (subdomain: string, row) => (
        <Link to={`/dashboard/tenants/${row.id}`} style={dimStyle(row)}>
          <strong>{subdomain}</strong>
        </Link>
      ),
    },
    {
      title: tt?.fields.name || 'Name',
      dataIndex: 'name',
      key: 'name',
      render: (name: string, row) => <span style={dimStyle(row)}>{name}</span>,
    },
    {
      title: tt?.fields.isActive || 'Active',
      dataIndex: 'isActive',
      key: 'isActive',
      align: 'center',
      width: 110,
      render: (isActive: boolean) =>
        isActive ? (
          <Tag color="green" icon={<CheckCircleOutlined />}>
            {t.common.active}
          </Tag>
        ) : (
          <Tag color="red" icon={<CloseCircleOutlined />}>
            {tt?.inactive || t.common.disabled}
          </Tag>
        ),
    },
    {
      title: tt?.fields.memberCount || 'Members',
      dataIndex: 'memberCount',
      key: 'memberCount',
      align: 'right',
      width: 120,
      render: (n: number, row) => <span style={dimStyle(row)}>{n}</span>,
    },
    {
      title: tt?.fields.createdAt || 'Created At',
      dataIndex: 'createdAt',
      key: 'createdAt',
      width: 180,
      render: (createdAt: string, row) => (
        <Text type="secondary" style={dimStyle(row)}>
          {formatDate(createdAt, locale, {
            year: 'numeric',
            month: 'short',
            day: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
          })}
        </Text>
      ),
    },
    {
      title: t.common.actions,
      key: 'actions',
      width: 140,
      align: 'center',
      render: (_: unknown, row) => (
        <Space size={4}>
          <Tooltip title={tt?.actions.edit || t.common.edit}>
            <Button
              type="text"
              size="small"
              icon={<EditOutlined />}
              onClick={() => navigate(`/dashboard/tenants/${row.id}`)}
            />
          </Tooltip>
          <Tooltip title={tt?.actions.disable || t.common.disable}>
            <Button
              type="text"
              size="small"
              danger
              icon={<StopOutlined />}
              onClick={() => handleDisable(row)}
              disabled={!row.isActive}
            />
          </Tooltip>
        </Space>
      ),
    },
  ];

  const activeCount = rows.filter((r) => r.isActive).length;
  const inactiveCount = rows.filter((r) => !r.isActive).length;

  return (
    <Space direction="vertical" size="large" style={{ width: '100%' }}>
      <div className="page-title-section">
        <Title level={2} style={{ margin: 0 }}>
          {tt?.title || 'Tenants'}
          <Tooltip title={tt?.list || 'Tenant List'}>
            <QuestionCircleOutlined
              style={{ marginLeft: 8, fontSize: 16, color: '#999', cursor: 'help' }}
            />
          </Tooltip>
        </Title>
        <Text type="secondary">{tt?.list || 'Tenant List'}</Text>
      </div>

      <div className="b2b-table-container">
        <div className="b2b-table-stats">
          <div className="b2b-table-stat-item">
            <div className="b2b-table-stat-icon blue">
              <TeamOutlined />
            </div>
            <div className="b2b-table-stat-content">
              <div className="b2b-table-stat-value">{rows.length}</div>
              <div className="b2b-table-stat-label">{tt?.title || 'Tenants'}</div>
            </div>
          </div>
          <div className="b2b-table-stat-item">
            <div className="b2b-table-stat-icon green">
              <CheckCircleOutlined />
            </div>
            <div className="b2b-table-stat-content">
              <div className="b2b-table-stat-value">{activeCount}</div>
              <div className="b2b-table-stat-label">{t.common.active}</div>
            </div>
          </div>
          <div className="b2b-table-stat-item">
            <div className="b2b-table-stat-icon red">
              <CloseCircleOutlined />
            </div>
            <div className="b2b-table-stat-content">
              <div className="b2b-table-stat-value">{inactiveCount}</div>
              <div className="b2b-table-stat-label">{tt?.inactive || t.common.disabled}</div>
            </div>
          </div>
        </div>

        <div className="b2b-table-toolbar">
          <div className="b2b-table-toolbar-left" />
          <div className="b2b-table-toolbar-right">
            <Button
              type="primary"
              icon={<PlusOutlined />}
              onClick={() => navigate('/dashboard/tenants/new')}
            >
              {tt?.new || 'New Tenant'}
            </Button>
          </div>
        </div>

        <Table
          className="b2b-table"
          columns={columns}
          dataSource={rows}
          rowKey="id"
          loading={loading}
          pagination={{ pageSize: 20, showSizeChanger: false }}
          locale={{ emptyText: tt?.list || 'No tenants' }}
        />
      </div>
    </Space>
  );
}
