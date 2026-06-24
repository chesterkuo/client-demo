/**
 * Platform-admin "New Tenant" form (PR7 Task 7.8).
 *
 * Posts to `POST /api/v1/admin/tenants`. Subdomain is validated client-side
 * via the mirrored reserved-subdomain registry; the server re-validates.
 *
 * Query param `?withChannelVex=1` auto-checks the ChannelVex toggle (used by
 * the ChannelVex page redirect — Task 7.9). When the toggle is on, the form
 * exposes optional ChannelVex fields (defaultLocale + LLM/database config
 * pickers).
 *
 * On success: notification with the returned `adminUrl`, then navigate back
 * to the list after 2s.
 */

import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  Form,
  Input,
  Switch,
  Select,
  Button,
  Card,
  Space,
  Typography,
  Spin,
  App,
  Alert,
  Divider,
  Tag,
} from 'antd';
import { ArrowLeftOutlined, StopOutlined } from '@ant-design/icons';
import { useApp } from '@/contexts/AppContext';
import {
  adminTenantsApi,
  llmConfigApi,
  databaseConnectionsApi,
} from '@/lib/api';
import { validateSubdomain } from '@/lib/tenant/reserved-subdomains';

const { Title, Text } = Typography;

interface LlmConfigItem {
  id: string;
  name: string;
  provider?: string;
}

interface DbConnItem {
  id: string;
  name: string;
  type?: string;
}

interface CreateFormValues {
  name: string;
  description?: string;
  subdomain: string;
  firstAdminEmail: string;
  withChannelVex: boolean;
  defaultLocale?: string;
  llmConfigId?: string;
  databaseConnectionId?: string;
  industry?: string;
}

