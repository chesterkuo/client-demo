/**
 * LectureIngestTab — Phase 2 follow-up to Lane G
 * ================================================
 *
 * Tenant-admin-or-platform surface for queueing class lecture ingest jobs.
 *
 * Form:
 *   - classId       (required, opaque grouping string)
 *   - className     (optional, human label)
 *   - teacherName   (optional, fed to the teacher style miner)
 *   - language      (optional BCP-47, defaults to zh)
 *   - media file    (mp4/wav/mp3/etc.)
 *   - slide file    (pptx/pdf/docx)
 *   At least one of media/slide must be provided.
 *
 * After submit, a job row appears in the "Recent jobs" table with per-stage
 * status. The leader-only orchestrator (lib/tutor-ingest/orchestrator.ts)
 * picks up `status='pending'` rows; this surface only writes the row +
 * persists the files via POST /api/v1/tutor/lecture-ingest.
 */
import React from 'react';
import {
  Alert,
  Button,
  Card,
  Form,
  Input,
  Space,
  Spin,
  Table,
  Tag,
  Typography,
  Upload,
  message,
  type UploadProps,
  type TablePaginationConfig,
} from 'antd';
import {
  CloudUploadOutlined,
  ReloadOutlined,
  UploadOutlined,
  InboxOutlined,
} from '@ant-design/icons';
import type { ColumnsType } from 'antd/es/table';
import dayjs from 'dayjs';
import { useApp } from '../../../../contexts/AppContext';
import { tutorApi, type TutorIngestJob } from '../../../../lib/api';

const { Dragger } = Upload;

interface FormState {
  classId: string;
  className: string;
  teacherName: string;
  language: string;
}

const DEFAULT_FORM: FormState = {
  classId: '',
  className: '',
  teacherName: '',
  language: 'zh',
};

const STATUS_COLORS: Record<string, string> = {
  pending: 'default',
  running: 'processing',
  succeeded: 'success',
  failed: 'error',
  cancelled: 'warning',
};

