// client/src/pages/dashboard/memory/unclassified/page.tsx
//
// Wave 3C follow-up: admin UI for reclassifying MemoryFact rows that landed
// with factType='unclassified'. Lets admins review per-row and either save
// one at a time or commit the whole pending batch.

import { useState, useEffect, useCallback } from 'react';
import { Table, Button, Select, Space, Tag, message, Empty, Tooltip } from 'antd';
import { ReloadOutlined, QuestionCircleOutlined } from '@ant-design/icons';
import { memoryApi } from '../../../../lib/api';
import { useApp } from '@/contexts/AppContext';
import { PageHeader } from '@/components/PageHeader';

const FACT_TYPES = ['user', 'feedback', 'project', 'reference'] as const;
type FactType = (typeof FACT_TYPES)[number];

const TYPE_COLORS: Record<string, string> = {
  user: 'blue',
  feedback: 'orange',
  project: 'purple',
  reference: 'green',
  unclassified: 'default',
};

interface UnclassifiedFact {
  id: string;
  content: string;
  factType: string;
  createdAt: string;
  userId: string | null;
  workflowId: string | null;
}

export default function UnclassifiedMemoryPage() {
  const { t } = useApp();
  const labels = t.memory.unclassified;
  const [rows, setRows] = useState<UnclassifiedFact[]>([]);
  const [loading, setLoading] = useState(false);
  const [pending, setPending] = useState<Record<string, FactType>>({});
  const [saving, setSaving] = useState<Record<string, boolean>>({});

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await memoryApi.listUnclassified();
      if (res.data?.success) {
        setRows(res.data.data ?? []);
      } else {
        setRows([]);
      }
    } catch (err: any) {
      message.error(err?.response?.data?.error?.message ?? err?.message ?? labels.toasts.loadFailed);
    } finally {
      setLoading(false);
    }
  }, [labels.toasts.loadFailed]);

  useEffect(() => {
    load();
  }, [load]);

  const saveOne = async (id: string) => {
    const factType = pending[id];
    if (!factType) return;
    setSaving((s) => ({ ...s, [id]: true }));
    try {
      await memoryApi.reclassifyFact(id, factType);
      setRows((rs) => rs.filter((r) => r.id !== id));
      setPending((p) => {
        const { [id]: _removed, ...rest } = p;
        return rest;
      });
      message.success(labels.toasts.reclassified);
    } catch (err: any) {
      message.error(err?.response?.data?.error?.message ?? err?.message ?? labels.toasts.saveFailed);
    } finally {
      setSaving((s) => ({ ...s, [id]: false }));
    }
  };

  const saveAll = async () => {
    const ids = Object.keys(pending).filter((id) => pending[id]);
    await Promise.all(ids.map(saveOne));
  };

  const pendingCount = Object.keys(pending).filter((id) => pending[id]).length;

  const factTypeTooltip = [
    `user: ${t.memory.factTypes.user}`,
    `feedback: ${t.memory.factTypes.feedback}`,
    `project: ${t.memory.factTypes.project}`,
    `reference: ${t.memory.factTypes.reference}`,
  ].join(' · ');

  return (
    <div style={{ padding: 24 }}>
      <Space direction="vertical" size="large" style={{ width: '100%' }}>
        <PageHeader title={labels.title} subtitle={labels.subtitle} />

        <div className="b2b-table-container">
          <div className="b2b-table-toolbar">
            <div className="b2b-table-toolbar-left" />
            <div className="b2b-table-toolbar-right">
              <Button icon={<ReloadOutlined />} onClick={load} loading={loading}>
                {labels.refresh}
              </Button>
              <Button type="primary" onClick={saveAll} disabled={pendingCount === 0}>
                {`${labels.saveAll} (${pendingCount})`}
              </Button>
            </div>
          </div>

          <Table
            dataSource={rows}
            loading={loading}
            rowKey="id"
            locale={{ emptyText: <Empty description={labels.emptyText} /> }}
            columns={[
              {
                title: labels.columns.content,
                dataIndex: 'content',
                key: 'content',
                ellipsis: true,
                width: '50%',
              },
              {
                title: (
                  <span>
                    {labels.columns.proposedType}
                    <Tooltip title={factTypeTooltip}>
                      <QuestionCircleOutlined
                        style={{ marginLeft: 6, color: '#999', cursor: 'help' }}
                      />
                    </Tooltip>
                  </span>
                ),
                key: 'type',
                width: 180,
                render: (_: any, row: UnclassifiedFact) => (
                  <Select
                    style={{ width: 150 }}
                    placeholder={labels.selectType}
                    value={pending[row.id]}
                    onChange={(v) => setPending((p) => ({ ...p, [row.id]: v as FactType }))}
                    options={FACT_TYPES.map((ft) => ({
                      label: <Tag color={TYPE_COLORS[ft]}>{ft}</Tag>,
                      value: ft,
                    }))}
                  />
                ),
              },
              {
                title: labels.columns.created,
                dataIndex: 'createdAt',
                key: 'createdAt',
                width: 180,
                render: (v: string) => new Date(v).toLocaleString(),
              },
              {
                title: labels.columns.action,
                key: 'action',
                width: 100,
                render: (_: any, row: UnclassifiedFact) => (
                  <Button
                    size="small"
                    onClick={() => saveOne(row.id)}
                    loading={saving[row.id]}
                    disabled={!pending[row.id]}
                  >
                    {labels.save}
                  </Button>
                ),
              },
            ]}
          />
        </div>
      </Space>
    </div>
  );
}
