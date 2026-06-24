/**
 * Tutor Image Admin — Phase 2 D4 (Item #6 PR-B).
 *
 * Two tabs:
 *   1. Images — paginated grid of generated images with soft-delete /
 *      restore actions. Tenant_admin sees own tenant only; platform_admin
 *      sees all (and can filter by tenantId).
 *   2. Prompt Blacklist — list + add + delete entries. `regex` matchType
 *      is hidden for tenant_admin (server returns 403 even if forced).
 *
 * Access: requireTenantAdminOrPlatform on every endpoint server-side.
 */
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Button,
  Card,
  Form,
  Input,
  Modal,
  Popconfirm,
  Radio,
  Select,
  Space,
  Table,
  Tabs,
  Tag,
  Typography,
  message,
} from 'antd';
import {
  DeleteOutlined,
  PlusOutlined,
  ReloadOutlined,
  UndoOutlined,
  EyeOutlined,
  ExclamationCircleOutlined,
} from '@ant-design/icons';
import type { ColumnsType } from 'antd/es/table';
import { useApp } from '@/contexts/AppContext';
import { isPlatformOperatorFromStorage } from '@/lib/auth/role-helpers';
import {
  tutorImageAdminApi,
  type TutorImageAdminRow,
  type TutorImageBlacklistRow,
  type TutorImageCleanupPreview,
  type TutorImageCleanupPreviewTenant,
  type TutorImageCleanupExecuteResult,
} from '@/lib/api';

const { Title, Paragraph, Text } = Typography;

interface BlacklistFormValues {
  pattern: string;
  matchType: 'substring' | 'regex';
  reason?: string;
  scope: 'tenant' | 'platform';
}