export default function TenantsNewPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { isDark, t } = useApp();
  const { notification, message } = App.useApp();
  const tt = t.tenants;
  const [form] = Form.useForm<CreateFormValues>();

  const initialWithChannelVex = searchParams.get('withChannelVex') === '1';

  const [withChannelVex, setWithChannelVex] = useState(initialWithChannelVex);
  const [submitting, setSubmitting] = useState(false);
  const [llmConfigs, setLlmConfigs] = useState<LlmConfigItem[]>([]);
  const [dbConns, setDbConns] = useState<DbConnItem[]>([]);
  const [loadingConfigs, setLoadingConfigs] = useState(false);
  const [noPermission, setNoPermission] = useState(false);

  // Fetch LLM + DB configs lazily — only if withChannelVex is true (avoids
  // unnecessary network calls for the common create-vanilla-tenant flow).
  useEffect(() => {
    if (!withChannelVex) return;
    if (llmConfigs.length > 0 || dbConns.length > 0) return;

    let cancelled = false;
    (async () => {
      setLoadingConfigs(true);
      try {
        const [llmRes, dbRes] = await Promise.all([
          llmConfigApi.getAll().catch(() => null),
          databaseConnectionsApi.getAll().catch(() => null),
        ]);
        if (cancelled) return;
        // Both endpoints return `{ success, data: [...] }` per response-express
        // wrapper, but llmConfigApi.getAll() lacks a type generic so the cast
        // below keeps strict TS happy.
        const llmRaw: unknown = llmRes?.data?.data ?? llmRes?.data ?? [];
        const dbRaw: unknown = dbRes?.data?.data ?? dbRes?.data ?? [];
        setLlmConfigs(
          Array.isArray(llmRaw) ? (llmRaw as LlmConfigItem[]) : [],
        );
        setDbConns(Array.isArray(dbRaw) ? (dbRaw as DbConnItem[]) : []);
      } finally {
        if (!cancelled) setLoadingConfigs(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [withChannelVex, llmConfigs.length, dbConns.length]);

  const handleSubmit = async (values: CreateFormValues) => {
    setSubmitting(true);
    try {
      const body: Parameters<typeof adminTenantsApi.create>[0] = {
        name: values.name.trim(),
        subdomain: values.subdomain.trim().toLowerCase(),
        firstAdminEmail: values.firstAdminEmail.trim().toLowerCase(),
      };
      if (values.description?.trim()) body.description = values.description.trim();
      if (values.industry?.trim()) body.industry = values.industry.trim();
      if (values.withChannelVex) {
        body.withChannelVex = true;
        const cv: Record<string, unknown> = {};
        if (values.defaultLocale) cv.defaultLocale = values.defaultLocale;
        if (values.llmConfigId) cv.llmConfigId = values.llmConfigId;
        if (values.databaseConnectionId) {
          cv.databaseConnectionId = values.databaseConnectionId;
        }
        if (Object.keys(cv).length > 0) body.channelVexConfig = cv;
      }

      const res = await adminTenantsApi.create(body);
      const data = res.data?.data ?? res.data ?? {};
      const adminUrl = typeof data.adminUrl === 'string' ? data.adminUrl : '';
      const acceptUrl = typeof data.acceptUrl === 'string' ? data.acceptUrl : '';
      const invitationSent = Boolean(data.invitationSent);

      // When an activation link is returned, stay on the success toast so the
      // platform admin can copy it (placeholder emails won't receive the invite).
      const hasActivationLink = invitationSent && acceptUrl;

      notification.success({
        message: tt?.createSuccess || 'Tenant created',
        description: (
          <Space direction="vertical" size={4}>
            {adminUrl && (
              <a href={adminUrl} target="_blank" rel="noreferrer">
                {adminUrl}
              </a>
            )}
            {invitationSent && (
              <Text type="secondary">{tt?.invitationSent || 'Invitation sent'}</Text>
            )}
            {hasActivationLink && (
              <>
                <Text strong>{tt?.activationLink || 'Activation link'}</Text>
                <a href={acceptUrl} target="_blank" rel="noreferrer">
                  {acceptUrl}
                </a>
                <Text type="secondary">
                  {tt?.activationLinkNote ||
                    'Share this link with the invitee — they set their own password on the accept page.'}
                </Text>
              </>
            )}
            <Text type="secondary">{tt?.createSuccessRedirect || 'Returning to list…'}</Text>
          </Space>
        ),
        duration: hasActivationLink ? 0 : 4,
      });

      setTimeout(
        () => {
          navigate('/dashboard/tenants');
        },
        hasActivationLink ? 15000 : 2000,
      );
    } catch (err: unknown) {
      const status = (err as { response?: { status?: number } })?.response?.status;
      if (status === 401 || status === 403) {
        setNoPermission(true);
        return;
      }
      // `response-express.sendError` returns `{ error: { message, code, details } }`
      // — render the `.message` string, never the object (else React error #31).
      const rawError = (err as {
        response?: { data?: { error?: unknown } };
      })?.response?.data?.error;
      const responseErrorMessage =
        typeof rawError === 'string'
          ? rawError
          : rawError && typeof rawError === 'object' && 'message' in rawError
            ? String((rawError as { message?: unknown }).message ?? '')
            : '';
      const fallback =
        (err as Error)?.message || tt?.createFailed || 'Failed to create tenant';
      const msg = responseErrorMessage || fallback;

      // Map server-side subdomain errors to the form field for inline display.
      if (
        responseErrorMessage &&
        (status === 409 || /subdomain/i.test(responseErrorMessage))
      ) {
        form.setFields([
          {
            name: 'subdomain',
            errors: [responseErrorMessage],
          },
        ]);
      }
      message.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  if (noPermission) {
    return (
      <div style={{ padding: '60px 20px', textAlign: 'center' }}>
        <div
          style={{
            fontSize: 64,
            color: isDark ? 'rgba(255,255,255,0.15)' : 'rgba(0,0,0,0.15)',
            marginBottom: 24,
          }}
        >
          <StopOutlined />
        </div>
        <Title level={4} style={{ marginBottom: 8 }}>
          {tt?.noPermission || 'No Permission'}
        </Title>
        <Text type="secondary">{tt?.noPermissionDesc || 'Platform admin only'}</Text>
      </div>
    );
  }

  return (
    <Space direction="vertical" size="large" style={{ width: '100%' }}>
      <div className="page-title-section">
        <Space size={12} align="center">
          <Button
            type="text"
            icon={<ArrowLeftOutlined />}
            onClick={() => navigate('/dashboard/tenants')}
          />
          <Title level={2} style={{ margin: 0 }}>
            {tt?.new || 'New Tenant'}
          </Title>
        </Space>
      </div>

      <Card>
        <Form
          form={form}
          layout="vertical"
          initialValues={{
            withChannelVex: initialWithChannelVex,
            defaultLocale: 'zh-TW',
          }}
          onFinish={handleSubmit}
          onValuesChange={(changed) => {
            if (typeof changed.withChannelVex === 'boolean') {
              setWithChannelVex(changed.withChannelVex);
            }
          }}
        >
          <Form.Item
            name="name"
            label={tt?.fields.name || 'Name'}
            rules={[{ required: true, message: t.common.required || 'Required' }]}
          >
            <Input placeholder="Acme Inc." />
          </Form.Item>

          <Form.Item
            name="description"
            label={tt?.fields.description || 'Description'}
          >
            <Input.TextArea rows={3} />
          </Form.Item>

          <Form.Item
            name="subdomain"
            label={tt?.fields.subdomain || 'Subdomain'}
            extra={tt?.subdomainHelp || 'Lowercase letter start, 2-32 chars.'}
            rules={[
              { required: true, message: t.common.required || 'Required' },
              {
                validator: async (_rule, value: string) => {
                  if (!value) return;
                  const err = validateSubdomain(value.trim().toLowerCase());
                  if (err) throw new Error(err);
                },
              },
            ]}
            normalize={(v: string) => (v ? v.toLowerCase() : v)}
          >
            <Input placeholder="acme" addonAfter=".your-domain" />
          </Form.Item>

          <Form.Item
            name="firstAdminEmail"
            label={tt?.fields.firstAdminEmail || 'First Admin Email'}
            rules={[
              { required: true, message: t.common.required || 'Required' },
              { type: 'email', message: 'Invalid email' },
            ]}
          >
            <Input placeholder="admin@acme.com" />
          </Form.Item>

          <Form.Item
            name="industry"
            label={tt?.fields.industry || 'Vertical'}
          >
            <Select
              allowClear
              placeholder={tt?.industryPlaceholder || 'Future expansion'}
              disabled
            />
          </Form.Item>

          <Divider />

          <Form.Item
            name="withChannelVex"
            label={tt?.fields.withChannelVex || 'Enable ChannelVex'}
            valuePropName="checked"
          >
            <Switch />
          </Form.Item>

          {withChannelVex && (
            <Card size="small" style={{ marginBottom: 16 }} title={<Tag color="purple">{tt?.channelVexEnabled || 'ChannelVex Enabled'}</Tag>}>
              {loadingConfigs && (
                <div style={{ textAlign: 'center', padding: 12 }}>
                  <Spin size="small" />
                </div>
              )}
              <Form.Item
                name="defaultLocale"
                label={tt?.fields.defaultLocale || 'Default Locale'}
              >
                <Select
                  options={[
                    { label: '繁體中文 (zh-TW)', value: 'zh-TW' },
                    { label: '简体中文 (zh-CN)', value: 'zh-CN' },
                    { label: 'English (en)', value: 'en' },
                    { label: '日本語 (ja)', value: 'ja' },
                  ]}
                />
              </Form.Item>
              <Form.Item
                name="llmConfigId"
                label={tt?.fields.llmConfig || 'LLM Config'}
                extra={
                  tt?.llmConfigCreateDisabledHint ||
                  'LLM Config is set after the tenant is created — the new tenant is first seeded with its own LLM Config.'
                }
              >
                <Select
                  disabled
                  allowClear
                  placeholder={t.common.optional || 'Optional'}
                  options={llmConfigs.map((c) => ({
                    label: `${c.name}${c.provider ? ` (${c.provider})` : ''}`,
                    value: c.id,
                  }))}
                />
              </Form.Item>
              <Form.Item
                name="databaseConnectionId"
                label={tt?.fields.databaseConnection || 'Database Connection'}
              >
                <Select
                  allowClear
                  placeholder={t.common.optional || 'Optional'}
                  options={dbConns.map((d) => ({
                    label: `${d.name}${d.type ? ` (${d.type})` : ''}`,
                    value: d.id,
                  }))}
                />
              </Form.Item>
              {!loadingConfigs && llmConfigs.length === 0 && (
                <Alert
                  type="info"
                  showIcon
                  message="No LLM configs found — you can attach one later from the tenant detail page."
                  style={{ marginTop: 8 }}
                />
              )}
            </Card>
          )}

          <Form.Item>
            <Space>
              <Button type="primary" htmlType="submit" loading={submitting}>
                {tt?.actions.create || 'Create Tenant'}
              </Button>
              <Button onClick={() => navigate('/dashboard/tenants')}>
                {t.common.cancel}
              </Button>
            </Space>
          </Form.Item>
        </Form>
      </Card>
    </Space>
  );
}
