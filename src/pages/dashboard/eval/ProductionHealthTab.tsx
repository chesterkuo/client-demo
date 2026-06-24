import { useEffect, useState, useCallback, useRef } from 'react';
import {
  Table,
  Button,
  Tag,
  Card,
  Statistic,
  Row,
  Col,
  App,
  Typography,
  Space,
  Empty,
} from 'antd';
import type { TableProps } from 'antd';
import {
  AlertOutlined,
  BugOutlined,
  ClockCircleOutlined,
  DashboardOutlined,
  RocketOutlined,
} from '@ant-design/icons';
import { useApp } from '@/contexts/AppContext';
import { evalApi } from '@/lib/api';
import * as echarts from 'echarts';

const { Text } = Typography;

interface Snapshot {
  id: string;
  date: string;
  totalSessions: number;
  errorRate: number;
  sqlFailureRate: number;
  avgLatencyMs: number;
  anomalies: Array<{
    sessionId: string;
    reason: string;
    severity: string;
  }>;
}

const severityColors: Record<string, string> = {
  high: 'red',
  medium: 'orange',
  low: 'blue',
};

export default function ProductionHealthTab() {
  const { t, isDark } = useApp();
  const { message } = App.useApp();
  const [snapshots, setSnapshots] = useState<Snapshot[]>([]);
  const [latest, setLatest] = useState<Snapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [promoting, setPromoting] = useState<string | null>(null);

  const errorChartRef = useRef<HTMLDivElement>(null);
  const sqlChartRef = useRef<HTMLDivElement>(null);
  const latencyChartRef = useRef<HTMLDivElement>(null);
  const chartInstances = useRef<echarts.ECharts[]>([]);

  const fetchData = useCallback(async () => {
    try {
      setLoading(true);
      const [snapshotsRes, latestRes] = await Promise.all([
        evalApi.getSnapshots(30),
        evalApi.getLatestSnapshot(),
      ]);
      setSnapshots(snapshotsRes.data.data || []);
      setLatest(latestRes.data.data || null);
    } catch {
      message.error('Failed to load production health data');
    } finally {
      setLoading(false);
    }
  }, [message]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  // Render charts when snapshots change
  useEffect(() => {
    if (snapshots.length === 0) return;

    // Dispose old instances
    chartInstances.current.forEach(c => c.dispose());
    chartInstances.current = [];

    const dates = snapshots.map(s => s.date?.slice(0, 10) || '');
    const baseOpts = {
      grid: { top: 30, right: 16, bottom: 30, left: 50 },
      xAxis: { type: 'category' as const, data: dates, axisLabel: { fontSize: 10 } },
      tooltip: { trigger: 'axis' as const },
    };
    const theme = isDark ? 'dark' : undefined;

    if (errorChartRef.current) {
      const chart = echarts.init(errorChartRef.current, theme);
      chart.setOption({
        ...baseOpts,
        yAxis: { type: 'value', axisLabel: { formatter: '{value}%' } },
        series: [{ data: snapshots.map(s => (s.errorRate * 100).toFixed(1)), type: 'line', smooth: true, name: t.eval?.errorRate || 'Error Rate', color: '#ff4d4f' }],
      });
      chartInstances.current.push(chart);
    }

    if (sqlChartRef.current) {
      const chart = echarts.init(sqlChartRef.current, theme);
      chart.setOption({
        ...baseOpts,
        yAxis: { type: 'value', axisLabel: { formatter: '{value}%' } },
        series: [{ data: snapshots.map(s => (s.sqlFailureRate * 100).toFixed(1)), type: 'line', smooth: true, name: t.eval?.sqlFailureRate || 'SQL Failure Rate', color: '#fa8c16' }],
      });
      chartInstances.current.push(chart);
    }

    if (latencyChartRef.current) {
      const chart = echarts.init(latencyChartRef.current, theme);
      chart.setOption({
        ...baseOpts,
        yAxis: { type: 'value', axisLabel: { formatter: '{value}ms' } },
        series: [{ data: snapshots.map(s => Math.round(s.avgLatencyMs)), type: 'line', smooth: true, name: t.eval?.avgLatency || 'Avg Latency', color: '#1890ff' }],
      });
      chartInstances.current.push(chart);
    }

    const handleResize = () => chartInstances.current.forEach(c => c.resize());
    window.addEventListener('resize', handleResize);
    return () => {
      window.removeEventListener('resize', handleResize);
      chartInstances.current.forEach(c => c.dispose());
      chartInstances.current = [];
    };
  }, [snapshots, isDark, t]);

  const handlePromote = async (sessionId: string) => {
    try {
      setPromoting(sessionId);
      await evalApi.promoteSession(sessionId);
      message.success('Session promoted to test case');
    } catch (err: any) {
      message.error(err?.response?.data?.error || 'Failed to promote session');
    } finally {
      setPromoting(null);
    }
  };

  // Flatten anomalies from latest snapshot
  const anomalies = latest?.anomalies || [];

  const anomalyColumns: TableProps<any>['columns'] = [
    {
      title: 'Session ID',
      dataIndex: 'sessionId',
      key: 'sessionId',
      ellipsis: true,
      width: 240,
      render: (id: string) => <Text copyable={{ text: id }} style={{ fontSize: 12 }}>{id.slice(0, 16)}...</Text>,
    },
    {
      title: 'Reason',
      dataIndex: 'reason',
      key: 'reason',
      ellipsis: true,
    },
    {
      title: 'Severity',
      dataIndex: 'severity',
      key: 'severity',
      width: 100,
      render: (severity: string) => (
        <Tag color={severityColors[severity] || 'default'}>{severity}</Tag>
      ),
    },
    {
      title: t.common?.actions || 'Actions',
      key: 'actions',
      width: 180,
      render: (_: any, record: any) => (
        <Space>
          <Button
            size="small"
            type="link"
            loading={promoting === record.sessionId}
            onClick={() => handlePromote(record.sessionId)}
            icon={<RocketOutlined />}
          >
            {t.eval?.promoteToTestCase || 'Promote'}
          </Button>
        </Space>
      ),
    },
  ];

  return (
    <Space direction="vertical" size="large" style={{ width: '100%' }}>
      {/* Today's Snapshot */}
      <Card title={t.eval?.todaySnapshot || "Today's Snapshot"} size="small" loading={loading}>
        <Row gutter={16}>
          <Col span={6}>
            <Statistic
              title={t.eval?.totalSessions || 'Total Sessions'}
              value={latest?.totalSessions ?? '-'}
              prefix={<DashboardOutlined />}
            />
          </Col>
          <Col span={6}>
            <Statistic
              title={t.eval?.errorRate || 'Error Rate'}
              value={latest ? (latest.errorRate * 100).toFixed(1) : '-'}
              suffix="%"
              prefix={<BugOutlined />}
              valueStyle={{ color: latest && latest.errorRate > 0.05 ? '#ff4d4f' : undefined }}
            />
          </Col>
          <Col span={6}>
            <Statistic
              title={t.eval?.sqlFailureRate || 'SQL Failure Rate'}
              value={latest ? (latest.sqlFailureRate * 100).toFixed(1) : '-'}
              suffix="%"
              prefix={<AlertOutlined />}
              valueStyle={{ color: latest && latest.sqlFailureRate > 0.1 ? '#fa8c16' : undefined }}
            />
          </Col>
          <Col span={6}>
            <Statistic
              title={t.eval?.avgLatency || 'Avg Latency'}
              value={latest ? Math.round(latest.avgLatencyMs) : '-'}
              suffix="ms"
              prefix={<ClockCircleOutlined />}
            />
          </Col>
        </Row>
      </Card>

      {/* Charts */}
      <Card title={t.eval?.last30Days || 'Last 30 Days'} size="small">
        {snapshots.length > 0 ? (
          <Row gutter={16}>
            <Col span={8}>
              <Text type="secondary" style={{ display: 'block', marginBottom: 4 }}>{t.eval?.errorRate || 'Error Rate'}</Text>
              <div ref={errorChartRef} style={{ height: 220 }} />
            </Col>
            <Col span={8}>
              <Text type="secondary" style={{ display: 'block', marginBottom: 4 }}>{t.eval?.sqlFailureRate || 'SQL Failure Rate'}</Text>
              <div ref={sqlChartRef} style={{ height: 220 }} />
            </Col>
            <Col span={8}>
              <Text type="secondary" style={{ display: 'block', marginBottom: 4 }}>{t.eval?.avgLatency || 'Avg Latency'}</Text>
              <div ref={latencyChartRef} style={{ height: 220 }} />
            </Col>
          </Row>
        ) : (
          <Empty description={t.eval?.noData || 'No snapshot data'} />
        )}
      </Card>

      {/* Anomalies */}
      <Card title={t.eval?.anomalies || 'Anomalies'} size="small">
        <Table
          size="small"
          columns={anomalyColumns}
          dataSource={anomalies}
          rowKey="sessionId"
          pagination={false}
          locale={{ emptyText: t.eval?.noData || 'No anomalies detected' }}
        />
      </Card>
    </Space>
  );
}
