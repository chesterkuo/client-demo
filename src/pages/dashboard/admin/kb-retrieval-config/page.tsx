/**
 * KB Retrieval Pipeline Settings — per-tenant config form.
 *
 * Backs the 3-layer config resolver in
 * `server/src/lib/knowledge/kb-config-resolver.ts`:
 *   1. tenantId row (this page writes here for non-apex)
 *   2. 'default' apex row (platform_admin only)
 *   3. KB_CONFIG_DEFAULTS const fallback
 *
 * Access: platform_admin (any tenant) or tenant_admin (own tenant only).
 * Server enforces the same scope on /api/v1/kb/retrieval-config/:tenantId
 * (PR 17 + Gap 5 follow-up).
 *
 * Form is organised by KbRetriever pipeline stage. Each section opens
 * inactive (toggle off) so users can experiment one feature at a time.
 *
 * Refs: docs/plans/2026-05-16-kb-enh-02-channelvex-hybrid-dynamic-threshold.md §八.1
 */
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Alert,
  Button,
  Card,
  Form,
  Input,
  InputNumber,
  Radio,
  Select,
  Space,
  Spin,
  Switch,
  Tooltip,
  Typography,
  message,
} from 'antd';
import { SettingOutlined, QuestionCircleOutlined, BulbOutlined, LineChartOutlined } from '@ant-design/icons';
import { useApp } from '@/contexts/AppContext';
import {
  kbRetrievalConfigApi,
  type KbRetrievalConfig,
  type KbRetrievalConfigPatch,
} from '@/lib/api';
import { isPlatformOperatorFromStorage } from '@/lib/auth/role-helpers';

type FormShape = KbRetrievalConfigPatch;

const DEFAULTS: KbRetrievalConfigPatch = {
  strategy: 'vector',
  vectorWeight: 0.6,
  keywordWeight: 0.4,
  rrfK: 60,
  gateMethod: 'fixed',
  gateParam: 0.5,
  rerankEnabled: false,
  rerankKind: 'llm',
  rerankCandidate: 20,
  rerankTop: 5,
  rerankLlmConfigId: null,
  rerankChunkTruncate: 400,
  rewriterEnabled: false,
  rewriterLlmConfigId: null,
  rewriterContextTurns: 3,
  hydeEnabled: false,
  hydeLlmConfigId: null,
  hydeMaxTokens: 200,
};

