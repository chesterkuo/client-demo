import { useEffect, useMemo, useState } from 'react';
import {
  App,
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
} from 'antd';
import {
  CheckCircleOutlined,
  DeleteOutlined,
  PauseCircleOutlined,
  PlusOutlined,
  TagsOutlined,
} from '@ant-design/icons';
import { competitorIntelligenceApi } from '@/lib/api';
import { useApp } from '@/contexts/AppContext';
import { PageHeader } from '@/components/PageHeader';

interface Row {
  id: string;
  keyword: string;
  platforms: string[];
  category: string | null;
  isActive: boolean;
  createdAt: string;
}

interface FormValues {
  keyword: string;
  platforms: string[];
  category?: string;
  isActive: boolean;
}

const PLATFORM_OPTIONS = [
  { label: 'Hahow', value: 'hahow' },
  { label: 'Udemy', value: 'udemy' },
  { label: 'Yotta', value: 'yotta' },
  { label: 'PressPlay', value: 'pressplay' },
  { label: 'Coursera', value: 'coursera' },
];

function formatDate(iso: string): string {
  if (!iso) return '—';
  try {
    return new Date(iso).toLocaleDateString();
  } catch {
    return iso;
  }
}

export default function TrackedKeywordsPage() {
  const { t } = useApp();
  const tk = t.competitorIntelligence.trackedKeywords;
  const { message } = App.useApp();
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [form] = Form.useForm<FormValues>();

  const reload = () => {
    setLoading(true);
    competitorIntelligenceApi
      .listTrackedKeywords()
      .then((r) => setRows(r.data?.data?.rows ?? []))
      .catch((e) => message.error(e?.response?.data?.error?.message ?? e.message))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    reload();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const stats = useMemo(() => {
    const total = rows.length;
    const active = rows.filter((r) => r.isActive).length;
    const inactive = total - active;
    return { total, active, inactive };
  }, [rows]);

  const openModal = () => {
    form.resetFields();
    form.setFieldsValue({ isActive: true, platforms: [] });
    setModalOpen(true);
  };

  const handleSubmit = async () => {
    try {
      const values = await form.validateFields();
      setSubmitting(true);
      await competitorIntelligenceApi.createTrackedKeyword({
        keyword: values.keyword,
        platforms: values.platforms,
        category: values.category || undefined,
        isActive: values.isActive,
      });
      message.success(tk.toasts.created);
      setModalOpen(false);
      reload();
    } catch (e: any) {
      if (e?.errorFields) return; // form validation error
      message.error(e?.response?.data?.error?.message ?? e.message ?? tk.toasts.createFailed);
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await competitorIntelligenceApi.deleteTrackedKeyword(id);
      message.success(tk.toasts.deleted);
      reload();
    } catch (e: any) {
      message.error(e?.response?.data?.error?.message ?? e.message ?? tk.toasts.deleteFailed);
    }
  };

  return (
    <Space direction="vertical" size="large" style={{ width: '100%' }}>
      <PageHeader title={tk.title} />

      <div className="b2b-table-container">
        <div className="b2b-table-stats">
          <div className="b2b-table-stat-item">
            <div className="b2b-table-stat-icon blue">
              <TagsOutlined />
            </div>
            <div className="b2b-table-stat-content">
              <div className="b2b-table-stat-value">{stats.total}</div>
              <div className="b2b-table-stat-label">{tk.title}</div>
            </div>
          </div>
          <div className="b2b-table-stat-item">
            <div className="b2b-table-stat-icon green">
              <CheckCircleOutlined />
            </div>
            <div className="b2b-table-stat-content">
              <div className="b2b-table-stat-value">{stats.active}</div>
              <div className="b2b-table-stat-label">{tk.columns.active}</div>
            </div>
          </div>
          <div className="b2b-table-stat-item">
            <div className="b2b-table-stat-icon orange">
              <PauseCircleOutlined />
            </div>
            <div className="b2b-table-stat-content">
              <div className="b2b-table-stat-value">{stats.inactive}</div>
              <div className="b2b-table-stat-label">{tk.columns.inactive}</div>
            </div>
          </div>
        </div>

        <div className="b2b-table-toolbar">
          <div className="b2b-table-toolbar-left" />
          <div className="b2b-table-toolbar-right">
            <Button type="primary" icon={<PlusOutlined />} onClick={openModal}>
              {tk.add}
            </Button>
          </div>
        </div>

        <Table<Row>
          loading={loading}
          dataSource={rows}
          rowKey="id"
          locale={{ emptyText: <Empty description={tk.title} /> }}
          columns={[
            { title: tk.columns.keyword, dataIndex: 'keyword', width: 200 },
            {
              title: tk.columns.platforms,
              dataIndex: 'platforms',
              width: 280,
              render: (v: string[] | null) =>
                Array.isArray(v) && v.length > 0 ? (
                  <Space size={[4, 4]} wrap>
                    {v.map((p) => (
                      <Tag key={p}>{p}</Tag>
                    ))}
                  </Space>
                ) : (
                  '—'
                ),
            },
            { title: tk.columns.category, dataIndex: 'category', width: 160, render: (v: string | null) => v ?? '—' },
            {
              title: tk.columns.activeColumn,
              dataIndex: 'isActive',
              width: 100,
              render: (v: boolean) =>
                v ? <Tag color="green">{tk.columns.active}</Tag> : <Tag>{tk.columns.inactive}</Tag>,
            },
            { title: tk.columns.created, dataIndex: 'createdAt', width: 130, render: formatDate },
            {
              title: tk.columns.actions,
              key: 'actions',
              width: 100,
              render: (_v, row) => (
                <Popconfirm
                  title={tk.deleteConfirm}
                  onConfirm={() => handleDelete(row.id)}
                  okText={tk.actions.delete}
                  cancelText={tk.actions.cancel}
                >
                  <Button type="link" danger icon={<DeleteOutlined />}>
                    {tk.actions.delete}
                  </Button>
                </Popconfirm>
              ),
            },
          ]}
        />
      </div>

      <Modal
        title={tk.modalTitle}
        open={modalOpen}
        onCancel={() => setModalOpen(false)}
        onOk={handleSubmit}
        confirmLoading={submitting}
        okText={tk.actions.create}
        cancelText={tk.actions.cancel}
        destroyOnHidden
      >
        <Form<FormValues> form={form} layout="vertical" initialValues={{ isActive: true, platforms: [] }}>
          <Form.Item
            name="keyword"
            label={tk.fields.keyword}
            rules={[{ required: true, message: tk.validation.keywordRequired }]}
          >
            <Input placeholder={tk.placeholders.keyword} />
          </Form.Item>
          <Form.Item
            name="platforms"
            label={tk.fields.platforms}
            rules={[{ required: true, message: tk.validation.platformsRequired }]}
          >
            <Select mode="multiple" options={PLATFORM_OPTIONS} placeholder={tk.placeholders.platforms} />
          </Form.Item>
          <Form.Item name="category" label={tk.fields.category}>
            <Input placeholder={tk.placeholders.category} />
          </Form.Item>
          <Form.Item name="isActive" label={tk.fields.active} valuePropName="checked">
            <Switch />
          </Form.Item>
        </Form>
      </Modal>
    </Space>
  );
}
