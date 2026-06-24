/**
 * Phase 2 Lane D — Tenant Usage & Quota dashboard.
 *
 * Surfaces the same shapes the server already serves on
 *   GET  /v1/admin/tenants/:tenantId/usage      (UsageResponse)
 *   GET  /v1/admin/tenants/:tenantId/overage    (OverageResponse)
 *   GET  /v1/admin/tenants/:tenantId/quota      (TenantQuota)
 *   PATCH /v1/admin/tenants/:tenantId/quota     (upsert via PATCH)
 *
 * Access: platform_admin (any tenant) OR tenant_admin (own tenant). The
 * server enforces the same rule via the admin router middleware so a
 * deep-link with the wrong role surfaces a 403 in the network tab but
 * never lands a UI shell.
 *
 * Layout mirrors `kb-observability/page.tsx`:
 *   - `<Spin>` while `hasAccess === null`
 *   - 403 Alert when role check fails
 *   - 4 stat cards (UsageCards)
 *   - main trend chart (UsageTrendChart)
 *   - 3 top-N tables (models / users / tools)
 *   - overage block
 *   - quota edit modal
 */
import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Alert,
  Button,
  Card,
  Col,
  Form,
  Input,
  InputNumber,
  Modal,
  Row,
  Select,
  Space,
  Spin,
  Table,
  Typography,
  message,
} from 'antd';
import type { ColumnsType } from 'antd/es/table';
import { BarChartOutlined, EditOutlined, ReloadOutlined } from '@ant-design/icons';
import { useApp } from '@/contexts/AppContext';
import {
  tenantUsageApi,
  type TenantQuotaHardCapAction,
  type TenantQuotaInput,
  type UsageResponse,
  type UsageTopModel,
  type UsageTopTool,
  type UsageTopUser,
} from '@/lib/api';
import { isPlatformOperatorFromStorage } from '@/lib/auth/role-helpers';
import { UsageCards } from './widgets/UsageCards';
import { OverageBlock } from './widgets/OverageBlock';
import { UsageTrendChart } from './charts/UsageTrendChart';
import { computeAccess, defaultWindow, parseEmailCsv } from './helpers';

// Form values exclude alertEmails-as-array because antd's <Input> hands us a
// comma-separated string. We normalise on submit.
type QuotaFormValues = Omit<TenantQuotaInput, 'alertEmails'> & {
  alertEmailsCsv?: string;
};

