/**
 * Platform Admin — License Management Page (T1b / D11).
 *
 * 列出所有 tenant 的 license，並讓 platform admin 透過 modal 編輯：
 *   - features grid（含 D7 sub-flag）+ cascade-off 確認對話框
 *   - plan dropdown
 *   - expiresAt date picker
 *
 * 權限：apex host + platform admin（`isPlatformOperatorFromStorage`）。
 * 後端 `isAdminUser` 守門；UI 只是把 menu/page 隱藏起來避免空白 403。
 *
 * 為什麼不重用 settings/license/page.tsx：
 *   - 那個是 per-tenant 自助頁面，從 host 推斷 tenant；這裡需要顯式選 tenant。
 *   - cascade-off 對話框 + features grid 是這頁特有的 UX。
 */

import { useEffect, useMemo, useState, useCallback } from 'react';
import {
  Table,
  Button,
  Tag,
  Space,
  Typography,
  Spin,
  Alert,
  App,
  Modal,
  Form,
  Input,
  Select,
  DatePicker,
  Checkbox,
  Divider,
  Tooltip,
} from 'antd';
import type { TableProps } from 'antd';
import {
  EditOutlined,
  SafetyCertificateOutlined,
  CheckCircleOutlined,
  CloseCircleOutlined,
  StopOutlined,
  QuestionCircleOutlined,
} from '@ant-design/icons';
import dayjs, { Dayjs } from 'dayjs';
import { useApp } from '@/contexts/AppContext';
import { isPlatformOperatorFromStorage } from '@/lib/auth/role-helpers';
import { licenseApi } from '@/lib/api';
import { formatDate } from '@/lib/i18n/utils';

const { Title, Text } = Typography;

// ---------------------------------------------------------------------------
// Feature catalogue — mirrors server `FEATURE_REGISTRY` for UI rendering.
// 變更時 server 與 client 都要改（client 沒有 import server 程式的能力）。
// ---------------------------------------------------------------------------

interface FeatureUiDef {
  id: string;
  /** Parent grouping key for D7 sub-flags. */
  parent?: string;
  /** Required parent feature ids — must be true to enable this child. */
  requires?: readonly string[];
}

const FEATURE_CATALOGUE: readonly FeatureUiDef[] = Object.freeze([
  { id: 'ai_chat' },
  { id: 'docreview' },
  { id: 'knowledge_base' },
  { id: 'listenme' },
  { id: 'channelvex' },
  { id: 'insightvex_query' },
  { id: 'analytics' },
  { id: 'vector_maintenance' },
  { id: 'privacy_audit' },
  { id: 'messaging' },
  { id: 'eval_dashboard' },
  { id: 'metrics_dashboard' },
  // Competitor Intelligence sub-flags (D7)
  {
    id: 'competitor_intelligence.tracked_keywords',
    parent: 'competitor_intelligence',
  },
  {
    id: 'competitor_intelligence.competitor_courses',
    parent: 'competitor_intelligence',
    requires: ['competitor_intelligence.tracked_keywords'],
  },
  {
    id: 'competitor_intelligence.instructor_discovery',
    parent: 'competitor_intelligence',
    requires: ['competitor_intelligence.tracked_keywords'],
  },
  { id: 'user_research' },
]);

const FEATURES_BY_PARENT: ReadonlyMap<string, FeatureUiDef[]> = (() => {
  const map = new Map<string, FeatureUiDef[]>();
  for (const f of FEATURE_CATALOGUE) {
    const key = f.parent ?? '__top__';
    const list = map.get(key) ?? [];
    list.push(f);
    map.set(key, list);
  }
  return map;
})();

const PLAN_OPTIONS = [
  { value: 'free', labelKey: 'planFree' as const },
  { value: 'pro', labelKey: 'planPro' as const },
  { value: 'enterprise', labelKey: 'planEnterprise' as const },
];

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

