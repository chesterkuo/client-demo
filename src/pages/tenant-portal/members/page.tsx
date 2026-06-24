/**
 * Tenant Portal - Members Page
 *
 * Manage tenant team members. Tenant admins can add/remove members
 * and change roles. Tenant viewers see a read-only list.
 */

import { useState, useEffect } from 'react';
import {
  Table,
  Typography,
  Button,
  Tag,
  App,
  Space,
  Modal,
  Form,
  Input,
  Select,
  Popconfirm,
} from 'antd';
import {
  PlusOutlined,
  DeleteOutlined,
  TeamOutlined,
} from '@ant-design/icons';
import { useApp } from '@/contexts/AppContext';
import { tenantPortalApi } from '@/lib/api';

const { Title, Text } = Typography;

interface MemberData {
  id: string;
  userId: string;
  role: string;
  createdAt: string;
  user: {
    id: string;
    email: string;
    name: string | null;
  };
}

export default function TenantMembersPage() {
  const { t } = useApp();
  const { message } = App.useApp();
  const tp = t.tenantPortal || {} as any;

  const [loading, setLoading] = useState(true);
  const [members, setMembers] = useState<MemberData[]>([]);
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [addForm] = Form.useForm();

  const fetchMembers = async () => {
    setLoading(true);
    try {
      const res = await tenantPortalApi.getMembers();
      setMembers(res.data?.data || []);
    } catch {
      message.error(t.messages?.loadFailed || 'Failed to load members');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchMembers();
  }, []);

  const handleAddMember = async (values: { email: string; role: string }) => {
    try {
      await tenantPortalApi.addMember(values);
      message.success(tp.memberAdded || 'Member added successfully');
      setAddModalOpen(false);
      addForm.resetFields();
      fetchMembers();
    } catch (err: any) {
      const errMsg = err.response?.data?.error?.message || err.response?.data?.message || (tp.failedToAddMember || 'Failed to add member');
      message.error(errMsg);
    }
  };

  const handleUpdateRole = async (memberId: string, role: string) => {
    try {
      await tenantPortalApi.updateMemberRole(memberId, { role });
      message.success(tp.roleUpdated || 'Role updated successfully');
      fetchMembers();
    } catch (err: any) {
      message.error(err.response?.data?.message || (tp.failedToUpdateRole || 'Failed to update role'));
    }
  };

  const handleRemoveMember = async (memberId: string) => {
    try {
      await tenantPortalApi.removeMember(memberId);
      message.success(tp.memberRemoved || 'Member removed successfully');
      fetchMembers();
    } catch (err: any) {
      message.error(err.response?.data?.message || (tp.failedToRemoveMember || 'Failed to remove member'));
    }
  };

  const columns = [
    {
      title: tp.name || 'Name',
      key: 'name',
      render: (_: any, record: MemberData) => record.user?.name || '-',
    },
    {
      title: tp.email || 'Email',
      key: 'email',
      render: (_: any, record: MemberData) => record.user?.email || '-',
    },
    {
      title: tp.memberRole || 'Role',
      key: 'role',
      render: (_: any, record: MemberData) => (
        <Select
          value={record.role}
          onChange={(val) => handleUpdateRole(record.id, val)}
          size="small"
          style={{ width: 130 }}
        >
          <Select.Option value="tenant_admin">
            <Tag color="blue">{tp.tenantAdmin || 'Admin'}</Tag>
          </Select.Option>
          <Select.Option value="tenant_viewer">
            <Tag>{tp.tenantViewer || 'Viewer'}</Tag>
          </Select.Option>
        </Select>
      ),
    },
    {
      title: t.common?.createdAt || 'Added',
      dataIndex: 'createdAt',
      key: 'createdAt',
      render: (dt: string) => new Date(dt).toLocaleDateString(),
    },
    {
      title: t.common?.actions || 'Actions',
      key: 'actions',
      align: 'center' as const,
      render: (_: any, record: MemberData) => (
        <Popconfirm
          title={t.messages?.confirmDelete || 'Are you sure?'}
          onConfirm={() => handleRemoveMember(record.id)}
        >
          <Button type="text" danger icon={<DeleteOutlined />} size="small" />
        </Popconfirm>
      ),
    },
  ];

  return (
    <Space direction="vertical" size="large" style={{ width: '100%' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div>
          <Title level={3} style={{ margin: 0 }}>
            <TeamOutlined style={{ marginRight: 8 }} />
            {tp.members || 'Members'}
          </Title>
          <Text type="secondary">{members.length} {tp.members || 'members'}</Text>
        </div>
        <Button type="primary" icon={<PlusOutlined />} onClick={() => setAddModalOpen(true)}>
          {tp.addMember || 'Add Member'}
        </Button>
      </div>

      <Table
        columns={columns}
        dataSource={members}
        rowKey="id"
        loading={loading}
        pagination={{ pageSize: 20 }}
      />

      <Modal
        open={addModalOpen}
        title={tp.addMember || 'Add Member'}
        onCancel={() => { setAddModalOpen(false); addForm.resetFields(); }}
        onOk={() => addForm.submit()}
        okText={t.common?.add || 'Add'}
      >
        <Form form={addForm} layout="vertical" onFinish={handleAddMember}>
          <Form.Item
            name="email"
            label={tp.memberEmail || 'User Email'}
            rules={[{ required: true, type: 'email', message: tp.enterValidEmail || 'Please enter a valid email' }]}
          >
            <Input placeholder="user@example.com" />
          </Form.Item>
          <Form.Item name="name" label={t.common?.name || 'Name'}>
            <Input placeholder={tp.displayNameOptional || 'Display name (optional)'} />
          </Form.Item>
          <Form.Item name="password" label={tp.password || 'Password'} extra={tp.passwordExtra || "Required if user doesn't have an account yet. Leave empty for existing users."}>
            <Input.Password placeholder={tp.passwordPlaceholder || 'Set password for new user (min 6 chars)'} />
          </Form.Item>
          <Form.Item name="role" label={tp.memberRole || 'Role'} initialValue="tenant_admin">
            <Select>
              <Select.Option value="tenant_admin">{tp.tenantAdmin || 'Admin'}</Select.Option>
              <Select.Option value="tenant_viewer">{tp.tenantViewer || 'Viewer'}</Select.Option>
            </Select>
          </Form.Item>
        </Form>
      </Modal>
    </Space>
  );
}
