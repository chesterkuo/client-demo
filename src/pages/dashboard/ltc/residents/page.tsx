/**
 * LTC Residents admin page — `/dashboard/ltc/residents`
 * =====================================================
 * LTC Epic 2 Task 2.8 — admin UI for the resident roster of an LTC tenant.
 *
 * Backend contract (Task 2.7):
 *   POST   /api/v1/ltc/residents              → create
 *   GET    /api/v1/ltc/residents?status=...   → list (filter optional)
 *   GET    /api/v1/ltc/residents/:id          → read one
 *   PATCH  /api/v1/ltc/residents/:id          → sparse update
 *   DELETE /api/v1/ltc/residents/:id          → soft-delete (status='discharged')
 *
 * UI behaviour:
 *  - Soft-deletes are surfaced as a status tag flip (active → discharged) so the
 *    row stays visible (preserves audit trail). A status filter lets the user
 *    hide discharged rows.
 *  - Forms are local-state with Ant Design <Form>; no useEffect-driven submit.
 *  - Data fetch follows the existing repo convention (useEffect + state) used
 *    across dashboard pages — TanStack Query is not adopted here.
 */
import { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Button,
  Empty,
  Form,
  Input,
  Modal,
  Popconfirm,
  Select,
  Space,
  Spin,
  Table,
  Tag,
  Tooltip,
  Typography,
  message,
} from 'antd';
import {
  DeleteOutlined,
  EditOutlined,
  PlusOutlined,
  ReloadOutlined,
  TeamOutlined,
} from '@ant-design/icons';
import { useApp } from '@/contexts/AppContext';
import { formatDateTime } from '@/lib/i18n';
import {
  residentsApi,
  type LtcResident,
  type LtcResidentCreatePayload,
  type LtcResidentStatus,
  type LtcResidentUpdatePayload,
} from '@/lib/api';

const { Title, Text } = Typography;

type StatusFilter = 'active' | 'discharged' | 'all';

interface ResidentFormValues {
  alias: string;
  externalId?: string;
  condition?: string;
  bedNumber?: string;
  status?: LtcResidentStatus;
}

function unwrap<T = unknown>(payload: unknown): T | undefined {
  // Server returns `{ success, data, metadata }`; axios wraps in `response.data`.
  if (payload && typeof payload === 'object' && 'data' in (payload as Record<string, unknown>)) {
    return (payload as { data: T }).data;
  }
  return payload as T | undefined;
}

function extractErrorMessage(err: unknown, fallback: string): string {
  if (err && typeof err === 'object' && 'response' in err) {
    const resp = (err as { response?: { data?: { error?: unknown } } }).response;
    const errorField = resp?.data?.error;
    if (typeof errorField === 'string') return errorField;
    if (errorField && typeof errorField === 'object' && 'message' in errorField) {
      const msg = (errorField as { message?: unknown }).message;
      if (typeof msg === 'string') return msg;
    }
  }
  if (err instanceof Error) return err.message;
  return fallback;
}

