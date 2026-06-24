/**
 * LTC High-Stress Flags admin page — `/dashboard/ltc/high-stress`
 * ===============================================================
 * LTC Epic 4 Task 4.5-client — case-manager triage surface for the
 * HighStressFlag rows written by the agent-loop `onTurnComplete` callback
 * (Task 4.4). The flag carries caregiver-stress signal extracted from the
 * conversation (time-window late-night chats, BPSD keywords, consecutive
 * high-distress turns, etc).
 *
 * Backend contract (Task 4.5-server, `ltc-high-stress.ts`):
 *   GET    /api/v1/ltc/high-stress-flags?status=...&limit=... → list
 *   GET    /api/v1/ltc/high-stress-flags/:id                  → read one
 *   PATCH  /api/v1/ltc/high-stress-flags/:id/review           → review
 *
 * NO POST — flags are agent-loop-only. Manual creation would bypass the
 * scoring provenance that case-managers need for false-positive review.
 */
import { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Button,
  Empty,
  Form,
  Input,
  List,
  Modal,
  Radio,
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
  EyeOutlined,
  ReloadOutlined,
  WarningOutlined,
} from '@ant-design/icons';
import { useApp } from '@/contexts/AppContext';
import { formatDateTime } from '@/lib/i18n';
import {
  highStressFlagsApi,
  type LtcHighStressFlag,
  type LtcReviewPayload,
  type LtcReviewStatus,
  type LtcTriggerKind,
  type LtcTriggerReason,
} from '@/lib/api';

const { Title, Text, Paragraph } = Typography;

type StatusFilter = LtcReviewStatus | 'all';

interface ReviewFormValues {
  status: LtcReviewStatus;
  reviewNotes?: string;
}

