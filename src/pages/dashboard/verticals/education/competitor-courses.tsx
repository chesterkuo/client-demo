import { useEffect, useState } from 'react';
import { App, Empty, Space, Table, Tag } from 'antd';
import { competitorIntelligenceApi } from '@/lib/api';
import { useApp } from '@/contexts/AppContext';
import { PageHeader } from '@/components/PageHeader';

interface Row {
  id: string;
  title: string;
  platform: string;
  instructor: string | null;
  category: string | null;
  studentCount: number | null;
  priceCents: number | null;
  currency: string | null;
  rating: number | null;
  detectedAt: string;
  courseUrl: string;
}

function formatPrice(cents: number | null, currency: string | null): string {
  if (cents == null) return '—';
  const amount = (cents / 100).toFixed(2);
  return currency ? `${currency} ${amount}` : `$${amount}`;
}

function formatDate(iso: string): string {
  if (!iso) return '—';
  try {
    return new Date(iso).toLocaleDateString();
  } catch {
    return iso;
  }
}

export default function CompetitorCoursesPage() {
  const { t } = useApp();
  const cc = t.competitorIntelligence.competitorCourses;
  const { message } = App.useApp();
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    competitorIntelligenceApi
      .listCompetitorCourses()
      .then((r) => setRows(r.data?.data?.rows ?? []))
      .catch((e) => setError(e?.response?.data?.error?.message ?? e.message ?? cc.loadError))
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
      <PageHeader title={cc.title} />

      <div className="b2b-table-container">
        <Table<Row>
          loading={loading}
          dataSource={rows}
          rowKey="id"
          locale={{ emptyText: <Empty description={cc.title} /> }}
          columns={[
            { title: cc.columns.title, dataIndex: 'title', width: 240 },
            {
              title: cc.columns.platform,
              dataIndex: 'platform',
              width: 120,
              render: (v: string) => <Tag>{v}</Tag>,
            },
            { title: cc.columns.instructor, dataIndex: 'instructor', width: 160, render: (v: string | null) => v ?? '—' },
            { title: cc.columns.category, dataIndex: 'category', width: 140, render: (v: string | null) => v ?? '—' },
            { title: cc.columns.students, dataIndex: 'studentCount', width: 110, render: (v: number | null) => (v ?? '—') },
            {
              title: cc.columns.price,
              key: 'price',
              width: 130,
              render: (_v, row) => formatPrice(row.priceCents, row.currency),
            },
            { title: cc.columns.rating, dataIndex: 'rating', width: 100, render: (v: number | null) => (v == null ? '—' : v.toFixed(2)) },
            { title: cc.columns.detected, dataIndex: 'detectedAt', width: 130, render: (v: string) => formatDate(v) },
            {
              title: cc.columns.course,
              dataIndex: 'courseUrl',
              render: (v: string) =>
                v ? (
                  <a href={v} target="_blank" rel="noreferrer">
                    {cc.actions.open}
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
