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
  DatePicker,
  message,
} from 'antd';
import { ArrowLeftOutlined, DashboardOutlined } from '@ant-design/icons';
import { useParams, useNavigate } from 'react-router-dom';
import ReactECharts from 'echarts-for-react';
import { useApp } from '@/contexts/AppContext';
import { metricsApi } from '@/lib/api';
import type { ColumnsType } from 'antd/es/table';
import dayjs from 'dayjs';

const { Title, Text } = Typography;
const { RangePicker } = DatePicker;

type RagStatus = 'green' | 'amber' | 'red';

const STATUS_COLORS: Record<RagStatus, string> = {
  green: 'success',
  amber: 'warning',
  red: 'error',
};

const RAG_BG: Record<RagStatus, string> = {
  green: '#f6ffed',
  amber: '#fffbe6',
  red: '#fff2f0',
};

type TimeRange = 'today' | 'week' | 'month' | 'custom';

interface FeedbackRow {
  id: string;
  module: string;
  requestId: string;
  feedback: string;
  comment?: string;
  createdAt: string;
  meta?: Record<string, unknown>;
}

export default function ModuleDetail() {
  const { name } = useParams<{ name: string }>();
  const navigate = useNavigate();
  const { t } = useApp();
  const pm = t.performanceMetrics;

  const [range, setRange] = useState<TimeRange>('week');
  const [customDates, setCustomDates] = useState<[dayjs.Dayjs, dayjs.Dayjs] | null>(null);
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<any>(null);
  const [feedbackLoading, setFeedbackLoading] = useState(true);
  const [feedbackData, setFeedbackData] = useState<FeedbackRow[]>([]);

  const decodedName = useMemo(() => (name ? decodeURIComponent(name) : ''), [name]);

  // Compute from/to based on range selection
  const dateParams = useMemo(() => {
    if (range === 'custom' && customDates) {
      return {
        from: customDates[0].startOf('day').toISOString(),
        to: customDates[1].endOf('day').toISOString(),
      };
    }
    const now = dayjs();
    if (range === 'today') {
      return { from: now.startOf('day').toISOString(), to: now.endOf('day').toISOString() };
    }
    if (range === 'month') {
      return { from: now.subtract(30, 'day').startOf('day').toISOString(), to: now.endOf('day').toISOString() };
    }
    // default: week
    return { from: now.subtract(7, 'day').startOf('day').toISOString(), to: now.endOf('day').toISOString() };
  }, [range, customDates]);

  // Fetch module detail
  useEffect(() => {
    if (!decodedName) return;
    let cancelled = false;
    setLoading(true);
    metricsApi
      .getModuleDetail(decodedName, { from: dateParams.from, to: dateParams.to, granularity: 'day' })
      .then((res) => {
        if (!cancelled) setData(res.data?.data ?? res.data);
      })
      .catch((err) => {
        if (!cancelled) message.error(err?.response?.data?.message || 'Failed to load module detail');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => { cancelled = true; };
  }, [decodedName, dateParams]);

  // Fetch incorrect feedback
  useEffect(() => {
    if (!decodedName) return;
    let cancelled = false;
    setFeedbackLoading(true);
    metricsApi
      .getFeedback({ module: decodedName, feedback: 'incorrect' })
      .then((res) => {
        if (!cancelled) setFeedbackData(res.data?.data ?? res.data ?? []);
      })
      .catch(() => {
        if (!cancelled) setFeedbackData([]);
      })
      .finally(() => {
        if (!cancelled) setFeedbackLoading(false);
      });
    return () => { cancelled = true; };
  }, [decodedName]);

  // Extract chart data — API returns { accuracy: [{time, avg_value, p95_value}], latency: [...], cost: [...] }
  const ts = data?.timeSeries ?? { accuracy: [], latency: [], cost: [] };
  const accPts = Array.isArray(ts.accuracy) ? ts.accuracy : [];
  const latPts = Array.isArray(ts.latency) ? ts.latency : [];
  const costPts = Array.isArray(ts.cost) ? ts.cost : [];

  const accuracyChartOption = {
    tooltip: { trigger: 'axis' as const },
    xAxis: { type: 'category' as const, data: accPts.map((d: any) => d.time?.slice(0, 10)) },
    yAxis: { type: 'value' as const, min: 0, max: 1, axisLabel: { formatter: (v: number) => `${(v * 100).toFixed(0)}%` } },
    series: [
      {
        name: pm?.accuracy || 'Accuracy',
        type: 'line',
        data: accPts.map((d: any) => d.avg_value),
        smooth: true,
        lineStyle: { width: 2 },
      },
    ],
    grid: { left: 50, right: 20, top: 20, bottom: 30 },
  };

  const latencyChartOption = {
    tooltip: { trigger: 'axis' as const },
    legend: { data: ['P50 (avg)', 'P95'] },
    xAxis: { type: 'category' as const, data: latPts.map((d: any) => d.time?.slice(0, 10)) },
    yAxis: { type: 'value' as const, axisLabel: { formatter: (v: number) => `${v}ms` } },
    series: [
      {
        name: 'P50 (avg)',
        type: 'line',
        data: latPts.map((d: any) => d.avg_value),
        smooth: true,
      },
      {
        name: 'P95',
        type: 'line',
        data: latPts.map((d: any) => d.p95_value),
        smooth: true,
        lineStyle: { type: 'dashed' as const },
      },
    ],
    grid: { left: 50, right: 20, top: 40, bottom: 30 },
  };

  const costChartOption = {
    tooltip: { trigger: 'axis' as const },
    legend: { data: [pm?.cost || 'Cost', pm?.avgCost || 'Avg/Call'] },
    xAxis: { type: 'category' as const, data: costPts.map((d: any) => d.time?.slice(0, 10)) },
    yAxis: [
      { type: 'value' as const, axisLabel: { formatter: (v: number) => `$${v.toFixed(4)}` } },
    ],
    series: [
      {
        name: pm?.cost || 'Cost',
        type: 'bar',
        data: costPts.map((d: any) => d.avg_value),
      },
      {
        name: pm?.avgCost || 'Avg/Call',
        type: 'line',
        data: costPts.map((d: any) => d.avg_value),
        smooth: true,
      },
    ],
    grid: { left: 60, right: 60, top: 40, bottom: 30 },
  };

  const feedbackColumns: ColumnsType<FeedbackRow> = [
    { title: 'Request ID', dataIndex: 'requestId', key: 'requestId', width: 200, ellipsis: true },
    { title: pm?.feedback || 'Feedback', dataIndex: 'feedback', key: 'feedback', width: 100, render: (v: string) => <Tag color="red">{v}</Tag> },
    { title: 'Comment', dataIndex: 'comment', key: 'comment', ellipsis: true },
    {
      title: 'Created',
      dataIndex: 'createdAt',
      key: 'createdAt',
      width: 180,
      render: (v: string) => (v ? dayjs(v).format('YYYY-MM-DD HH:mm') : '-'),
    },
  ];

  const accuracyStat = data?.accuracy;
  const latencyStat = data?.latency;
  const costStat = data?.cost;

  return (
    <Space direction="vertical" size="large" style={{ width: '100%' }}>
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
        <Button icon={<ArrowLeftOutlined />} onClick={() => navigate('/dashboard/metrics')}>
          {pm?.teamOverview || 'Back'}
        </Button>
        <div className="page-title-section" style={{ margin: 0 }}>
          <Title level={2} style={{ margin: 0 }}>
            <DashboardOutlined style={{ marginRight: 8 }} />
            {decodedName} — {pm?.moduleDetail || 'Module Detail'}
          </Title>
        </div>
      </div>

      {/* Time range selector */}
      <Row gutter={[12, 12]} align="middle">
        <Col>
          <Select
            value={range}
            onChange={(v) => setRange(v as TimeRange)}
            style={{ width: 160 }}
            options={[
              { label: 'Today', value: 'today' },
              { label: pm?.week || 'This Week', value: 'week' },
              { label: pm?.month || 'This Month', value: 'month' },
              { label: 'Custom', value: 'custom' },
            ]}
          />
        </Col>
        {range === 'custom' && (
          <Col>
            <RangePicker
              value={customDates}
              onChange={(dates) => setCustomDates(dates as [dayjs.Dayjs, dayjs.Dayjs] | null)}
            />
          </Col>
        )}
      </Row>

      {loading && (
        <div style={{ textAlign: 'center', padding: '60px 0' }}>
          <Spin size="large"><div style={{ padding: 30 }} /></Spin>
        </div>
      )}

      {!loading && data && (
        <>
          {/* Stat Cards */}
          <Row gutter={[16, 16]}>
            {accuracyStat && (
              <Col xs={24} sm={8}>
                <Card size="small" style={{ background: RAG_BG[accuracyStat.status as RagStatus] || '#fff' }}>
                  <Text type="secondary">{pm?.accuracy || 'Accuracy'}</Text>
                  <Title level={3} style={{ margin: '4px 0' }}>
                    {(accuracyStat.current * 100).toFixed(1)}%
                  </Title>
                  <Text type="secondary" style={{ fontSize: 12 }}>
                    {pm?.target || 'Target'}: {(accuracyStat.target * 100).toFixed(0)}%
                  </Text>
                  <div style={{ marginTop: 4 }}>
                    <Tag color={STATUS_COLORS[accuracyStat.status as RagStatus]}>{accuracyStat.status}</Tag>
                  </div>
                </Card>
              </Col>
            )}
            {latencyStat && (
              <Col xs={24} sm={8}>
                <Card size="small" style={{ background: RAG_BG[latencyStat.status as RagStatus] || '#fff' }}>
                  <Text type="secondary">{pm?.p95Latency || 'P95 Latency'}</Text>
                  <Title level={3} style={{ margin: '4px 0' }}>
                    {Math.round(latencyStat.p95)}ms
                  </Title>
                  <Text type="secondary" style={{ fontSize: 12 }}>
                    {pm?.target || 'Target'}: {Math.round(latencyStat.targetP95)}ms
                  </Text>
                  <div style={{ marginTop: 4 }}>
                    <Tag color={STATUS_COLORS[latencyStat.status as RagStatus]}>{latencyStat.status}</Tag>
                  </div>
                </Card>
              </Col>
            )}
            {costStat && (
              <Col xs={24} sm={8}>
                <Card size="small" style={{ background: RAG_BG[costStat.status as RagStatus] || '#fff' }}>
                  <Text type="secondary">{pm?.avgCost || 'Avg Cost'}</Text>
                  <Title level={3} style={{ margin: '4px 0' }}>
                    ${costStat.avgPerCall?.toFixed(4) ?? '—'}
                  </Title>
                  <Text type="secondary" style={{ fontSize: 12 }}>
                    {pm?.target || 'Target'}: ${costStat.targetPerCall?.toFixed(4) ?? '—'}
                  </Text>
                  <div style={{ marginTop: 4 }}>
                    <Tag color={STATUS_COLORS[costStat.status as RagStatus]}>{costStat.status}</Tag>
                  </div>
                </Card>
              </Col>
            )}
          </Row>

          {/* Charts */}
          <Row gutter={[16, 16]}>
            <Col xs={24} lg={8}>
              <Card title={pm?.accuracy || 'Accuracy'} size="small">
                <ReactECharts option={accuracyChartOption} style={{ height: 260 }} />
              </Card>
            </Col>
            <Col xs={24} lg={8}>
              <Card title={pm?.latency || 'Latency'} size="small">
                <ReactECharts option={latencyChartOption} style={{ height: 260 }} />
              </Card>
            </Col>
            <Col xs={24} lg={8}>
              <Card title={pm?.cost || 'Cost'} size="small">
                <ReactECharts option={costChartOption} style={{ height: 260 }} />
              </Card>
            </Col>
          </Row>

          {/* Incorrect Feedback Table */}
          <Card title={`${pm?.feedback || 'Feedback'} — ${pm?.incorrect || 'Incorrect'}`} size="small">
            <Table
              dataSource={feedbackData}
              columns={feedbackColumns}
              rowKey="id"
              loading={feedbackLoading}
              pagination={{ pageSize: 10 }}
              size="small"
            />
          </Card>
        </>
      )}
    </Space>
  );
}