export default function TenantUsagePage() {
  const navigate = useNavigate();
  const { t, tenantRole, activeTenantId } = useApp();
  const labels = t.admin?.tenantUsage;

  const [hasAccess, setHasAccess] = useState<boolean | null>(null);
  const [loading, setLoading] = useState(true);
  const [usage, setUsage] = useState<UsageResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [refreshTick, setRefreshTick] = useState(0);

  // Quota edit modal
  const [modalOpen, setModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form] = Form.useForm<QuotaFormValues>();

  const window30 = useMemo(defaultWindow, []);

  // Resolve target tenant: platform admins on apex hit the 'default' row;
  // tenant_admins always edit their own activeTenantId. Same logic as
  // kb-retrieval-config/page.tsx so the two pages behave identically.
  const targetTenantId =
    activeTenantId ?? (isPlatformOperatorFromStorage() ? 'default' : null);

  // Access gate — client-side mirror of the server's tenant-admin check.
  useEffect(() => {
    const token = localStorage.getItem('token');
    if (!token) {
      navigate('/login');
      return;
    }
    const platform = isPlatformOperatorFromStorage();
    setHasAccess(computeAccess({ isPlatformAdmin: platform, tenantRole }));
  }, [navigate, tenantRole]);

  // Fetch usage payload. Re-fires when `refreshTick` changes (manual refresh
  // button) and after a successful quota save.
  useEffect(() => {
    if (!hasAccess || !targetTenantId) return;
    let cancelled = false;
    setLoading(true);
    setError(null);
    tenantUsageApi
      .getUsage(targetTenantId, { from: window30.from, to: window30.to, window: 'day' })
      .then((r) => {
        if (cancelled) return;
        setUsage(r.data?.data ?? null);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        const msg =
          err && typeof err === 'object' && 'message' in err
            ? String((err as { message?: unknown }).message)
            : 'usage fetch failed';
        setError(msg);
        setUsage(null);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [hasAccess, targetTenantId, window30.from, window30.to, refreshTick]);

  // ── early returns ──────────────────────────────────────────────────────
  if (hasAccess === null) {
    return (
      <div style={{ textAlign: 'center', padding: 100 }}>
        <Spin size="large" />
      </div>
    );
  }
  if (!hasAccess) {
    return (
      <Alert
        type="error"
        message={labels?.accessDeniedTitle ?? 'Access Denied'}
        description={
          labels?.accessDeniedDescription ??
          'This page requires platform_admin or tenant_admin privileges.'
        }
        showIcon
      />
    );
  }
  if (!targetTenantId) {
    // Apex + non-platform user is theoretically blocked above but keep an
    // explicit branch so the page doesn't try to fetch '/v1/.../null/usage'.
    return (
      <Alert
        type="warning"
        message={labels?.accessDeniedTitle ?? 'No tenant scope'}
        description={
          labels?.accessDeniedDescription ??
          'No active tenant context — open this page on a tenant subdomain.'
        }
        showIcon
      />
    );
  }

  // ── modal open: seed form with current quota ────────────────────────────
  const openModal = () => {
    const q = usage?.currentQuota;
    form.setFieldsValue({
      monthlyTokenLimit: q?.monthlyTokenLimit ?? null,
      monthlyUsdLimit: q?.monthlyUsdLimit ?? null,
      weeklyTokenLimit: q?.weeklyTokenLimit ?? null,
      weeklyUsdLimit: q?.weeklyUsdLimit ?? null,
      dailyTokenLimit: q?.dailyTokenLimit ?? null,
      dailyUsdLimit: q?.dailyUsdLimit ?? null,
      tpmLimit: q?.tpmLimit ?? null,
      rpmLimit: q?.rpmLimit ?? null,
      softCapPercent: q?.softCapPercent ?? 80,
      hardCapAction: q?.hardCapAction ?? 'log_only',
      alertEmailsCsv: (q?.alertEmails ?? []).join(', '),
    });
    setModalOpen(true);
  };

  const handleSave = async (values: QuotaFormValues) => {
    if (!targetTenantId) return;
    const emails = parseEmailCsv(values.alertEmailsCsv);
    const body: TenantQuotaInput = {
      monthlyTokenLimit: values.monthlyTokenLimit ?? null,
      monthlyUsdLimit: values.monthlyUsdLimit ?? null,
      weeklyTokenLimit: values.weeklyTokenLimit ?? null,
      weeklyUsdLimit: values.weeklyUsdLimit ?? null,
      dailyTokenLimit: values.dailyTokenLimit ?? null,
      dailyUsdLimit: values.dailyUsdLimit ?? null,
      tpmLimit: values.tpmLimit ?? null,
      rpmLimit: values.rpmLimit ?? null,
      softCapPercent: values.softCapPercent,
      hardCapAction: values.hardCapAction,
      alertEmails: emails,
    };
    setSaving(true);
    try {
      await tenantUsageApi.patchQuota(targetTenantId, body);
      message.success(labels?.actions?.save ?? 'Saved');
      setModalOpen(false);
      form.resetFields();
      setRefreshTick((n) => n + 1);
    } catch (err: unknown) {
      const msg =
        err && typeof err === 'object' && 'message' in err
          ? String((err as { message?: unknown }).message)
          : 'save failed';
      message.error(msg);
    } finally {
      setSaving(false);
    }
  };

  // ── tables: shared column shapes ────────────────────────────────────────
  const modelColumns: ColumnsType<UsageTopModel> = [
    { title: labels?.tables?.topModels?.colModel ?? 'Model', dataIndex: 'model', key: 'model' },
    {
      title: labels?.tables?.topModels?.colCost ?? 'Cost (USD)',
      dataIndex: 'costUsd',
      key: 'costUsd',
      align: 'right' as const,
      render: (v: string) => `$${v}`,
    },
    {
      title: labels?.tables?.topModels?.colRequests ?? 'Requests',
      dataIndex: 'requestCount',
      key: 'requestCount',
      align: 'right' as const,
    },
  ];

  const userColumns: ColumnsType<UsageTopUser> = [
    {
      title: labels?.tables?.topUsers?.colUser ?? 'User',
      dataIndex: 'userId',
      key: 'userId',
      render: (v: string | null) => (v ? <Typography.Text code>{v}</Typography.Text> : '—'),
    },
    {
      title: labels?.tables?.topUsers?.colCost ?? 'Cost (USD)',
      dataIndex: 'costUsd',
      key: 'costUsd',
      align: 'right' as const,
      render: (v: string) => `$${v}`,
    },
    {
      title: labels?.tables?.topUsers?.colRequests ?? 'Requests',
      dataIndex: 'requestCount',
      key: 'requestCount',
      align: 'right' as const,
    },
  ];

  const toolColumns: ColumnsType<UsageTopTool> = [
    { title: labels?.tables?.topTools?.colTool ?? 'Tool', dataIndex: 'toolName', key: 'toolName' },
    {
      title: labels?.tables?.topTools?.colCalls ?? 'Calls',
      dataIndex: 'callCount',
      key: 'callCount',
      align: 'right' as const,
    },
    {
      title: labels?.tables?.topTools?.colErrors ?? 'Errors',
      dataIndex: 'errorCount',
      key: 'errorCount',
      align: 'right' as const,
    },
    {
      title: labels?.tables?.topTools?.colP95 ?? 'p95 (ms)',
      dataIndex: 'p95LatencyMs',
      key: 'p95LatencyMs',
      align: 'right' as const,
      render: (v: number | null) => (v == null ? '—' : v),
    },
  ];

  const title = labels?.title ?? 'Tenant Usage & Quota';
  const subtitle = labels?.subtitle;
  const hardCapLabels = labels?.modal?.hardCapAction;
  const hardCapAction: TenantQuotaHardCapAction | null = usage?.currentQuota?.hardCapAction ?? null;

  return (
    <div style={{ padding: '0 8px' }}>
      <Row justify="space-between" align="middle" style={{ marginBottom: 16 }}>
        <Col>
          <Typography.Title level={3} style={{ marginBottom: 0 }}>
            <BarChartOutlined style={{ marginRight: 8 }} />
            {title}
          </Typography.Title>
          {subtitle ? (
            <Typography.Text type="secondary">{subtitle}</Typography.Text>
          ) : null}
        </Col>
        <Col>
          <Space>
            <Button
              icon={<ReloadOutlined />}
              onClick={() => setRefreshTick((n) => n + 1)}
              loading={loading}
            >
              {labels?.actions?.refresh ?? 'Refresh'}
            </Button>
            <Button type="primary" icon={<EditOutlined />} onClick={openModal}>
              {labels?.actions?.editQuota ?? 'Edit quota'}
            </Button>
          </Space>
        </Col>
      </Row>

      {error ? (
        <Alert type="error" message={error} showIcon style={{ marginBottom: 16 }} />
      ) : null}

      {!loading && !usage?.currentQuota ? (
        <Alert
          type="info"
          showIcon
          style={{ marginBottom: 16 }}
          message={labels?.empty?.noQuotaSet ?? 'No quota configured — tenant is unlimited.'}
        />
      ) : null}

      <UsageCards usage={usage} loading={loading} />

      <Card style={{ marginTop: 16 }}>
        <UsageTrendChart usage={usage} loading={loading} />
      </Card>

      <Row gutter={16} style={{ marginTop: 16 }}>
        <Col xs={24} lg={8}>
          <Card>
            <Typography.Title level={5}>
              {labels?.tables?.topModels?.title ?? 'Top Models'}
            </Typography.Title>
            <Table
              dataSource={usage?.topModels ?? []}
              columns={modelColumns}
              rowKey={(r) => r.model}
              size="small"
              pagination={false}
              loading={loading}
              locale={{ emptyText: labels?.tables?.topModels?.empty ?? 'No data' }}
            />
          </Card>
        </Col>
        <Col xs={24} lg={8}>
          <Card>
            <Typography.Title level={5}>
              {labels?.tables?.topUsers?.title ?? 'Top Users'}
            </Typography.Title>
            <Table
              dataSource={usage?.topUsers ?? []}
              columns={userColumns}
              rowKey={(r, i) => r.userId ?? `idx-${i}`}
              size="small"
              pagination={false}
              loading={loading}
              locale={{ emptyText: labels?.tables?.topUsers?.empty ?? 'No data' }}
            />
          </Card>
        </Col>
        <Col xs={24} lg={8}>
          <Card>
            <Typography.Title level={5}>
              {labels?.tables?.topTools?.title ?? 'Top Tools'}
            </Typography.Title>
            <Table
              dataSource={usage?.topTools ?? []}
              columns={toolColumns}
              rowKey={(r) => r.toolName}
              size="small"
              pagination={false}
              loading={loading}
              locale={{ emptyText: labels?.tables?.topTools?.empty ?? 'No data' }}
            />
          </Card>
        </Col>
      </Row>

      <div style={{ marginTop: 16 }}>
        <OverageBlock
          tenantId={targetTenantId}
          windowFrom={window30.from}
          windowTo={window30.to}
          hardCapAction={hardCapAction}
        />
      </div>

      <Modal
        title={labels?.modal?.title ?? 'Edit tenant quota'}
        open={modalOpen}
        onCancel={() => {
          setModalOpen(false);
          form.resetFields();
        }}
        onOk={() => form.submit()}
        confirmLoading={saving}
        okText={labels?.actions?.save ?? 'Save'}
        cancelText={labels?.actions?.cancel ?? 'Cancel'}
        width={720}
      >
        <Form<QuotaFormValues>
          form={form}
          layout="vertical"
          onFinish={handleSave}
          initialValues={{ softCapPercent: 80, hardCapAction: 'log_only' }}
        >
          <Row gutter={16}>
            <Col xs={24} md={12}>
              <Form.Item
                name="monthlyTokenLimit"
                label={labels?.modal?.monthlyTokenLimit ?? 'Monthly token limit'}
              >
                <Input placeholder="—" allowClear />
              </Form.Item>
            </Col>
            <Col xs={24} md={12}>
              <Form.Item
                name="monthlyUsdLimit"
                label={labels?.modal?.monthlyUsdLimit ?? 'Monthly USD cap'}
              >
                <Input placeholder="—" allowClear />
              </Form.Item>
            </Col>
            <Col xs={24} md={12}>
              <Form.Item
                name="weeklyTokenLimit"
                label={labels?.modal?.weeklyTokenLimit ?? 'Weekly token limit'}
              >
                <Input placeholder="—" allowClear />
              </Form.Item>
            </Col>
            <Col xs={24} md={12}>
              <Form.Item
                name="weeklyUsdLimit"
                label={labels?.modal?.weeklyUsdLimit ?? 'Weekly USD cap'}
              >
                <Input placeholder="—" allowClear />
              </Form.Item>
            </Col>
            <Col xs={24} md={12}>
              <Form.Item
                name="dailyTokenLimit"
                label={labels?.modal?.dailyTokenLimit ?? 'Daily token limit'}
              >
                <Input placeholder="—" allowClear />
              </Form.Item>
            </Col>
            <Col xs={24} md={12}>
              <Form.Item
                name="dailyUsdLimit"
                label={labels?.modal?.dailyUsdLimit ?? 'Daily USD cap'}
              >
                <Input placeholder="—" allowClear />
              </Form.Item>
            </Col>
            <Col xs={24} md={12}>
              <Form.Item name="tpmLimit" label={labels?.modal?.tpmLimit ?? 'TPM throttle'}>
                <InputNumber min={0} style={{ width: '100%' }} placeholder="—" />
              </Form.Item>
            </Col>
            <Col xs={24} md={12}>
              <Form.Item name="rpmLimit" label={labels?.modal?.rpmLimit ?? 'RPM throttle'}>
                <InputNumber min={0} style={{ width: '100%' }} placeholder="—" />
              </Form.Item>
            </Col>
            <Col xs={24} md={12}>
              <Form.Item
                name="softCapPercent"
                label={labels?.modal?.softCapPercent ?? 'Soft cap percent (1–99)'}
                rules={[
                  {
                    type: 'number',
                    min: 1,
                    max: 99,
                    message: 'Must be 1..99',
                  },
                ]}
              >
                <InputNumber min={1} max={99} style={{ width: '100%' }} />
              </Form.Item>
            </Col>
            <Col xs={24} md={12}>
              <Form.Item
                name="hardCapAction"
                label={hardCapLabels?.label ?? 'Hard cap action'}
                rules={[{ required: true }]}
              >
                <Select<TenantQuotaHardCapAction>
                  options={[
                    { value: 'log_only', label: hardCapLabels?.log_only ?? 'log_only' },
                    { value: 'throttle', label: hardCapLabels?.throttle ?? 'throttle' },
                    { value: 'block', label: hardCapLabels?.block ?? 'block' },
                  ]}
                />
              </Form.Item>
            </Col>
            <Col xs={24}>
              <Form.Item
                name="alertEmailsCsv"
                label={labels?.modal?.alertEmails ?? 'Alert email recipients (comma-separated)'}
              >
                <Input placeholder="ops@example.com, alerts@example.com" />
              </Form.Item>
            </Col>
          </Row>
        </Form>
      </Modal>
    </div>
  );
}

