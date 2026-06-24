import { useEffect, useMemo, useState } from 'react';
import { App, Empty, Space, Table, Tag } from 'antd';
import { userResearchApi } from '@/lib/api';
import { useApp } from '@/contexts/AppContext';
import { PageHeader } from '@/components/PageHeader';
import { EnumTag, type EnumTagMap } from '@/components/EnumTag';

interface Row {
  id: string;
  externalId: string;
  name: string;
  taskType: number;
  status: number;
  responseCount: number;
  researchMode: string | null;
  createdAt: string;
}

function formatDate(iso: string): string {
  if (!iso) return '—';
  try {
    return new Date(iso).toLocaleString();
  } catch {
    return iso;
  }
}

export default function ResearchSessionsPage() {
  const { t } = useApp();
  const rs = t.userResearch.researchSessions;
  const { message } = App.useApp();
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const TASK_TYPE_MAP = useMemo<EnumTagMap<number>>(
    () => ({
      0: { color: 'default', label: rs.taskTypes['0'] },
      1: { color: 'blue', label: rs.taskTypes['1'] },
      2: { color: 'cyan', label: rs.taskTypes['2'] },
      3: { color: 'purple', label: rs.taskTypes['3'] },
    }),
    [rs],
  );

  const STATUS_MAP = useMemo<EnumTagMap<number>>(
    () => ({
      0: { color: 'default', label: rs.statuses['0'] },
      1: { color: 'blue', label: rs.statuses['1'] },
      2: { color: 'green', label: rs.statuses['2'] },
      3: { color: 'red', label: rs.statuses['3'] },
    }),
    [rs],
  );

  useEffect(() => {
    userResearchApi
      .listResearchSessions()
      .then((r) => setRows(r.data?.data?.rows ?? []))
      .catch((e) => setError(e?.response?.data?.error?.message ?? e.message ?? rs.loadError))
      .finally(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (error) {
      message.error(error);
    }
  }, [error, message]);

  return (
    <Space direction="vertical" size="large" style={{ width: '100%' }}>
      <PageHeader title={rs.title} />

      <div className="b2b-table-container">
        <Table<Row>
          loading={loading}
          dataSource={rows}
          rowKey="id"
          locale={{ emptyText: <Empty description={rs.title} /> }}
          columns={[
            {
              title: rs.columns.id,
              dataIndex: 'id',
              width: 120,
              render: (v: string) => <code>{v?.slice(0, 8)}…</code>,
            },
            { title: rs.columns.name, dataIndex: 'name', width: 220 },
            {
              title: rs.columns.taskType,
              dataIndex: 'taskType',
              width: 110,
              render: (v: number) => <EnumTag value={v} map={TASK_TYPE_MAP} fallback={String(v)} />,
            },
            {
              title: rs.columns.status,
              dataIndex: 'status',
              width: 100,
              render: (v: number) => <EnumTag value={v} map={STATUS_MAP} fallback={String(v)} />,
            },
            {
              title: rs.columns.mode,
              dataIndex: 'researchMode',
              width: 140,
              render: (v: string | null) => (v ? <Tag color="blue">{v}</Tag> : '—'),
            },
            { title: rs.columns.responses, dataIndex: 'responseCount', width: 110 },
            { title: rs.columns.created, dataIndex: 'createdAt', width: 180, render: formatDate },
          ]}
        />
      </div>
    </Space>
  );
}
