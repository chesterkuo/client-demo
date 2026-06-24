import { useState, useEffect, useMemo } from 'react';
import {
  Card,
  Tag,
  Select,
  Button,
  Spin,
  Row,
  Col,
  Space,
  Typography,
  Table,
  Empty,
  message,
} from 'antd';
import { AlertOutlined, CheckCircleOutlined } from '@ant-design/icons';
import ReactECharts from 'echarts-for-react';
import { useApp } from '@/contexts/AppContext';
import { metricsApi } from '@/lib/api';
import type { ColumnsType } from 'antd/es/table';
import dayjs from 'dayjs';

const { Title, Text } = Typography;

interface AlertRow {
  id: string;
  module: string;
  metric: string;
  currentValue: number;
  threshold: number;
  status: string;
  createdAt: string;
  acknowledgedAt?: string;
}

interface ModuleInfo {
  module: string;
  product: string;
  owner: string;
}

export default function AlertsPage() {
  const { t } = useApp();
  const pm = t.performanceMetrics;

  const [loading, setLoading] = useState(true);
  const [alerts, setAlerts] = useState<AlertRow[]>([]);
  const [modules, setModules] = useState<ModuleInfo[]>([]);
  const [selectedStatus, setSelectedStatus] = useState<string | undefined>(undefined);
  const [selectedModule, setSelectedModule] = useState<string | undefined>(undefined);
  const [page, setPage] = useState(1);
  const [acknowledging, setAcknowledging] = useState<string | null>(null);

  // Load modules for filter dropdown
  useEffect(() => {
    metricsApi.getModules()
      .then((res) => {
        const d = res.data?.data ?? res.data;
        setModules(Array.isArray(d) ? d : d?.modules ?? []);
      })
      .catch(() => { /* ignore */ });
  }, []);

  const fetchAlerts = () => {
    setLoading(true);
    metricsApi
      .getAlerts({ status: selectedStatus, module: selectedModule })
      .then((res) => {
        const d = res.data?.data ?? res.data;
        setAlerts(Array.isArray(d) ? d : d?.alerts ?? []);
      })
      .catch((err) => {
        message.error(err?.response?.data?.message || 'Failed to load alerts');
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => { fetchAlerts(); }, [selectedStatus, selectedModule]);

  const handleAcknowledge = async (id: string) => {
    setAcknowledging(id);
    try {
      await metricsApi.acknowledgeAlert(id);
      message.success(pm?.acknowledge || 'Alert acknowledged');
      fetchAlerts();
    } catch (err: unknown) {
      const error = err as { response?: { data?: { message?: string } } };
      message.error(error?.response?.data?.message || 'Failed to acknowledge alert');
    } finally {
      setAcknowledging(null);
    }
  };

  const moduleOptions = useMemo(
    () => modules.map((m) => ({ label: m.module, value: m.module })),
    [modules],
  );

  const statusColor = (s: string) => {
    if (s === 'active') return 'red';
    if (s === 'resolved') return 'green';
    if (s === 'acknowledged') return 'orange';
    return 'default';
  };

  const columns: ColumnsType<AlertRow> = [
    { title: pm?.module || 'Module', dataIndex: 'module', key: 'module', width: 180 },
    { title: 'Metric', dataIndex: 'metric', key: 'metric', width: 140 },
    {
      title: pm?.current || 'Current Value',
      dataIndex: 'currentValue',
      key: 'currentValue',
      width: 130,
      render: (v: number) => <Text>{typeof v === 'number' ? v.toFixed(4) : v}</Text>,
    },
    {
      title: 'Threshold',
      dataIndex: 'threshold',
      key: 'threshold',
      width: 130,
      render: (v: number) => <Text type="secondary">{typeof v === 'number' ? v.toFixed(4) : v}</Text>,
    },
    {
      title: pm?.status || 'Status',
      dataIndex: 'status',
      key: 'status',
      width: 120,
      render: (v: string) => <Tag color={statusColor(v)}>{v}</Tag>,
    },
    {
      title: 'Created',
      dataIndex: 'createdAt',
      key: 'createdAt',
      width: 170,
      render: (v: string) => (v ? dayjs(v).format('YYYY-MM-DD HH:mm') : '-'),
      sorter: (a, b) => dayjs(a.createdAt).unix() - dayjs(b.createdAt).unix(),
      defaultSortOrder: 'descend',
    },
    {
      title: 'Actions',
      key: 'actions',
      width: 140,
      render: (_: unknown, record: AlertRow) => (
        record.status === 'active' ? (
          <Button
            size="small"
            icon={<CheckCircleOutlined />}
            loading={acknowledging === record.id}
            onClick={() => handleAcknowledge(record.id)}
          >
            {pm?.acknowledge || 'Acknowledge'}
          </Button>
        ) : (
          <Text type="secondary">-</Text>
        )
      ),
    },
  ];

  // Bar chart: alert count per module
  const chartData = useMemo(() => {
    const counts: Record<string, number> = {};
    alerts.forEach((a) => { counts[a.module] = (counts[a.module] || 0) + 1; });
    const names = Object.keys(counts).sort((a, b) => counts[b] - counts[a]);
    return { names, values: names.map((n) => counts[n]) };
  }, [alerts]);

  const barChartOption = {
    tooltip: { trigger: 'axis' as const },
    xAxis: { type: 'category' as const, data: chartData.names, axisLabel: { rotate: 30 } },
    yAxis: { type: 'value' as const, minInterval: 1 },
    series: [
      {
        name: pm?.alertFrequency || 'Alert Count',
        type: 'bar',
        data: chartData.values,
        itemStyle: { color: '#ff4d4f' },
      },
    ],
    grid: { left: 40, right: 20, top: 20, bottom: 60 },
  };

  return (
    <Space direction="vertical" size="large" style={{ width: '100%' }}>
      <div className="page-title-section">
        <Title level={2} style={{ margin: 0 }}>
          <AlertOutlined style={{ marginRight: 8 }} />
          {pm?.alertHistory || 'Alert History'}
        </Title>
      </div>

      {/* Filters */}
      <Row gutter={[12, 12]} align="middle">
        <Col>
          <Select
            allowClear
            placeholder={pm?.status || 'Status'}
            value={selectedStatus}
            onChange={setSelectedStatus}
            style={{ width: 160 }}
            options={[
              { label: 'Active', value: 'active' },
              { label: 'Resolved', value: 'resolved' },
              { label: 'All', value: undefined as unknown as string },
            ]}
          />
        </Col>
        <Col>
          <Select
            allowClear
            placeholder={pm?.module || 'Module'}
            value={selectedModule}
            onChange={setSelectedModule}
            style={{ width: 200 }}
            options={moduleOptions}
          />
        </Col>
      </Row>

      {loading ? (
        <div style={{ textAlign: 'center', padding: '60px 0' }}>
          <Spin size="large"><div style={{ padding: 30 }} /></Spin>
        </div>
      ) : alerts.length === 0 ? (
        <Empty description={pm?.noAlerts || 'No alerts'} />
      ) : (
        <>
          {/* Bar chart */}
          {chartData.names.length > 0 && (
            <Card title={pm?.alertFrequency || 'Alert Frequency by Module'} size="small">
              <ReactECharts option={barChartOption} style={{ height: 260 }} />
            </Card>
          )}

          {/* Table */}
          <Table
            dataSource={alerts}
            columns={columns}
            rowKey="id"
            size="small"
            pagination={{
              current: page,
              pageSize: 15,
              onChange: setPage,
              showSizeChanger: false,
              total: alerts.length,
            }}
          />
        </>
      )}
    </Space>
  );
}
