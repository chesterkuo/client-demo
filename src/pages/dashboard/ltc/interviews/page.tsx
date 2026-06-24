/**
 * LTC Interview Knowledge Review admin page — `/dashboard/ltc/interviews`
 * =======================================================================
 * LTC Epic 5 Task 5.8 — review surface for `BusinessDocument` rows of
 * `docType='INTERVIEW_KNOWLEDGE'` created by the ListenME extraction worker
 * (`server/src/lib/ltc/listenme-extraction-worker.ts`).
 *
 * Server contracts consumed (NO new endpoints):
 *   GET    /api/v1/listenme/tasks?status=2     — completed interview tasks
 *                                                  (the route hard-codes
 *                                                  `taskTypeId=7`).
 *   GET    /api/v1/documents?docType=INTERVIEW_KNOWLEDGE
 *                                              — list extracted knowledge
 *                                                  documents (titles encode
 *                                                  `${task.name} - ${category}`
 *                                                  so we match by prefix).
 *   GET    /api/v1/documents/:id               — fetch full doc detail to
 *                                                  surface `reviewStatus`
 *                                                  (not exposed on listing).
 *   PATCH  /api/v1/documents/:id               — approve / reject. NOTE: the
 *                                                  server route is expected
 *                                                  but not yet present in
 *                                                  `routes/documents.ts`; the
 *                                                  call gracefully fails into
 *                                                  the error toast until
 *                                                  Sub-B lands the endpoint.
 */
import { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Button,
  Drawer,
  Empty,
  List,
  Space,
  Spin,
  Table,
  Tag,
  Tooltip,
  Typography,
  message,
} from 'antd';
import {
  CheckOutlined,
  CloseOutlined,
  FileSearchOutlined,
  ReloadOutlined,
} from '@ant-design/icons';
import { useApp } from '@/contexts/AppContext';
import { formatDateTime } from '@/lib/i18n';
import { documentIntelApi, listenmeApi, ltcInterviewsApi } from '@/lib/api';

const { Title, Text, Paragraph } = Typography;

type ReviewStatus = 'pending_review' | 'published' | 'rejected';

interface InterviewTask {
  id: string;
  externalId: string;
  name: string;
  description?: string | null;
  taskType: number;
  status: number;
  completedAt?: string | null;
  updatedAt?: string | null;
  createdAt?: string | null;
}

interface InterviewEntry {
  id: string;
  title: string;
  category: string | null;
  authorityLevel: number | null;
  preview: string;
  reviewStatus: ReviewStatus;
  createdAt: string | null;
}

interface DocumentListItem {
  id: string;
  title: string;
  docType: string;
  createdAt?: string | null;
  updatedAt?: string | null;
}

interface DocumentDetail {
  id: string;
  title: string;
  docType: string;
  reviewStatus?: string | null;
  authorityLevel?: number | null;
  summary?: string | null;
  fullText?: string | null;
  createdAt?: string | null;
  // Worker writes a `content` field via an untyped Prisma cast; surface it
  // defensively in case Sub-B's schema migration lands it as a real column.
  content?: string | null;
  // Worker also writes a JSON-string `tags` field via the same untyped cast.
  tags?: string | string[] | null;
}

const REVIEW_STATUS_COLOR: Record<ReviewStatus, string> = {
  pending_review: 'orange',
  published: 'green',
  rejected: 'default',
};

const REVIEW_STATUS_VALUES: ReviewStatus[] = [
  'pending_review',
  'published',
  'rejected',
];

function isReviewStatus(value: unknown): value is ReviewStatus {
  return (
    typeof value === 'string' &&
    (REVIEW_STATUS_VALUES as readonly string[]).includes(value)
  );
}

