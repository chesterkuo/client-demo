import { useEffect, useMemo, useState } from 'react';
import { App, Empty, Space, Table, Tag } from 'antd';
import { competitorIntelligenceApi } from '@/lib/api';
import { useApp } from '@/contexts/AppContext';
import { PageHeader } from '@/components/PageHeader';
import { EnumTag, type EnumTagMap } from '@/components/EnumTag';

interface Row {
  id: string;
  name: string;
  channelUrl: string;
  followerCount: number | null;
  sourcePlatform: string;
  topicKeyword: string;
  score: number | null;
  status: string;
  createdAt: string;
}

export default function InstructorCandidatesPage() {
  const { t } = useApp();
  const ic = t.competitorIntelligence.instructorCandidates;
  const { message } = App.useApp();
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const STATUS_MAP = useMemo<EnumTagMap<string>>(
    () => ({
      pending: { color: 'default', label: ic.statuses.pending },
      reviewing: { color: 'blue', label: ic.statuses.reviewing },
      approved: { color: 'green', label: ic.statuses.approved },
      rejected: { color: 'red', label: ic.statuses.rejected },
    }),
    [ic],
  );

  useEffect(() => {
    competitorIntelligenceApi
      .listInstructorCandidates()
      .then((r) => setRows(r.data?.data?.rows ?? []))
      .catch((e) => setError(e?.response?.data?.error?.message ?? e.message ?? ic.loadError))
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
      <PageHeader title={ic.title} />

      <div className="b2b-table-container">
        <Table<Row>
          loading={loading}
          dataSource={rows}
          rowKey="id"
          locale={{ emptyText: <Empty description={ic.title} /> }}
          columns={[
            { title: ic.columns.name, dataIndex: 'name', width: 180 },
            {
              title: ic.columns.platform,
              dataIndex: 'sourcePlatform',
              width: 120,
              render: (v: string) => <Tag>{v}</Tag>,
            },
            { title: ic.columns.topic, dataIndex: 'topicKeyword', width: 160 },
            { title: ic.columns.followers, dataIndex: 'followerCount', width: 120 },
            { title: ic.columns.score, dataIndex: 'score', width: 100 },
            {
              title: ic.columns.status,
              dataIndex: 'status',
              width: 120,
              render: (v: string) => <EnumTag value={v} map={STATUS_MAP} fallback={v} />,
            },
            {
              title: ic.columns.channel,
              dataIndex: 'channelUrl',
              render: (v: string) =>
                v ? (
                  <a href={v} target="_blank" rel="noreferrer">
                    {ic.actions.open}
                  </a>
                ) : (
                  '—'
                ),
            },
          ]}
        />
      </div>
    </Space>
  );
}
