/**
 * LTC Incident Reports admin page — `/dashboard/ltc/incidents`
 * ============================================================
 * LTC Epic 3 Task 3.7-client — admin UI for triaging incident reports
 * created by the agent tool (`incident_create`) or webhook intake.
 *
 * Backend contract (Task 3.7-server):
 *   GET    /api/v1/ltc/incidents?status=...     → list (filter optional)
 *   GET    /api/v1/ltc/incidents/:id            → read one
 *   POST   /api/v1/ltc/incidents                → create (NOT exposed in UI;
 *                                                  per spec, incidents are
 *                                                  created by agent/webhook)
 *   POST   /api/v1/ltc/incidents/:id/acknowledge → mark acknowledged
 *   POST   /api/v1/ltc/incidents/:id/close       → close (+followUpNotes?)
 *
 * Status is derived on the client from acknowledgedAt / closedAt /
 * escalationLevel — the server stores those three fields rather than a
 * single enum (see `derivedIncidentStatus` below).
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
  Timeline,
  Tooltip,
  Typography,
  message,
} from 'antd';
import {
  AlertOutlined,
  CheckCircleOutlined,
  EyeOutlined,
  ReloadOutlined,
  StopOutlined,
} from '@ant-design/icons';
import { useApp } from '@/contexts/AppContext';
import { formatDateTime } from '@/lib/i18n';
import type { Locale } from '@/lib/i18n/locales';
import {
  incidentsApi,
  type LtcIncident,
  type LtcIncidentClosePayload,
  type LtcIncidentSeverity,
  type LtcIncidentStatusFilter,
  type LtcIncidentType,
} from '@/lib/api';

const { Title, Text, Paragraph } = Typography;

type DerivedStatus = 'unacked' | 'escalating' | 'acknowledged' | 'closed';
type StatusFilter = LtcIncidentStatusFilter | 'all';

interface CloseFormValues {
  followUpNotes?: string;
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

function derivedIncidentStatus(incident: LtcIncident): DerivedStatus {
  if (incident.closedAt) return 'closed';
  if (incident.acknowledgedAt) return 'acknowledged';
  if (incident.escalationLevel > 0) return 'escalating';
  return 'unacked';
}

function truncateId(value: string, head = 8): string {
  if (!value) return '—';
  if (value.length <= head + 2) return value;
  return `${value.slice(0, head)}…`;
}

const SEVERITY_COLOR: Record<LtcIncidentSeverity, string> = {
  low: 'default',
  medium: 'orange',
  high: 'red',
  critical: 'magenta',
};

const STATUS_COLOR: Record<DerivedStatus, string> = {
  unacked: 'gold',
  escalating: 'red',
  acknowledged: 'blue',
  closed: 'default',
};

const TYPE_COLOR: Record<LtcIncidentType, string> = {
  fall: 'volcano',
  choking: 'magenta',
  medication: 'purple',
  elopement: 'geekblue',
  other: 'default',
};

export default function LtcIncidentsPage(): JSX.Element {
  const { locale, t } = useApp();

  // The strict i18n type marks `incidents` as optional (mirrors the
  // residents namespace pattern). Defensive early-return on missing.
  const ltcKeys = t.channelvex?.ltc?.incidents;

  const [loading, setLoading] = useState(true);
  const [incidents, setIncidents] = useState<LtcIncident[]>([]);
  const [error, setError] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('unacked');

  const [detailOpen, setDetailOpen] = useState(false);
  const [detailIncident, setDetailIncident] = useState<LtcIncident | null>(null);

  const [closeModalOpen, setCloseModalOpen] = useState(false);
  const [closingIncident, setClosingIncident] = useState<LtcIncident | null>(null);
  const [closeSubmitting, setCloseSubmitting] = useState(false);
  const [closeForm] = Form.useForm<CloseFormValues>();

  const [ackingId, setAckingId] = useState<string | null>(null);

  const fetchIncidents = async (filter: StatusFilter = statusFilter): Promise<void> => {
    try {
      setLoading(true);
      setError('');
      const params: { status?: LtcIncidentStatusFilter } = {};
      if (filter !== 'all') params.status = filter;
      const response = await incidentsApi.list(params);
      const data = unwrap<LtcIncident[]>(response.data);
      setIncidents(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(extractErrorMessage(err, ltcKeys?.toast.error ?? 'Failed to load incidents'));
      setIncidents([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void fetchIncidents(statusFilter);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [statusFilter]);

  const handleOpenDetail = (incident: LtcIncident): void => {
    setDetailIncident(incident);
    setDetailOpen(true);
  };

  const handleAcknowledge = async (incident: LtcIncident): Promise<void> => {
    if (!ltcKeys) return;
    try {
      setAckingId(incident.id);
      await incidentsApi.acknowledge(incident.id);
      message.success(ltcKeys.toast.acknowledgeSuccess);
      await fetchIncidents(statusFilter);
    } catch (err) {
      message.error(extractErrorMessage(err, ltcKeys.toast.error));
    } finally {
      setAckingId(null);
    }
  };

  const handleOpenClose = (incident: LtcIncident): void => {
    setClosingIncident(incident);
    closeForm.resetFields();
    setCloseModalOpen(true);
  };

  const handleSubmitClose = async (values: CloseFormValues): Promise<void> => {
    if (!ltcKeys || !closingIncident) return;
    try {
      setCloseSubmitting(true);
      const trimmed =
        typeof values.followUpNotes === 'string' ? values.followUpNotes.trim() : '';
      const payload: LtcIncidentClosePayload =
        trimmed.length > 0 ? { followUpNotes: trimmed } : {};
      await incidentsApi.close(closingIncident.id, payload);
      message.success(ltcKeys.toast.closeSuccess);
      setCloseModalOpen(false);
      setClosingIncident(null);
      await fetchIncidents(statusFilter);
    } catch (err) {
      message.error(extractErrorMessage(err, ltcKeys.toast.error));
    } finally {
      setCloseSubmitting(false);
    }
  };

  const statusFilterOptions = useMemo(() => {
    if (!ltcKeys) return [];
    return [
      { value: 'unacked', label: ltcKeys.status.unacked },
      { value: 'escalating', label: ltcKeys.status.escalating },
      { value: 'acknowledged', label: ltcKeys.status.acknowledged },
      { value: 'closed', label: ltcKeys.status.closed },
      { value: 'all', label: ltcKeys.filters.all },
    ];
  }, [ltcKeys]);

  if (!ltcKeys) {
    return (
      <div style={{ padding: 48, textAlign: 'center' }}>
        <Spin size="large" />
      </div>
    );
  }

  const renderSeverityTag = (severity: LtcIncidentSeverity): React.ReactNode => (
    <Tag color={SEVERITY_COLOR[severity]}>{ltcKeys.severities[severity]}</Tag>
  );

  const renderTypeTag = (type: LtcIncidentType): React.ReactNode => (
    <Tag color={TYPE_COLOR[type]}>{ltcKeys.types[type]}</Tag>
  );

  const renderStatusTag = (status: DerivedStatus): React.ReactNode => (
    <Tag color={STATUS_COLOR[status]}>{ltcKeys.status[status]}</Tag>
  );

  const renderEscalationLevel = (level: number): React.ReactNode => {
    const safeLevel = level < 0 ? 0 : level > 2 ? 2 : level;
    const key = (`level${safeLevel}` as 'level0' | 'level1' | 'level2');
    const label = ltcKeys.escalationLevels[key];
    return <Text>{label}</Text>;
  };

  const columns = [
    {
      title: ltcKeys.columns.type,
      dataIndex: 'type',
      key: 'type',
      width: 130,
      render: (type: LtcIncidentType) => renderTypeTag(type),
    },
    {
      title: ltcKeys.columns.severity,
      dataIndex: 'severity',
      key: 'severity',
      width: 110,
      render: (severity: LtcIncidentSeverity) => renderSeverityTag(severity),
    },
    {
      title: ltcKeys.columns.resident,
      dataIndex: 'residentId',
      key: 'residentId',
      width: 140,
      render: (value: string) => (
        <Tooltip title={value}>
          <Text style={{ fontFamily: 'var(--font-mono, monospace)', fontSize: 12 }}>
            {truncateId(value)}
          </Text>
        </Tooltip>
      ),
    },
    {
      title: ltcKeys.columns.reporter,
      dataIndex: 'reporterEndUserId',
      key: 'reporterEndUserId',
      width: 140,
      render: (value: string) => (
        <Tooltip title={value}>
          <Text style={{ fontFamily: 'var(--font-mono, monospace)', fontSize: 12 }}>
            {truncateId(value)}
          </Text>
        </Tooltip>
      ),
    },
    {
      title: ltcKeys.columns.occurredAt,
      dataIndex: 'occurredAt',
      key: 'occurredAt',
      width: 170,
      render: (value: string) =>
        value ? (
          <Text style={{ fontSize: 12 }}>{formatDateTime(value, locale)}</Text>
        ) : (
          <Text type="secondary">—</Text>
        ),
    },
    {
      title: ltcKeys.columns.reportedAt,
      dataIndex: 'reportedAt',
      key: 'reportedAt',
      width: 170,
      render: (value: string) =>
        value ? (
          <Text style={{ fontSize: 12 }}>{formatDateTime(value, locale)}</Text>
        ) : (
          <Text type="secondary">—</Text>
        ),
    },
    {
      title: ltcKeys.columns.status,
      key: 'status',
      width: 120,
      render: (_: unknown, record: LtcIncident) =>
        renderStatusTag(derivedIncidentStatus(record)),
    },
    {
      title: ltcKeys.columns.escalationLevel,
      dataIndex: 'escalationLevel',
      key: 'escalationLevel',
      width: 140,
      render: (level: number) => renderEscalationLevel(level),
    },
    {
      title: ltcKeys.columns.actions,
      key: 'actions',
      width: 240,
      align: 'center' as const,
      render: (_: unknown, record: LtcIncident) => {
        const status = derivedIncidentStatus(record);
        return (
          <Space size="small">
            <Tooltip title={ltcKeys.actions.viewDetail}>
              <Button
                type="text"
                size="small"
                icon={<EyeOutlined />}
                onClick={() => handleOpenDetail(record)}
              >
                {ltcKeys.actions.viewDetail}
              </Button>
            </Tooltip>
            {status !== 'acknowledged' && status !== 'closed' && (
              <Popconfirm
                title={ltcKeys.actions.acknowledge}
                onConfirm={() => handleAcknowledge(record)}
                okText={ltcKeys.actions.acknowledge}
                cancelText={t.common.cancel}
              >
                <Button
                  type="text"
                  size="small"
                  icon={<CheckCircleOutlined />}
                  loading={ackingId === record.id}
                >
                  {ltcKeys.actions.acknowledge}
                </Button>
              </Popconfirm>
            )}
            {status === 'acknowledged' && (
              <Button
                type="text"
                size="small"
                danger
                icon={<StopOutlined />}
                onClick={() => handleOpenClose(record)}
              >
                {ltcKeys.actions.close}
              </Button>
            )}
          </Space>
        );
      },
    },
  ];

  return (
    <div>
      <div className="page-title-section" style={{ marginBottom: 24 }}>
        <Title level={2} style={{ margin: 0 }}>
          <AlertOutlined style={{ marginRight: 12 }} />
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
              <Button icon={<ReloadOutlined />} onClick={() => fetchIncidents()}>
                {t.common.refresh}
              </Button>
              <Select
                value={statusFilter}
                onChange={(val: StatusFilter) => setStatusFilter(val)}
                options={statusFilterOptions}
                style={{ width: 180 }}
                aria-label={ltcKeys.filters.statusLabel}
              />
            </Space>
          </div>
          {/* No Create button — incidents are created via agent tool /
              webhook intake, not from the admin UI (per spec). */}
        </div>

        {loading ? (
          <div style={{ textAlign: 'center', padding: '50px 0' }}>
            <Spin size="large" />
          </div>
        ) : incidents.length === 0 ? (
          <Empty description={ltcKeys.empty} style={{ padding: '60px 0' }} />
        ) : (
          <Table
            className="b2b-table"
            dataSource={incidents}
            columns={columns}
            rowKey="id"
            pagination={
              incidents.length > 20
                ? { pageSize: 20, showSizeChanger: false }
                : false
            }
            size="middle"
            scroll={{ x: 1200 }}
          />
        )}
      </div>

      {/* Detail modal */}
      <Modal
        title={ltcKeys.modal.detailTitle}
        open={detailOpen}
        onCancel={() => setDetailOpen(false)}
        footer={null}
        width={640}
        destroyOnClose
      >
        {detailIncident && (
          <div>
            <Space size="small" style={{ marginBottom: 12 }} wrap>
              {renderTypeTag(detailIncident.type)}
              {renderSeverityTag(detailIncident.severity)}
              {renderStatusTag(derivedIncidentStatus(detailIncident))}
            </Space>

            <Paragraph style={{ whiteSpace: 'pre-wrap', marginBottom: 16 }}>
              {detailIncident.description}
            </Paragraph>

            {detailIncident.voiceNoteUrl && (
              <Paragraph style={{ marginBottom: 16 }}>
                <a
                  href={detailIncident.voiceNoteUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  {detailIncident.voiceNoteUrl}
                </a>
              </Paragraph>
            )}

            {detailIncident.followUpNotes && (
              <Paragraph
                type="secondary"
                style={{ whiteSpace: 'pre-wrap', marginBottom: 16 }}
              >
                {detailIncident.followUpNotes}
              </Paragraph>
            )}

            {detailIncident.draftReportDocId && (
              <Paragraph style={{ marginBottom: 16 }}>
                <Text type="secondary">DocID: </Text>
                <Text code>{detailIncident.draftReportDocId}</Text>
              </Paragraph>
            )}

            <Text strong>{ltcKeys.modal.timelineLabel}</Text>
            <Timeline
              style={{ marginTop: 12 }}
              items={buildTimelineItems(detailIncident, locale, ltcKeys)}
            />
          </div>
        )}
      </Modal>

      {/* Close modal */}
      <Modal
        title={ltcKeys.modal.closeTitle}
        open={closeModalOpen}
        onCancel={() => {
          setCloseModalOpen(false);
          setClosingIncident(null);
        }}
        footer={null}
        width={520}
        destroyOnClose
      >
        <Form<CloseFormValues>
          form={closeForm}
          layout="vertical"
          onFinish={handleSubmitClose}
          preserve={false}
        >
          <Form.Item name="followUpNotes">
            <Input.TextArea
              placeholder={ltcKeys.modal.followUpNotesPlaceholder}
              rows={4}
              maxLength={2000}
              showCount
            />
          </Form.Item>

          <Form.Item style={{ marginBottom: 0 }}>
            <Space style={{ width: '100%', justifyContent: 'flex-end' }}>
              <Button
                onClick={() => {
                  setCloseModalOpen(false);
                  setClosingIncident(null);
                }}
              >
                {t.common.cancel}
              </Button>
              <Button
                type="primary"
                danger
                htmlType="submit"
                loading={closeSubmitting}
              >
                {ltcKeys.actions.close}
              </Button>
            </Space>
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}