function unwrap<T = unknown>(payload: unknown): T | undefined {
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

function truncateId(value: string | null | undefined, head = 8): string {
  if (!value) return '—';
  if (value.length <= head + 2) return value;
  return `${value.slice(0, head)}…`;
}

function formatRiskScore(score: number | null | undefined): string {
  if (typeof score !== 'number' || Number.isNaN(score)) return '—';
  return score.toFixed(2);
}

const STATUS_COLOR: Record<LtcReviewStatus, string> = {
  pending: 'orange',
  confirmed: 'red',
  false_positive: 'default',
  resolved: 'green',
};

const TRIGGER_KIND_COLOR: Record<LtcTriggerKind, string> = {
  time_window: 'geekblue',
  keyword: 'purple',
  consecutive: 'volcano',
  bpsd: 'magenta',
};

const STATUS_VALUES: LtcReviewStatus[] = [
  'pending',
  'confirmed',
  'false_positive',
  'resolved',
];

const KNOWN_TRIGGER_KINDS: ReadonlyArray<LtcTriggerKind> = [
  'time_window',
  'keyword',
  'consecutive',
  'bpsd',
];

function isKnownTriggerKind(kind: unknown): kind is LtcTriggerKind {
  return (
    typeof kind === 'string' &&
    (KNOWN_TRIGGER_KINDS as ReadonlyArray<string>).includes(kind)
  );
}

export default function LtcHighStressPage(): JSX.Element {
  const { locale, t } = useApp();

  // The strict i18n type marks `highStress` as optional (mirrors residents/
  // incidents pattern). Defensive early-return on missing keys.
  const ltcKeys = t.channelvex?.ltc?.highStress;

  const [loading, setLoading] = useState(true);
  const [flags, setFlags] = useState<LtcHighStressFlag[]>([]);
  const [error, setError] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('pending');

  const [reviewModalOpen, setReviewModalOpen] = useState(false);
  const [reviewingFlag, setReviewingFlag] = useState<LtcHighStressFlag | null>(null);
  const [reviewSubmitting, setReviewSubmitting] = useState(false);
  const [reviewForm] = Form.useForm<ReviewFormValues>();

  const fetchFlags = async (filter: StatusFilter = statusFilter): Promise<void> => {
    try {
      setLoading(true);
      setError('');
      const params: { status?: LtcReviewStatus } = {};
      if (filter !== 'all') params.status = filter;
      const response = await highStressFlagsApi.list(params);
      const data = unwrap<LtcHighStressFlag[]>(response.data);
      setFlags(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(extractErrorMessage(err, ltcKeys?.fetchError ?? 'Failed to load flags'));
      setFlags([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void fetchFlags(statusFilter);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [statusFilter]);

  const handleOpenReview = (flag: LtcHighStressFlag): void => {
    setReviewingFlag(flag);
    reviewForm.setFieldsValue({
      status: flag.reviewStatus,
      reviewNotes: flag.reviewNotes ?? undefined,
    });
    setReviewModalOpen(true);
  };

  const handleCloseReview = (): void => {
    setReviewModalOpen(false);
    setReviewingFlag(null);
    reviewForm.resetFields();
  };

  const handleSubmitReview = async (values: ReviewFormValues): Promise<void> => {
    if (!ltcKeys || !reviewingFlag) return;
    try {
      setReviewSubmitting(true);
      const trimmed =
        typeof values.reviewNotes === 'string' ? values.reviewNotes.trim() : '';
      const payload: LtcReviewPayload = {
        status: values.status,
      };
      if (trimmed.length > 0) payload.reviewNotes = trimmed;
      await highStressFlagsApi.review(reviewingFlag.id, payload);
      message.success(ltcKeys.reviewSuccess);
      handleCloseReview();
      await fetchFlags(statusFilter);
    } catch (err) {
      message.error(extractErrorMessage(err, ltcKeys.reviewError));
    } finally {
      setReviewSubmitting(false);
    }
  };

  const statusFilterOptions = useMemo(() => {
    if (!ltcKeys) return [];
    return [
      { value: 'pending', label: ltcKeys.statuses.pending },
      { value: 'confirmed', label: ltcKeys.statuses.confirmed },
      { value: 'false_positive', label: ltcKeys.statuses.false_positive },
      { value: 'resolved', label: ltcKeys.statuses.resolved },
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

  const renderStatusTag = (status: LtcReviewStatus): React.ReactNode => (
    <Tag color={STATUS_COLOR[status]}>{ltcKeys.statuses[status]}</Tag>
  );

  const renderTriggerKindLabel = (kind: string): string => {
    if (isKnownTriggerKind(kind)) return ltcKeys.triggerKinds[kind];
    return kind;
  };

  const renderTriggerKindColor = (kind: string): string => {
    if (isKnownTriggerKind(kind)) return TRIGGER_KIND_COLOR[kind];
    return 'default';
  };

  const columns = [
    {
      title: ltcKeys.columns.flaggedAt,
      dataIndex: 'flaggedAt',
      key: 'flaggedAt',
      width: 180,
      render: (value: string) =>
        value ? (
          <Text style={{ fontSize: 12 }}>{formatDateTime(value, locale)}</Text>
        ) : (
          <Text type="secondary">—</Text>
        ),
    },
    {
      title: ltcKeys.columns.residentId,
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
      title: ltcKeys.columns.familyEndUserId,
      dataIndex: 'familyEndUserId',
      key: 'familyEndUserId',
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
      title: ltcKeys.columns.riskScore,
      dataIndex: 'riskScore',
      key: 'riskScore',
      width: 110,
      render: (value: number) => (
        <Text strong style={{ fontFamily: 'var(--font-mono, monospace)' }}>
          {formatRiskScore(value)}
        </Text>
      ),
    },
    {
      title: ltcKeys.columns.reviewStatus,
      dataIndex: 'reviewStatus',
      key: 'reviewStatus',
      width: 130,
      render: (status: LtcReviewStatus) => renderStatusTag(status),
    },
    {
      title: ltcKeys.columns.actions,
      key: 'actions',
      width: 160,
      align: 'center' as const,
      render: (_: unknown, record: LtcHighStressFlag) => (
        <Space size="small">
          <Tooltip title={ltcKeys.actions.review}>
            <Button
              type="text"
              size="small"
              icon={<EyeOutlined />}
              onClick={() => handleOpenReview(record)}
            >
              {ltcKeys.actions.review}
            </Button>
          </Tooltip>
        </Space>
      ),
    },
  ];

  return (
    <div>
      <div className="page-title-section" style={{ marginBottom: 24 }}>
        <Title level={2} style={{ margin: 0 }}>
          <WarningOutlined style={{ marginRight: 12 }} />
          {ltcKeys.title}
        </Title>
        <Text type="secondary">{ltcKeys.intro}</Text>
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
              <Button icon={<ReloadOutlined />} onClick={() => fetchFlags()}>
                {t.common.refresh}
              </Button>
              <Select
                value={statusFilter}
                onChange={(val: StatusFilter) => setStatusFilter(val)}
                options={statusFilterOptions}
                style={{ width: 200 }}
                aria-label={ltcKeys.filters.statusLabel}
              />
            </Space>
          </div>
          {/* No Create button — flags are written by the agent-loop stress
              detector only. Manual creation would bypass scoring provenance. */}
        </div>

        {loading ? (
          <div style={{ textAlign: 'center', padding: '50px 0' }}>
            <Spin size="large" />
          </div>
        ) : flags.length === 0 ? (
          <Empty description={ltcKeys.empty} style={{ padding: '60px 0' }} />
        ) : (
          <Table
            className="b2b-table"
            dataSource={flags}
            columns={columns}
            rowKey="id"
            pagination={
              flags.length > 20
                ? { pageSize: 20, showSizeChanger: false }
                : false
            }
            size="middle"
            scroll={{ x: 1000 }}
          />
        )}
      </div>

      {/* Review modal — combined detail + transition surface (matches the
          incidents detail/action modal pattern). */}
      <Modal
        title={ltcKeys.modal.title}
        open={reviewModalOpen}
        onCancel={handleCloseReview}
        footer={null}
        width={640}
        destroyOnClose
      >
        {reviewingFlag && (
          <Form<ReviewFormValues>
            form={reviewForm}
            layout="vertical"
            onFinish={handleSubmitReview}
            preserve={false}
          >
            <div style={{ marginBottom: 16 }}>
              <Space wrap size="middle" align="start">
                <div>
                  <Text type="secondary">{ltcKeys.modal.riskScore}</Text>
                  <div>
                    <Text strong style={{ fontSize: 18, fontFamily: 'var(--font-mono, monospace)' }}>
                      {formatRiskScore(reviewingFlag.riskScore)}
                    </Text>
                  </div>
                </div>
                <div>
                  <Text type="secondary">{ltcKeys.modal.flaggedAtLabel}</Text>
                  <div>
                    <Text>{formatDateTime(reviewingFlag.flaggedAt, locale)}</Text>
                  </div>
                </div>
                <div>
                  <Text type="secondary">{ltcKeys.columns.residentId}</Text>
                  <div>
                    <Tooltip title={reviewingFlag.residentId}>
                      <Text code style={{ fontSize: 12 }}>
                        {truncateId(reviewingFlag.residentId)}
                      </Text>
                    </Tooltip>
                  </div>
                </div>
                <div>
                  <Text type="secondary">{ltcKeys.columns.familyEndUserId}</Text>
                  <div>
                    <Tooltip title={reviewingFlag.familyEndUserId}>
                      <Text code style={{ fontSize: 12 }}>
                        {truncateId(reviewingFlag.familyEndUserId)}
                      </Text>
                    </Tooltip>
                  </div>
                </div>
              </Space>
            </div>

            <div style={{ marginBottom: 16 }}>
              <Text type="secondary">{ltcKeys.modal.sourceConversation}</Text>
              <div>
                <Tooltip title={reviewingFlag.sourceConversationId}>
                  <Text code style={{ fontSize: 12 }}>
                    {truncateId(reviewingFlag.sourceConversationId, 16)}
                  </Text>
                </Tooltip>
              </div>
            </div>

            <div style={{ marginBottom: 16 }}>
              <Text strong>{ltcKeys.modal.triggerReasons}</Text>
              {Array.isArray(reviewingFlag.triggerReasons) &&
              reviewingFlag.triggerReasons.length > 0 ? (
                <List<LtcTriggerReason>
                  size="small"
                  dataSource={reviewingFlag.triggerReasons}
                  style={{ marginTop: 8 }}
                  renderItem={(reason) => (
                    <List.Item style={{ padding: '6px 0' }}>
                      <Space size="middle" align="start" style={{ width: '100%' }}>
                        <Tag color={renderTriggerKindColor(reason.kind)}>
                          {renderTriggerKindLabel(reason.kind)}
                        </Tag>
                        <Text style={{ flex: 1 }}>{reason.detail}</Text>
                        <Text
                          type="secondary"
                          style={{ fontFamily: 'var(--font-mono, monospace)', fontSize: 12 }}
                        >
                          +{reason.weight.toFixed(2)}
                        </Text>
                      </Space>
                    </List.Item>
                  )}
                />
              ) : (
                <Paragraph type="secondary" style={{ marginTop: 8, marginBottom: 0 }}>
                  —
                </Paragraph>
              )}
            </div>

            <Form.Item
              name="status"
              label={ltcKeys.modal.statusLabel}
              rules={[{ required: true }]}
            >
              <Radio.Group>
                {STATUS_VALUES.map((value) => (
                  <Radio.Button key={value} value={value}>
                    {ltcKeys.statuses[value]}
                  </Radio.Button>
                ))}
              </Radio.Group>
            </Form.Item>

            <Form.Item
              name="reviewNotes"
              label={ltcKeys.modal.reviewNotes}
            >
              <Input.TextArea
                placeholder={ltcKeys.modal.reviewNotesPlaceholder}
                rows={4}
                maxLength={5000}
                showCount
              />
            </Form.Item>

            <Form.Item style={{ marginBottom: 0 }}>
              <Space style={{ width: '100%', justifyContent: 'flex-end' }}>
                <Button onClick={handleCloseReview}>{ltcKeys.actions.cancel}</Button>
                <Button type="primary" htmlType="submit" loading={reviewSubmitting}>
                  {ltcKeys.actions.submit}
                </Button>
              </Space>
            </Form.Item>
          </Form>
        )}
      </Modal>
    </div>
  );
}
