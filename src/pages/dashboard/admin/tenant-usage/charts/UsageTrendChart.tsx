/**
 * Phase 2 Lane D — Tenant Usage trend line chart.
 *
 * Reads UsageResponse.windows[] (already shaped by the server, one row per
 * window-start) and renders prompt/completion tokens as two stacked area
 * series. We deliberately do NOT call the API ourselves — the parent page
 * already has the response and passes it in via props so a single fetch
 * powers the whole dashboard.
 *
 * Mirrors the LatencyChart pattern (kb-observability): cancelled-flag isn't
 * needed because no useEffect-driven fetch lives here, but we keep title
 * rendering even when empty so each card has a label.
 */
import { useMemo } from 'react';
import { Empty, Spin, Typography } from 'antd';
import ReactECharts from 'echarts-for-react';
import type { UsageResponse } from '@/lib/api';
import { useApp } from '@/contexts/AppContext';

interface Props {
  usage: UsageResponse | null;
  loading: boolean;
}

export function UsageTrendChart({ usage, loading }: Props) {
  const { t } = useApp();
  const labels = t.admin?.tenantUsage?.charts?.usageTrend;
  const title = labels?.title ?? 'Usage Trend';
  const yAxisName = labels?.yAxis ?? 'Tokens';

  // BigInt-safe parse: server ships token counts as strings ('0'..'999..'),
  // ECharts wants numbers. Anything past Number.MAX_SAFE_INTEGER would lose
  // precision but that's astronomical for a single window.
  const series = useMemo(() => {
    const windows = usage?.windows ?? [];
    return {
      xAxisData: windows.map((w) => w.windowStart),
      prompt: windows.map((w) => Number(w.promptTokens) || 0),
      completion: windows.map((w) => Number(w.completionTokens) || 0),
    };
  }, [usage]);

  return (
    <div>
      <Typography.Title level={5} style={{ marginBottom: 12, textAlign: 'center' }}>
        {title}
      </Typography.Title>
      {loading ? (
        <div style={{ textAlign: 'center', padding: 40 }}>
          <Spin />
        </div>
      ) : series.xAxisData.length === 0 ? (
        <Empty description={t.admin?.tenantUsage?.empty?.noData ?? 'No data'} />
      ) : (
        <ReactECharts
          option={{
            tooltip: { trigger: 'axis' },
            legend: { bottom: 0 },
            xAxis: {
              type: 'category',
              data: series.xAxisData,
              boundaryGap: false,
            },
            yAxis: { type: 'value', name: yAxisName },
            series: [
              {
                name: 'Prompt',
                type: 'line',
                stack: 'tokens',
                data: series.prompt,
                smooth: true,
                areaStyle: { opacity: 0.4 },
                lineStyle: { width: 1.5 },
              },
              {
                name: 'Completion',
                type: 'line',
                stack: 'tokens',
                data: series.completion,
                smooth: true,
                areaStyle: { opacity: 0.4 },
                lineStyle: { width: 1.5 },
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