export default function TutorImagesAdminPage() {
  const { t, tenantRole } = useApp();
  const labels = t.admin?.tutorImages;
  const isPlatformAdmin = isPlatformOperatorFromStorage();
  const hasAccess = isPlatformAdmin || tenantRole === 'tenant_admin';

  const [activeTab, setActiveTab] = useState<string>('images');

  // Images tab state
  const [imageRows, setImageRows] = useState<TutorImageAdminRow[]>([]);
  const [imageLoading, setImageLoading] = useState(false);
  const [imageCursor, setImageCursor] = useState<string | null>(null);
  const [filterTrigger, setFilterTrigger] = useState<string | undefined>();
  const [filterConcept, setFilterConcept] = useState<string>('');
  const [filterIncludeDeleted, setFilterIncludeDeleted] = useState(false);

  // Blacklist tab state
  const [blRows, setBlRows] = useState<TutorImageBlacklistRow[]>([]);
  const [blLoading, setBlLoading] = useState(false);
  const [blModalOpen, setBlModalOpen] = useState(false);
  const [blForm] = Form.useForm<BlacklistFormValues>();

  // Phase 2 D5 — cleanup dry-run preview modal state
  const [cleanupOpen, setCleanupOpen] = useState(false);
  const [cleanupLoading, setCleanupLoading] = useState(false);
  const [cleanupData, setCleanupData] = useState<TutorImageCleanupPreview | null>(null);
  // Phase 2 D6 — execute-confirm dialog state
  const [executeConfirmOpen, setExecuteConfirmOpen] = useState(false);
  const [executing, setExecuting] = useState(false);
  const [executeResult, setExecuteResult] = useState<TutorImageCleanupExecuteResult | null>(null);

  const loadImages = useCallback(
    async (resetCursor = true) => {
      if (!hasAccess) return;
      setImageLoading(true);
      try {
        const res = await tutorImageAdminApi.list({
          cursor: resetCursor ? undefined : imageCursor ?? undefined,
          take: 50,
          triggeredBy: filterTrigger,
          conceptId: filterConcept.trim() || undefined,
          includeDeleted: filterIncludeDeleted,
        });
        const payload = res.data.data;
        setImageRows((prev) =>
          resetCursor ? payload.items : [...prev, ...payload.items],
        );
        setImageCursor(payload.nextCursor);
      } catch (err: any) {
        message.error(labels?.toastError ?? 'Operation failed');
      } finally {
        setImageLoading(false);
      }
    },
    [filterTrigger, filterConcept, filterIncludeDeleted, imageCursor, hasAccess, labels],
  );

  const loadBlacklist = useCallback(async () => {
    if (!hasAccess) return;
    setBlLoading(true);
    try {
      const res = await tutorImageAdminApi.listBlacklist();
      setBlRows(res.data.data.items);
    } catch {
      message.error(labels?.toastError ?? 'Operation failed');
    } finally {
      setBlLoading(false);
    }
  }, [hasAccess, labels]);

  useEffect(() => {
    if (activeTab === 'images') void loadImages(true);
    if (activeTab === 'blacklist') void loadBlacklist();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab]);

  const handleSoftDelete = async (row: TutorImageAdminRow) => {
    try {
      await tutorImageAdminApi.softDelete(row.id);
      message.success(labels?.toastDeleted ?? 'Image soft-deleted');
      await loadImages(true);
    } catch {
      message.error(labels?.toastError ?? 'Operation failed');
    }
  };

  const handleRestore = async (row: TutorImageAdminRow) => {
    try {
      await tutorImageAdminApi.restore(row.id);
      message.success(labels?.toastRestored ?? 'Image restored');
      await loadImages(true);
    } catch {
      message.error(labels?.toastError ?? 'Operation failed');
    }
  };

  const handleBlacklistAdd = async (values: BlacklistFormValues) => {
    try {
      await tutorImageAdminApi.addBlacklist({
        pattern: values.pattern,
        matchType: values.matchType,
        reason: values.reason,
        tenantId: values.scope === 'platform' ? null : undefined,
      });
      message.success(labels?.toastBlacklistCreated ?? 'Blacklist entry added');
      blForm.resetFields();
      setBlModalOpen(false);
      await loadBlacklist();
    } catch (err: any) {
      const msg = err?.response?.data?.error?.message ?? labels?.toastError ?? 'Operation failed';
      message.error(msg);
    }
  };

  const handleBlacklistDelete = async (row: TutorImageBlacklistRow) => {
    try {
      await tutorImageAdminApi.deleteBlacklist(row.id);
      message.success(labels?.toastBlacklistDeleted ?? 'Blacklist entry removed');
      await loadBlacklist();
    } catch {
      message.error(labels?.toastError ?? 'Operation failed');
    }
  };

  const openCleanupPreview = async () => {
    setCleanupOpen(true);
    setCleanupLoading(true);
    setCleanupData(null);
    setExecuteResult(null);
    try {
      const res = await tutorImageAdminApi.cleanupPreview();
      setCleanupData(res.data.data);
    } catch {
      message.error(labels?.toastError ?? 'Operation failed');
      setCleanupOpen(false);
    } finally {
      setCleanupLoading(false);
    }
  };

  const runCleanupExecute = async () => {
    setExecuting(true);
    try {
      const res = await tutorImageAdminApi.cleanupExecute({});
      setExecuteResult(res.data.data);
      message.success(labels?.cleanupExecuteToastSuccess ?? 'Cleanup completed');
      // Refresh preview + image list so the admin sees the post-run state.
      try {
        const preview = await tutorImageAdminApi.cleanupPreview();
        setCleanupData(preview.data.data);
      } catch {
        /* preview refresh is best-effort */
      }
      void loadImages(true);
    } catch {
      message.error(labels?.cleanupExecuteToastFail ?? 'Cleanup failed');
    } finally {
      setExecuting(false);
      setExecuteConfirmOpen(false);
    }
  };

  const formatExecuteSummary = (r: TutorImageCleanupExecuteResult): string => {
    const template =
      labels?.cleanupExecuteResultSummary ??
      'Soft-deleted {soft} · Hard-deleted {hard} ({bytes} freed)';
    return template
      .replace('{soft}', String(r.softDelete.softDeleted))
      .replace('{hard}', String(r.hardDelete.rowsDeleted))
      .replace('{bytes}', formatBytes(r.hardDelete.bytesFreed));
  };

  const formatBytes = (n: number): string => {
    if (n < 1024) return `${n} B`;
    if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
    if (n < 1024 * 1024 * 1024) return `${(n / (1024 * 1024)).toFixed(1)} MB`;
    return `${(n / (1024 * 1024 * 1024)).toFixed(2)} GB`;
  };

  const cleanupColumns = useMemo<ColumnsType<TutorImageCleanupPreviewTenant>>(
    () => [
      { title: 'Tenant', dataIndex: 'tenantId', key: 'tenantId', ellipsis: true },
      {
        title: labels?.cleanupColLiveBytes ?? 'Live size',
        dataIndex: 'totalBytes',
        key: 'totalBytes',
        render: (v: number, row) => (
          <Space direction="vertical" size={0}>
            <span>
              {formatBytes(v)} / {formatBytes(row.thresholdBytes)}
            </span>
            {row.overByBytes > 0 && (
              <Text type="danger" style={{ fontSize: 12 }}>
                {(labels?.cleanupOverBy ?? 'Over by {bytes}').replace(
                  '{bytes}',
                  formatBytes(row.overByBytes),
                )}
              </Text>
            )}
          </Space>
        ),
      },
      {
        title: labels?.cleanupColCandidates ?? 'Candidates',
        dataIndex: 'candidates',
        key: 'candidates',
        render: (c: TutorImageCleanupPreviewTenant['candidates']) => (
          <Space direction="vertical" size={0}>
            <span>
              {c.count} ({formatBytes(c.totalCandidateBytes)})
            </span>
            {c.sampleIds.length > 0 && (
              <Text type="secondary" style={{ fontSize: 11 }}>
                e.g. {c.sampleIds.slice(0, 3).join(', ')}
                {c.sampleIds.length > 3 ? '…' : ''}
              </Text>
            )}
          </Space>
        ),
      },
      {
        title: labels?.cleanupColHardPending ?? 'Hard-delete pending',
        dataIndex: 'hardDeletePending',
        key: 'hardDeletePending',
        render: (h: TutorImageCleanupPreviewTenant['hardDeletePending']) =>
          h.count === 0 ? (
            <Text type="secondary">—</Text>
          ) : (
            <span>
              {h.count} ({formatBytes(h.totalBytes)})
            </span>
          ),
      },
    ],
    [labels],
  );

  const imageColumns = useMemo<ColumnsType<TutorImageAdminRow>>(
    () => [
      {
        title: labels?.colPrompt ?? 'Prompt',
        dataIndex: 'scenePrompt',
        key: 'prompt',
        ellipsis: true,
        render: (text: string, row) => (
          <Space size="small" align="start">
            <a href={row.imageUrl} target="_blank" rel="noopener noreferrer">
              <img
                src={row.imageUrl}
                alt={text.slice(0, 80)}
                style={{ width: 80, height: 'auto', borderRadius: 4 }}
                loading="lazy"
              />
            </a>
            <span>{text.length > 200 ? `${text.slice(0, 200)}…` : text}</span>
          </Space>
        ),
      },
      {
        title: labels?.colTrigger ?? 'Trigger',
        dataIndex: 'triggeredBy',
        key: 'triggeredBy',
        width: 130,
        render: (v: string) => <Tag>{v}</Tag>,
      },
      {
        title: labels?.colSize ?? 'Size',
        key: 'size',
        width: 110,
        render: (_v, row) =>
          row.width && row.height ? `${row.width}×${row.height} ${row.format ?? ''}` : '—',
      },
      {
        title: labels?.colCreated ?? 'Created',
        dataIndex: 'createdAt',
        key: 'createdAt',
        width: 170,
        render: (v: string) => new Date(v).toLocaleString(),
      },
      {
        title: labels?.colDeleted ?? 'Deleted',
        dataIndex: 'deletedAt',
        key: 'deletedAt',
        width: 170,
        render: (v: string | null) =>
          v ? <Tag color="warning">{new Date(v).toLocaleString()}</Tag> : <Text type="secondary">—</Text>,
      },
      {
        title: labels?.colActions ?? 'Actions',
        key: 'actions',
        width: 180,
        render: (_v, row) =>
          row.deletedAt ? (
            <Button
              size="small"
              icon={<UndoOutlined />}
              onClick={() => handleRestore(row)}
            >
              {labels?.actionRestore ?? 'Restore'}
            </Button>
          ) : (
            <Popconfirm
              title={labels?.confirmSoftDelete ?? 'Soft delete this image?'}
              onConfirm={() => handleSoftDelete(row)}
            >
              <Button danger size="small" icon={<DeleteOutlined />}>
                {labels?.actionSoftDelete ?? 'Soft delete'}
              </Button>
            </Popconfirm>
          ),
      },
    ],
    [labels],
  );

  const blacklistColumns = useMemo<ColumnsType<TutorImageBlacklistRow>>(
    () => [
      {
        title: labels?.blacklistPatternLabel ?? 'Pattern',
        dataIndex: 'pattern',
        key: 'pattern',
        ellipsis: true,
      },
      {
        title: labels?.blacklistMatchTypeLabel ?? 'Match',
        dataIndex: 'matchType',
        key: 'matchType',
        width: 120,
        render: (v: string) =>
          v === 'regex' ? (
            <Tag color="purple">{labels?.blacklistMatchRegex ?? 'Regex'}</Tag>
          ) : (
            <Tag>{labels?.blacklistMatchSubstring ?? 'Substring'}</Tag>
          ),
      },
      {
        title: labels?.blacklistScopeLabel ?? 'Scope',
        dataIndex: 'tenantId',
        key: 'scope',
        width: 150,
        render: (v: string | null) =>
          v === null ? (
            <Tag color="blue">{labels?.blacklistScopePlatform ?? 'Platform-wide'}</Tag>
          ) : (
            <Tag>{labels?.blacklistScopeTenant ?? 'Tenant'}</Tag>
          ),
      },
      {
        title: labels?.blacklistReasonLabel ?? 'Reason',
        dataIndex: 'reason',
        key: 'reason',
        ellipsis: true,
        render: (v: string | null) => (v ? v : <Text type="secondary">—</Text>),
      },
      {
        title: labels?.blacklistColCreatedBy ?? 'Created by',
        dataIndex: 'createdBy',
        key: 'createdBy',
        width: 200,
        ellipsis: true,
      },
      {
        title: labels?.colCreated ?? 'Created',
        dataIndex: 'createdAt',
        key: 'createdAt',
        width: 170,
        render: (v: string) => new Date(v).toLocaleString(),
      },
      {
        title: labels?.colActions ?? 'Actions',
        key: 'actions',
        width: 110,
        render: (_v, row) => (
          <Popconfirm
            title={labels?.blacklistConfirmDelete ?? 'Remove this blacklist entry?'}
            onConfirm={() => handleBlacklistDelete(row)}
          >
            <Button danger size="small" icon={<DeleteOutlined />} />
          </Popconfirm>
        ),
      },
    ],
    [labels],
  );

  if (!hasAccess) {
    return (
      <Card>
        <Alert
          type="warning"
          showIcon
          message="Access denied"
          description="This page requires tenant_admin or platform_admin role."
        />
      </Card>
    );
  }

  return (
    <Space direction="vertical" size="middle" style={{ display: 'flex', width: '100%' }}>
      <Card>
        <Title level={3} style={{ marginTop: 0 }}>
          {labels?.title ?? 'Tutor Image Library'}
        </Title>
        <Paragraph type="secondary">
          {labels?.subtitle ?? 'Review tutor-generated images and manage prompt blacklist.'}
        </Paragraph>
      </Card>

      <Tabs
        activeKey={activeTab}
        onChange={setActiveTab}
        items={[
          {
            key: 'images',
            label: labels?.tabImages ?? 'Images',
            children: (
              <Card>
                <Space style={{ marginBottom: 16, flexWrap: 'wrap' }}>
                  <Select
                    placeholder={labels?.filterTrigger ?? 'Trigger'}
                    allowClear
                    style={{ width: 180 }}
                    value={filterTrigger}
                    onChange={(v) => setFilterTrigger(v)}
                    options={[
                      { value: 'socratic', label: 'socratic' },
                      { value: 'postclass', label: 'postclass' },
                      { value: 'debate', label: 'debate' },
                      { value: 'student_request', label: 'student_request' },
                      { value: 'admin-preview', label: 'admin-preview' },
                    ]}
                  />
                  <Input
                    placeholder={labels?.filterConcept ?? 'Concept ID'}
                    allowClear
                    style={{ width: 220 }}
                    value={filterConcept}
                    onChange={(e) => setFilterConcept(e.target.value)}
                  />
                  <Radio.Group
                    value={filterIncludeDeleted ? 'all' : 'live'}
                    onChange={(e) => setFilterIncludeDeleted(e.target.value === 'all')}
                  >
                    <Radio.Button value="live">Live</Radio.Button>
                    <Radio.Button value="all">
                      {labels?.filterIncludeDeleted ?? 'Include deleted'}
                    </Radio.Button>
                  </Radio.Group>
                  <Button
                    icon={<ReloadOutlined />}
                    onClick={() => loadImages(true)}
                    loading={imageLoading}
                  >
                    {labels?.filterRefresh ?? 'Refresh'}
                  </Button>
                  <Button icon={<EyeOutlined />} onClick={openCleanupPreview}>
                    {labels?.cleanupPreviewButton ?? 'Cleanup preview'}
                  </Button>
                </Space>
                <Table
                  rowKey="id"
                  size="small"
                  loading={imageLoading}
                  columns={imageColumns}
                  dataSource={imageRows}
                  pagination={false}
                  locale={{ emptyText: labels?.emptyImages ?? 'No images yet.' }}
                />
                {imageCursor && (
                  <div style={{ marginTop: 12, textAlign: 'center' }}>
                    <Button onClick={() => loadImages(false)} loading={imageLoading}>
                      Load more
                    </Button>
                  </div>
                )}
              </Card>
            ),
          },
          {
            key: 'blacklist',
            label: labels?.tabBlacklist ?? 'Prompt Blacklist',
            children: (
              <Card>
                <Space style={{ marginBottom: 16 }}>
                  <Button
                    type="primary"
                    icon={<PlusOutlined />}
                    onClick={() => setBlModalOpen(true)}
                  >
                    {labels?.blacklistAddButton ?? 'Add entry'}
                  </Button>
                  <Button
                    icon={<ReloadOutlined />}
                    onClick={loadBlacklist}
                    loading={blLoading}
                  >
                    {labels?.filterRefresh ?? 'Refresh'}
                  </Button>
                </Space>
                <Table
                  rowKey="id"
                  size="small"
                  loading={blLoading}
                  columns={blacklistColumns}
                  dataSource={blRows}
                  pagination={false}
                  locale={{ emptyText: labels?.emptyBlacklist ?? 'No blacklist entries yet.' }}
                />
              </Card>
            ),
          },
        ]}
      />

      <Modal
        title={labels?.cleanupPreviewTitle ?? 'Cleanup dry-run preview'}
        open={cleanupOpen}
        onCancel={() => setCleanupOpen(false)}
        footer={
          <Space>
            <Button onClick={() => setCleanupOpen(false)}>Close</Button>
            <Button
              danger
              type="primary"
              icon={<ExclamationCircleOutlined />}
              disabled={
                cleanupLoading ||
                !cleanupData ||
                cleanupData.tenants.every(
                  (t) => t.candidates.count === 0 && t.hardDeletePending.count === 0,
                )
              }
              onClick={() => setExecuteConfirmOpen(true)}
            >
              {labels?.cleanupExecuteButton ?? 'Run cleanup now'}
            </Button>
          </Space>
        }
        width={920}
      >
        <Paragraph type="secondary" style={{ marginTop: 0 }}>
          {labels?.cleanupPreviewSubtitle ??
            'What the cleanup cron would do on its next 24h tick. Read-only — nothing changes here.'}
        </Paragraph>
        <Table
          rowKey="tenantId"
          size="small"
          loading={cleanupLoading}
          columns={cleanupColumns}
          dataSource={cleanupData?.tenants ?? []}
          pagination={false}
          locale={{ emptyText: labels?.cleanupEmpty ?? 'No tenants in scope.' }}
        />
        {cleanupData && (
          <Text type="secondary" style={{ display: 'block', marginTop: 12, fontSize: 12 }}>
            Threshold: {formatBytes(cleanupData.thresholdBytes)} · LRU age: {cleanupData.lruDays}d ·
            Hard-delete grace: {cleanupData.graceDays}d · Generated:{' '}
            {new Date(cleanupData.ranAt).toLocaleString()}
          </Text>
        )}
        {executeResult && (
          <Alert
            type="success"
            showIcon
            style={{ marginTop: 12 }}
            message={labels?.cleanupExecuteToastSuccess ?? 'Cleanup completed'}
            description={formatExecuteSummary(executeResult)}
          />
        )}
      </Modal>

      <Modal
        title={labels?.cleanupConfirmTitle ?? 'Run cleanup immediately?'}
        open={executeConfirmOpen}
        onCancel={() => setExecuteConfirmOpen(false)}
        onOk={runCleanupExecute}
        okText={labels?.cleanupConfirmOk ?? 'Yes, run cleanup'}
        okButtonProps={{ danger: true, loading: executing }}
        confirmLoading={executing}
      >
        <Paragraph>
          {labels?.cleanupConfirmBody ??
            'This will soft-delete LRU candidates and hard-delete rows past the grace window for the current scope. Hard-deleted files are removed from disk and cannot be restored.'}
        </Paragraph>
      </Modal>

      <Modal
        title={labels?.blacklistAddButton ?? 'Add entry'}
        open={blModalOpen}
        onCancel={() => {
          setBlModalOpen(false);
          blForm.resetFields();
        }}
        onOk={() => blForm.submit()}
      >
        <Form<BlacklistFormValues>
          form={blForm}
          layout="vertical"
          initialValues={{ matchType: 'substring', scope: 'tenant' }}
          onFinish={handleBlacklistAdd}
        >
          <Form.Item
            name="pattern"
            label={labels?.blacklistPatternLabel ?? 'Pattern'}
            rules={[{ required: true, max: 200 }]}
          >
            <Input.TextArea autoSize={{ minRows: 2, maxRows: 6 }} maxLength={200} showCount />
          </Form.Item>
          <Form.Item
            name="matchType"
            label={labels?.blacklistMatchTypeLabel ?? 'Match type'}
          >
            <Radio.Group>
              <Radio value="substring">{labels?.blacklistMatchSubstring ?? 'Substring'}</Radio>
              <Radio value="regex" disabled={!isPlatformAdmin}>
                {labels?.blacklistMatchRegex ?? 'Regex'}
              </Radio>
            </Radio.Group>
          </Form.Item>
          {!isPlatformAdmin && (
            <Alert
              type="info"
              showIcon
              style={{ marginBottom: 16 }}
              message={labels?.blacklistRegexPlatformOnly ?? 'Regex patterns require platform_admin role.'}
            />
          )}
          <Form.Item name="reason" label={labels?.blacklistReasonLabel ?? 'Reason (optional)'}>
            <Input maxLength={500} />
          </Form.Item>
          <Form.Item name="scope" label={labels?.blacklistScopeLabel ?? 'Scope'}>
            <Radio.Group>
              <Radio value="tenant">{labels?.blacklistScopeTenant ?? 'This tenant only'}</Radio>
              <Radio value="platform" disabled={!isPlatformAdmin}>
                {labels?.blacklistScopePlatform ?? 'Platform-wide'}
              </Radio>
            </Radio.Group>
          </Form.Item>
        </Form>
      </Modal>
    </Space>
  );
}
