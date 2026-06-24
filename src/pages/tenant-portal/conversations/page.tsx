/**
 * Tenant Portal - Conversations List
 *
 * Table of conversations with mode/channel filters and pagination.
 */

import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Table, Typography, Select, Space, Tag, App, Popconfirm, Button } from 'antd';
import type { TableProps } from 'antd';
import { DeleteOutlined } from '@ant-design/icons';
import { useApp } from '@/contexts/AppContext';
import { tenantPortalApi } from '@/lib/api';

const { Title } = Typography;

interface Conversation {
  id: string;
  channelUserId: string;
  displayName: string | null;
  channelType: string;
  mode: string;
  lastMessageAt: string;
  createdAt: string;
  endUser?: { displayName: string | null };
  _count?: { messages: number };
}

export default function TenantConversationsPage() {
  const { t } = useApp();
  const { message } = App.useApp();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [filterMode, setFilterMode] = useState<string | undefined>();
  const [filterChannel, setFilterChannel] = useState<string | undefined>();

  const fetchConversations = async () => {
    setLoading(true);
    try {
      const params: any = { page, pageSize };
      if (filterMode) params.mode = filterMode;
      if (filterChannel) params.channelType = filterChannel;
      const response = await tenantPortalApi.getConversations(params);
      const data = response.data?.data || response.data;
      setConversations(Array.isArray(data) ? data : data?.conversations || data?.items || []);
      setTotal(data?.total || 0);
    } catch {
      message.error(t.channelVex?.loadFailed || 'Failed to load');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchConversations();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, pageSize, filterMode, filterChannel]);

  const modeColor: Record<string, string> = {
    ai: 'blue',
    handoff: 'orange',
    closed: 'default',
  };

  const columns: TableProps<Conversation>['columns'] = [
    {
      title: t.tenantPortal?.name || 'User',
      key: 'user',
      ellipsis: true,
      render: (_: any, record: Conversation) =>
        record.displayName || record.endUser?.displayName || record.channelUserId || '-',
    },
    {
      title: t.tenantPortal?.channel || 'Channel',
      dataIndex: 'channelType',
      width: 120,
      render: (val: string) => val ? <Tag>{val}</Tag> : '-',
    },
    {
      title: t.tenantPortal?.status || 'Mode',
      dataIndex: 'mode',
      width: 100,
      render: (val: string) => val ? <Tag color={modeColor[val] || 'default'}>{val}</Tag> : '-',
    },
    {
      title: t.channelVex?.messageCount || 'Messages',
      key: 'messageCount',
      width: 100,
      align: 'right' as const,
      render: (_: any, record: any) => record._count?.messages ?? record.messageCount ?? 0,
    },
    {
      title: t.channelVex?.lastMessage || 'Last Message',
      dataIndex: 'lastMessageAt',
      width: 180,
      render: (val: string) => val ? new Date(val).toLocaleString() : '-',
    },
    {
      title: '',
      width: 50,
      render: (_: any, record: Conversation) => (
        <Popconfirm
          title={t.tenantPortal?.deleteConversationConfirm || 'Delete this conversation and all messages?'}
          onConfirm={async () => {
            try {
              await tenantPortalApi.deleteConversation(record.id);
              message.success(t.common.deletedSuccessfully);
              fetchConversations();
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
      <Title level={3}>{t.tenantPortal?.conversations || 'Conversations'}</Title>

      <Space style={{ marginBottom: 16 }}>
        <Select
          placeholder={t.tenantPortal?.filterByStatus || 'Filter by mode'}
          allowClear
          style={{ width: 160 }}
          value={filterMode}
          onChange={setFilterMode}
          options={[
            { value: 'ai', label: 'AI' },
            { value: 'handoff', label: 'Handoff' },
            { value: 'closed', label: 'Closed' },
          ]}
        />
        <Select
          placeholder={t.tenantPortal?.filterByChannel || 'Filter by channel'}
          allowClear
          style={{ width: 160 }}
          value={filterChannel}
          onChange={setFilterChannel}
          options={[
            { value: 'webchat', label: 'WebChat' },
            { value: 'line', label: 'LINE' },
            { value: 'whatsapp', label: 'WhatsApp' },
            { value: 'telegram', label: 'Telegram' },
          ]}
        />
      </Space>

      <Table
        columns={columns}
        dataSource={conversations}
        rowKey="id"
        loading={loading}
        pagination={{
          current: page,
          pageSize,
          total,
          onChange: (p, ps) => { setPage(p); setPageSize(ps); },
          showSizeChanger: true,
          showTotal: (total) => `${t.tenantPortal?.totalConversations || 'Total'} ${total}`,
        }}
        onRow={(record) => ({
          onClick: (e) => {
            // Don't navigate if clicking delete button or popconfirm
            const target = e.target as HTMLElement;
            if (target.closest('.ant-popconfirm') || target.closest('.ant-btn-dangerous') || target.closest('[class*="delete"]') || target.closest('button')) return;
            navigate(`/tenant-portal/conversations/${record.id}`);
          },
          style: { cursor: 'pointer' },
        })}
      />
    </div>
  );
}
