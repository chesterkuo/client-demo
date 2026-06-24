/**
 * StudentPreferencesList — Lane G G5
 * ===================================
 *
 * Read-only paginated list of TutorStudentPreferences for the active tenant.
 *
 * Backed by:
 *   GET /api/v1/channelvex/tenants/:id/tutor/student-preferences
 *     ?page=N&pageSize=M
 *
 * Phase 1 deliberately does not expose write controls — student preferences
 * are mutated through the chat-tool flow (Lane B `tutor` tools). When that
 * lands, this page can be extended with an edit drawer.
 */
import React from 'react';
import { useParams, Link } from 'react-router-dom';
import {
  Alert,
  Button,
  Card,
  Drawer,
  Form,
  Result,
  Select,
  Space,
  Spin,
  Switch,
  Table,
  Tag,
  TimePicker,
  Typography,
  message,
  type TablePaginationConfig,
} from 'antd';
import { EditOutlined } from '@ant-design/icons';
import type { ColumnsType } from 'antd/es/table';
import dayjs, { type Dayjs } from 'dayjs';
import { useApp } from '../../../../contexts/AppContext';
import {
  tutorApi,
  type TutorStudentPreferencesListItem,
} from '../../../../lib/api';

type ChannelKey = 'web' | 'line' | 'whatsapp_cloud' | 'telegram';
const CHANNEL_OPTIONS: ChannelKey[] = ['web', 'line', 'whatsapp_cloud', 'telegram'];

interface EditDraft {
  selfPracticeOptIn: boolean;
  postClassPushOptOut: boolean;
  quietHoursStart: Dayjs | null;
  quietHoursEnd: Dayjs | null;
  notificationChannels: ChannelKey[];
}

interface PageState {
  loading: boolean;
  error: string | null;
  items: TutorStudentPreferencesListItem[];
  total: number;
  page: number;
  pageSize: number;
}

const DEFAULT_PAGE_SIZE = 50;

function formatQuietHours(
  start: string | null,
  end: string | null,
  fallback: string,
): string {
  if (!start || !end) return fallback;
  return `${start}–${end}`;
}

