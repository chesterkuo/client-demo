
import { useEffect, useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import {
  Card,
  Table,
  Button,
  Tag,
  Space,
  Typography,
  Spin,
  Alert,
  Input,
  App,
  Tooltip,
} from 'antd';
import type { TableProps } from 'antd';
import {
  PlusOutlined,
  HomeOutlined,
  EditOutlined,
  CheckCircleOutlined,
  CloseCircleOutlined,
  SearchOutlined,
  StopOutlined,
  PlayCircleOutlined,
  TeamOutlined,
  UserOutlined,
  QuestionCircleOutlined,
} from '@ant-design/icons';
import { useApp } from '@/contexts/AppContext';
import { isTenantAdminOrPlatform } from '@/lib/auth/role-helpers';
import { interpolate, formatDate } from '@/lib/i18n/utils';
import NoPermission from '../components/NoPermission';

const { Title, Text } = Typography;
const { Search } = Input;

interface Role {
  id: string;
  name: string;
  displayName: string;
}

interface User {
  id: string;
  email: string;
  name: string | null;
  emailVerified: boolean;
  isDisabled: boolean;
  disabledAt: string | null;
  createdAt: string;
  updatedAt: string;
  lastLoginAt: string | null;
  roles: Role[];
}

export default function UsersPage() {
  const navigate = useNavigate();
  const { locale, isDark, t, tenantRole, isApexHost } = useApp();
  const { modal, message } = App.useApp();
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [noPermission, setNoPermission] = useState(false);
  const [currentUser, setCurrentUser] = useState<any>(null);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const pageSize = 20;

  useEffect(() => {
    // Check authentication and admin permission
    const token = localStorage.getItem('token');
    const userData = localStorage.getItem('user');

    if (!token || !userData) {
      navigate('/login');
      return;
    }

    const user = JSON.parse(userData);
    setCurrentUser(user);

    // Apex-only by design — server rejects non-apex /api/users requests.
    // Tenant member management lives at /dashboard/channelvex/<tenant>
    // → Members tab and goes through POST /api/v1/channelvex/tenants/:id/members
    // which atomically creates the user AND the tenant membership row.
    if (!isApexHost || !isTenantAdminOrPlatform(user, tenantRole, isApexHost)) {
      setNoPermission(true);
      setLoading(false);
      return;
    }

    fetchUsers();
  }, [navigate, page, search, locale, tenantRole, isApexHost]);

  const fetchUsers = async () => {
    try {
      setLoading(true);
      const token = localStorage.getItem('token');
      const params = new URLSearchParams({
        page: page.toString(),
        pageSize: pageSize.toString(),
      });

      if (search) {
        params.append('search', search);
      }

      const response = await fetch(`/api/users?${params}`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || t.messages.loadFailed);
      }

      setUsers(result.data);
      setTotal(result.pagination?.total || 0);
      setError('');
    } catch (err) {
      console.error('Fetch users error:', err);
      setError(err instanceof Error ? err.message : t.messages.loadFailed);
    } finally {
      setLoading(false);
    }
  };

  const handleDisable = async (userId: string) => {
    modal.confirm({
      title: t.common.disable,
      content: t.messages.confirmDisable,
      okText: t.common.disable,
      okType: 'danger',
      cancelText: t.common.cancel,
      onOk: async () => {
        try {
          const token = localStorage.getItem('token');
          const response = await fetch(`/api/users/${userId}`, {
            method: 'DELETE',
            headers: {
              Authorization: `Bearer ${token}`,
            },
          });

          const result = await response.json();

          if (!response.ok) {
            throw new Error(result.error || t.messages.operationFailed);
          }

          message.success(t.messages.disableSuccess);
          fetchUsers();
        } catch (err) {
          console.error('Disable user error:', err);
          message.error(err instanceof Error ? err.message : t.messages.operationFailed);
        }
      },
    });
  };

  const handleEnable = async (userId: string) => {
    modal.confirm({
      title: t.common.enable,
      content: t.messages.confirmEnable,
      okText: t.common.enable,
      okType: 'primary',
      cancelText: t.common.cancel,
      onOk: async () => {
        try {
          const token = localStorage.getItem('token');
          const response = await fetch(`/api/users/${userId}/enable`, {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${token}`,
            },
          });

          const result = await response.json();

          if (!response.ok) {
            throw new Error(result.error || t.messages.operationFailed);
          }

          message.success(t.messages.enableSuccess);
          fetchUsers();
        } catch (err) {
          console.error('Enable user error:', err);
          message.error(err instanceof Error ? err.message : t.messages.operationFailed);
        }
      },
    });
  };

  const handleSearch = (value: string) => {
    setSearch(value);
    setPage(1);
  };

  if (loading && users.length === 0) {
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

  if (error && users.length === 0) {
    return (
      <Alert
        message={t.common.error}
        description={error}
        type="error"
        showIcon
      />
    );
  }

  // Helper function to get avatar color based on email
  const getAvatarColor = (email: string) => {
    const colors = ['blue', 'green', 'purple', 'orange', 'cyan', 'magenta'];
    const index = email.charCodeAt(0) % colors.length;
    return colors[index];
  };

  // Helper function to get initials
  const getInitials = (email: string, name: string | null) => {
    if (name) {
      const parts = name.split(' ');
      return parts.length > 1
        ? `${parts[0][0]}${parts[1][0]}`.toUpperCase()
        : name.substring(0, 2).toUpperCase();
    }
    return email.substring(0, 2).toUpperCase();
  };

  const columns: TableProps<User>['columns'] = [
    {
      title: t.common.user || 'User',
      dataIndex: 'email',
      key: 'email',
      render: (email: string, record: User) => (
        <div className="user-avatar-cell">
          <div className={`user-avatar ${getAvatarColor(email)}`}>
            {getInitials(email, record.name)}
          </div>
          <div className="user-info">
            <div className="user-email">{email}</div>
            <div className="user-name">{record.name || '-'}</div>
          </div>
        </div>
      ),
    },
    {
      title: t.users.role,
      dataIndex: 'roles',
      key: 'roles',
      render: (roles: Role[]) => (
        <Space wrap size={4}>
          {roles.length > 0 ? (
            roles.map((role) => {
              const roleKey = role.name as keyof typeof t.users;
              const translatedName = t.users[roleKey] || role.displayName;
              return (
                <span key={role.id} className={`role-tag-enhanced ${role.name}`}>
                  {translatedName}
                </span>
              );
            })
          ) : (
            <Text type="secondary">{t.common.none}</Text>
          )}
        </Space>
      ),
    },
    {
      title: t.common.status,
      dataIndex: 'isDisabled',
      key: 'status',
      align: 'center',
      width: 120,
      render: (isDisabled: boolean) =>
        isDisabled ? (
          <span className="status-badge status-badge-disabled">
            {t.common.disabled}
          </span>
        ) : (
          <span className="status-badge status-badge-active">
            {t.common.active}
          </span>
        ),
    },
    {
      title: t.users.emailVerified,
      dataIndex: 'emailVerified',
      key: 'emailVerified',
      align: 'center',
      width: 150,
      render: (verified: boolean) =>
        verified ? (
          <span className="status-badge status-badge-active">
            {t.users.verified}
          </span>
        ) : (
          <span className="status-badge status-badge-disabled">
            {t.users.notVerified}
          </span>
        ),
    },
    {
      title: t.users.lastLogin,
      dataIndex: 'lastLoginAt',
      key: 'lastLoginAt',
      width: 180,
      render: (lastLoginAt: string | null) => (
        <Text type="secondary">
          {lastLoginAt
            ? formatDate(lastLoginAt, locale, {
                year: 'numeric',
                month: 'short',
                day: 'numeric',
                hour: '2-digit',
                minute: '2-digit'
              })
            : '-'}
        </Text>
      ),
    },
    {
      title: t.common.actions,
      key: 'action',
      width: 120,
      align: 'center',
      render: (_, record: User) => (
        <div className="table-actions">
          <Link to={`/dashboard/users/${record.id}`}>
            <button className="table-action-btn" title={t.common.edit}>
              <EditOutlined />
            </button>
          </Link>
          {record.isDisabled ? (
            <button
              className="table-action-btn success"
              title={t.common.enable}
              onClick={() => handleEnable(record.id)}
              disabled={record.id === 'supervisor'}
            >
              <PlayCircleOutlined />
            </button>
          ) : (
            <button
              className="table-action-btn danger"
              title={t.common.disable}
              onClick={() => handleDisable(record.id)}
              disabled={currentUser?.id === record.id || record.id === 'supervisor'}
            >
              <StopOutlined />
            </button>
          )}
        </div>
      ),
    },
  ];

  // Calculate stats
  const activeUsers = users.filter(u => !u.isDisabled).length;
  const disabledUsers = users.filter(u => u.isDisabled).length;
  const verifiedUsers = users.filter(u => u.emailVerified).length;

  return (
    <Space direction="vertical" size="large" style={{ width: '100%' }}>
      {/* Page Header */}
      <div className="page-title-section">
        <Title level={2} style={{ margin: 0 }}>
          {t.nav.userManagement}
          <Tooltip title={t.pageTips.users}>
            <QuestionCircleOutlined style={{ marginLeft: 8, fontSize: 16, color: '#999', cursor: 'help' }} />
          </Tooltip>
        </Title>
        <Text type="secondary">{t.users.subtitle || 'Manage user accounts and permissions'}</Text>
      </div>

      {/* B2B Table Container */}
      <div className="b2b-table-container">
        {/* Stats Bar */}
        <div className="b2b-table-stats">
          <div className="b2b-table-stat-item">
            <div className="b2b-table-stat-icon blue">
              <TeamOutlined />
            </div>
            <div className="b2b-table-stat-content">
              <div className="b2b-table-stat-value">{total}</div>
              <div className="b2b-table-stat-label">{t.users.totalUsers || 'Total Users'}</div>
            </div>
          </div>
          <div className="b2b-table-stat-item">
            <div className="b2b-table-stat-icon green">
              <CheckCircleOutlined />
            </div>
            <div className="b2b-table-stat-content">
              <div className="b2b-table-stat-value">{activeUsers}</div>
              <div className="b2b-table-stat-label">{t.common.active}</div>
            </div>
          </div>
          <div className="b2b-table-stat-item">
            <div className="b2b-table-stat-icon red">
              <CloseCircleOutlined />
            </div>
            <div className="b2b-table-stat-content">
              <div className="b2b-table-stat-value">{disabledUsers}</div>
              <div className="b2b-table-stat-label">{t.common.disabled}</div>
            </div>
          </div>
          <div className="b2b-table-stat-item">
            <div className="b2b-table-stat-icon orange">
              <UserOutlined />
            </div>
            <div className="b2b-table-stat-content">
              <div className="b2b-table-stat-value">{verifiedUsers}</div>
              <div className="b2b-table-stat-label">{t.users.verified}</div>
            </div>
          </div>
        </div>

        {/* Toolbar */}
        <div className="b2b-table-toolbar">
          <div className="b2b-table-toolbar-left">
            <div className="b2b-table-search">
              <Search
                placeholder={t.users.searchPlaceholder}
                allowClear
                onSearch={handleSearch}
                loading={loading}
                prefix={<SearchOutlined style={{ color: 'rgba(0,0,0,0.25)' }} />}
              />
            </div>
          </div>
          <div className="b2b-table-toolbar-right">
            <Link to="/dashboard/users/create">
              <Button type="primary" icon={<PlusOutlined />}>
                {t.users.createUser}
              </Button>
            </Link>
          </div>
        </div>

        {/* Users Table */}
        <Table
          className="b2b-table"
          columns={columns}
          dataSource={users}
          rowKey="id"
          loading={loading}
          pagination={false}
          locale={{
            emptyText: search
              ? t.messages.noSearchResults
              : t.users.noUsers,
          }}
        />

        {/* Footer with Pagination */}
        <div className="b2b-table-footer">
          <div className="b2b-table-footer-info">
            {interpolate(t.users.showingRange, {
              start: ((page - 1) * pageSize) + 1,
              end: Math.min(page * pageSize, total),
              total,
            })}
          </div>
          <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
            <Button
              size="small"
              disabled={page <= 1}
              onClick={() => setPage(page - 1)}
            >
              {t.common.previous || 'Previous'}
            </Button>
            <span style={{ padding: '0 12px', fontWeight: 500 }}>{page}</span>
            <Button
              size="small"
              disabled={page * pageSize >= total}
              onClick={() => setPage(page + 1)}
            >
              {t.common.next || 'Next'}
            </Button>
          </div>
        </div>
      </div>
    </Space>
  );
}
