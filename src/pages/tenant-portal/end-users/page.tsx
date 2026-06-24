/**
 * Tenant Portal - End Users List
 *
 * Table of end-users with search and channel identity display.
 */

import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Table, Typography, Input, Tag, App, Space, Badge, Popconfirm, Button } from 'antd';
import type { TableProps } from 'antd';
import { SearchOutlined, DeleteOutlined } from '@ant-design/icons';
import { useApp } from '@/contexts/AppContext';
import { tenantPortalApi } from '@/lib/api';

const { Title } = Typography;

interface EndUser {
  id: string;
  displayName: string | null;
  email: string | null;
  phone: string | null;
  identities: Array<{ channelType: string; channelUserId: string }>;
  conversationsCount: number;
  status: string;
  createdAt: string;
}

export default function TenantEndUsersPage() {
  const { t } = useApp();
  const { message } = App.useApp();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [users, setUsers] = useState<EndUser[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [search, setSearch] = useState('');

  const fetchUsers = async () => {
    setLoading(true);
    try {
      const params: any = { page, pageSize };
      if (search) params.search = search;
      const response = await tenantPortalApi.getEndUsers(params);
      const data = response.data?.data || response.data;
      setUsers(Array.isArray(data) ? data : data?.endUsers || data?.items || []);
      setTotal(data?.total || 0);
    } catch {
      message.error(t.channelVex?.loadFailed || 'Failed to load data');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchUsers();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, pageSize, search]);

  const columns: TableProps<EndUser>['columns'] = [
    {
      title: t.common.name,
      dataIndex: 'displayName',
      render: (val: string | null) => val || '-',
    },
    {
      title: t.tenantPortal?.email || 'Email',
      dataIndex: 'email',
      render: (val: string | null) => val || '-',
    },
    {
      title: t.tenantPortal?.phone || 'Phone',
      dataIndex: 'phone',
      render: (val: string | null) => val || '-',
    },
    {
      title: t.tenantPortal?.channel || 'Channels',
      dataIndex: 'identities',
      render: (identities: EndUser['identities']) => (
        <Space size={4} wrap>
          {(identities || []).map((id, i) => (
            <Tag key={i}>{id.channelType}</Tag>
          ))}
        </Space>
      ),
    },
    {
      title: t.tenantPortal?.conversations || 'Conversations',
      dataIndex: 'conversationsCount',
      width: 120,
      align: 'right' as const,
    },
    {
      title: t.common.status,
      dataIndex: 'status',
      width: 100,
      render: (val: string) => (
        <Badge status={val === 'active' ? 'success' : 'default'} text={val === 'active' ? (t.common.active) : val} />
      ),
    },
    {
      title: '',
      width: 50,
      render: (_: any, record: EndUser) => (
        <Popconfirm
          title={(t.tenantPortal as any)?.deleteEndUserConfirm || 'Delete this end user? Their conversations will be kept but unlinked.'}
          onConfirm={async () => {
            try {
              await tenantPortalApi.deleteEndUser(record.id);
              message.success(t.common.deletedSuccessfully);
              fetchUsers();
            } catch {
              message.error(t.common.error);
            }
          }}
        >
          <Button type="text" size="small" danger icon={<DeleteOutlined />} onClick={e => e.stopPropagation()} />
        </Popconfirm>
      ),
    },
  ];

  return (
    <div>
      <Title level={3}>{t.tenantPortal?.endUsers || 'End Users'}</Title>

      <Input
        prefix={<SearchOutlined />}
        placeholder={t.common.search}
        allowClear
        style={{ width: 300, marginBottom: 16 }}
        onChange={(e) => { setSearch(e.target.value); setPage(1); }}
      />

      <Table
        columns={columns}
        dataSource={users}
        rowKey="id"
        loading={loading}
        pagination={{
          current: page,
          pageSize,
          total,
          onChange: (p, ps) => { setPage(p); setPageSize(ps); },
          showSizeChanger: true,
          showTotal: (total) => `${t.tenantPortal?.totalUsers || 'Total'} ${total}`,
        }}
        onRow={(record) => ({
          onClick: (e) => {
            const target = e.target as HTMLElement;
            if (target.closest('button') || target.closest('.ant-popconfirm')) return;
            navigate(`/tenant-portal/end-users/${record.id}`);
          },
          style: { cursor: 'pointer' },
        })}
      />
    </div>
  );
}
