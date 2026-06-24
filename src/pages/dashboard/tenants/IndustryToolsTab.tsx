/**
 * Tenant Industry & Tools tab (Tenant Industry Pack — Phase 5, Task 5.4).
 *
 * Lets platform admins (or tenant admins) view + edit:
 *   - The tenant's industry vertical (general / education / retail / ...)
 *   - The resolved tool pool (core ∪ industry ∪ additions − removals)
 *   - Manual additions / removals overrides
 *
 * Backed by:
 *   GET  /v1/admin/tenants/:id/industry-tools  (adminTenantsApi.getIndustryTools)
 *   PUT  /v1/admin/tenants/:id/industry-tools  (adminTenantsApi.setIndustryTools)
 */

import { useEffect, useState } from 'react';
import { App, Button, Card, Form, Select, Space, Table, Tag, Tooltip } from 'antd';
import { useApp } from '@/contexts/AppContext';
import { adminTenantsApi } from '@/lib/api';

const INDUSTRIES = [
  'general',
  'education',
  'retail',
  'gaming',
  'finance',
  'healthcare',
] as const;

type Industry = (typeof INDUSTRIES)[number];
type ToolSource = 'core' | 'industry' | 'addition';

interface PoolEntry {
  name: string;
  description?: string;
  source: ToolSource;
}

interface AvailableEntry {
  name: string;
  description?: string;
}

interface IndustryToolsResponse {
  industry: Industry | string;
  toolAdditions: string[];
  toolRemovals: string[];
  pool: PoolEntry[];
  availableForAddition: AvailableEntry[];
}

interface Props {
  tenantId: string;
}

export function IndustryToolsTab({ tenantId }: Props) {
  const { t } = useApp();
  const tt = t.tenants?.industryTools;
  const { message } = App.useApp();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [data, setData] = useState<IndustryToolsResponse | null>(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    adminTenantsApi
      .getIndustryTools(tenantId)
      .then((r) => {
        if (cancelled) return;
        const payload = (r.data?.data ?? r.data) as IndustryToolsResponse;
        setData(payload);
      })
      .catch((e: unknown) => {
        // axios error shape narrowing
        const err = e as {
          response?: { data?: { error?: { message?: string } } };
          message?: string;
        };
        const detail = err.response?.data?.error?.message ?? err.message ?? 'Unknown error';
        message.error(`${tt?.loadFailed ?? 'Load failed'}: ${detail}`);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
    // tt is read inside the catch via closure; we deliberately exclude it from deps
    // so a locale switch does not trigger a refetch.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tenantId, message]);

  const onSave = async () => {
    if (!data) return;
    setSaving(true);
    try {
      await adminTenantsApi.setIndustryTools(tenantId, {
        industry: data.industry,
        toolAdditions: data.toolAdditions,
        toolRemovals: data.toolRemovals,
      });
      message.success(tt?.saveSuccess ?? 'Saved');
      // Refresh to pick up new pool composition after server-side resolution
      const r = await adminTenantsApi.getIndustryTools(tenantId);
      const payload = (r.data?.data ?? r.data) as IndustryToolsResponse;
      setData(payload);
    } catch (e: unknown) {
      // axios error shape narrowing
      const err = e as {
        response?: { data?: { error?: { message?: string } } };
        message?: string;
      };
      const detail = err.response?.data?.error?.message ?? err.message ?? 'Unknown error';
      message.error(`${tt?.saveFailed ?? 'Save failed'}: ${detail}`);
    } finally {
      setSaving(false);
    }
  };

  if (loading || !data) {
    return <Card loading />;
  }

  return (
    <Space direction="vertical" size="large" style={{ width: '100%' }}>
      <Card title={tt?.industryLabel ?? 'Industry'}>
        <Form layout="vertical">
          <Form.Item label={tt?.industryLabel ?? 'Industry'} help={tt?.industryHint}>
            <Select<string>
              value={data.industry}
              onChange={(v) => setData({ ...data, industry: v })}
              options={INDUSTRIES.map((i) => ({
                value: i,
                label: tt?.industries?.[i] ?? i,
              }))}
              style={{ maxWidth: 320 }}
            />
          </Form.Item>
        </Form>
      </Card>

      <Card title={tt?.poolPreview ?? 'Resolved tool pool'}>
        <Table<PoolEntry>
          className="b2b-table"
          dataSource={data.pool}
          rowKey="name"
          pagination={false}
          size="small"
          columns={[
            { title: tt?.tableTool ?? 'Tool', dataIndex: 'name', key: 'name' },
            {
              title: tt?.tableSource ?? 'Source',
              dataIndex: 'source',
              key: 'source',
              width: 120,
              render: (s: ToolSource) => {
                const color =
                  s === 'core' ? 'blue' : s === 'industry' ? 'green' : 'gold';
                return <Tag color={color}>{s}</Tag>;
              },
            },
            {
              title: tt?.tableDescription ?? 'Description',
              dataIndex: 'description',
              key: 'description',
              ellipsis: true,
            },
          ]}
        />
      </Card>

      <Card title={tt?.additions ?? 'Tool additions'}>
        <Select<string[]>
          mode="multiple"
          style={{ width: '100%' }}
          value={data.toolAdditions}
          onChange={(v) => setData({ ...data, toolAdditions: v })}
          options={data.availableForAddition.map((tool) => ({
            value: tool.name,
            label: tool.name,
          }))}
        />
      </Card>

      <Card title={tt?.removals ?? 'Tool removals'}>
        <Select<string[]>
          mode="multiple"
          style={{ width: '100%' }}
          value={data.toolRemovals}
          onChange={(v) => setData({ ...data, toolRemovals: v })}
          options={data.pool.map((entry) => ({
            value: entry.name,
            label: (
              <Tooltip title={entry.source === 'core' ? tt?.coreToolDisabled : ''}>
                <span style={{ opacity: entry.source === 'core' ? 0.4 : 1 }}>
                  {entry.name}
                </span>
              </Tooltip>
            ),
            disabled: entry.source === 'core',
          }))}
        />
      </Card>

      <Button type="primary" onClick={onSave} loading={saving}>
        {t.common.save}
      </Button>
    </Space>
  );
}