function unwrap<T = unknown>(payload: unknown): T | undefined {
  if (
    payload &&
    typeof payload === 'object' &&
    'data' in (payload as Record<string, unknown>)
  ) {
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

function truncate(value: string | null | undefined, max = 200): string {
  if (!value) return '';
  if (value.length <= max) return value;
  return `${value.slice(0, max)}…`;
}

/** Extract a list payload from any of the common shapes returned by the
 *  ListenME MCP proxy (`{ data: [...] }`, `{ list: [...] }`, etc). */
function pickList(value: unknown): unknown[] {
  if (Array.isArray(value)) return value;
  if (value && typeof value === 'object') {
    const obj = value as Record<string, unknown>;
    const candidates = [obj.data, obj.list, obj.items, obj.records];
    for (const c of candidates) {
      if (Array.isArray(c)) return c;
      if (c && typeof c === 'object') {
        const inner = pickList(c);
        if (inner.length > 0) return inner;
      }
    }
  }
  return [];
}

/** Normalise a raw MCP task object to our local view-model. */
function normaliseTask(raw: unknown): InterviewTask | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const idValue = obj.id ?? obj.taskId ?? obj.externalId;
  if (idValue === undefined || idValue === null) return null;
  const externalId = String(idValue);
  const taskType = Number(obj.taskType ?? obj.taskTypeId ?? 0);
  const status = Number(obj.status ?? obj.taskStatus ?? 0);
  const name = String(obj.name ?? obj.taskName ?? externalId);
  return {
    id: externalId,
    externalId,
    name,
    description: (obj.description as string | undefined) ?? null,
    taskType,
    status,
    completedAt:
      (obj.completedAt as string | undefined) ??
      (obj.endTime as string | undefined) ??
      null,
    updatedAt: (obj.updatedAt as string | undefined) ?? null,
    createdAt: (obj.createdAt as string | undefined) ?? null,
  };
}

/** Try to read the worker-encoded category tag (`['ltc-interview', <category>]`)
 *  from a document detail, falling back to parsing the title suffix
 *  (`${task.name} - ${category}`). */
function deriveCategory(detail: DocumentDetail): string | null {
  let tags: string[] | null = null;
  if (Array.isArray(detail.tags)) {
    tags = detail.tags as string[];
  } else if (typeof detail.tags === 'string') {
    try {
      const parsed = JSON.parse(detail.tags) as unknown;
      if (Array.isArray(parsed)) tags = parsed as string[];
    } catch {
      // ignore
    }
  }
  if (tags) {
    const nonMeta = tags.find((t) => typeof t === 'string' && t !== 'ltc-interview');
    if (nonMeta) return nonMeta;
  }
  const dash = detail.title.lastIndexOf(' - ');
  if (dash >= 0) return detail.title.slice(dash + 3);
  return null;
}

function deriveReviewStatus(detail: DocumentDetail): ReviewStatus {
  if (isReviewStatus(detail.reviewStatus)) return detail.reviewStatus;
  return 'pending_review';
}

function previewBody(detail: DocumentDetail): string {
  return (
    detail.content ??
    detail.summary ??
    detail.fullText ??
    ''
  );
}

export function LtcInterviewsPage(): JSX.Element {
  const { locale, t } = useApp();
  const interviewKeys = t.channelvex?.ltc?.interviews;

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [tasks, setTasks] = useState<InterviewTask[]>([]);
  const [entryCounts, setEntryCounts] = useState<Record<string, number>>({});

  const [selectedTask, setSelectedTask] = useState<InterviewTask | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [entries, setEntries] = useState<InterviewEntry[]>([]);
  const [entriesLoading, setEntriesLoading] = useState(false);
  const [actingEntryId, setActingEntryId] = useState<string | null>(null);

  /** Pull completed interview tasks via the existing ListenME proxy.
   *  Server route hard-codes taskTypeId=7; we still client-filter for
   *  defence-in-depth in case the upstream MCP starts returning extras. */
  const fetchTasks = async (): Promise<void> => {
    try {
      setLoading(true);
      setError('');
      const tasksRes = await listenmeApi.getTasks({ status: 2, limit: 100 });
      const tasksPayload = unwrap<unknown>(tasksRes.data);
      const rawList = pickList(tasksPayload);
      const normalised = rawList
        .map(normaliseTask)
        .filter((t): t is InterviewTask => t !== null)
        .filter((t) => t.taskType === 7 && t.status === 2);

      // Pull interview-knowledge docs once to derive per-task entry counts.
      // The listing strips `reviewStatus` / `tags`, but we only need title
      // prefix matching for the badge.
      let docs: DocumentListItem[] = [];
      try {
        const docsRes = await documentIntelApi.getAll({
          docType: 'INTERVIEW_KNOWLEDGE',
          limit: 100,
        });
        const docsPayload = unwrap<{ documents?: DocumentListItem[] }>(
          docsRes.data,
        );
        docs = docsPayload?.documents ?? [];
      } catch {
        // INTERVIEW_KNOWLEDGE listing failure is non-fatal — counts default
        // to 0 and the user can still drill into a task to retry the fetch.
        docs = [];
      }

      const counts: Record<string, number> = {};
      for (const task of normalised) {
        counts[task.id] = docs.filter((d) =>
          typeof d.title === 'string' && d.title.startsWith(`${task.name} - `),
        ).length;
      }
      setTasks(normalised);
      setEntryCounts(counts);
    } catch (err) {
      setError(
        extractErrorMessage(
          err,
          interviewKeys?.error.fetchFailed ?? 'Failed to load interviews.',
        ),
      );
      setTasks([]);
      setEntryCounts({});
    } finally {
      setLoading(false);
    }
  };

  /** Populate the right-hand drawer with INTERVIEW_KNOWLEDGE entries for
   *  the selected task. The listing endpoint strips reviewStatus, so we
   *  fan out one detail fetch per matching document. Title-prefix match
   *  uses `${task.name} - ` (worker convention). */
  const fetchEntriesForTask = async (task: InterviewTask): Promise<void> => {
    try {
      setEntriesLoading(true);
      const docsRes = await documentIntelApi.getAll({
        docType: 'INTERVIEW_KNOWLEDGE',
        limit: 100,
      });
      const docsPayload = unwrap<{ documents?: DocumentListItem[] }>(
        docsRes.data,
      );
      const docs = docsPayload?.documents ?? [];
      const matched = docs.filter(
        (d) =>
          typeof d.title === 'string' &&
          d.title.startsWith(`${task.name} - `),
      );

      const details = await Promise.all(
        matched.map(async (doc) => {
          try {
            const detailRes = await documentIntelApi.getById(doc.id);
            const detail = unwrap<DocumentDetail>(detailRes.data);
            if (!detail) return null;
            return detail;
          } catch {
            return null;
          }
        }),
      );

      const next: InterviewEntry[] = [];
      for (const d of details) {
        if (!d) continue;
        next.push({
          id: d.id,
          title: d.title,
          category: deriveCategory(d),
          authorityLevel:
            typeof d.authorityLevel === 'number' ? d.authorityLevel : null,
          preview: truncate(previewBody(d), 200),
          reviewStatus: deriveReviewStatus(d),
          createdAt: d.createdAt ?? null,
        });
      }
      setEntries(next);
    } catch (err) {
      setEntries([]);
      message.error(
        extractErrorMessage(
          err,
          interviewKeys?.error.fetchFailed ?? 'Failed to load interview data.',
        ),
      );
    } finally {
      setEntriesLoading(false);
    }
  };

  useEffect(() => {
    void fetchTasks();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleOpenTask = (task: InterviewTask): void => {
    setSelectedTask(task);
    setDrawerOpen(true);
    void fetchEntriesForTask(task);
  };

  const handleCloseDrawer = (): void => {
    setDrawerOpen(false);
    setSelectedTask(null);
    setEntries([]);
  };

  const handleReview = async (
    entry: InterviewEntry,
    next: 'published' | 'rejected',
  ): Promise<void> => {
    if (!interviewKeys) return;
    try {
      setActingEntryId(entry.id);
      await ltcInterviewsApi.updateReviewStatus(entry.id, next);
      message.success(
        next === 'published'
          ? interviewKeys.success.approved
          : interviewKeys.success.rejected,
      );
      if (selectedTask) await fetchEntriesForTask(selectedTask);
      // Counts don't change (status flip only), but refresh totals anyway
      // so any concurrently created entries surface.
      void fetchTasks();
    } catch (err) {
      message.error(
        extractErrorMessage(err, interviewKeys.error.fetchFailed),
      );
    } finally {
      setActingEntryId(null);
    }
  };

  const taskColumns = useMemo(() => {
    if (!interviewKeys) return [];
    return [
      {
        title: interviewKeys.columns.taskName,
        dataIndex: 'name',
        key: 'name',
        render: (value: string, record: InterviewTask) => (
          <Button
            type="link"
            onClick={() => handleOpenTask(record)}
            style={{ paddingLeft: 0 }}
          >
            <Space>
              <FileSearchOutlined />
              <Text strong>{value || record.externalId}</Text>
            </Space>
          </Button>
        ),
      },
      {
        title: interviewKeys.columns.externalId,
        dataIndex: 'externalId',
        key: 'externalId',
        width: 160,
        render: (value: string) => (
          <Tooltip title={value}>
            <Text style={{ fontFamily: 'var(--font-mono, monospace)', fontSize: 12 }}>
              {value}
            </Text>
          </Tooltip>
        ),
      },
      {
        title: interviewKeys.columns.completedAt,
        dataIndex: 'completedAt',
        key: 'completedAt',
        width: 180,
        render: (value: string | null, record: InterviewTask) => {
          const ts = value ?? record.updatedAt ?? record.createdAt ?? null;
          return ts ? (
            <Text style={{ fontSize: 12 }}>{formatDateTime(ts, locale)}</Text>
          ) : (
            <Text type="secondary">—</Text>
          );
        },
      },
      {
        title: interviewKeys.columns.entryCount,
        key: 'entryCount',
        width: 120,
        align: 'center' as const,
        render: (_: unknown, record: InterviewTask) => (
          <Tag color={entryCounts[record.id] ? 'blue' : 'default'}>
            {entryCounts[record.id] ?? 0}
          </Tag>
        ),
      },
    ];
    // handleOpenTask is intentionally omitted — it doesn't depend on render
    // state and re-creating the columns array on every click would defeat the
    // useMemo. Mirrors the residents/incidents/high-stress pages.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [interviewKeys, entryCounts, locale]);

  if (!interviewKeys) {
    return (
      <div style={{ padding: 48, textAlign: 'center' }}>
        <Spin size="large" />
      </div>
    );
  }

  const renderAuthorityLevel = (level: number | null): string | null => {
    if (level === 1) return interviewKeys.entry.authorityLevel.family;
    if (level === 2) return interviewKeys.entry.authorityLevel.staff;
    if (level === 3) return interviewKeys.entry.authorityLevel.guideline;
    return null;
  };

  const renderReviewStatusTag = (status: ReviewStatus): React.ReactNode => {
    const labelMap = {
      pending_review: interviewKeys.entry.reviewStatus.pendingReview,
      published: interviewKeys.entry.reviewStatus.published,
      rejected: interviewKeys.entry.reviewStatus.rejected,
    };
    return <Tag color={REVIEW_STATUS_COLOR[status]}>{labelMap[status]}</Tag>;
  };

  return (
    <div>
      <div className="page-title-section" style={{ marginBottom: 24 }}>
        <Title level={2} style={{ margin: 0 }}>
          <FileSearchOutlined style={{ marginRight: 12 }} />
          {interviewKeys.pageTitle}
        </Title>
        <Paragraph type="secondary" style={{ marginTop: 8, marginBottom: 0 }}>
          {interviewKeys.helpText.intro}
        </Paragraph>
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
              <Button icon={<ReloadOutlined />} onClick={() => void fetchTasks()}>
                {t.common.refresh}
              </Button>
            </Space>
          </div>
        </div>

        {loading ? (
          <div style={{ textAlign: 'center', padding: '50px 0' }}>
            <Spin size="large" />
          </div>
        ) : tasks.length === 0 ? (
          <Empty
            description={interviewKeys.empty.noInterviews}
            style={{ padding: '60px 0' }}
          />
        ) : (
          <Table<InterviewTask>
            className="b2b-table"
            dataSource={tasks}
            columns={taskColumns}
            rowKey="id"
            pagination={
              tasks.length > 20
                ? { pageSize: 20, showSizeChanger: false }
                : false
            }
            size="middle"
            scroll={{ x: 800 }}
          />
        )}
      </div>

      <Drawer
        title={selectedTask?.name ?? interviewKeys.pageTitle}
        open={drawerOpen}
        onClose={handleCloseDrawer}
        width={640}
        destroyOnClose
      >
        {entriesLoading ? (
          <div style={{ textAlign: 'center', padding: '40px 0' }}>
            <Spin />
          </div>
        ) : entries.length === 0 ? (
          <Empty description={interviewKeys.empty.noInterviews} />
        ) : (
          <List<InterviewEntry>
            dataSource={entries}
            renderItem={(entry) => (
              <List.Item
                key={entry.id}
                actions={[
                  <Button
                    key="approve"
                    type="primary"
                    size="small"
                    icon={<CheckOutlined />}
                    disabled={entry.reviewStatus === 'published'}
                    loading={actingEntryId === entry.id}
                    onClick={() => void handleReview(entry, 'published')}
                  >
                    {interviewKeys.actions.approve}
                  </Button>,
                  <Button
                    key="reject"
                    danger
                    size="small"
                    icon={<CloseOutlined />}
                    disabled={entry.reviewStatus === 'rejected'}
                    loading={actingEntryId === entry.id}
                    onClick={() => void handleReview(entry, 'rejected')}
                  >
                    {interviewKeys.actions.reject}
                  </Button>,
                ]}
              >
                <List.Item.Meta
                  title={
                    <Space wrap size="small">
                      <Text strong>{entry.title}</Text>
                      {renderReviewStatusTag(entry.reviewStatus)}
                    </Space>
                  }
                  description={
                    <Space direction="vertical" size={4} style={{ width: '100%' }}>
                      <Space wrap size="small">
                        {entry.category && (
                          <Tag color="purple">{entry.category}</Tag>
                        )}
                        {renderAuthorityLevel(entry.authorityLevel) && (
                          <Tag color="geekblue">
                            {renderAuthorityLevel(entry.authorityLevel)}
                          </Tag>
                        )}
                      </Space>
                      <Paragraph
                        style={{ marginBottom: 0, whiteSpace: 'pre-wrap' }}
                      >
                        {entry.preview || '—'}
                      </Paragraph>
                    </Space>
                  }
                />
              </List.Item>
            )}
          />
        )}
      </Drawer>
    </div>
  );
}

export default LtcInterviewsPage;
