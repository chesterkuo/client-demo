import { useState, useEffect } from 'react';
import {
  Card,
  Tag,
  Button,
  Spin,
  Space,
  Typography,
  Table,
  Modal,
  Form,
  Input,
  Select,
  Switch,
  Popconfirm,
  message,
} from 'antd';
import { PlusOutlined, EditOutlined, DeleteOutlined, AppstoreOutlined } from '@ant-design/icons';
import { useApp } from '@/contexts/AppContext';
import { metricsApi } from '@/lib/api';
import type { ColumnsType } from 'antd/es/table';

const { Title, Text } = Typography;

interface ModuleRow {
  module: string;
  product: string;
  owner: string;
  targets?: Record<string, number>;
  notifyConfig?: Record<string, unknown>;
  active?: boolean;
  ownerHistory?: Array<{ owner: string; changedAt: string }>;
  createdAt?: string;
}

const PRODUCT_OPTIONS = [
  { label: 'InsightVex', value: 'insightvex' },
  { label: 'ChannelVex', value: 'channelvex' },
  { label: 'ListenME', value: 'listenme' },
];

const PRODUCT_COLORS: Record<string, string> = {
  insightvex: 'blue',
  channelvex: 'purple',
  listenme: 'cyan',
};

export default function ModulesPage() {
  const { t } = useApp();
  const pm = t.performanceMetrics;

  const [loading, setLoading] = useState(true);
  const [modules, setModules] = useState<ModuleRow[]>([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingModule, setEditingModule] = useState<ModuleRow | null>(null);
  const [saving, setSaving] = useState(false);
  const [form] = Form.useForm();

  const fetchModules = () => {
    setLoading(true);
    metricsApi.getModules()
      .then((res) => {
        const d = res.data?.data ?? res.data;
        setModules(Array.isArray(d) ? d : d?.modules ?? []);
      })
      .catch((err) => {
        message.error(err?.response?.data?.message || 'Failed to load modules');
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => { fetchModules(); }, []);

  const openCreate = () => {
    setEditingModule(null);
    form.resetFields();
    form.setFieldsValue({ targets: '{}' });
    setModalOpen(true);
  };

  const openEdit = (record: ModuleRow) => {
    setEditingModule(record);
    form.setFieldsValue({
      module: record.module,
      product: record.product,
      owner: record.owner,
      targets: JSON.stringify(record.targets ?? {}, null, 2),
    });
    setModalOpen(true);
  };

  const handleDelete = async (name: string) => {
    try {
      await metricsApi.deleteModule(name);
      message.success('Module deleted');
      fetchModules();
    } catch (err: unknown) {
      const error = err as { response?: { data?: { message?: string } } };
      message.error(error?.response?.data?.message || 'Failed to delete module');
    }
  };

  const handleSave = async () => {
    try {
      const values = await form.validateFields();
      let targets: Record<string, number> = {};
      try {
        targets = JSON.parse(values.targets || '{}');
      } catch {
        message.error('Invalid JSON for targets');
        return;
      }

      setSaving(true);
      if (editingModule) {
        await metricsApi.updateModule(editingModule.module, {
          owner: values.owner,
          targets,
        });
        message.success('Module updated');
      } else {
        await metricsApi.createModule({
          module: values.module,
          product: values.product,
          owner: values.owner,
          targets,
        });
        message.success('Module created');
      }
      setModalOpen(false);
      fetchModules();
    } catch (err: unknown) {
      const error = err as { response?: { data?: { message?: string } } };
      if (error?.response?.data?.message) {
        message.error(error.response.data.message);
      }
    } finally {
      setSaving(false);
    }
  };

  const columns: ColumnsType<ModuleRow> = [
    {
      title: pm?.module || 'Module',
      dataIndex: 'module',
      key: 'module',
      sorter: (a, b) => a.module.localeCompare(b.module),
    },
    {
      title: pm?.product || 'Product',
      dataIndex: 'product',
      key: 'product',
      width: 140,
      render: (v: string) => <Tag color={PRODUCT_COLORS[v] || 'default'}>{v}</Tag>,
    },
    {
      title: pm?.owner || 'Owner',
      dataIndex: 'owner',
      key: 'owner',
      width: 160,
    },
    {
      title: pm?.targets || 'Targets',
      dataIndex: 'targets',
      key: 'targets',
      width: 280,
      render: (v: Record<string, number> | undefined) => {
        if (!v || Object.keys(v).length === 0) return <Text type="secondary">-</Text>;
        return (
          <Space size={[4, 4]} wrap>
            {Object.entries(v).map(([k, val]) => (
              <Tag key={k}>{k}: {val}</Tag>
            ))}
          </Space>
        );
      },
    },
    {
      title: 'Active',
      dataIndex: 'active',
      key: 'active',
      width: 80,
      render: (v: boolean | undefined) => <Switch checked={v !== false} disabled size="small" />,
    },
    {
      title: 'Actions',
      key: 'actions',
      width: 120,
      render: (_: unknown, record: ModuleRow) => (
        <Space>
          <Button
            type="text"
            size="small"
            icon={<EditOutlined />}
            className="table-action-btn"
            onClick={() => openEdit(record)}
          />
          <Popconfirm
            title={`${pm?.deleteModule || 'Delete module'} "${record.module}"?`}
            onConfirm={() => handleDelete(record.module)}
            okText="Yes"
            cancelText="No"
          >
            <Button
              type="text"
              size="small"
              icon={<DeleteOutlined />}
              className="table-action-btn danger"
              danger
            />
          </Popconfirm>
        </Space>
      ),
    },
  ];

  return (
    <Space direction="vertical" size="large" style={{ width: '100%' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div className="page-title-section" style={{ margin: 0 }}>
          <Title level={2} style={{ margin: 0 }}>
            <AppstoreOutlined style={{ marginRight: 8 }} />
            {pm?.moduleManagement || 'Module Management'}
          </Title>
        </div>
        <Button type="primary" icon={<PlusOutlined />} onClick={openCreate}>
          {pm?.createModule || 'Create Module'}
        </Button>
      </div>

      {loading ? (
        <div style={{ textAlign: 'center', padding: '60px 0' }}>
          <Spin size="large"><div style={{ padding: 30 }} /></Spin>
        </div>
      ) : (
        <Table
          dataSource={modules}
          columns={columns}
          rowKey="module"
          size="small"
          pagination={{ pageSize: 20 }}
        />
      )}

      {/* Create / Edit Modal */}
      <Modal
        open={modalOpen}
        title={editingModule ? (pm?.editModule || 'Edit Module') : (pm?.createModule || 'Create Module')}
        onCancel={() => setModalOpen(false)}
        onOk={handleSave}
        confirmLoading={saving}
        destroyOnClose
        className="b2b-modal"
      >
        <Form form={form} layout="vertical">
          <Form.Item
            name="module"
            label={pm?.module || 'Module'}
            rules={[{ required: true }]}
          >
            <Input disabled={!!editingModule} placeholder="e.g. query-router" />
          </Form.Item>
          <Form.Item
            name="product"
            label={pm?.product || 'Product'}
            rules={[{ required: true }]}
          >
            <Select options={PRODUCT_OPTIONS} disabled={!!editingModule} />
          </Form.Item>
          <Form.Item
            name="owner"
            label={pm?.owner || 'Owner'}
            rules={[{ required: true }]}
          >
            <Input placeholder="e.g. alice@example.com" />
          </Form.Item>
          <Form.Item
            name="targets"
            label={pm?.targets || 'Targets (JSON)'}
          >
            <Input.TextArea rows={4} placeholder='{ "accuracy": 0.9, "p95_latency_ms": 3000 }' />
          </Form.Item>
        </Form>
      </Modal>
    </Space>
  );
}