function buildTimelineItems(
  incident: LtcIncident,
  locale: Locale,
  ltcKeys: NonNullable<NonNullable<NonNullable<ReturnType<typeof useApp>['t']['channelvex']>['ltc']>['incidents']>,
): Array<{ color?: string; children: React.ReactNode }> {
  const items: Array<{ color?: string; children: React.ReactNode }> = [];

  items.push({
    color: 'gray',
    children: (
      <span>
        <Text strong>{ltcKeys.timeline.reported}</Text>{' '}
        <Text type="secondary">{formatDateTime(incident.reportedAt, locale)}</Text>
      </span>
    ),
  });

  if (incident.escalatedAt) {
    const safeLevel =
      incident.escalationLevel < 0
        ? 0
        : incident.escalationLevel > 2
          ? 2
          : incident.escalationLevel;
    const levelKey = (`level${safeLevel}` as 'level0' | 'level1' | 'level2');
    items.push({
      color: 'red',
      children: (
        <span>
          <Text strong>{ltcKeys.timeline.escalated}</Text>{' '}
          <Text>{ltcKeys.escalationLevels[levelKey]}</Text>{' '}
          <Text type="secondary">({formatDateTime(incident.escalatedAt, locale)})</Text>
        </span>
      ),
    });
  }

  if (incident.acknowledgedAt) {
    items.push({
      color: 'blue',
      children: (
        <span>
          <Text strong>{ltcKeys.timeline.acknowledged}</Text>{' '}
          <Text code style={{ fontSize: 12 }}>
            {truncateId(incident.acknowledgedByEndUserId ?? '—')}
          </Text>{' '}
          <Text type="secondary">({formatDateTime(incident.acknowledgedAt, locale)})</Text>
        </span>
      ),
    });
  }

  if (incident.closedAt) {
    items.push({
      color: 'green',
      children: (
        <span>
          <Text strong>{ltcKeys.timeline.closed}</Text>{' '}
          <Text type="secondary">{formatDateTime(incident.closedAt, locale)}</Text>
        </span>
      ),
    });
  }

  return items;
}
