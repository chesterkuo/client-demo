import { useState, useEffect, useMemo } from 'react';
import {
  Card,
  Select,
  Button,
  Spin,
  Row,
  Col,
  Space,
  Typography,
  DatePicker,
  Timeline,
  Empty,
  message,
} from 'antd';
import { DownloadOutlined, BarChartOutlined } from '@ant-design/icons';
import ReactECharts from 'echarts-for-react';
import { useApp } from '@/contexts/AppContext';
import { metricsApi } from '@/lib/api';
import dayjs from 'dayjs';

const { Title, Text } = Typography;
const { RangePicker } = DatePicker;

interface ModuleInfo {
  module: string;
  product: string;
  owner: string;
  ownerHistory?: Array<{ owner: string; changedAt: string }>;
}

interface OwnerMetricModule {
  module: string;
  timeSeries?: Array<{ date: string; accuracy: number }>;
  accuracy?: { current: number; target: number; status: string };
  latency?: { p95: number; targetP95: number };
  cost?: { avgPerCall: number; targetPerCall: number };
}

type QuarterValue = 'Q1' | 'Q2' | 'Q3' | 'Q4' | 'custom';

function getQuarterDates(q: QuarterValue, year: number): { from: string; to: string } | null {
  const quarters: Record<string, [number, number]> = {
    Q1: [0, 2], Q2: [3, 5], Q3: [6, 8], Q4: [9, 11],
  };
  const range = quarters[q];
  if (!range) return null;
  const from = dayjs().year(year).month(range[0]).startOf('month');
  const to = dayjs().year(year).month(range[1]).endOf('month');
  return { from: from.toISOString(), to: to.toISOString() };
}

