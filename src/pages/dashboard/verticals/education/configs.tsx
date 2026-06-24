import { useEffect, useState } from 'react';
import {
  App,
  Button,
  Empty,
  Form,
  Input,
  Modal,
  Popconfirm,
  Space,
  Switch,
  Table,
  Tag,
  Tooltip,
} from 'antd';
import { DeleteOutlined, EditOutlined, PlusOutlined } from '@ant-design/icons';
import { competitorIntelligenceApi } from '@/lib/api';
import { useApp } from '@/contexts/AppContext';
import { PageHeader } from '@/components/PageHeader';

const { TextArea } = Input;

interface ConfigRow {
  id: string;
  platform: string;
  enabled: boolean;
  config: Record<string, unknown> | null;
  createdAt: string;
  updatedAt: string;
}

interface FormValues {
  platform: string;
  enabled: boolean;
  configJson: string;
}

// Built-in known platforms from T3 seed + scrapers. Admin can still freeText
// any other slug via the AutoComplete-style mode='tags' on Select.
const PLATFORM_OPTIONS = [
  { label: 'Yotta', value: 'yotta' },
  { label: 'TibaMe', value: 'tibame' },
  { label: 'PressPlay', value: 'pressplay' },
  { label: 'Coursera', value: 'coursera' },
  { label: 'Udemy', value: 'udemy' },
  { label: 'Hahow', value: 'hahow' },
];

function formatDate(iso: string): string {
  if (!iso) return '—';
  try {
    return new Date(iso).toLocaleString();
  } catch {
    return iso;
  }
}

function previewConfig(config: Record<string, unknown> | null): string {
  if (!config) return '—';
  try {
    const json = JSON.stringify(config);
    return json.length > 80 ? `${json.slice(0, 80)}…` : json;
  } catch {
    return '—';
  }
}