export function LectureIngestTab({ embedded = true }: { embedded?: boolean } = {}) {
  const { t } = useApp();
  const li = t.channelVex?.tutor?.lectureIngest;

  const [form, setForm] = React.useState<FormState>(DEFAULT_FORM);
  const [mediaFile, setMediaFile] = React.useState<File | null>(null);
  const [slideFile, setSlideFile] = React.useState<File | null>(null);
  const [submitting, setSubmitting] = React.useState(false);

  const [jobs, setJobs] = React.useState<TutorIngestJob[]>([]);
  const [loadingJobs, setLoadingJobs] = React.useState(false);
  const [page, setPage] = React.useState(1);
  const [pageSize, setPageSize] = React.useState(20);
  const [total, setTotal] = React.useState(0);

  const loadJobs = React.useCallback(
    (p: number, ps: number) => {
      setLoadingJobs(true);
      tutorApi
        .listLectureIngestJobs({ page: p, pageSize: ps })
        .then((r) => {
          const data = r.data.data;
          setJobs(data.items);
          setTotal(data.total);
          setPage(p);
          setPageSize(ps);
        })
        .catch(() => {
          // Defer to existing toast on submit; list-load failures are
          // non-actionable and clutter the UI.
        })
        .finally(() => setLoadingJobs(false));
    },
    [],
  );

  React.useEffect(() => {
    loadJobs(1, 20);
  }, [loadJobs]);

  const onSubmit = async () => {
    if (!form.classId.trim()) {
      message.error(li?.fields?.classIdHelp ?? 'classId is required');
      return;
    }
    if (!mediaFile && !slideFile) {
      message.error(li?.atLeastOneFile ?? 'Upload at least one of media or slide');
      return;
    }
    setSubmitting(true);
    try {
      await tutorApi.triggerLectureIngest({
        classId: form.classId.trim(),
        className: form.className.trim() || undefined,
        teacherName: form.teacherName.trim() || undefined,
        language: form.language.trim() || undefined,
        media: mediaFile ?? undefined,
        slide: slideFile ?? undefined,
      });
      message.success(li?.submitSuccess ?? 'Queued.');
      // Reset form + reload list.
      setForm(DEFAULT_FORM);
      setMediaFile(null);
      setSlideFile(null);
      loadJobs(1, pageSize);
    } catch (err: unknown) {
      const m =
        (err as { response?: { data?: { error?: { message?: string } } } })
          ?.response?.data?.error?.message ?? li?.submitError ?? 'Submit failed';
      message.error(m);
    } finally {
      setSubmitting(false);
    }
  };

  const mediaUploadProps: UploadProps = {
    multiple: false,
    maxCount: 1,
    beforeUpload: (file) => {
      setMediaFile(file as File);
      return false; // prevent auto-upload — we collect into state and submit on click.
    },
    onRemove: () => {
      setMediaFile(null);
    },
    fileList: mediaFile
      ? [{
          uid: 'media-0',
          name: mediaFile.name,
          status: 'done' as const,
          size: mediaFile.size,
        }]
      : [],
    accept: '.mp4,.mov,.m4a,.mp3,.wav,.webm',
  };
  const slideUploadProps: UploadProps = {
    multiple: false,
    maxCount: 1,
    beforeUpload: (file) => {
      setSlideFile(file as File);
      return false;
    },
    onRemove: () => {
      setSlideFile(null);
    },
    fileList: slideFile
      ? [{
          uid: 'slide-0',
          name: slideFile.name,
          status: 'done' as const,
          size: slideFile.size,
        }]
      : [],
    accept: '.pptx,.pdf,.docx,.md',
  };

  const columns: ColumnsType<TutorIngestJob> = [
    {
      title: li?.columns?.createdAt ?? 'Submitted',
      dataIndex: 'createdAt',
      key: 'createdAt',
      width: 170,
      render: (v: string) => (v ? dayjs(v).format('YYYY-MM-DD HH:mm') : '—'),
    },
    {
      title: li?.columns?.classId ?? 'Class ID',
      dataIndex: 'classId',
      key: 'classId',
      width: 160,
      render: (v: string | null) => v ?? '—',
    },
    {
      title: li?.columns?.className ?? 'Class name',
      key: 'className',
      width: 200,
      render: (_v, row) => row.metadataJson?.className ?? '—',
    },
    {
      title: li?.columns?.teacherName ?? 'Teacher',
      key: 'teacherName',
      width: 160,
      render: (_v, row) => row.metadataJson?.teacherName ?? '—',
    },
    {
      title: li?.columns?.status ?? 'Status',
      dataIndex: 'status',
      key: 'status',
      width: 140,
      render: (v: string) => {
        const labels = li?.statusLabels ?? {};
        const key = v as keyof typeof labels;
        const label = (labels as Record<string, string>)[key] ?? v;
        const color = STATUS_COLORS[v] ?? 'default';
        return <Tag color={color}>{label}</Tag>;
      },
    },
    {
      title: li?.columns?.stages ?? 'Stages',
      key: 'stages',
      render: (_v, row) => (
        <Space wrap size={[4, 4]}>
          {row.stages.length === 0 ? (
            <Typography.Text type="secondary">—</Typography.Text>
          ) : (
            row.stages.map((s) => (
              <Tag
                key={s.id}
                color={STATUS_COLORS[s.status] ?? 'default'}
                style={{ marginInlineEnd: 0 }}
              >
                {s.name}
              </Tag>
            ))
          )}
        </Space>
      ),
    },
  ];

  const pagination: TablePaginationConfig = {
    current: page,
    pageSize,
    total,
    showSizeChanger: true,
    pageSizeOptions: ['10', '20', '50', '100'],
  };

  return (
    <div style={embedded ? undefined : { padding: 24 }}>
      {!embedded && (
        <Space direction="vertical" size={4} style={{ marginBottom: 16 }}>
          <Typography.Title level={3} style={{ margin: 0 }}>
            {li?.pageTitle ?? 'Lecture Ingest'}
          </Typography.Title>
          <Typography.Paragraph type="secondary" style={{ margin: 0 }}>
            {li?.subtitle ?? ''}
          </Typography.Paragraph>
        </Space>
      )}

      <Card
        title={
          <Space>
            <CloudUploadOutlined />
            {li?.uploadSection?.title ?? 'Upload a lecture'}
          </Space>
        }
        style={{ marginBottom: 16 }}
      >
        <Typography.Paragraph type="secondary">
          {li?.uploadSection?.description ?? ''}
        </Typography.Paragraph>
        <Form layout="vertical" disabled={submitting}>
          <Form.Item
            label={li?.fields?.classId ?? 'Class ID'}
            help={li?.fields?.classIdHelp}
            required
          >
            <Input
              value={form.classId}
              onChange={(e) => setForm({ ...form, classId: e.target.value })}
              placeholder="e.g. hahow-history-2026-spring"
              maxLength={120}
            />
          </Form.Item>
          <Form.Item
            label={li?.fields?.className ?? 'Class name'}
            help={li?.fields?.classNameHelp}
          >
            <Input
              value={form.className}
              onChange={(e) => setForm({ ...form, className: e.target.value })}
              maxLength={200}
            />
          </Form.Item>
          <Form.Item
            label={li?.fields?.teacherName ?? 'Teacher name'}
            help={li?.fields?.teacherNameHelp}
          >
            <Input
              value={form.teacherName}
              onChange={(e) => setForm({ ...form, teacherName: e.target.value })}
              maxLength={200}
            />
          </Form.Item>
          <Form.Item
            label={li?.fields?.language ?? 'Language'}
            help={li?.fields?.languageHelp}
          >
            <Input
              value={form.language}
              onChange={(e) => setForm({ ...form, language: e.target.value })}
              placeholder="zh / zh-TW / en / en-US"
              maxLength={10}
              style={{ maxWidth: 200 }}
            />
          </Form.Item>

          <Form.Item
            label={li?.media?.label ?? 'Lecture media'}
            help={li?.media?.help}
          >
            <Dragger {...mediaUploadProps} style={{ padding: 16 }}>
              <p className="ant-upload-drag-icon">
                <InboxOutlined />
              </p>
              <p className="ant-upload-text">
                {li?.media?.dragHint ?? 'Click or drag media file'}
              </p>
            </Dragger>
          </Form.Item>

          <Form.Item
            label={li?.slide?.label ?? 'Slides / handout'}
            help={li?.slide?.help}
          >
            <Dragger {...slideUploadProps} style={{ padding: 16 }}>
              <p className="ant-upload-drag-icon">
                <InboxOutlined />
              </p>
              <p className="ant-upload-text">
                {li?.slide?.dragHint ?? 'Click or drag slide file'}
              </p>
            </Dragger>
          </Form.Item>

          <Button
            type="primary"
            icon={<UploadOutlined />}
            onClick={onSubmit}
            loading={submitting}
            disabled={!form.classId.trim() || (!mediaFile && !slideFile)}
          >
            {li?.submitButton ?? 'Queue ingest job'}
          </Button>
        </Form>
      </Card>

      <Card
        title={li?.recentJobsSection?.title ?? 'Recent ingest jobs'}
        extra={
          <Button
            icon={<ReloadOutlined />}
            onClick={() => loadJobs(page, pageSize)}
            disabled={loadingJobs}
            size="small"
          >
            {li?.recentJobsSection?.refresh ?? 'Refresh'}
          </Button>
        }
      >
        {loadingJobs && jobs.length === 0 ? (
          <div style={{ textAlign: 'center', padding: 24 }}>
            <Spin />
          </div>
        ) : (
          <Table<TutorIngestJob>
            rowKey="id"
            loading={loadingJobs}
            columns={columns}
            dataSource={jobs}
            pagination={pagination}
            onChange={(p) =>
              loadJobs(p.current ?? 1, p.pageSize ?? 20)
            }
            locale={{
              emptyText: li?.recentJobsSection?.empty ?? 'No ingest jobs yet.',
            }}
          />
        )}
      </Card>
    </div>
  );
}

export default LectureIngestTab;