export default function KbRetrievalConfigPage() {
  const navigate = useNavigate();
  const { t, tenantRole, activeTenantId } = useApp();
  const labels = t.admin?.kbRetrievalConfig;

  const [hasAccess, setHasAccess] = useState<boolean | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [serverConfig, setServerConfig] = useState<KbRetrievalConfig | null>(null);
  const [form] = Form.useForm<FormShape>();

  // Resolve the tenant we're editing. Platform admins on apex can edit
  // 'default'; otherwise we edit the active tenant from the URL.
  const targetTenantId =
    activeTenantId ?? (isPlatformOperatorFromStorage() ? 'default' : null);

  useEffect(() => {
    const token = localStorage.getItem('token');
    if (!token) {
      navigate('/login');
      return;
    }
    const platform = isPlatformOperatorFromStorage();
    const tenantAdmin = tenantRole === 'tenant_admin';
    setHasAccess(platform || tenantAdmin);
  }, [navigate, tenantRole]);

  useEffect(() => {
    if (!hasAccess || !targetTenantId) return;
    let cancelled = false;
    setLoading(true);
    kbRetrievalConfigApi
      .get(targetTenantId)
      .then((r) => {
        if (cancelled) return;
        const row = r.data?.data ?? null;
        setServerConfig(row);
        // Merge server row over DEFAULTS so empty rows still populate the form.
        form.setFieldsValue({ ...DEFAULTS, ...(row ?? {}) });
      })
      .catch(() => {
        if (cancelled) return;
        setServerConfig(null);
        form.setFieldsValue(DEFAULTS);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [hasAccess, targetTenantId, form]);

  const onSave = async (values: FormShape): Promise<void> => {
    if (!targetTenantId) return;
    setSaving(true);
    try {
      const r = await kbRetrievalConfigApi.put(targetTenantId, values);
      setServerConfig(r.data?.data ?? null);
      message.success(labels?.saveSuccess ?? 'Settings saved');
    } catch (err) {
      // Axios surfaces server response under err.response.data. Prefer the
      // server's `error.message` (e.g. the validateKbConfig invariant text
      // like "hybrid strategy not compatible with fixed scoreGate") and any
      // details[0].message from Zod refines. Fall back to err.message.
      let detail = '';
      const axiosErr = err as {
        response?: {
          data?: {
            error?: {
              message?: string;
              details?: Array<{ message?: string }>;
            };
          };
        };
        message?: string;
      };
      const serverError = axiosErr.response?.data?.error;
      if (serverError) {
        const refine = serverError.details?.[0]?.message;
        detail = refine ? `${serverError.message}: ${refine}` : (serverError.message ?? '');
      }
      if (!detail) {
        detail = axiosErr.message ?? 'Save failed';
      }
      message.error(`${labels?.saveError ?? 'Save failed'}: ${detail}`);
    } finally {
      setSaving(false);
    }
  };

  // Cross-field invariant from server validateKbConfig: hybrid strategy
  // requires a dynamic score gate (RRF scores aren't comparable to cosine,
  // so a "fixed threshold" makes no sense). Watch the strategy field and
  // auto-flip gateMethod from 'fixed' → 'score-drop' when the user picks
  // hybrid. Without this the save fails 400 server-side with the
  // user-hostile "Request failed with status code 400" axios message.
  const watchedStrategy = Form.useWatch('strategy', form);
  useEffect(() => {
    if (watchedStrategy !== 'hybrid') return;
    const current = form.getFieldValue('gateMethod');
    if (current === 'fixed') {
      form.setFieldValue('gateMethod', 'score-drop');
    }
  }, [watchedStrategy, form]);

  // Preset starting points. Each fills the form with a known-good combo so
  // operators don't have to guess values; they still need to click Save.
  const applyPreset = (preset: 'default' | 'conversational' | 'enterprise'): void => {
    if (preset === 'default') {
      form.setFieldsValue(DEFAULTS);
      return;
    }
    if (preset === 'conversational') {
      form.setFieldsValue({
        ...DEFAULTS,
        rewriterEnabled: true,
        rewriterContextTurns: 3,
      });
      return;
    }
    if (preset === 'enterprise') {
      form.setFieldsValue({
        ...DEFAULTS,
        strategy: 'hybrid',
        gateMethod: 'score-drop',
        rewriterEnabled: true,
        rerankEnabled: true,
        rerankKind: 'llm',
        rerankCandidate: 20,
        rerankTop: 5,
      });
    }
  };

  // Small helper: render a Form.Item label with an info tooltip beside it.
  // Used on the numeric "advanced" knobs where the value isn't self-evident.
  const labelWithTip = (text: string, tip: string | undefined): React.ReactNode =>
    tip ? (
      <Space size={4}>
        <span>{text}</span>
        <Tooltip title={tip}>
          <QuestionCircleOutlined style={{ color: 'rgba(0,0,0,0.45)' }} />
        </Tooltip>
      </Space>
    ) : (
      text
    );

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
    return (
      <Alert
        type="warning"
        message={labels?.noActiveTenantTitle ?? 'No active tenant'}
        description={
          labels?.noActiveTenantDescription ??
          'Visit this page from a tenant subdomain to edit that tenant\'s config, or be a platform_admin on the apex host to edit the default row.'
        }
        showIcon
      />
    );
  }

  const title = labels?.title ?? 'KB Retrieval Pipeline Settings';

  return (
    <div style={{ padding: '0 8px' }}>
      <Typography.Title level={3}>
        <SettingOutlined style={{ marginRight: 8 }} />
        {title}
      </Typography.Title>
      <Typography.Paragraph type="secondary">
        {(labels?.subtitle ?? 'Editing config for tenant: {tenantId}').replace(
          '{tenantId}',
          targetTenantId,
        )}
      </Typography.Paragraph>

      <Alert
        type="info"
        showIcon
        icon={<BulbOutlined />}
        style={{ marginBottom: 16 }}
        message={labels?.introTitle ?? 'How to use this page'}
        description={
          <div>
            <Typography.Paragraph style={{ marginBottom: 8 }}>
              {labels?.introDescription ??
                'These settings tune the per-tenant KB retrieval pipeline. Defaults are safe — only change a setting if you understand the trade-off. Recommended workflow: flip one feature at a time, save, then observe the result on the KB Retrieval Observability dashboard.'}
            </Typography.Paragraph>
            <Typography.Paragraph style={{ marginBottom: 0 }}>
              <Button
                type="link"
                icon={<LineChartOutlined />}
                onClick={() => navigate('/dashboard/admin/kb-observability')}
                style={{ padding: 0 }}
              >
                {labels?.introLinkObservability ?? 'Open KB Retrieval Observability →'}
              </Button>
            </Typography.Paragraph>
          </div>
        }
      />

      <Card
        size="small"
        title={labels?.presetsTitle ?? 'Quick start presets'}
        style={{ marginBottom: 16 }}
      >
        <Typography.Paragraph type="secondary" style={{ marginBottom: 12 }}>
          {labels?.presetsDescription ??
            'Pick a starting point. These only fill the form — click Save below to apply.'}
        </Typography.Paragraph>
        <Space wrap>
          <Tooltip title={labels?.presetDefaultTip ?? 'Safest baseline: vector search only, no extra LLM calls, no reranker. Zero added cost or latency.'}>
            <Button onClick={() => applyPreset('default')}>
              {labels?.presetDefault ?? 'Defaults (safe baseline)'}
            </Button>
          </Tooltip>
          <Tooltip title={labels?.presetConversationalTip ?? 'For tenants whose users type short conversational queries (webchat, voice bot). Turns on the Query Rewriter so short queries get LLM-expanded with conversation context before vector lookup. +1 LLM call per retrieval; ~+100-500ms latency.'}>
            <Button onClick={() => applyPreset('conversational')}>
              {labels?.presetConversational ?? 'Conversational tenant (rewriter on)'}
            </Button>
          </Tooltip>
          <Tooltip title={labels?.presetEnterpriseTip ?? 'For high-traffic tenants where retrieval quality matters more than latency. Enables hybrid search (vector + BM25 via RRF), score-drop gate, query rewriter, and LLM reranker. +2 LLM calls per retrieval; ~+500-1500ms latency.'}>
            <Button onClick={() => applyPreset('enterprise')}>
              {labels?.presetEnterprise ?? 'Enterprise enhanced (hybrid + rewriter + reranker)'}
            </Button>
          </Tooltip>
        </Space>
      </Card>

      {loading ? (
        <div style={{ textAlign: 'center', padding: 60 }}>
          <Spin />
        </div>
      ) : (
        <Form
          form={form}
          layout="vertical"
          onFinish={onSave}
          initialValues={DEFAULTS}
        >
          {/* Stage 2 — Query Rewriter (ENH-07 PR 24) */}
          <Card
            type="inner"
            title={labels?.rewriterSection ?? 'Stage 2 — Query Rewriter (ENH-07)'}
            style={{ marginBottom: 16 }}
          >
            <Typography.Paragraph type="secondary" style={{ marginBottom: 16 }}>
              {labels?.rewriterDescription ??
                'When enabled, short queries (≤15 chars) are rewritten by an LLM using the last 3 conversation turns as PII-redacted context before the vector lookup runs.'}
            </Typography.Paragraph>
            <Form.Item
              label={labels?.rewriterEnabledLabel ?? 'Enable rewriter'}
              name="rewriterEnabled"
              valuePropName="checked"
            >
              <Switch />
            </Form.Item>
            <Form.Item
              label={labels?.rewriterLlmConfigIdLabel ?? 'LLM Config ID (optional — uses tenant default if blank)'}
              name="rewriterLlmConfigId"
            >
              <Input placeholder="cfg-xxx or empty" allowClear />
            </Form.Item>
            <Form.Item
              label={labelWithTip(
                labels?.rewriterContextTurnsLabel ?? 'Context turns',
                labels?.rewriterContextTurnsTip ?? 'How many recent conversation turns to feed the LLM as context. Default 3 covers a typical clarification exchange; higher values give richer context but cost more tokens.',
              )}
              name="rewriterContextTurns"
            >
              <InputNumber min={1} max={10} />
            </Form.Item>
          </Card>

          {/* Stage 3 — HyDE (ENH-07 PR 25) */}
          <Card
            type="inner"
            title={labels?.hydeSection ?? 'Stage 3 — HyDE (ENH-07)'}
            style={{ marginBottom: 16 }}
          >
            <Typography.Paragraph type="secondary" style={{ marginBottom: 16 }}>
              {labels?.hydeDescription ??
                'When enabled, generates a hypothetical answer document via LLM and embeds that instead of the raw query. Auto-skips for queries >15 chars.'}
            </Typography.Paragraph>
            <Form.Item
              label={labels?.hydeEnabledLabel ?? 'Enable HyDE'}
              name="hydeEnabled"
              valuePropName="checked"
            >
              <Switch />
            </Form.Item>
            <Form.Item
              label={labels?.hydeLlmConfigIdLabel ?? 'LLM Config ID (optional)'}
              name="hydeLlmConfigId"
            >
              <Input placeholder="cfg-xxx or empty" allowClear />
            </Form.Item>
            <Form.Item
              label={labelWithTip(
                labels?.hydeMaxTokensLabel ?? 'Max tokens for hypothetical doc',
                labels?.hydeMaxTokensTip ?? 'Length cap on the LLM-generated hypothetical answer. 200 is enough for most KB queries; raising it improves recall on broad/exploratory queries but costs more tokens per call.',
              )}
              name="hydeMaxTokens"
            >
              <InputNumber min={50} max={2000} />
            </Form.Item>
          </Card>

          {/* Stage 6 — Search Strategy (ENH-02) */}
          <Card
            type="inner"
            title={labels?.searchSection ?? 'Stage 6 — Search Strategy (ENH-02)'}
            style={{ marginBottom: 16 }}
          >
            <Form.Item
              label={labels?.strategyLabel ?? 'Strategy'}
              name="strategy"
            >
              <Radio.Group>
                <Radio value="vector">{labels?.strategyVector ?? 'Vector only'}</Radio>
                <Radio value="hybrid">{labels?.strategyHybrid ?? 'Hybrid (vector + BM25 via RRF)'}</Radio>
              </Radio.Group>
            </Form.Item>
            <Form.Item
              label={labelWithTip(
                labels?.vectorWeightLabel ?? 'Vector weight (RRF)',
                labels?.vectorWeightTip ?? 'Hybrid only. Weight given to vector (semantic) ranks during RRF fusion. Default 0.6 + keyword 0.4 = 60/40 semantic-leaning. Raise if your KB is mostly prose, lower if it has lots of named entities, SKU codes, or numbers.',
              )}
              name="vectorWeight"
            >
              <InputNumber min={0} max={1} step={0.1} />
            </Form.Item>
            <Form.Item
              label={labelWithTip(
                labels?.keywordWeightLabel ?? 'Keyword weight (RRF)',
                labels?.keywordWeightTip ?? 'Hybrid only. Weight given to BM25 keyword ranks during RRF fusion. vectorWeight + keywordWeight should sum to 1.0 by convention but RRF tolerates any positive pair.',
              )}
              name="keywordWeight"
            >
              <InputNumber min={0} max={1} step={0.1} />
            </Form.Item>
            <Form.Item
              label={labelWithTip(
                labels?.rrfKLabel ?? 'RRF k (rank fusion constant)',
                labels?.rrfKTip ?? 'Hybrid only. RRF damping constant — larger k smooths the contribution of high-rank items. Default 60 is the original RRF paper value; don\'t change unless you know why.',
              )}
              name="rrfK"
            >
              <InputNumber min={1} max={1000} />
            </Form.Item>
          </Card>

          {/* Stage 7 — Score Gate (ENH-02) */}
          <Card
            type="inner"
            title={labels?.gateSection ?? 'Stage 7 — Score Gate (ENH-02)'}
            style={{ marginBottom: 16 }}
          >
            <Form.Item
              label={labels?.gateMethodLabel ?? 'Gate method'}
              name="gateMethod"
              extra={
                watchedStrategy === 'hybrid' ? (
                  <Typography.Text type="warning">
                    {labels?.gateMethodHybridHint ??
                      'Hybrid strategy requires a dynamic gate — fixed threshold is incompatible with RRF scores.'}
                  </Typography.Text>
                ) : null
              }
            >
              <Select
                options={[
                  {
                    value: 'fixed',
                    label: labels?.gateMethodFixed ?? 'Fixed threshold',
                    disabled: watchedStrategy === 'hybrid',
                  },
                  { value: 'score-drop', label: labels?.gateMethodScoreDrop ?? 'Score-drop (dynamic)' },
                  { value: 'percentile', label: labels?.gateMethodPercentile ?? 'Percentile (dynamic)' },
                  { value: 'none', label: labels?.gateMethodNone ?? 'No gate' },
                ]}
              />
            </Form.Item>
            <Form.Item
              label={labelWithTip(
                labels?.gateParamLabel ?? 'Gate parameter (threshold / percentile)',
                labels?.gateParamTip ?? 'Meaning depends on Gate method. Fixed: cosine threshold 0-1 (0.5 default, raise to filter low-confidence matches). Percentile: keep top fraction 0-1 (e.g. 0.3 = top 30%). Score-drop: ignored.',
              )}
              name="gateParam"
            >
              <InputNumber min={0} max={1} step={0.05} />
            </Form.Item>
          </Card>

          {/* Stage 8 — Reranker (ENH-06) */}
          <Card
            type="inner"
            title={labels?.rerankSection ?? 'Stage 8 — Reranker (ENH-06)'}
            style={{ marginBottom: 16 }}
          >
            <Form.Item
              label={labels?.rerankEnabledLabel ?? 'Enable reranker'}
              name="rerankEnabled"
              valuePropName="checked"
            >
              <Switch />
            </Form.Item>
            <Form.Item
              label={labels?.rerankKindLabel ?? 'Backend'}
              name="rerankKind"
            >
              <Radio.Group>
                <Radio value="llm">{labels?.rerankKindLlm ?? 'LLM list-wise'}</Radio>
                <Radio value="cross_encoder">{labels?.rerankKindCrossEncoder ?? 'Cross-encoder (Cohere Rerank)'}</Radio>
              </Radio.Group>
            </Form.Item>
            <Form.Item
              label={labelWithTip(
                labels?.rerankCandidateLabel ?? 'Candidate count (input to reranker)',
                labels?.rerankCandidateTip ?? 'How many top vector hits to send into the reranker. More candidates = better reranking ceiling but linear cost in LLM tokens / Cohere units. Default 20 is a good cost/quality tradeoff.',
              )}
              name="rerankCandidate"
            >
              <InputNumber min={1} max={100} />
            </Form.Item>
            <Form.Item
              label={labelWithTip(
                labels?.rerankTopLabel ?? 'Top K (output after rerank)',
                labels?.rerankTopTip ?? 'After reranking, keep this many top results. Should be ≤ rerankCandidate. Default 5 matches typical "top-5 retrieval" UX; bump up if downstream needs more chunks (e.g. synthesis).',
              )}
              name="rerankTop"
            >
              <InputNumber min={1} max={50} />
            </Form.Item>
            <Form.Item
              label={labels?.rerankLlmConfigIdLabel ?? 'LLM Config ID (LLM mode only)'}
              name="rerankLlmConfigId"
            >
              <Input placeholder="cfg-xxx or empty" allowClear />
            </Form.Item>
            <Form.Item
              label={labelWithTip(
                labels?.rerankChunkTruncateLabel ?? 'Chunk truncate (chars)',
                labels?.rerankChunkTruncateTip ?? 'Cap on per-chunk characters sent to the reranker — controls cost. 400 fits most short answers; raise for tenants with long-form chunks where the relevant signal often appears past 400 chars.',
              )}
              name="rerankChunkTruncate"
            >
              <InputNumber min={50} max={2000} />
            </Form.Item>
          </Card>

          <Space>
            <Button type="primary" htmlType="submit" loading={saving}>
              {labels?.saveButton ?? 'Save'}
            </Button>
            {serverConfig && (
              <Typography.Text type="secondary">
                {(labels?.lastUpdated ?? 'Last updated: {date}').replace(
                  '{date}',
                  new Date(serverConfig.updatedAt).toLocaleString(),
                )}
              </Typography.Text>
            )}
          </Space>
        </Form>
      )}
    </div>
  );
}