interface LicenseAdminRow {
  tenantId: string;
  tenantName: string;
  tenantSubdomain: string;
  tenantIsActive: boolean;
  hasLicense: boolean;
  licenseKey: string | null;
  features: Record<string, boolean>;
  plan: string;
  expiresAt: string | null;
  lastValidated: string | null;
  createdAt: string | null;
  updatedAt: string | null;
}

interface EditorState {
  tenantId: string;
  tenantName: string;
  tenantSubdomain: string;
  licenseKey: string;
  features: Record<string, boolean>;
  plan: string;
  expiresAt: Dayjs | null;
}

// ---------------------------------------------------------------------------
// Validation — mirror server `validateFeatureDependencies` for UX preview.
// ---------------------------------------------------------------------------

interface FeatureDependencyViolation {
  feature: string;
  missing: string[];
}

function findDependencyViolations(
  features: Record<string, boolean>,
): FeatureDependencyViolation[] {
  const violations: FeatureDependencyViolation[] = [];
  for (const def of FEATURE_CATALOGUE) {
    if (!def.requires || def.requires.length === 0) continue;
    if (features[def.id] !== true) continue;
    const missing = def.requires.filter((r) => features[r] !== true);
    if (missing.length > 0) violations.push({ feature: def.id, missing });
  }
  return violations;
}

/**
 * 找出在 `nextFeatures` 中 cascade off 後仍會違反相依的 children。
 * 用在 cascade-off 對話框：parent 取消勾選時，列出所有需被自動關閉的 children。
 */
function findChildrenToCascadeOff(
  parent: string,
  features: Record<string, boolean>,
): string[] {
  const children: string[] = [];
  for (const def of FEATURE_CATALOGUE) {
    if (def.requires?.includes(parent) && features[def.id] === true) {
      children.push(def.id);
    }
  }
  return children;
}

// ---------------------------------------------------------------------------
// Page
// ---------------------------------------------------------------------------

