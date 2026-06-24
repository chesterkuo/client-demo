/**
 * ENH-08 PR 16 Task 16.2 — Top zero-result queries table.
 *
 * Server already redacts to a hash + count, so we render exactly those two
 * columns. Hash is a short opaque identifier (server-side SHA-256 prefix).
 */
import { useEffect, useState } from 'react';
import { Table, Typography, Spin, Empty } from 'antd';
import type { ColumnsType } from 'antd/es/table';
import { kbObservabilityApi } from '@/lib/api';
import { useApp } from '@/contexts/AppContext';

type Row = { hash: string; count: number };

export function TopZeroQueriesTable() {
  const { t } = useApp();
  const [loading, setLoading] = useState(true);
  const [items, setItems] = useState<Row[]>([]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    kbObservabilityApi
      .topZeroQueries({})
      .then((r) => {
        if (cancelled) return;
        setItems(r.data?.data?.items ?? []);
      })
      .catch(() => {
        if (cancelled) return;
        setItems([]);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const title = t.admin?.kbObservability?.topZeroQueries ?? 'Top 20 Zero-Result Queries';
  const hashLabel = t.admin?.kbObservability?.tableHash ?? 'Hash';
  const countLabel = t.admin?.kbObservability?.tableCount ?? 'Count';

  const columns: ColumnsType<Row> = [
    {
      title: hashLabel,
      dataIndex: 'hash',
      key: 'hash',
      render: (h: string) => (
        <Typography.Text code copyable={{ text: h }}>
          {h}
        </Typography.Text>
      ),
    },
    {
      title: countLabel,
      dataIndex: 'count',
      key: 'count',
      align: 'right' as const,
      width: 140,
    },
  ];

  return (
    <div>
      <Typography.Title level={5} style={{ marginBottom: 12 }}>
        {title}
      </Typography.Title>
      {loading ? (
        <Spin />
      ) : items.length === 0 ? (
        <Empty />
      ) : (
        <Table
          dataSource={items}
          columns={columns}
          rowKey="hash"
          pagination={false}
          size="small"
        />
      )}
    </div>
  );
}
