/**
 * LTC Resident detail page — `/dashboard/ltc/residents/detail/:id`
 * ================================================================
 * LTC Epic 5 Tasks 5.7e + 5.7f — single-resident view with the family
 * LINE-binding admin surface.
 *
 * Backend contract (Sub-C / Task 5.7d, shipped 2026-05-29):
 *   POST /api/v1/ltc/residents/:residentId/family-binding-codes
 *     body: { role: 'family_primary' | 'family_backup', targetChannel: 'line' }
 *     → 200 { success, data: { code, deepLink, qrPngUrl, expiresAt } }
 *
 * The single-resident GET (E2 Task 2.7) does NOT include bindings — see the
 * server route at server/src/routes/ltc-residents.ts:195. The page therefore
 * shows the resident header + a "mint QR" surface only; a recent-codes list
 * is not yet possible without an additional server endpoint. Surfacing in
 * the implementation report rather than inventing a new endpoint.
 *
 * UI uses the same data-fetch convention as the list page (useEffect + state),
 * unwrap helper, extractErrorMessage helper, and Ant Design `message`
 * toast pattern.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  Alert,
  Button,
  Card,
  Descriptions,
  Empty,
  Form,
  Modal,
  Select,
  Space,
  Spin,
  Tag,
  Typography,
  message,
} from 'antd';
import {
  ArrowLeftOutlined,
  CopyOutlined,
  QrcodeOutlined,
  TeamOutlined,
} from '@ant-design/icons';
import { useApp } from '@/contexts/AppContext';
import { formatDateTime } from '@/lib/i18n';
import {
  familyBindingApi,
  residentsApi,
  type LtcFamilyBindingChannel,
  type LtcFamilyBindingRole,
  type LtcResident,
  type LtcResidentBinding,
  type LtcResidentStatus,
  type MintedFamilyBindingCode,
} from '@/lib/api';

const { Title, Text, Paragraph } = Typography;

type Slot = 'family_primary' | 'family_backup';

interface MintFormValues {
  role: LtcFamilyBindingRole;
  targetChannel: LtcFamilyBindingChannel;
}

// Strip the trailing `/api` (or `/api/`) from VITE_API_URL to derive the
// origin. `qrPngUrl` from the server is `/uploads/ltc-binding/<code>.png` —
// the express `express.static('uploads')` mount and nginx `^~ /uploads/`
// rule both serve it at the bare origin. Falls back to '' so dev (where
// the client + server share `localhost:3000`) just uses the relative path.
function getApiOrigin(): string {
  const raw = (import.meta.env.VITE_API_URL as string | undefined) ?? '';
  // Common cases: 'http://localhost:3000/api', '/api', 'https://.../api'.
  // Stripping `/api` (with or without trailing slash) handles all three.
  return raw.replace(/\/api\/?$/, '');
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

interface SlotState {
  minted: MintedFamilyBindingCode | null;
  // Local clock — re-evaluated every second to drive the countdown +
  // expiry transition. Kept as ms-since-epoch to avoid Date allocation on
  // every tick.
  nowMs: number;
}

const initialSlotState: SlotState = { minted: null, nowMs: Date.now() };

/** Resolve the current ResidentBinding for a slot from the resident payload.
 *  Server orders bindings by role + priority, so the FIRST match is the
 *  authoritative one for that role. Returns null if no binding exists yet. */
function findCurrentBinding(
  bindings: LtcResidentBinding[] | undefined,
  slot: Slot,
): LtcResidentBinding | null {
  if (!bindings) return null;
  return bindings.find((b) => b.role === slot) ?? null;
}