export default function QuarterlyPage() {
  const { t } = useApp();
  const pm = t.performanceMetrics;

  const [modules, setModules] = useState<ModuleInfo[]>([]);
  const [selectedOwner, setSelectedOwner] = useState<string | undefined>(undefined);
  const [quarter, setQuarter] = useState<QuarterValue>('Q1');
  const [year] = useState(dayjs().year());
  const [customDates, setCustomDates] = useState<[dayjs.Dayjs, dayjs.Dayjs] | null>(null);
  const [loading, setLoading] = useState(false);
  const [ownerData, setOwnerData] = useState<OwnerMetricModule[]>([]);
  const [exporting, setExporting] = useState(false);

  // Load modules for owner list
  useEffect(() => {
    metricsApi.getModules()
      .then((res) => {
        const d = res.data?.data ?? res.data;
        setModules(Array.isArray(d) ? d : d?.modules ?? []);
      })
      .catch(() => { /* ignore */ });
  }, []);

  const ownerOptions = useMemo(() => {
    const set = new Set(modules.map((m) => m.owner));
    return Array.from(set).map((o) => ({ label: o, value: o }));
  }, [modules]);

  const dateParams = useMemo(() => {
    if (quarter === 'custom' && customDates) {
      return { from: customDates[0].startOf('day').toISOString(), to: customDates[1].endOf('day').toISOString() };
    }
    return getQuarterDates(quarter, year);
  }, [quarter, customDates, year]);

  // Fetch owner metrics
  useEffect(() => {
    if (!selectedOwner || !dateParams) return;
    let cancelled = false;
    setLoading(true);
    metricsApi
      .getOwnerMetrics(selectedOwner, { from: dateParams.from, to: dateParams.to })
      .then((res) => {
        if (!cancelled) {
          const d = res.data?.data ?? res.data;
          setOwnerData(Array.isArray(d) ? d : d?.modules ?? []);
        }
      })
      .catch((err) => {
        if (!cancelled) message.error(err?.response?.data?.message || 'Failed to load owner metrics');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => { cancelled = true; };
  }, [selectedOwner, dateParams]);

  const handleExport = async () => {
    if (!dateParams) return;
    setExporting(true);
    try {
      const res = await metricsApi.exportQuarterly({ from: dateParams.from, to: dateParams.to });
      const blob = new Blob([res.data], { type: 'text/csv' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `quarterly-metrics-${dayjs().format('YYYY-MM-DD')}.csv`;
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      message.error('Failed to export CSV');
    } finally {
      setExporting(false);
    }
  };

  // Find owner history for selected owner's modules
  const selectedModuleInfos = useMemo(
    () => modules.filter((m) => m.owner === selectedOwner),
    [modules, selectedOwner],
  );

  const sparklineOption = (series: Array<{ date: string; accuracy: number }>) => ({
    xAxis: { type: 'category' as const, show: false, data: series.map((d) => d.date) },
    yAxis: { type: 'value' as const, show: false, min: 0, max: 1 },
    series: [{ type: 'line', data: series.map((d) => d.accuracy), smooth: true, symbol: 'none', lineStyle: { width: 2 } }],
    grid: { left: 0, right: 0, top: 4, bottom: 4 },
    tooltip: { trigger: 'axis' as const, formatter: (params: Array<{ value: number }>) => `${(params[0]?.value * 100).toFixed(1)}%` },
  });

  return (
    <Space direction="vertical" size="large" style={{ width: '100%' }}>
      <div className="page-title-section">
        <Title level={2} style={{ margin: 0 }}>
          <BarChartOutlined style={{ marginRight: 8 }} />
          {pm?.quarterly || 'Quarterly Review'}
        </Title>
      </div>

      {/* Controls */}
      <Row gutter={[12, 12]} align="middle">
        <Col>
          <Select
            allowClear
            placeholder={pm?.owner || 'Owner'}
            value={selectedOwner}
            onChange={setSelectedOwner}
            style={{ width: 200 }}
            options={ownerOptions}
          />
        </Col>
        <Col>
          <Select
            value={quarter}
            onChange={(v) => setQuarter(v as QuarterValue)}
            style={{ width: 140 }}
            options={[
              { label: 'Q1', value: 'Q1' },
              { label: 'Q2', value: 'Q2' },
              { label: 'Q3', value: 'Q3' },
              { label: 'Q4', value: 'Q4' },
              { label: 'Custom', value: 'custom' },
            ]}
          />
        </Col>
        {quarter === 'custom' && (
          <Col>
            <RangePicker
              value={customDates}
              onChange={(d) => setCustomDates(d as [dayjs.Dayjs, dayjs.Dayjs] | null)}
            />
          </Col>
        )}
        <Col>
          <Button icon={<DownloadOutlined />} onClick={handleExport} loading={exporting}>
            {pm?.exportCsv || 'Export CSV'}
          </Button>
        </Col>
      </Row>

      {!selectedOwner && (
        <Empty description={pm?.owner || 'Select an owner to view quarterly metrics'} />
      )}

      {loading && (
        <div style={{ textAlign: 'center', padding: '60px 0' }}>
          <Spin size="large"><div style={{ padding: 30 }} /></Spin>
        </div>
      )}

      {/* Per-module cards with sparklines */}
      {!loading && selectedOwner && ownerData.length > 0 && (
        <Row gutter={[16, 16]}>
          {ownerData.map((mod) => (
            <Col xs={24} sm={12} lg={8} key={mod.module}>
              <Card title={mod.module} size="small">
                <Row gutter={8}>
                  <Col span={12}>
                    <Text type="secondary">{pm?.accuracy || 'Accuracy'}</Text>
                    <div style={{ fontWeight: 600 }}>{((mod.accuracy?.current ?? 0) * 100).toFixed(1)}%</div>
                  </Col>
                  <Col span={12}>
                    <Text type="secondary">{pm?.p95Latency || 'P95'}</Text>
                    <div style={{ fontWeight: 600 }}>{Math.round(mod.latency?.p95 ?? 0)}ms</div>
                  </Col>
                </Row>
                {mod.timeSeries && mod.timeSeries.length > 0 && (
                  <ReactECharts option={sparklineOption(mod.timeSeries)} style={{ height: 80, marginTop: 8 }} />
                )}
              </Card>
            </Col>
          ))}
        </Row>
      )}

      {!loading && selectedOwner && ownerData.length === 0 && (
        <Empty description={pm?.noData || 'No data for selected period'} />
      )}

      {/* Owner history timeline */}
      {selectedModuleInfos.some((m) => m.ownerHistory && m.ownerHistory.length > 0) && (
        <Card title={pm?.ownerHistory || 'Owner History'} size="small">
          {selectedModuleInfos.map((m) =>
            m.ownerHistory && m.ownerHistory.length > 0 ? (
              <div key={m.module} style={{ marginBottom: 16 }}>
                <Text strong>{m.module}</Text>
                <Timeline style={{ marginTop: 8 }} items={
                  m.ownerHistory.map((h) => ({
                    children: `${h.owner} — ${dayjs(h.changedAt).format('YYYY-MM-DD')}`,
                  }))
                } />
              </div>
            ) : null,
          )}
        </Card>
      )}
    </Space>
  );
}