export default function LicenseAdminPage() {
  const { t, locale, isDark, isApexHost } = useApp();
  const { message: messageApi, modal } = App.useApp();
  const tt = t.licenseAdmin;
  const isPlatformAdmin = isPlatformOperatorFromStorage();
  const allowed = isApexHost && isPlatformAdmin;

  const [rows, setRows] = useState<LicenseAdminRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [editor, setEditor] = useState<EditorState | null>(null);
  const [saving, setSaving] = useState(false);

  const fetchRows = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await licenseApi.adminListAll();
      const data = res.data?.data ?? res.data ?? {};
      setRows(Array.isArray(data.rows) ? data.rows : []);
    } catch (err: unknown) {
      const status = (err as { response?: { status?: number } })?.response?.status;
      if (status === 403 || status === 401) {
        // 顯示 noPermission 視圖
        setRows([]);
      } else {
        const msg =
          (err as { response?: { data?: { error?: { message?: string } } } })
            ?.response?.data?.error?.message ||
          (err as Error)?.message ||
          t.common.error;
        setError(msg);
      }
    } finally {
      setLoading(false);
    }
  }, [t.common.error]);

  useEffect(() => {
    if (!allowed) {
      setLoading(false);
      return;
    }
    fetchRows();
  }, [allowed, fetchRows]);

  const openEditor = (row: LicenseAdminRow) => {
    setEditor({
      tenantId: row.tenantId,
      tenantName: row.tenantName,
      tenantSubdomain: row.tenantSubdomain,
      licenseKey: row.licenseKey ?? '',
      features: { ...row.features },
      plan: row.plan ?? 'free',
      expiresAt: row.expiresAt ? dayjs(row.expiresAt) : null,
    });
  };

  const closeEditor = () => setEditor(null);

  /**
   * 切換 feature checkbox。當取消勾選 parent sub-flag 而至少一個 child 還是 true，
   * 跳出確認對話框：使用者按確認 → cascade off 所有 children；按取消 → 還原。
   */
  const handleToggleFeature = (featureId: string, next: boolean) => {
    if (!editor) return;
    const updated = { ...editor.features, [featureId]: next };

    if (!next) {
      const cascade = findChildrenToCascadeOff(featureId, editor.features);
      if (cascade.length > 0) {
        modal.confirm({
          title: tt.cascadeOffTitle,
          content: (
            <div>
              <p>{tt.cascadeOffMessage}</p>
              <ul style={{ marginTop: 8, paddingLeft: 20 }}>
                <li>
                  <strong>{featureId}</strong> → off
                </li>
                {cascade.map((c) => (
                  <li key={c}>
                    <strong>{c}</strong> → off
                  </li>
                ))}
              </ul>
            </div>
          ),
          okText: t.common.confirm,
          cancelText: t.common.cancel,
          okType: 'danger',
          onOk: () => {
            const cascaded: Record<string, boolean> = { ...updated };
            for (const c of cascade) cascaded[c] = false;
            setEditor((prev) => (prev ? { ...prev, features: cascaded } : prev));
          },
        });
        return;
      }
    }

    setEditor((prev) => (prev ? { ...prev, features: updated } : prev));
  };

  const handleSave = async () => {
    if (!editor) return;
    if (!editor.licenseKey.trim()) {
      messageApi.warning(tt.licenseKeyRequired);
      return;
    }

    const violations = findDependencyViolations(editor.features);
    if (violations.length > 0) {
      const summary = violations
        .map((v) => `${v.feature} requires [${v.missing.join(', ')}]`)
        .join('; ');
      messageApi.error(`${tt.dependencyViolation}: ${summary}`);
      return;
    }

    try {
      setSaving(true);
      await licenseApi.adminUpsert({
        tenantId: editor.tenantId,
        licenseKey: editor.licenseKey.trim(),
        features: editor.features,
        plan: editor.plan,
        expiresAt: editor.expiresAt ? editor.expiresAt.toISOString() : null,
      });
      messageApi.success(tt.saveSuccess);
      closeEditor();
      fetchRows();
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { error?: { message?: string } } } })
          ?.response?.data?.error?.message ||
        (err as Error)?.message ||
        tt.saveError;
      messageApi.error(msg);
    } finally {
      setSaving(false);
    }
  };

  // -------------------------------------------------------------------------
  // Render: no-permission state
  // -------------------------------------------------------------------------

  if (!allowed) {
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
          {tt.noPermission}
        </Title>
        <Text type="secondary">{tt.noPermissionDesc}</Text>
      </div>
    );
  }

  if (loading && rows.length === 0) {
    return (
      <div style={{ textAlign: 'center', padding: '100px 0' }}>
        <Spin size="large" tip={t.common.loading}>
          <div style={{ padding: 50 }} />
        </Spin>
      </div>
    );
  }

  if (error && rows.length === 0) {
    return <Alert message={t.common.error} description={error} type="error" showIcon />;
  }

  // -------------------------------------------------------------------------
  // Render: table columns
  // -------------------------------------------------------------------------

  const featuresSummary = (features: Record<string, boolean>) => {
    const total = FEATURE_CATALOGUE.length;
    const enabled = FEATURE_CATALOGUE.filter((f) => features[f.id] === true).length;
    return `${enabled}/${total}`;
  };

  const columns: TableProps<LicenseAdminRow>['columns'] = [
    {
      title: tt.tenantsColumn,
      dataIndex: 'tenantName',
      key: 'tenant',
      render: (name: string, row) => (
        <Space direction="vertical" size={0}>
          <strong>{name}</strong>
          <Text type="secondary" style={{ fontSize: 12 }}>
            {row.tenantSubdomain}
          </Text>
        </Space>
      ),
    },
    {
      title: tt.planColumn,
      dataIndex: 'plan',
      key: 'plan',
      width: 140,
      render: (plan: string, row) =>
        row.hasLicense ? (
          <Tag color="blue">{plan}</Tag>
        ) : (
          <Tag color="default">{tt.notLicensed}</Tag>
        ),
    },
    {
      title: tt.featuresColumn,
      key: 'features',
      width: 140,
      align: 'center',
      render: (_: unknown, row) => (
        <Tag color={row.hasLicense ? 'green' : 'default'}>
          {featuresSummary(row.features)}
        </Tag>
      ),
    },
    {
      title: tt.expiresColumn,
      dataIndex: 'expiresAt',
      key: 'expiresAt',
      width: 180,
      render: (expiresAt: string | null) =>
        expiresAt ? (
          <span>{new Date(expiresAt).toLocaleDateString()}</span>
        ) : (
          <Text type="secondary">{tt.noExpiry}</Text>
        ),
    },
    {
      title: tt.lastValidatedColumn,
      dataIndex: 'lastValidated',
      key: 'lastValidated',
      width: 180,
      render: (lastValidated: string | null) =>
        lastValidated ? (
          <Text type="secondary" style={{ fontSize: 12 }}>
            {formatDate(lastValidated, locale, {
              year: 'numeric',
              month: 'short',
              day: 'numeric',
              hour: '2-digit',
              minute: '2-digit',
            })}
          </Text>
        ) : (
          <Text type="secondary">—</Text>
        ),
    },
    {
      title: t.common.actions,
      key: 'actions',
      width: 120,
      align: 'center',
      render: (_: unknown, row) => (
        <Tooltip title={tt.editButton}>
          <Button
            type="text"
            size="small"
            icon={<EditOutlined />}
            onClick={() => openEditor(row)}
          />
        </Tooltip>
      ),
    },
  ];

  // -------------------------------------------------------------------------
  // Render
  // -------------------------------------------------------------------------

  return (
    <Space direction="vertical" size="large" style={{ width: '100%' }}>
      <div className="page-title-section">
        <Space align="center" size={12}>
          <SafetyCertificateOutlined style={{ fontSize: 24, color: '#1890ff' }} />
          <div>
            <Title level={3} style={{ margin: 0 }}>
              {tt.title}
              <Tooltip title={tt.subtitle}>
                <QuestionCircleOutlined
                  style={{ marginLeft: 8, fontSize: 16, color: '#999', cursor: 'help' }}
                />
              </Tooltip>
            </Title>
            <Text type="secondary">{tt.subtitle}</Text>
          </div>
        </Space>
      </div>

      <div className="b2b-table-container">
        <Table
          className="b2b-table"
          columns={columns}
          dataSource={rows}
          rowKey="tenantId"
          loading={loading}
          pagination={{ pageSize: 20, showSizeChanger: false }}
          locale={{ emptyText: tt.noTenants }}
        />
      </div>

      {editor && <LicenseEditorModal
        editor={editor}
        saving={saving}
        onClose={closeEditor}
        onChange={setEditor}
        onToggleFeature={handleToggleFeature}
        onSave={handleSave}
      />}
    </Space>
  );
}

