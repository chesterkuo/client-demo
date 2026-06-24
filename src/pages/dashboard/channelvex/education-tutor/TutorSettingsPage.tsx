/**
 * TutorSettingsPage — Lane G G1
 * ===============================
 *
 * Tenant-wide settings page for the ChannelVex Education Industry Pack:
 *   - tutorPostclassPushSchedule (enabled / intervals / timeWindow / maxPerDay)
 *   - tutorMasteryCrossClassVisible
 *
 * Backed by:
 *   GET  /api/v1/channelvex/tenants/:id/tutor-settings
 *   PUT  /api/v1/channelvex/tenants/:id/tutor-settings
 *
 * Authorization: requires tenant_admin or platform_admin (`canEdit`). Other
 * users see a read-only view (matches VoiceConfigSection pattern).
 *
 * Industry gate: PUT enforces `requireTenantIndustry(['education'])` server-
 * side. We surface a gentle banner if the tenant's industry is not
 * "education" so the admin knows to flip the industry first. On platform
 * admin (apex) we still allow editing (server middleware bypasses for them).
 */
import React from 'react';
import { useParams } from 'react-router-dom';
import {
  Alert,
  Button,
  Card,
  Form,
  Input,
  InputNumber,
  Result,
  Select,
  Space,
  Spin,
  Statistic,
  Switch,
  Tag,
  TimePicker,
  Typography,
  message,
} from 'antd';
import { CopyOutlined, LinkOutlined } from '@ant-design/icons';
import dayjs, { type Dayjs } from 'dayjs';
import { useApp } from '../../../../contexts/AppContext';
import {
  tutorApi,
  adminTenantsApi,
  type TutorTenantSettings,
  type TutorPostclassPushSchedule,
} from '../../../../lib/api';

const TIME_FMT = 'HH:mm';

const DEFAULT_SCHEDULE: TutorPostclassPushSchedule = {
  enabled: true,
  intervals: ['1h', '24h', '7d'],
  timeWindow: '09:00-21:00',
  maxPerDay: 2,
};

const INTERVAL_OPTIONS: { value: string; label: string }[] = [
  { value: '15m', label: '15m' },
  { value: '30m', label: '30m' },
  { value: '1h', label: '1h' },
  { value: '3h', label: '3h' },
  { value: '6h', label: '6h' },
  { value: '12h', label: '12h' },
  { value: '24h', label: '24h' },
  { value: '3d', label: '3d' },
  { value: '7d', label: '7d' },
  { value: '14d', label: '14d' },
];

interface ParsedTimeWindow {
  start: Dayjs;
  end: Dayjs;
}

function parseTimeWindow(window: string): ParsedTimeWindow {
  const [s, e] = (window ?? '').split('-');
  const start = dayjs(s ?? '09:00', TIME_FMT);
  const end = dayjs(e ?? '21:00', TIME_FMT);
  return {
    start: start.isValid() ? start : dayjs('09:00', TIME_FMT),
    end: end.isValid() ? end : dayjs('21:00', TIME_FMT),
  };
}

function serializeTimeWindow(start: Dayjs | null, end: Dayjs | null): string {
  const s = start && start.isValid() ? start.format(TIME_FMT) : '09:00';
  const e = end && end.isValid() ? end.format(TIME_FMT) : '21:00';
  return `${s}-${e}`;
}

function normalizeSchedule(
  raw: unknown,
): TutorPostclassPushSchedule {
  if (!raw || typeof raw !== 'object') return { ...DEFAULT_SCHEDULE };
  const r = raw as Partial<TutorPostclassPushSchedule>;
  return {
    enabled: typeof r.enabled === 'boolean' ? r.enabled : DEFAULT_SCHEDULE.enabled,
    intervals: Array.isArray(r.intervals) && r.intervals.every((x) => typeof x === 'string')
      ? r.intervals
      : [...DEFAULT_SCHEDULE.intervals],
    timeWindow: typeof r.timeWindow === 'string' ? r.timeWindow : DEFAULT_SCHEDULE.timeWindow,
    maxPerDay: typeof r.maxPerDay === 'number' && Number.isFinite(r.maxPerDay)
      ? Math.max(0, Math.floor(r.maxPerDay))
      : DEFAULT_SCHEDULE.maxPerDay,
  };
}

