import { useState, useEffect, useMemo } from 'react';
import {
  Card,
  Tag,
  Input,
  Spin,
  Space,
  Typography,
  Table,
  message,
} from 'antd';
import { FileTextOutlined } from '@ant-design/icons';
import { useApp } from '@/contexts/AppContext';
import { metricsApi } from '@/lib/api';
import type { ColumnsType } from 'antd/es/table';
import dayjs from 'dayjs';

const { Title, Text, Paragraph } = Typography;
const { Search } = Input;

interface ReportRow {
  id: string;
  weekStart: string;
  weekEnd: string;
  summary: string;
  emailStatus?: string;
  createdAt: string;
  data?: {
    modules?: string[];
    stats?: Record<string, unknown>;
    alerts?: Array<{ module: string; metric: string; message: string }>;
  };
}

export default function ReportsPage() {
  const { t } = useApp();
  const pm = t.performanceMetrics;

  const [loading, setLoading] = useState(true);
  const [reports, setReports] = useState<ReportRow[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [pageSize] = useState(10);
  const [searchText, setSearchText] = useState('');

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    metricsApi
      .getReports({ limit: pageSize, offset: (page - 1) * pageSize })
      .then((res) => {
        if (!cancelled) {
          const d = res.data?.data ?? res.data;
          setReports(Array.isArray(d) ? d : d?.reports ?? []);
          setTotal(d?.total ?? (Array.isArray(d) ? d.length : 0));
        }
      })
      .catch((err) => {
        if (!cancelled) message.error(err?.response?.data?.message || 'Failed to load reports');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => { cancelled = true; };
  }, [page, pageSize]);

  // Client-side filter by module name in report data
  const filtered = useMemo(() => {
    if (!searchText) return reports;
    const q = searchText.toLowerCase();
    return reports.filter((r) => {
      const modules = r.data?.modules ?? [];
      return modules.some((m) => m.toLowerCase().includes(q)) || r.summary?.toLowerCase().includes(q);
    });
  }, [reports, searchText]);

  const emailStatusColor = (s?: string) => {
    if (s === 'sent') return 'green';
    if (s === 'failed') return 'red';
    if (s === 'pending') return 'orange';
    return 'default';
  };

  const columns: ColumnsType<ReportRow> = [
    {
      title: pm?.week || 'Week',
      key: 'week',
      width: 220,
      render: (_: unknown, r: ReportRow) =>
        `${dayjs(r.weekStart).format('YYYY-MM-DD')} ~ ${dayjs(r.weekEnd).format('YYYY-MM-DD')}`,
    },
    {
      title: pm?.summary || 'Summary',
      dataIndex: 'summary',
      key: 'summary',
      ellipsis: true,
      render: (v: string) => (v ? v.slice(0, 100) + (v.length > 100 ? '...' : '') : '-'),
    },
    {
      title: 'Email Status',
      dataIndex: 'emailStatus',
      key: 'emailStatus',
      width: 120,
      render: (v: string) => <Tag color={emailStatusColor(v)}>{v || 'N/A'}</Tag>,
    },
    {
      title: 'Created',
      dataIndex: 'createdAt',
      key: 'createdAt',
      width: 180,
      render: (v: string) => (v ? dayjs(v).format('YYYY-MM-DD HH:mm') : '-'),
    },
  ];

  const expandedRowRender = (record: ReportRow) => (
    <Space direction="vertical" style={{ width: '100%', padding: '8px 0' }}>
      <Paragraph>{record.summary}</Paragraph>
      {record.data?.stats && (
        <Card size="small" title="Stats">
          <pre style={{ fontSize: 12, margin: 0, maxHeight: 200, overflow: 'auto' }}>
            {JSON.stringify(record.data.stats, null, 2)}
          </pre>
        </Card>
      )}
      {record.data?.alerts && record.data.alerts.length > 0 && (
        <Card size="small" title={pm?.alertHistory || 'Alerts'}>
          {record.data.alerts.map((a, i) => (
            <div key={i} style={{ marginBottom: 4 }}>
              <Tag color="red">{a.module}</Tag>
              <Text>{a.metric}: {a.message}</Text>
            </div>
          ))}
        </Card>
      )}
    </Space>
  );

  return (
    <Space direction="vertical" size="large" style={{ width: '100%' }}>
      <div className="page-title-section">
        <Title level={2} style={{ margin: 0 }}>
          <FileTextOutlined style={{ marginRight: 8 }} />
          {pm?.weeklyReports || 'Weekly Reports'}
        </Title>
        <Text type="secondary">{pm?.reportDetail || 'Report Detail'}</Text>
      </div>

      <Search
        placeholder={`${pm?.module || 'Module'}...`}
        allowClear
        onSearch={setSearchText}
        onChange={(e) => { if (!e.target.value) setSearchText(''); }}
        style={{ maxWidth: 300 }}
      />

      {loading ? (
        <div style={{ textAlign: 'center', padding: '60px 0' }}>
          <Spin size="large"><div style={{ padding: 30 }} /></Spin>
        </div>
      ) : (
        <Table
          dataSource={filtered}
          columns={columns}
          rowKey="id"
          expandable={{ expandedRowRender }}
          pagination={{
            current: page,
            pageSize,
            total,
            onChange: setPage,
            showSizeChanger: false,
          }}
          size="small"
        />
      )}
    </Space>
  );
}
