import { useEffect, useState } from 'react';
import { Spin, Empty, Table, Typography } from 'antd';
import { intentRoutingApi } from '@/lib/api';
import { useApp } from '@/contexts/AppContext';

interface Props { fromIso: string; }

interface Row {
  id: string;
  tenantId: string;
  queryPreview: string;
  createdAt: string;
  layer1Flag: string;
}

export function UnknownQueriesTable({ fromIso }: Props) {
  const { t } = useApp();
  const [loading, setLoading] = useState(true);
  const [rows, setRows] = useState<Row[]>([]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    intentRoutingApi.unknownQueries({ from: fromIso, limit: 50 })
      .then((r) => {
        if (cancelled) return;
        setRows(r.data?.data?.rows ?? []);
      })
      .catch(() => { if (!cancelled) setRows([]); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [fromIso]);

  const labels = t.admin?.intentRouting;
  const columns = [
    { title: labels?.colTimestamp ?? 'Time', dataIndex: 'createdAt', width: 180,
      render: (v: string) => new Date(v).toLocaleString() },
    { title: labels?.colTenant ?? 'Tenant', dataIndex: 'tenantId', width: 140 },
    { title: labels?.colLayer1Flag ?? 'Layer 1 Flag', dataIndex: 'layer1Flag', width: 120 },
    { title: labels?.colQuery ?? 'Query', dataIndex: 'queryPreview', ellipsis: true },
  ];

  if (loading) return <div style={{ textAlign: 'center', padding: 40 }}><Spin /></div>;
  if (rows.length === 0) return <Empty description={labels?.unknownQueriesDescription} />;

  return (
    <>
      <Typography.Paragraph type="secondary" style={{ marginBottom: 12 }}>
        {labels?.unknownQueriesDescription ?? 'Queries that produced no strong routing signal.'}
      </Typography.Paragraph>
      <Table<Row>
        rowKey="id"
        dataSource={rows}
        columns={columns}
        pagination={{ pageSize: 10, size: 'small' }}
        size="small"
      />
    </>
  );
}