export function TutorSettingsPage({
  tenantId: tenantIdProp,
  embedded = false,
}: { tenantId?: string; embedded?: boolean } = {}) {
  const params = useParams<{ tenantId?: string }>();
  const tenantId = tenantIdProp ?? params.tenantId ?? null;
  const {
    t,
    tenantRole,
    isTenantAdminBypass,
    isApexHost,
    activeTenantId,
    tenantMemberships,
  } = useApp();

  // Student-facing chat URL — built from the tenant's subdomain + the current
  // origin. On a tenant subdomain (e.g. https://hahow.demo.example/...) this
  // resolves to https://demo.example/chat/<subdomain> which the public
  // /chat/:tenantSlug page handles. If the membership lacks a subdomain we
  // surface an "unavailable" hint instead of an empty input.
  const activeMembership = React.useMemo(
    () =>
      activeTenantId
        ? tenantMemberships.find((m) => m.id === activeTenantId) ?? null
        : null,
    [tenantMemberships, activeTenantId],
  );
  const studentChatUrl = React.useMemo(() => {
    const slug = activeMembership?.subdomain;
    if (!slug) return null;
    if (typeof window === 'undefined') return `/chat/${slug}`;
    // On the apex host the URL is just /chat/<slug>. On a tenant subdomain
    // we strip exactly that one prefix so the URL points back to the apex
    // /chat path where the public widget is served.
    const host = isApexHost
      ? window.location.host
      : window.location.host.replace(/^[^.]+\./, '');
    return `${window.location.protocol}//${host}/chat/${slug}`;
  }, [activeMembership, isApexHost]);
  // If we are on a tenant subdomain the URL might omit :tenantId; fall back
  // to AppContext's active tenant. (Mirrors StudentPreferencesList G5.)
  const effectiveTenantId = tenantId ?? activeTenantId ?? null;
  const canEdit =
    tenantRole === 'tenant_admin' ||
    tenantRole === 'platform_admin' ||
    isTenantAdminBypass;

  const [loading, setLoading] = React.useState(true);
  const [loadError, setLoadError] = React.useState<string | null>(null);
  const [saved, setSaved] = React.useState<TutorTenantSettings | null>(null);
  const [draft, setDraft] = React.useState<TutorTenantSettings | null>(null);
  const [tenantIndustry, setTenantIndustry] = React.useState<string | null>(null);
  const [saving, setSaving] = React.useState(false);
  const [imageStats, setImageStats] = React.useState<
    { last24h: number; totalBytes: number } | null
  >(null);

  // 1. Load settings
  React.useEffect(() => {
    if (!effectiveTenantId) return;
    let cancelled = false;
    setLoading(true);
    setLoadError(null);
    tutorApi
      .getTenantSettings(effectiveTenantId)
      .then((r) => {
        if (cancelled) return;
        const data = r.data.data;
        const normalized: TutorTenantSettings = {
          tutorPostclassPushSchedule: normalizeSchedule(
            data.tutorPostclassPushSchedule,
          ),
          tutorMasteryCrossClassVisible: data.tutorMasteryCrossClassVisible !== false,
        };
        setSaved(normalized);
        setDraft(normalized);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        const m = (err as { response?: { data?: { error?: { message?: string } } } })
          ?.response?.data?.error?.message;
        setLoadError(
          m ??
            t.channelVex?.tutor?.settingsPage?.loadError ??
            'Failed to load tutor settings.',
        );
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => { cancelled = true; };
  }, [effectiveTenantId, t]);

  // 2. Best-effort: read tenant industry. Only platform admins (apex host) can
  //    call /admin/tenants/:id — tenant_admin would get 403 noise in the
  //    console for no benefit (they can't flip industry anyway). Skip the
  //    fetch when we know the caller can't use it.
  React.useEffect(() => {
    if (!effectiveTenantId) return;
    if (!isApexHost) return;
    let cancelled = false;
    adminTenantsApi
      .get(effectiveTenantId)
      .then((r: { data: { data?: { industry?: string } | { industry?: string } } }) => {
        if (cancelled) return;
        const payload = r.data?.data ?? (r.data as unknown as { industry?: string });
        const industry =
          (payload as { industry?: string } | undefined)?.industry ?? null;
        setTenantIndustry(industry);
      })
      .catch(() => {
        // Network/transient failure — leave the banner unrendered.
      });
    return () => { cancelled = true; };
  }, [effectiveTenantId, isApexHost]);

  // Phase 1 image-gen — best-effort fetch of 24h stats. Silent on failure
  // (non-education tenants get 403 from requireTenantIndustry).
  React.useEffect(() => {
    if (!effectiveTenantId) return;
    let cancelled = false;
    tutorApi
      .getImageGenStats(effectiveTenantId)
      .then((r) => {
        if (cancelled) return;
        const d = r.data?.data;
        if (d) setImageStats({ last24h: d.last24h, totalBytes: d.totalBytes });
      })
      .catch(() => {
        // 403 (non-education) or 500 — fall back to "no stats yet"
      });
    return () => { cancelled = true; };
  }, [effectiveTenantId]);

  if (!effectiveTenantId) {
    return <Result status="404" title="Missing tenantId" />;
  }

  if (loading) {
    return (
      <div style={{ padding: 24, textAlign: 'center' }}>
        <Spin />
      </div>
    );
  }

  if (loadError || !saved || !draft) {
    return (
      <div style={{ padding: 24 }}>
        <Result
          status="error"
          title={
            t.channelVex?.tutor?.settingsPage?.loadError ??
            'Failed to load tutor settings.'
          }
          subTitle={loadError ?? undefined}
        />
      </div>
    );
  }

  const dirty = JSON.stringify(saved) !== JSON.stringify(draft);
  const schedule = draft.tutorPostclassPushSchedule;
  const timeWindow = parseTimeWindow(schedule.timeWindow);
  const tw = t.channelVex?.tutor?.settingsPage;
  const tutorTitle = t.channelVex?.tutor?.title ?? 'Tutor (Education)';

  // Industry gate: only show when we KNOW industry is set and is NOT education
  // (i.e. platform admin successfully fetched the tenant). Tenant admins on a
  // non-education tenant will not see the banner up-front, but the PUT will
  // 403 with `INDUSTRY_CONTROLLED_FEATURE` and we surface the saveError
  // message at that point.
  const showIndustryGate =
    tenantIndustry !== null && tenantIndustry !== 'education';

  const setSchedule = (patch: Partial<TutorPostclassPushSchedule>) => {
    setDraft({
      ...draft,
      tutorPostclassPushSchedule: { ...schedule, ...patch },
    });
  };

  const onSave = async () => {
    if (!canEdit) return;

    // Client-side: timeWindow validity. The server validates again.
    if (!timeWindow.start.isBefore(timeWindow.end)) {
      message.error(tw?.timeWindow?.invalidRange ?? 'Invalid time window.');
      return;
    }

    setSaving(true);
    try {
      const r = await tutorApi.putTenantSettings(effectiveTenantId, draft);
      const data = r.data.data;
      const normalized: TutorTenantSettings = {
        tutorPostclassPushSchedule: normalizeSchedule(
          data.tutorPostclassPushSchedule,
        ),
        tutorMasteryCrossClassVisible:
          data.tutorMasteryCrossClassVisible !== false,
      };
      setSaved(normalized);
      setDraft(normalized);
      message.success(tw?.saveSuccess ?? 'Saved.');
    } catch (err: unknown) {
      const e = err as {
        response?: {
          status?: number;
          data?: { error?: { code?: string; message?: string } };
        };
      };
      const code = e.response?.data?.error?.code;
      const msg = e.response?.data?.error?.message;
      if (code === 'INDUSTRY_CONTROLLED_FEATURE' || e.response?.status === 403) {
        message.error(
          tw?.industryGate?.description ??
            'Tenant industry must be "education" to save.',
        );
      } else {
        message.error(msg ?? tw?.saveError ?? 'Save failed.');
      }
    } finally {
      setSaving(false);
    }
  };

  const onCancel = () => setDraft(saved);

  return (
    <div style={embedded ? { maxWidth: 960 } : { padding: 24, maxWidth: 960 }}>
      <div style={{ marginBottom: 16 }}>
        {!embedded && (
          <Space align="center" wrap>
            <Typography.Title level={3} style={{ margin: 0 }}>
              {tw?.title ?? 'Tutor Settings'}
            </Typography.Title>
            <Tag color="blue">
              {t.channelVex?.tutor?.sidebar?.industryControlled ??
                'Industry-controlled'}
            </Tag>
            {!isApexHost ? null : (
              <Tag color="default">platform admin</Tag>
            )}
          </Space>
        )}
        <Typography.Paragraph
          type="secondary"
          style={{ marginTop: 4, marginBottom: 0 }}
        >
          {tw?.subtitle ?? `Tenant-wide settings for ${tutorTitle}.`}
        </Typography.Paragraph>
      </div>

      {showIndustryGate ? (
        <Alert
          type="warning"
          showIcon
          style={{ marginBottom: 16 }}
          message={tw?.industryGate?.title ?? 'Switch tenant to "education" first'}
          description={
            tw?.industryGate?.description ??
            'These settings only take effect when the tenant industry is "education".'
          }
        />
      ) : null}

      {!canEdit ? (
        <Alert
          type="info"
          showIcon
          style={{ marginBottom: 16 }}
          message={tw?.readOnlyNotice ?? 'Read-only.'}
        />
      ) : null}

      <Card
        title={
          <Space>
            <LinkOutlined />
            {tw?.studentUrl?.title ?? 'Share with students'}
          </Space>
        }
        style={{ marginBottom: 16 }}
      >
        <Typography.Paragraph type="secondary">
          {tw?.studentUrl?.description ??
            'Send students this URL to keep practicing with the AI tutor after class.'}
        </Typography.Paragraph>
        {studentChatUrl ? (
          <Space.Compact style={{ width: '100%' }}>
            <Input
              readOnly
              value={studentChatUrl}
              prefix={<LinkOutlined style={{ color: '#999' }} />}
              onFocus={(e) => e.currentTarget.select()}
            />
            <Button
              type="primary"
              icon={<CopyOutlined />}
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(studentChatUrl);
                  message.success(tw?.studentUrl?.copied ?? 'Copied');
                } catch {
                  // clipboard API can fail in HTTP/insecure contexts; the user
                  // can still copy via the readonly input's selection.
                  message.success(tw?.studentUrl?.copied ?? 'Copied');
                }
              }}
            >
              {tw?.studentUrl?.copy ?? 'Copy link'}
            </Button>
          </Space.Compact>
        ) : (
          <Alert
            type="warning"
            showIcon
            message={
              tw?.studentUrl?.unavailable ??
              'Student URL is not available — make sure the tenant subdomain is set.'
            }
          />
        )}
      </Card>

      <Card
        title={tw?.postclassPushSection?.title ?? 'Post-class push'}
        style={{ marginBottom: 16 }}
      >
        <Typography.Paragraph type="secondary">
          {tw?.postclassPushSection?.description ?? ''}
        </Typography.Paragraph>
        <Form layout="vertical" disabled={!canEdit || saving}>
          <Form.Item
            label={tw?.postclassPushEnabled?.label ?? 'Enable post-class push'}
            help={tw?.postclassPushEnabled?.help}
          >
            <Switch
              checked={schedule.enabled}
              onChange={(enabled) => setSchedule({ enabled })}
            />
          </Form.Item>

          <Form.Item
            label={tw?.intervals?.label ?? 'Push intervals'}
            help={tw?.intervals?.help}
          >
            <Select
              mode="multiple"
              allowClear
              placeholder={tw?.intervals?.placeholder}
              value={schedule.intervals}
              onChange={(intervals) => setSchedule({ intervals })}
              options={INTERVAL_OPTIONS}
              style={{ minWidth: 320 }}
            />
          </Form.Item>

          <Form.Item
            label={tw?.timeWindow?.label ?? 'Allowed time window'}
            help={tw?.timeWindow?.help}
          >
            <Space>
              <TimePicker
                format={TIME_FMT}
                value={timeWindow.start}
                allowClear={false}
                minuteStep={5}
                onChange={(start) =>
                  setSchedule({ timeWindow: serializeTimeWindow(start, timeWindow.end) })
                }
              />
              <Typography.Text>—</Typography.Text>
              <TimePicker
                format={TIME_FMT}
                value={timeWindow.end}
                allowClear={false}
                minuteStep={5}
                onChange={(end) =>
                  setSchedule({ timeWindow: serializeTimeWindow(timeWindow.start, end) })
                }
              />
            </Space>
          </Form.Item>

          <Form.Item
            label={tw?.maxPerDay?.label ?? 'Max pushes per day'}
            help={tw?.maxPerDay?.help}
          >
            <InputNumber
              min={0}
              max={20}
              value={schedule.maxPerDay}
              onChange={(maxPerDay) =>
                setSchedule({ maxPerDay: maxPerDay ?? 0 })
              }
            />
          </Form.Item>
        </Form>
      </Card>

      <Card
        title={tw?.crossClassSection?.title ?? 'Mastery visibility'}
        style={{ marginBottom: 16 }}
      >
        <Typography.Paragraph type="secondary">
          {tw?.crossClassSection?.description ?? ''}
        </Typography.Paragraph>
        <Form layout="vertical" disabled={!canEdit || saving}>
          <Form.Item
            label={tw?.crossClassVisible?.label ?? 'Show cross-class mastery'}
            help={tw?.crossClassVisible?.help}
          >
            <Switch
              checked={draft.tutorMasteryCrossClassVisible}
              onChange={(tutorMasteryCrossClassVisible) =>
                setDraft({ ...draft, tutorMasteryCrossClassVisible })
              }
            />
          </Form.Item>
        </Form>
      </Card>

      {/*
        Phase 1 image-gen — read-only usage panel. Toggle itself is managed via
        the platform-level Access & Audit feature-permission UI (tutor.image_generation
        is industry-controlled, so flipping it is platform admin only). The panel is
        hidden when the stats fetch fails (non-education tenants get 403).
      */}
      {imageStats ? (
        <Card title="Image generation" style={{ marginBottom: 16 }}>
          <Typography.Paragraph type="secondary">
            Visual aids generated via Nano Banana 2 (Vertex AI). Toggle managed under
            Access &amp; Audit → tutor.image_generation.
          </Typography.Paragraph>
          <Space size="large">
            <Statistic title="Last 24h" value={imageStats.last24h} />
            <Statistic
              title="Total storage (MB)"
              value={(imageStats.totalBytes / 1024 / 1024).toFixed(1)}
            />
          </Space>
        </Card>
      ) : null}

      {canEdit ? (
        <Space>
          <Button
            type="primary"
            disabled={!dirty}
            loading={saving}
            onClick={onSave}
          >
            {tw?.saveButton ?? 'Save'}
          </Button>
          <Button disabled={!dirty || saving} onClick={onCancel}>
            {tw?.cancelButton ?? 'Cancel'}
          </Button>
        </Space>
      ) : null}
    </div>
  );
}

export default TutorSettingsPage;