// ---------------------------------------------------------------------------
// Editor modal — kept inline for cohesion (single-page admin tool).
// ---------------------------------------------------------------------------

interface LicenseEditorModalProps {
  editor: EditorState;
  saving: boolean;
  onClose: () => void;
  onChange: (next: EditorState | null) => void;
  onToggleFeature: (featureId: string, next: boolean) => void;
  onSave: () => void;
}

function LicenseEditorModal({
  editor,
  saving,
  onClose,
  onChange,
  onToggleFeature,
  onSave,
}: LicenseEditorModalProps) {
  const { t } = useApp();
  const tt = t.licenseAdmin;

  const violations = useMemo(
    () => findDependencyViolations(editor.features),
    [editor.features],
  );

  const groupedFeatures = useMemo(() => {
    const groups: Array<{ parent: string | null; items: FeatureUiDef[] }> = [];
    const top = FEATURES_BY_PARENT.get('__top__') ?? [];
    if (top.length > 0) groups.push({ parent: null, items: top });
    for (const [parent, items] of FEATURES_BY_PARENT.entries()) {
      if (parent === '__top__') continue;
      groups.push({ parent, items });
    }
    return groups;
  }, []);

  return (
    <Modal
      open
      onCancel={onClose}
      width={720}
      title={tt.editorTitle}
      okText={tt.saveButton}
      cancelText={tt.cancelButton}
      onOk={onSave}
      confirmLoading={saving}
    >
      <Form layout="vertical" style={{ marginTop: 16 }}>
        {/* Tenant info — read-only */}
        <Form.Item label={tt.tenantsColumn}>
          <div style={{ padding: '4px 12px', background: 'rgba(0,0,0,0.02)', borderRadius: 4 }}>
            <strong>{editor.tenantName}</strong>
            <Text type="secondary" style={{ marginLeft: 8 }}>
              ({editor.tenantSubdomain})
            </Text>
          </div>
        </Form.Item>

        <Form.Item label={tt.licenseKey} required>
          <Input
            value={editor.licenseKey}
            onChange={(e) =>
              onChange({ ...editor, licenseKey: e.target.value })
            }
            placeholder={tt.licenseKeyPlaceholder}
          />
        </Form.Item>

        <Space size="middle" style={{ width: '100%' }}>
          <Form.Item label={tt.planColumn} style={{ flex: 1, minWidth: 200 }}>
            <Select
              value={editor.plan}
              onChange={(plan: string) => onChange({ ...editor, plan })}
              options={PLAN_OPTIONS.map((p) => ({
                value: p.value,
                label: tt[p.labelKey],
              }))}
              style={{ width: 200 }}
            />
          </Form.Item>
          <Form.Item label={tt.expiresColumn} style={{ flex: 1, minWidth: 240 }}>
            <DatePicker
              value={editor.expiresAt}
              onChange={(d) => onChange({ ...editor, expiresAt: d })}
              style={{ width: 240 }}
              allowClear
            />
          </Form.Item>
        </Space>

        <Divider orientation="left">{tt.featuresGrid}</Divider>

        {violations.length > 0 && (
          <Alert
            type="error"
            showIcon
            style={{ marginBottom: 12 }}
            message={tt.dependencyViolation}
            description={
              <ul style={{ margin: 0, paddingLeft: 20 }}>
                {violations.map((v) => (
                  <li key={v.feature}>
                    {v.feature} requires [{v.missing.join(', ')}]
                  </li>
                ))}
              </ul>
            }
          />
        )}

        {groupedFeatures.map(({ parent, items }) => (
          <div key={parent ?? 'top'} style={{ marginBottom: 12 }}>
            {parent && (
              <Text strong style={{ display: 'block', marginBottom: 8 }}>
                {parent}
              </Text>
            )}
            <Space direction="vertical" size={4} style={{ width: '100%' }}>
              {items.map((f) => {
                const checked = editor.features[f.id] === true;
                const requiresMissing =
                  f.requires?.filter((r) => editor.features[r] !== true) ?? [];
                const blocked = !checked && requiresMissing.length > 0;
                return (
                  <Checkbox
                    key={f.id}
                    checked={checked}
                    disabled={blocked}
                    onChange={(e) => onToggleFeature(f.id, e.target.checked)}
                  >
                    <span style={{ fontFamily: 'monospace' }}>{f.id}</span>
                    {f.requires && (
                      <Text type="secondary" style={{ marginLeft: 8, fontSize: 12 }}>
                        ← requires [{f.requires.join(', ')}]
                      </Text>
                    )}
                  </Checkbox>
                );
              })}
            </Space>
          </div>
        ))}

        <div style={{ marginTop: 16 }}>
          <Space size="small">
            {Object.entries(editor.features).filter(([, v]) => v).length > 0 ? (
              <Tag icon={<CheckCircleOutlined />} color="green">
                {Object.entries(editor.features).filter(([, v]) => v).length}{' '}
                {tt.enabled}
              </Tag>
            ) : (
              <Tag icon={<CloseCircleOutlined />} color="default">
                {tt.noneEnabled}
              </Tag>
            )}
          </Space>
        </div>
      </Form>
    </Modal>
  );
}