export default function LtcResidentDetailPage(): JSX.Element {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { locale, t, interpolate } = useApp();

  const ltcKeys = t.channelvex?.ltc?.residents;
  const fbKeys = t.channelvex?.ltc?.familyBinding;

  const [loading, setLoading] = useState<boolean>(true);
  const [resident, setResident] = useState<LtcResident | null>(null);
  const [error, setError] = useState<string>('');

  const [modalOpen, setModalOpen] = useState<boolean>(false);
  const [modalSlot, setModalSlot] = useState<Slot>('family_primary');
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [form] = Form.useForm<MintFormValues>();

  const [primary, setPrimary] = useState<SlotState>(initialSlotState);
  const [backup, setBackup] = useState<SlotState>(initialSlotState);

  // Per-second tick — updates the countdown for any slot that currently has
  // a minted code. We keep a single shared timer (not one per slot) and
  // mutate both slots' `nowMs` in lock-step.
  const tickRef = useRef<number | null>(null);
  useEffect(() => {
    const start = (): void => {
      if (tickRef.current !== null) return;
      tickRef.current = window.setInterval(() => {
        const nowMs = Date.now();
        setPrimary((prev) => (prev.minted ? { ...prev, nowMs } : prev));
        setBackup((prev) => (prev.minted ? { ...prev, nowMs } : prev));
      }, 1000);
    };
    const stop = (): void => {
      if (tickRef.current !== null) {
        window.clearInterval(tickRef.current);
        tickRef.current = null;
      }
    };
    if (primary.minted || backup.minted) {
      start();
    } else {
      stop();
    }
    return stop;
  }, [primary.minted, backup.minted]);

  const fetchResident = useCallback(async (): Promise<void> => {
    if (!id) return;
    try {
      setLoading(true);
      setError('');
      const response = await residentsApi.get(id);
      const data = unwrap<LtcResident>(response.data);
      setResident(data ?? null);
    } catch (err) {
      setError(extractErrorMessage(err, fbKeys?.toast.fetchError ?? 'Failed to load resident'));
      setResident(null);
    } finally {
      setLoading(false);
    }
  }, [id, fbKeys?.toast.fetchError]);

  useEffect(() => {
    void fetchResident();
  }, [fetchResident]);

  const openMintModal = (slot: Slot): void => {
    setModalSlot(slot);
    form.setFieldsValue({ role: slot, targetChannel: 'line' });
    setModalOpen(true);
  };

  const handleMint = async (values: MintFormValues): Promise<void> => {
    if (!id || !fbKeys) return;
    try {
      setSubmitting(true);
      const response = await familyBindingApi.mint(id, values);
      const data = unwrap<MintedFamilyBindingCode>(response.data);
      if (!data) {
        throw new Error(fbKeys.toast.mintError);
      }
      const next: SlotState = { minted: data, nowMs: Date.now() };
      if (values.role === 'family_primary') {
        setPrimary(next);
      } else {
        setBackup(next);
      }
      setModalOpen(false);
    } catch (err) {
      message.error(extractErrorMessage(err, fbKeys.toast.mintError));
    } finally {
      setSubmitting(false);
    }
  };

  const handleCopy = async (code: string): Promise<void> => {
    if (!fbKeys) return;
    try {
      await navigator.clipboard.writeText(code);
      message.success(fbKeys.toast.copySuccess);
    } catch {
      message.error(fbKeys.toast.copyError);
    }
  };

  if (!fbKeys || !ltcKeys) {
    return (
      <div style={{ padding: 48, textAlign: 'center' }}>
        <Spin size="large" />
      </div>
    );
  }

  const apiOrigin = getApiOrigin();

  const renderStatusTag = (status: LtcResidentStatus): JSX.Element => {
    const color = status === 'active' ? 'green' : 'default';
    const label = status === 'active' ? ltcKeys.status.active : ltcKeys.status.discharged;
    return <Tag color={color}>{label}</Tag>;
  };

  const renderSlot = (slot: Slot, state: SlotState): JSX.Element => {
    const isPrimary = slot === 'family_primary';
    const title = isPrimary ? fbKeys.slots.primary : fbKeys.slots.backup;
    const roleLabel = isPrimary ? fbKeys.roles.family_primary : fbKeys.roles.family_backup;

    let expiryNode: JSX.Element | null = null;
    let qrNode: JSX.Element | null = null;

    if (state.minted) {
      const expiresAtMs = new Date(state.minted.expiresAt).getTime();
      const remainingMs = Math.max(0, expiresAtMs - state.nowMs);
      const expired = remainingMs === 0;

      if (expired) {
        expiryNode = (
          <Alert
            type="warning"
            showIcon
            message={fbKeys.status.expired}
            style={{ marginTop: 12 }}
          />
        );
      } else {
        const totalSec = Math.floor(remainingMs / 1000);
        const minutes = Math.floor(totalSec / 60);
        const seconds = totalSec % 60;
        expiryNode = (
          <Text type="secondary" style={{ display: 'block', marginTop: 12 }}>
            {interpolate(fbKeys.status.expiresIn, {
              minutes: String(minutes),
              seconds: seconds.toString().padStart(2, '0'),
            })}
          </Text>
        );
        const qrSrc = `${apiOrigin}${state.minted.qrPngUrl}`;
        qrNode = (
          <div style={{ marginTop: 16, textAlign: 'center' }}>
            <img
              src={qrSrc}
              alt={fbKeys.actions.generateQr}
              style={{ width: 240, height: 240, border: '1px solid #f0f0f0', borderRadius: 8 }}
            />
            <div style={{ marginTop: 12 }}>
              <Space wrap>
                <Tag style={{ fontSize: 13, padding: '4px 10px', fontFamily: 'monospace' }}>
                  {state.minted.code}
                </Tag>
                <Button
                  size="small"
                  icon={<CopyOutlined />}
                  onClick={() => handleCopy(state.minted!.code)}
                >
                  {fbKeys.actions.copyCode}
                </Button>
                <a
                  href={state.minted.deepLink}
                  target="_blank"
                  rel="noopener noreferrer"
                  style={{ fontSize: 12 }}
                >
                  {fbKeys.channels.line}
                </a>
              </Space>
            </div>
          </div>
        );
      }
    }

    return (
      <Card
        title={
          <Space>
            <span>{title}</span>
            <Tag color={isPrimary ? 'blue' : 'default'}>{roleLabel}</Tag>
          </Space>
        }
        extra={
          <Button
            type="primary"
            icon={<QrcodeOutlined />}
            onClick={() => openMintModal(slot)}
          >
            {fbKeys.actions.generateQr}
          </Button>
        }
      >
        {!state.minted && (() => {
          // Phase 4.2: the single-resident GET now includes `bindings`. If a
          // binding already exists for this role show its endUser + bound-at,
          // otherwise fall back to the unbound empty state.
          const current = findCurrentBinding(resident?.bindings, slot);
          if (current) {
            return (
              <Descriptions column={1} size="small" style={{ marginTop: 8 }}>
                <Descriptions.Item label={fbKeys.currentBinding.endUserId}>
                  <Text code style={{ fontSize: 12 }}>{current.endUserId}</Text>
                </Descriptions.Item>
                <Descriptions.Item label={fbKeys.currentBinding.boundAt}>
                  {formatDateTime(current.createdAt, locale)}
                </Descriptions.Item>
              </Descriptions>
            );
          }
          return (
            <Empty
              description={fbKeys.status.unbound}
              image={Empty.PRESENTED_IMAGE_SIMPLE}
              style={{ padding: '24px 0' }}
            />
          );
        })()}
        {qrNode}
        {expiryNode}
      </Card>
    );
  };

  return (
    <div>
      <div className="page-title-section" style={{ marginBottom: 24 }}>
        <Space size="small" style={{ marginBottom: 8 }}>
          <Button
            type="link"
            size="small"
            icon={<ArrowLeftOutlined />}
            onClick={() => navigate('/dashboard/ltc/residents')}
            style={{ padding: 0 }}
          >
            {fbKeys.backToList}
          </Button>
        </Space>
        <Title level={2} style={{ margin: 0 }}>
          <TeamOutlined style={{ marginRight: 12 }} />
          {resident?.alias ?? fbKeys.pageTitle}
          {resident && <span style={{ marginLeft: 12 }}>{renderStatusTag(resident.status)}</span>}
        </Title>
        <Text type="secondary">{fbKeys.pageDescription}</Text>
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

      {loading ? (
        <div style={{ textAlign: 'center', padding: '50px 0' }}>
          <Spin size="large" />
        </div>
      ) : !resident ? (
        <Empty description={fbKeys.toast.fetchError} style={{ padding: '60px 0' }} />
      ) : (
        <>
          <Card style={{ marginBottom: 24 }}>
            <Descriptions column={{ xs: 1, sm: 2, md: 3 }} size="small">
              <Descriptions.Item label={fbKeys.residentMeta.alias}>
                {resident.alias}
              </Descriptions.Item>
              <Descriptions.Item label={fbKeys.residentMeta.externalId}>
                {resident.externalId ?? '—'}
              </Descriptions.Item>
              <Descriptions.Item label={fbKeys.residentMeta.bedNumber}>
                {resident.bedNumber ? <Tag>{resident.bedNumber}</Tag> : '—'}
              </Descriptions.Item>
              <Descriptions.Item label={fbKeys.residentMeta.condition} span={2}>
                {resident.condition ?? '—'}
              </Descriptions.Item>
              <Descriptions.Item label={fbKeys.residentMeta.status}>
                {renderStatusTag(resident.status)}
              </Descriptions.Item>
              <Descriptions.Item label={fbKeys.residentMeta.createdAt}>
                {formatDateTime(resident.createdAt, locale)}
              </Descriptions.Item>
            </Descriptions>
          </Card>

          <Paragraph type="secondary" style={{ marginBottom: 16 }}>
            {fbKeys.helpText.intro}
          </Paragraph>

          <Space direction="vertical" size="middle" style={{ width: '100%' }}>
            {renderSlot('family_primary', primary)}
            {renderSlot('family_backup', backup)}
          </Space>
        </>
      )}

      <Modal
        title={fbKeys.modal.title}
        open={modalOpen}
        onCancel={() => setModalOpen(false)}
        footer={null}
        width={480}
        destroyOnClose
      >
        <Form<MintFormValues>
          form={form}
          layout="vertical"
          onFinish={handleMint}
          preserve={false}
          initialValues={{ role: modalSlot, targetChannel: 'line' }}
        >
          <Paragraph type="secondary" style={{ marginBottom: 16 }}>
            {fbKeys.helpText.mintHint}
          </Paragraph>

          <Form.Item name="role" label={fbKeys.modal.roleLabel} rules={[{ required: true }]}>
            <Select
              options={[
                { value: 'family_primary', label: fbKeys.roles.family_primary },
                { value: 'family_backup', label: fbKeys.roles.family_backup },
              ]}
            />
          </Form.Item>

          <Form.Item
            name="targetChannel"
            label={fbKeys.modal.targetChannelLabel}
            rules={[{ required: true }]}
          >
            <Select
              options={[{ value: 'line', label: fbKeys.channels.line }]}
              disabled
            />
          </Form.Item>

          <Form.Item style={{ marginBottom: 0 }}>
            <Space style={{ width: '100%', justifyContent: 'flex-end' }}>
              <Button onClick={() => setModalOpen(false)}>{fbKeys.modal.cancel}</Button>
              <Button type="primary" htmlType="submit" loading={submitting}>
                {fbKeys.modal.mintButton}
              </Button>
            </Space>
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}