export function StudentPreferencesList({
  tenantId: tenantIdProp,
  embedded = false,
}: { tenantId?: string; embedded?: boolean } = {}) {
  const params = useParams<{ tenantId: string }>();
  const tenantId = tenantIdProp ?? params.tenantId ?? null;
  const { t, activeTenantId } = useApp();
  // If we are on a tenant subdomain the URL might omit :tenantId; fall back
  // to AppContext's active tenant.
  const effectiveTenantId = tenantId ?? activeTenantId ?? null;
  const tw = t.channelVex?.tutor?.studentPrefs;

  const [state, setState] = React.useState<PageState>({
    loading: true,
    error: null,
    items: [],
    total: 0,
    page: 1,
    pageSize: DEFAULT_PAGE_SIZE,
  });

  // Edit drawer state — populated below `load` so the save handler can
  // refer to `load` after it's been declared.
  const [editing, setEditing] = React.useState<TutorStudentPreferencesListItem | null>(null);
  const [draft, setDraft] = React.useState<EditDraft | null>(null);
  const [saving, setSaving] = React.useState(false);
  const HHMM = 'HH:mm';

  const load = React.useCallback(
    (page: number, pageSize: number) => {
      if (!effectiveTenantId) {
        setState((s) => ({ ...s, loading: false, error: 'Missing tenant id' }));
        return;
      }
      setState((s) => ({ ...s, loading: true, error: null }));
      tutorApi
        .listStudentPreferences(effectiveTenantId, { page, pageSize })
        .then((r) => {
          const data = r.data.data;
          setState({
            loading: false,
            error: null,
            items: data.items,
            total: data.total,
            page,
            pageSize,
          });
        })
        .catch((err: unknown) => {
          const m =
            (err as { response?: { data?: { error?: { message?: string } } } })
              ?.response?.data?.error?.message ??
            tw?.loadError ??
            'Failed to load.';
          setState((s) => ({ ...s, loading: false, error: m }));
        });
    },
    [effectiveTenantId, tw?.loadError],
  );

  React.useEffect(() => {
    load(1, DEFAULT_PAGE_SIZE);
  }, [load]);

  // Edit drawer handlers (declared after `load` so onSave can reference it).
  const openEdit = React.useCallback(
    (row: TutorStudentPreferencesListItem) => {
      setEditing(row);
      setDraft({
        selfPracticeOptIn: !!row.selfPracticeOptIn,
        postClassPushOptOut: !!row.postClassPushOptOut,
        quietHoursStart: row.quietHoursStart
          ? dayjs(row.quietHoursStart, HHMM)
          : null,
        quietHoursEnd: row.quietHoursEnd
          ? dayjs(row.quietHoursEnd, HHMM)
          : null,
        notificationChannels: Array.isArray(row.notificationChannelsJson)
          ? (row.notificationChannelsJson as string[]).filter(
              (c): c is ChannelKey => (CHANNEL_OPTIONS as string[]).includes(c),
            )
          : ['web', 'line'],
      });
    },
    [],
  );

  const closeEdit = React.useCallback(() => {
    setEditing(null);
    setDraft(null);
  }, []);

  const onSave = React.useCallback(async () => {
    if (!editing || !draft) return;
    setSaving(true);
    try {
      await tutorApi.putStudentPreferences(editing.endUserId, {
        selfPracticeOptIn: draft.selfPracticeOptIn,
        postClassPushOptOut: draft.postClassPushOptOut,
        quietHoursStart:
          draft.quietHoursStart && draft.quietHoursStart.isValid()
            ? draft.quietHoursStart.format(HHMM)
            : null,
        quietHoursEnd:
          draft.quietHoursEnd && draft.quietHoursEnd.isValid()
            ? draft.quietHoursEnd.format(HHMM)
            : null,
        notificationChannelsJson: draft.notificationChannels,
      });
      message.success(tw?.saveSuccess ?? 'Saved');
      closeEdit();
      load(state.page, state.pageSize);
    } catch (err: unknown) {
      const m =
        (err as { response?: { data?: { error?: { message?: string } } } })
          ?.response?.data?.error?.message ?? tw?.saveError ?? 'Save failed';
      message.error(m);
    } finally {
      setSaving(false);
    }
  }, [editing, draft, tw, closeEdit, load, state.page, state.pageSize]);

  const columns: ColumnsType<TutorStudentPreferencesListItem> = React.useMemo(
    () => [
      {
        title: tw?.columns?.endUserId ?? 'Student',
        dataIndex: 'endUserId',
        key: 'endUserId',
        render: (_value, row) => (
          <Space direction="vertical" size={0}>
            <Typography.Text strong>
              {row.endUserDisplayName ?? row.endUserId}
            </Typography.Text>
            {row.endUserDisplayName ? (
              <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                {row.endUserId}
              </Typography.Text>
            ) : null}
          </Space>
        ),
      },
      {
        title: tw?.columns?.selfPracticeOptIn ?? 'Self-practice opt-in',
        dataIndex: 'selfPracticeOptIn',
        key: 'selfPracticeOptIn',
        width: 180,
        align: 'center',
        render: (v: boolean) => (
          <Tag color={v ? 'green' : 'default'}>
            {v ? tw?.valueOn ?? 'On' : tw?.valueOff ?? 'Off'}
          </Tag>
        ),
      },
      {
        title: tw?.columns?.postClassPushOptOut ?? 'Post-class push opt-out',
        dataIndex: 'postClassPushOptOut',
        key: 'postClassPushOptOut',
        width: 200,
        align: 'center',
        render: (v: boolean) => (
          <Tag color={v ? 'red' : 'default'}>
            {v ? tw?.valueOn ?? 'On' : tw?.valueOff ?? 'Off'}
          </Tag>
        ),
      },
      {
        title: tw?.columns?.quietHours ?? 'Quiet hours',
        key: 'quietHours',
        width: 160,
        render: (_value, row) =>
          formatQuietHours(
            row.quietHoursStart,
            row.quietHoursEnd,
            tw?.quietHoursNone ?? 'None',
          ),
      },
      {
        title: tw?.columns?.lastUpdated ?? 'Last updated',
        dataIndex: 'updatedAt',
        key: 'updatedAt',
        width: 180,
        render: (v: string) => (v ? dayjs(v).format('YYYY-MM-DD HH:mm') : '—'),
      },
      {
        title: '',
        key: 'actions',
        width: 100,
        align: 'right',
        render: (_value, row) => (
          <Button
            type="link"
            size="small"
            icon={<EditOutlined />}
            onClick={() => openEdit(row)}
          >
            {tw?.editButton ?? 'Edit'}
          </Button>
        ),
      },
    ],
    [tw, openEdit],
  );

  if (!effectiveTenantId) {
    return <Result status="404" title="Missing tenantId" />;
  }

  const pagination: TablePaginationConfig = {
    current: state.page,
    pageSize: state.pageSize,
    total: state.total,
    showSizeChanger: true,
    pageSizeOptions: ['25', '50', '100', '200'],
    showTotal: (total) => `${total}`,
  };

  return (
    <div style={embedded ? undefined : { padding: 24 }}>
      <Space direction="vertical" size={4} style={{ marginBottom: 16 }}>
        {!embedded && (
          <Space align="center">
            <Typography.Title level={3} style={{ margin: 0 }}>
              {tw?.pageTitle ?? 'Student Preferences'}
            </Typography.Title>
            <Tag color="blue">
              {t.channelVex?.tutor?.sidebar?.industryControlled ??
                'Industry-controlled'}
            </Tag>
          </Space>
        )}
        <Typography.Paragraph type="secondary" style={{ margin: 0 }}>
          {tw?.subtitle ?? ''}
        </Typography.Paragraph>
        {!embedded && (
          <Typography.Paragraph style={{ margin: 0 }}>
            <Link to="/dashboard/channelvex/education-tutor">
              ← {t.channelVex?.tutor?.settingsPage?.title ?? 'Tutor Settings'}
            </Link>
          </Typography.Paragraph>
        )}
      </Space>

      {state.error ? (
        <Alert
          type="error"
          showIcon
          style={{ marginBottom: 16 }}
          message={tw?.loadError ?? 'Failed to load student preferences.'}
          description={state.error}
        />
      ) : null}

      <Card>
        {state.loading && state.items.length === 0 ? (
          <div style={{ textAlign: 'center', padding: 24 }}>
            <Spin />
          </div>
        ) : (
          <Table<TutorStudentPreferencesListItem>
            rowKey="endUserId"
            loading={state.loading}
            columns={columns}
            dataSource={state.items}
            pagination={pagination}
            onChange={(p) =>
              load(p.current ?? 1, p.pageSize ?? DEFAULT_PAGE_SIZE)
            }
            locale={{ emptyText: tw?.empty ?? 'No data.' }}
          />
        )}
      </Card>

      <Drawer
        title={tw?.editTitle ?? 'Edit student preferences'}
        width={420}
        open={!!editing}
        onClose={closeEdit}
        destroyOnClose
        extra={
          <Space>
            <Button onClick={closeEdit} disabled={saving}>
              {tw?.cancelButton ?? 'Cancel'}
            </Button>
            <Button type="primary" onClick={onSave} loading={saving}>
              {tw?.saveButton ?? 'Save'}
            </Button>
          </Space>
        }
      >
        {draft && editing ? (
          <Form layout="vertical" disabled={saving}>
            <Typography.Paragraph type="secondary" style={{ marginBottom: 16 }}>
              <Typography.Text strong>
                {editing.endUserDisplayName ?? editing.endUserId}
              </Typography.Text>
              {editing.endUserDisplayName ? (
                <Typography.Text type="secondary" style={{ marginLeft: 8 }}>
                  ({editing.endUserId})
                </Typography.Text>
              ) : null}
            </Typography.Paragraph>

            <Form.Item
              label={tw?.fields?.selfPracticeOptIn ?? 'Self-practice opt-in'}
              help={tw?.fields?.selfPracticeOptInHelp}
            >
              <Switch
                checked={draft.selfPracticeOptIn}
                onChange={(v) => setDraft({ ...draft, selfPracticeOptIn: v })}
              />
            </Form.Item>

            <Form.Item
              label={tw?.fields?.postClassPushOptOut ?? 'Post-class push opt-out'}
              help={tw?.fields?.postClassPushOptOutHelp}
            >
              <Switch
                checked={draft.postClassPushOptOut}
                onChange={(v) => setDraft({ ...draft, postClassPushOptOut: v })}
              />
            </Form.Item>

            <Form.Item
              label={`${tw?.fields?.quietHoursStart ?? 'Quiet hours start'} – ${tw?.fields?.quietHoursEnd ?? 'Quiet hours end'}`}
              help={tw?.fields?.quietHoursHelp}
            >
              <Space>
                <TimePicker
                  format={HHMM}
                  value={draft.quietHoursStart}
                  minuteStep={5}
                  onChange={(v) =>
                    setDraft({ ...draft, quietHoursStart: v as Dayjs | null })
                  }
                />
                <Typography.Text>—</Typography.Text>
                <TimePicker
                  format={HHMM}
                  value={draft.quietHoursEnd}
                  minuteStep={5}
                  onChange={(v) =>
                    setDraft({ ...draft, quietHoursEnd: v as Dayjs | null })
                  }
                />
              </Space>
            </Form.Item>

            <Form.Item
              label={tw?.fields?.notificationChannels ?? 'Notification channels'}
              help={tw?.fields?.notificationChannelsHelp}
            >
              <Select<ChannelKey[]>
                mode="multiple"
                value={draft.notificationChannels}
                onChange={(v) =>
                  setDraft({ ...draft, notificationChannels: v as ChannelKey[] })
                }
                options={CHANNEL_OPTIONS.map((k) => ({ label: k, value: k }))}
                style={{ width: '100%' }}
              />
            </Form.Item>
          </Form>
        ) : null}
      </Drawer>
    </div>
  );
}

export default StudentPreferencesList;
