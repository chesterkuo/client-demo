/**
 * ChannelVex Tenant List Page
 *
 * Lists all ChannelVex tenants with stats, search, and CRUD operations.
 * Supports toggling visibility of inactive (soft-deleted) tenants.
 */

import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Table,
  Button,
  Tag,
  Space,
  Typography,
  App,
  Input,
  Popconfirm,
  Tooltip,
  Switch,
} from 'antd';
import type { TableProps } from 'antd';
import {
  PlusOutlined,
  EditOutlined,
  DeleteOutlined,
  CheckCircleOutlined,
  CloseCircleOutlined,
  CustomerServiceOutlined,
  ApiOutlined,
  QuestionCircleOutlined,
  PoweroffOutlined,
  TeamOutlined,
} from '@ant-design/icons';
import { useApp } from '@/contexts/AppContext';
import { channelVexApi } from '@/lib/api';
import { NoPermission } from '../components';

const { Title, Text } = Typography;
const { Search } = Input;

interface Tenant {
  id: string;
  name: string;
  description: string | null;
  isActive: boolean;
  useCase?: string;
  createdAt: string;
  updatedAt: string;
  _count?: {
    channels: number;
    conversations: number;
  };
  channels?: Array<{ id: string; channelType: string; isActive: boolean }>;
}