export default function LtcResidentsPage() {
  const { locale, t } = useApp();

  // i18n shorthand — accessor with safe fallbacks. The strict types make
  // `residents` optional; we early-return below if the locale bundle is
  // missing the namespace (defensive — the build asserts coverage).
  const ltcKeys = t.channelvex?.ltc?.residents;

  const [loading, setLoading] = useState(true);
  const [residents, setResidents] = useState<LtcResident[]>([]);
  const [error, setError] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('active');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingResident, setEditingResident] = useState<LtcResident | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [form] = Form.useForm<ResidentFormValues>();

  const fetchResidents = async (filter: StatusFilter = statusFilter): Promise<void> => {
    try {
      setLoading(true);
      setError('');
      const params: { status?: LtcResidentStatus } = {};
      if (filter !== 'all') params.status = filter;
      const response = await residentsApi.list(params);
      const data = unwrap<LtcResident[]>(response.data);
      setResidents(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(extractErrorMessage(err, ltcKeys?.toast.error ?? 'Failed to load residents'));
      setResidents([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void fetchResidents(statusFilter);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [statusFilter]);

  const handleOpenCreate = (): void => {
    setEditingResident(null);
    form.resetFields();
    setModalOpen(true);
  };

  const handleOpenEdit = (resident: LtcResident): void => {
    setEditingResident(resident);
    form.setFieldsValue({
      alias: resident.alias,
      externalId: resident.externalId ?? undefined,
      condition: resident.condition ?? undefined,
      bedNumber: resident.bedNumber ?? undefined,
      status: resident.status,
    });
    setModalOpen(true);
  };

  const handleSubmit = async (values: ResidentFormValues): Promise<void> => {
    if (!ltcKeys) return;
    try {
      setSubmitting(true);

      // Normalise empty strings to undefined so optional Zod fields stay clean
      // server-side. (Empty string is a 1-char schema failure for `min(1)`.)
      const normalise = (v?: string): string | undefined => {
        if (typeof v !== 'string') return undefined;
        const trimmed = v.trim();
        return trimmed.length === 0 ? undefined : trimmed;
      };

      if (editingResident) {
        const payload: LtcResidentUpdatePayload = {
          alias: normalise(values.alias),
          externalId: normalise(values.externalId),
          condition: normalise(values.condition),
          bedNumber: normalise(values.bedNumber),
          status: values.status,
        };
        await residentsApi.update(editingResident.id, payload);
        message.success(ltcKeys.toast.updateSuccess);
      } else {
        const aliasValue = normalise(values.alias);
        if (!aliasValue) {
          // The Form validator should already block this, but guard anyway
          // so we never POST an empty alias.
          message.error(ltcKeys.form.aliasRequired);
          return;
        }
        const payload: LtcResidentCreatePayload = {
          alias: aliasValue,
          externalId: normalise(values.externalId),
          condition: normalise(values.condition),
          bedNumber: normalise(values.bedNumber),
        };
        await residentsApi.create(payload);
        message.success(ltcKeys.toast.createSuccess);
      }

      setModalOpen(false);
      await fetchResidents(statusFilter);
    } catch (err) {
      message.error(extractErrorMessage(err, ltcKeys.toast.error));
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (resident: LtcResident): Promise<void> => {
    if (!ltcKeys) return;
    try {
      await residentsApi.remove(resident.id);
      message.success(ltcKeys.toast.deleteSuccess);
      await fetchResidents(statusFilter);
    } catch (err) {
      message.error(extractErrorMessage(err, ltcKeys.toast.error));
    }
  };

  const statusFilterOptions = useMemo(() => {
    if (!ltcKeys) return [];
    return [
      { value: 'active', label: ltcKeys.status.active },
      { value: 'discharged', label: ltcKeys.status.discharged },
      { value: 'all', label: ltcKeys.status.all },
    ];
  }, [ltcKeys]);

  if (!ltcKeys) {
    // Defensive: the i18n bundle should always have this namespace. If a
    // locale is mid-load we render a spinner rather than crashing.
    return (
      <div style={{ padding: 48, textAlign: 'center' }}>
        <Spin size="large" />
      </div>
    );
  }

  const renderStatusTag = (status: LtcResidentStatus): React.ReactNode => {
    const color = status === 'active' ? 'green' : 'default';
    const label = status === 'active' ? ltcKeys.status.active : ltcKeys.status.discharged;
    return <Tag color={color}>{label}</Tag>;
  };

  const columns = [
    {
      title: ltcKeys.columns.alias,
      dataIndex: 'alias',
      key: 'alias',
      render: (alias: string) => <Text strong>{alias}</Text>,
    },
    {
      title: ltcKeys.columns.externalId,
      dataIndex: 'externalId',
      key: 'externalId',
      render: (value: string | null) =>
        value ? <Text>{value}</Text> : <Text type="secondary">—</Text>,
    },
    {
      title: ltcKeys.columns.condition,
      dataIndex: 'condition',
      key: 'condition',
      render: (value: string | null) =>
        value ? (
          <Tooltip title={value}>
            <Text
              style={{
                display: 'inline-block',
                maxWidth: 240,
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
                verticalAlign: 'middle',
              }}
            >
              {value}
            </Text>
          </Tooltip>
        ) : (
          <Text type="secondary">—</Text>
        ),
    },
    {
      title: ltcKeys.columns.bedNumber,
      dataIndex: 'bedNumber',
      key: 'bedNumber',
      width: 120,
      render: (value: string | null) =>
        value ? <Tag>{value}</Tag> : <Text type="secondary">—</Text>,
    },
    {
      title: ltcKeys.columns.status,
      dataIndex: 'status',
      key: 'status',
      width: 120,
      render: (status: LtcResidentStatus) => renderStatusTag(status),
    },
    {
      title: ltcKeys.columns.createdAt,
      dataIndex: 'createdAt',
      key: 'createdAt',
      width: 180,
      render: (value: string) =>
        value ? (
          <Text style={{ fontSize: 12 }}>{formatDateTime(value, locale)}</Text>
        ) : (
          <Text type="secondary">—</Text>
        ),
    },
    {
      title: ltcKeys.columns.actions,
      key: 'actions',
      width: 160,
      align: 'center' as const,
      render: (_: unknown, record: LtcResident) => (
        <Space size="small">
          <Tooltip title={ltcKeys.actions.edit}>
            <Button
              type="text"
              size="small"
              icon={<EditOutlined />}
              onClick={() => handleOpenEdit(record)}
            >
              {ltcKeys.actions.edit}
            </Button>
          </Tooltip>
          {record.status === 'active' && (
            <Popconfirm
              title={ltcKeys.modal.deleteConfirm}
              onConfirm={() => handleDelete(record)}
              okText={ltcKeys.actions.delete}
              cancelText={ltcKeys.actions.cancel}
            >
              <Button
                type="text"
                size="small"
                danger
                icon={<DeleteOutlined />}
              >
                {ltcKeys.actions.delete}
              </Button>
            </Popconfirm>
          )}
        </Space>
      ),
    },
  ];

  return (
    <div>
      <div className="page-title-section" style={{ marginBottom: 24 }}>
        <Title level={2} style={{ margin: 0 }}>
          <TeamOutlined style={{ marginRight: 12 }} />
          {ltcKeys.pageTitle}
        </Title>
        <Text type="secondary">{ltcKeys.pageDescription}</Text>
      </div>

      {error && (
        <Alert
          message={error}
          type="error"
          showIcon
          closable
          onClose={() => setError('')}
          style={{ marginBottom: 24 }}
        />
      )}

      <div className="b2b-table-container">
        <div className="b2b-table-toolbar">
          <div className="b2b-table-toolbar-left">
            <Space>
              <Button icon={<ReloadOutlined />} onClick={() => fetchResidents()}>
                {t.common.refresh}
              </Button>
              <Select
                value={statusFilter}
                onChange={(val: StatusFilter) => setStatusFilter(val)}
                options={statusFilterOptions}
                style={{ width: 180 }}
                aria-label={ltcKeys.filter.statusLabel}
              />
            </Space>
          </div>
          <div className="b2b-table-toolbar-right">
            <Button type="primary" icon={<PlusOutlined />} onClick={handleOpenCreate}>
              {ltcKeys.actions.create}
            </Button>
          </div>
        </div>

        {loading ? (
          <div style={{ textAlign: 'center', padding: '50px 0' }}>
            <Spin size="large" />
          </div>
        ) : residents.length === 0 ? (
          <Empty description={ltcKeys.empty} style={{ padding: '60px 0' }}>
            <Button type="primary" icon={<PlusOutlined />} onClick={handleOpenCreate}>
              {ltcKeys.actions.create}
            </Button>
          </Empty>
        ) : (
          <Table
            className="b2b-table"
            dataSource={residents}
            columns={columns}
            rowKey="id"
            pagination={
              residents.length > 20
                ? { pageSize: 20, showSizeChanger: false }
                : false
            }
            size="middle"
          />
        )}
      </div>

      <Modal
        title={editingResident ? ltcKeys.modal.editTitle : ltcKeys.modal.createTitle}
        open={modalOpen}
        onCancel={() => setModalOpen(false)}
        footer={null}
        width={560}
        destroyOnClose
      >
        <Form<ResidentFormValues>
          form={form}
          layout="vertical"
          onFinish={handleSubmit}
          preserve={false}
        >
          <Form.Item
            name="alias"
            label={ltcKeys.form.aliasLabel}
            rules={[{ required: true, message: ltcKeys.form.aliasRequired }]}
          >
            <Input placeholder={ltcKeys.form.aliasPlaceholder} maxLength={100} />
          </Form.Item>

          <Form.Item name="externalId" label={ltcKeys.form.externalIdLabel}>
            <Input placeholder={ltcKeys.form.externalIdPlaceholder} maxLength={100} />
          </Form.Item>

          <Form.Item name="condition" label={ltcKeys.form.conditionLabel}>
            <Input.TextArea
              placeholder={ltcKeys.form.conditionPlaceholder}
              rows={3}
              maxLength={500}
              showCount
            />
          </Form.Item>

          <Form.Item name="bedNumber" label={ltcKeys.form.bedNumberLabel}>
            <Input placeholder={ltcKeys.form.bedNumberPlaceholder} maxLength={50} />
          </Form.Item>

          {editingResident && (
            <Form.Item name="status" label={ltcKeys.form.statusLabel}>
              <Select
                options={[
                  { value: 'active', label: ltcKeys.status.active },
                  { value: 'discharged', label: ltcKeys.status.discharged },
                ]}
              />
            </Form.Item>
          )}

          <Form.Item style={{ marginBottom: 0 }}>
            <Space style={{ width: '100%', justifyContent: 'flex-end' }}>
              <Button onClick={() => setModalOpen(false)}>
                {ltcKeys.actions.cancel}
              </Button>
              <Button type="primary" htmlType="submit" loading={submitting}>
                {ltcKeys.actions.save}
              </Button>
            </Space>
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}
