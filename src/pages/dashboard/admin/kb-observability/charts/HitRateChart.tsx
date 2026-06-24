/**
 * ENH-08 PR 16 Task 16.2 — hit-rate trend chart.
 *
 * Reads RetrievalDaily.totalQueries + .zeroResultCount via two parallel
 * timeseries calls and renders hit rate (= 1 - zero/total) per day.
 */
import { useEffect, useState } from 'react';
import { Spin, Empty, Typography } from 'antd';
import ReactECharts from 'echarts-for-react';
import { kbObservabilityApi } from '@/lib/api';
import { useApp } from '@/contexts/AppContext';

type Point = { date: string; value: number };

export function HitRateChart() {
  const { t } = useApp();
  const [loading, setLoading] = useState(true);
  const [series, setSeries] = useState<Point[]>([]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    Promise.all([
      kbObservabilityApi.timeseries({ metric: 'totalQueries' }),
      kbObservabilityApi.timeseries({ metric: 'zeroResultCount' }),
    ])
      .then(([totalRes, zeroRes]) => {
        if (cancelled) return;
        const total: Point[] = totalRes.data?.data?.series ?? [];
        const zero: Point[] = zeroRes.data?.data?.series ?? [];
        // Join the two series by date — zero may be missing for a date with
        // no zero-result events, so treat absence as 0.
        const zeroByDate = new Map<string, number>(zero.map((p) => [p.date, p.value]));
        const merged = total.map((p) => {
          const z = zeroByDate.get(p.date) ?? 0;
          const hitRate = p.value > 0 ? 1 - z / p.value : 0;
          return { date: p.date, value: Number((hitRate * 100).toFixed(2)) };
        });
        setSeries(merged);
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

  const title = t.admin?.kbObservability?.hitRateTrend ?? 'Hit Rate Trend';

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
            tooltip: { trigger: 'axis', valueFormatter: (v: number) => `${v}%` },
            xAxis: { type: 'category', data: series.map((s) => s.date), boundaryGap: false },
            yAxis: { type: 'value', name: '%', min: 0, max: 100 },
            series: [
              {
                type: 'line',
                data: series.map((s) => s.value),
                smooth: true,
                areaStyle: { opacity: 0.15 },
                lineStyle: { width: 2 },
                color: '#52c41a',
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