export default function ChannelVexPage() {
  const navigate = useNavigate();
  const { t, canAccessFeature } = useApp();
  const { message } = App.useApp();

  const [allTenants, setAllTenants] = useState<Tenant[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [showInactive, setShowInactive] = useState(false);

  const cv = t.channelVex || {} as any;

  useEffect(() => {
    fetchTenants();
  }, [showInactive]);

  const fetchTenants = async () => {
    try {
      setLoading(true);
      const res = await channelVexApi.getTenants(showInactive ? { showAll: true } : undefined);
      setAllTenants(res.data?.data || []);
    } catch (err) {
      console.error('Failed to load tenants:', err);
      message.error(cv.loadFailed || 'Failed to load tenants');
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await channelVexApi.deleteTenant(id);
      message.success(t.messages.deleteSuccess);
      fetchTenants();
    } catch (err) {
      console.error('Failed to delete tenant:', err);
      message.error(t.messages.deleteFailed);
    }
  };

  const handleEnable = async (id: string) => {
    try {
      await channelVexApi.updateTenant(id, { isActive: true });
      message.success(cv.tenantEnabled || 'Tenant enabled');
      fetchTenants();
    } catch (err) {
      console.error('Failed to enable tenant:', err);
      message.error(cv.enableFailed || 'Failed to enable tenant');
    }
  };

  if (!canAccessFeature('channelvex')) {
    return <NoPermission title={cv.title || 'ChannelVex'} />;
  }

  // Stats — always count from allTenants
  const activeTenants = allTenants.filter((t) => t.isActive).length;
  const inactiveTenants = allTenants.filter((t) => !t.isActive).length;
  const totalTenants = allTenants.length;
  const withChannels = allTenants.filter((t) => t.isActive && (t._count?.channels || t.channels?.length || 0) > 0).length;

  // Filtered tenants by search
  const filtered = allTenants.filter((tenant) => {
    if (!search) return true;
    const q = search.toLowerCase();
    return tenant.name.toLowerCase().includes(q) ||
      tenant.description?.toLowerCase().includes(q);
  });

  const columns: TableProps<Tenant>['columns'] = [
    {
      title: t.common.name,
      dataIndex: 'name',
      key: 'name',
      render: (name: string, record: Tenant) => (
        <a onClick={() => navigate(`/dashboard/channelvex/${record.id}`)}>
          {name}
          {record.useCase === 'hr_recruitment' ? (
            <Tag color="orange" style={{ marginLeft: 8 }} icon={<TeamOutlined />}>{cv.hr?.hrRecruitment || 'HR Recruitment'}</Tag>
          ) : (
            <Tag color="blue" style={{ marginLeft: 8 }} icon={<CustomerServiceOutlined />}>{cv.hr?.customerService || 'Customer Service'}</Tag>
          )}
          {!record.isActive && (
            <Tag color="default" style={{ marginLeft: 8 }}>{t.common.disabled}</Tag>
          )}
        </a>
      ),
    },
    {
      title: cv.channels || 'Channels',
      key: 'channels',
      render: (_: any, record: Tenant) => {
        const channels = record.channels || [];
        if (channels.length === 0) return <Text type="secondary">-</Text>;
        return (
          <Space size={4} wrap>
            {channels.map((ch) => (
              <Tag key={ch.id} color={ch.isActive ? 'blue' : 'default'}>
                {ch.channelType === 'line' ? 'LINE' : ch.channelType === 'whatsapp_cloud' ? 'WhatsApp' : ch.channelType === 'telegram' ? 'Telegram' : ch.channelType === 'webchat' ? 'Web Chat' : ch.channelType}
              </Tag>
            ))}
          </Space>
        );
      },
    },
    {
      title: cv.conversations || 'Conversations',
      key: 'conversations',
      align: 'center' as const,
      render: (_: any, record: Tenant) => (
        <span>{record._count?.conversations || 0}</span>
      ),
    },
    {
      title: t.common.status,
      key: 'status',
      align: 'center' as const,
      render: (_: any, record: Tenant) => (
        <Tag
          icon={record.isActive ? <CheckCircleOutlined /> : <CloseCircleOutlined />}
          color={record.isActive ? 'success' : 'default'}
        >
          {record.isActive ? t.common.active : t.common.disabled}
        </Tag>
      ),
    },
    {
      title: t.common.actions,
      key: 'actions',
      align: 'center' as const,
      width: 160,
      render: (_: any, record: Tenant) => (
        <Space size={4}>
          <Tooltip title={t.common.edit}>
            <Button
              className="table-action-btn"
              type="text"
              size="small"
              icon={<EditOutlined />}
              onClick={(e) => {
                e.stopPropagation();
                navigate(`/dashboard/channelvex/${record.id}`);
              }}
            />
          </Tooltip>
          {!record.isActive ? (
            <Popconfirm
              title={cv.confirmEnable || 'Enable this tenant?'}
              onConfirm={() => handleEnable(record.id)}
              okText={t.common.yes}
              cancelText={t.common.no}
            >
              <Tooltip title={cv.enableTenant || 'Enable'}>
                <Button
                  className="table-action-btn success"
                  type="text"
                  size="small"
                  icon={<PoweroffOutlined />}
                  onClick={(e) => e.stopPropagation()}
                />
              </Tooltip>
            </Popconfirm>
          ) : (
            <Popconfirm
              title={t.messages.confirmDelete}
              description={cv.disableDescription || 'This will deactivate the tenant. It can be re-enabled later.'}
              onConfirm={() => handleDelete(record.id)}
              okText={t.common.yes}
              cancelText={t.common.no}
            >
              <Tooltip title={t.common.delete}>
                <Button
                  className="table-action-btn danger"
                  type="text"
                  size="small"
                  danger
                  icon={<DeleteOutlined />}
                  onClick={(e) => e.stopPropagation()}
                />
              </Tooltip>
            </Popconfirm>
          )}
        </Space>
      ),
    },
  ];

  return (
    <Space direction="vertical" size="large" style={{ width: '100%' }}>
      {/* Page Header */}
      <div className="page-title-section">
        <Title level={2} style={{ margin: 0 }}>
          {cv.title || 'ChannelVex'}
          <Tooltip title={cv.subtitle || 'Multi-channel AI customer service management'}>
            <QuestionCircleOutlined style={{ marginLeft: 8, fontSize: 16, color: '#999', cursor: 'help' }} />
          </Tooltip>
        </Title>
        <Text type="secondary">{cv.subtitle || 'Multi-channel AI customer service management'}</Text>
      </div>

      {/* B2B Table Container */}
      <div className="b2b-table-container">
        {/* Stats Bar */}
        <div className="b2b-table-stats">
          <div className="b2b-table-stat-item">
            <div className="b2b-table-stat-icon blue">
              <CustomerServiceOutlined />
            </div>
            <div className="b2b-table-stat-content">
              <div className="b2b-table-stat-value">{totalTenants}</div>
              <div className="b2b-table-stat-label">{cv.totalTenants || 'Total Tenants'}</div>
            </div>
          </div>
          <div className="b2b-table-stat-item">
            <div className="b2b-table-stat-icon green">
              <CheckCircleOutlined />
            </div>
            <div className="b2b-table-stat-content">
              <div className="b2b-table-stat-value">{activeTenants}</div>
              <div className="b2b-table-stat-label">{t.common.active}</div>
            </div>
          </div>
          <div className="b2b-table-stat-item">
            <div className="b2b-table-stat-icon red">
              <CloseCircleOutlined />
            </div>
            <div className="b2b-table-stat-content">
              <div className="b2b-table-stat-value">{inactiveTenants}</div>
              <div className="b2b-table-stat-label">{t.common.disabled}</div>
            </div>
          </div>
          <div className="b2b-table-stat-item">
            <div className="b2b-table-stat-icon orange">
              <ApiOutlined />
            </div>
            <div className="b2b-table-stat-content">
              <div className="b2b-table-stat-value">{withChannels}</div>
              <div className="b2b-table-stat-label">{cv.withChannels || 'With Channels'}</div>
            </div>
          </div>
        </div>

        {/* Toolbar */}
        <div className="b2b-table-toolbar">
          <div className="b2b-table-toolbar-left">
            <div className="b2b-table-search">
              <Search
                placeholder={t.common.search}
                allowClear
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
            <Space size={8} style={{ marginLeft: 12 }}>
              <Switch
                size="small"
                checked={showInactive}
                onChange={setShowInactive}
              />
              <Text type="secondary" style={{ fontSize: 13 }}>
                {cv.showInactive || 'Show Inactive'}
              </Text>
            </Space>
          </div>
          <div className="b2b-table-toolbar-right">
            <Button
              type="primary"
              icon={<PlusOutlined />}
              onClick={() => navigate('/dashboard/tenants/new?withChannelVex=1')}
            >
              {cv.createTenant || 'Create Tenant'}
            </Button>
          </div>
        </div>

        {/* Table */}
        <Table
          className="b2b-table"
          columns={columns}
          dataSource={filtered}
          rowKey="id"
          loading={loading}
          pagination={{
            pageSize: 20,
            showSizeChanger: false,
            showTotal: (total) => `${t.common.total}: ${total}`,
          }}
          onRow={(record) => ({
            onClick: () => navigate(`/dashboard/channelvex/${record.id}`),
            style: { cursor: 'pointer' },
          })}
        />
      </div>

    </Space>
  );
}
