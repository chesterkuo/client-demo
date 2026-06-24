/**
 * ENH-08 PR 16 Task 16.2 — p95 latency trend chart.
 *
 * Reads RetrievalDaily.p95TotalMs via the timeseries endpoint and renders
 * a line chart. Default window = 30 days (server-side).
 */
import { useEffect, useState } from 'react';
import { Spin, Empty, Typography } from 'antd';
import ReactECharts from 'echarts-for-react';
import { kbObservabilityApi } from '@/lib/api';
import { useApp } from '@/contexts/AppContext';

export function LatencyChart() {
  const { t } = useApp();
  const [loading, setLoading] = useState(true);
  const [series, setSeries] = useState<Array<{ date: string; value: number }>>([]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    kbObservabilityApi
      .timeseries({ metric: 'p95TotalMs' })
      .then((r) => {
        if (cancelled) return;
        const data = r.data?.data?.series ?? [];
        setSeries(data);
      })
      .catch(() => {
        if (cancelled) return;
        setSeries([]);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const title = t.admin?.kbObservability?.p95Trend ?? 'p95 Latency Trend';

  // Always render the title — otherwise the empty-state card has no label
  // and the user can't tell which chart is which.
  return (
    <div>
      <Typography.Title level={5} style={{ marginBottom: 12, textAlign: 'center' }}>
        {title}
      </Typography.Title>
      {loading ? (
        <div style={{ textAlign: 'center', padding: 40 }}>
          <Spin />
        </div>
      ) : series.length === 0 ? (
        <Empty />
      ) : (
        <ReactECharts
          option={{
            tooltip: { trigger: 'axis' },
            xAxis: { type: 'category', data: series.map((s) => s.date), boundaryGap: false },
            yAxis: { type: 'value', name: 'ms' },
            series: [
              {
                type: 'line',
                data: series.map((s) => s.value),
                smooth: true,
                areaStyle: { opacity: 0.15 },
                lineStyle: { width: 2 },
              },
            ],
          }}
          style={{ height: 320 }}
          notMerge
        />
      )}
    </div>
  );
}