export default function CompetitorIntelligenceConfigsPage() {
  const { t } = useApp();
  const labels = t.competitorIntelligence.configs;
  const { message } = App.useApp();
  const [rows, setRows] = useState<ConfigRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<ConfigRow | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [form] = Form.useForm<FormValues>();

  const reload = () => {
    setLoading(true);
    competitorIntelligenceApi
      .listConfigs()
      .then((r) => setRows(r.data?.data?.rows ?? []))
      .catch((e) => message.error(e?.response?.data?.error?.message ?? e.message))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    reload();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const openCreate = () => {
    setEditing(null);
    form.resetFields();
    form.setFieldsValue({ platform: '', enabled: true, configJson: '{}' });
    setModalOpen(true);
  };

  const openEdit = (row: ConfigRow) => {
    setEditing(row);
    form.resetFields();
    form.setFieldsValue({
      platform: row.platform,
      enabled: row.enabled,
      configJson: JSON.stringify(row.config ?? {}, null, 2),
    });
    setModalOpen(true);
  };

  const handleSubmit = async () => {
    let values: FormValues;
    try {
      values = await form.validateFields();
    } catch {
      return; // validation error already shown inline
    }
    let parsed: Record<string, unknown>;
    try {
      const obj = JSON.parse(values.configJson || '{}');
      if (obj === null || typeof obj !== 'object' || Array.isArray(obj)) {
        throw new Error('not an object');
      }
      parsed = obj as Record<string, unknown>;
    } catch {
      message.error(labels.configMustBeJson);
      return;
    }
    try {
      setSubmitting(true);
      await competitorIntelligenceApi.upsertConfig({
        platform: values.platform,
        enabled: values.enabled,
        config: parsed,
      });
      message.success(labels.saveSuccess);
      setModalOpen(false);
      reload();
    } catch (e: unknown) {
      const err = e as { response?: { data?: { error?: { message?: string } } }; message?: string };
      message.error(err?.response?.data?.error?.message ?? err?.message ?? labels.saveFailedFallback);
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await competitorIntelligenceApi.deleteConfig(id);
      message.success(labels.deleteSuccess);
      reload();
    } catch (e: unknown) {
      const err = e as { response?: { data?: { error?: { message?: string } } }; message?: string };
      message.error(err?.response?.data?.error?.message ?? err?.message ?? labels.deleteFailedFallback);
    }
  };

  return (
    <Space direction="vertical" size="large" style={{ width: '100%' }}>
      <PageHeader title={labels.title} />

      <div className="b2b-table-container">
        <div className="b2b-table-toolbar">
          <div className="b2b-table-toolbar-left" />
          <div className="b2b-table-toolbar-right">
            <Button type="primary" icon={<PlusOutlined />} onClick={openCreate}>
              {labels.addPlatform}
            </Button>
          </div>
        </div>
        <Table<ConfigRow>
          loading={loading}
          dataSource={rows}
          rowKey="id"
          locale={{
            emptyText: <Empty description={labels.title} />,
          }}
          columns={[
            { title: labels.fields.platform, dataIndex: 'platform', width: 160 },
            {
              title: labels.fields.enabled,
              dataIndex: 'enabled',
              width: 100,
              render: (v: boolean) => (v ? <Tag color="green">{labels.tagOn}</Tag> : <Tag>{labels.tagOff}</Tag>),
            },
            {
              title: labels.fields.config,
              dataIndex: 'config',
              render: (v: Record<string, unknown> | null) => (
                <code style={{ fontSize: 12 }}>{previewConfig(v)}</code>
              ),
            },
            { title: labels.fields.updatedAt, dataIndex: 'updatedAt', width: 180, render: formatDate },
            {
              title: '',
              key: 'actions',
              width: 180,
              render: (_v, row) => (
                <Space>
                  <Tooltip title={labels.actions.edit}>
                    <Button type="link" icon={<EditOutlined />} onClick={() => openEdit(row)}>
                      {labels.actions.edit}
                    </Button>
                  </Tooltip>
                  <Popconfirm
                    title={labels.deleteConfirm}
                    onConfirm={() => handleDelete(row.id)}
                    okText={labels.actions.delete}
                    cancelText={labels.cancelText}
                  >
                    <Tooltip title={labels.actions.delete}>
                      <Button type="link" danger icon={<DeleteOutlined />}>
                        {labels.actions.delete}
                      </Button>
                    </Tooltip>
                  </Popconfirm>
                </Space>
              ),
            },
          ]}
        />
      </div>

      <Modal
        title={editing ? labels.editPlatform : labels.addPlatform}
        open={modalOpen}
        onCancel={() => setModalOpen(false)}
        onOk={handleSubmit}
        confirmLoading={submitting}
        destroyOnHidden
      >
        <Form<FormValues> form={form} layout="vertical">
          <Form.Item
            name="platform"
            label={labels.fields.platform}
            rules={[{ required: true, message: labels.requiredField }]}
          >
            {/* Free-text platform key. PM may add scrapers beyond the built-in
                list (Skillshare / Domestika / etc.); the dropdown only acts as
                a hint. Locked on edit because (tenantId, platform) is the
                upsert key — changing it would orphan the row. */}
            {editing ? (
              <Input disabled />
            ) : (
              <Input
                placeholder={labels.platformPlaceholder}
                list="competitor-intelligence-platforms"
              />
            )}
          </Form.Item>
          <datalist id="competitor-intelligence-platforms">
            {PLATFORM_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>{o.label}</option>
            ))}
          </datalist>
          <Form.Item name="enabled" label={labels.fields.enabled} valuePropName="checked">
            <Switch />
          </Form.Item>
          <Form.Item
            name="configJson"
            label={labels.fields.config}
            extra={labels.configHelp}
            rules={[{ required: true, message: labels.requiredField }]}
          >
            <TextArea rows={8} placeholder={labels.configJsonPlaceholder} style={{ fontFamily: 'monospace' }} />
          </Form.Item>
        </Form>
      </Modal>
    </Space>
  );
}
