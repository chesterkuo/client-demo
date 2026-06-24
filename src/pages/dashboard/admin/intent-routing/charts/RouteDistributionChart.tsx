import { useEffect, useState } from 'react';
import { Spin, Empty, Typography } from 'antd';
import ReactECharts from 'echarts-for-react';
import { intentRoutingApi } from '@/lib/api';
import { useApp } from '@/contexts/AppContext';

interface Props { fromIso: string; }

export function RouteDistributionChart({ fromIso }: Props) {
  const { t } = useApp();
  const [loading, setLoading] = useState(true);
  const [byRoute, setByRoute] = useState<Record<string, number>>({});

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    intentRoutingApi.distribution({ from: fromIso })
      .then((r) => {
        if (cancelled) return;
        setByRoute(r.data?.data?.totals?.byRoute ?? {});
      })
      .catch(() => { if (!cancelled) setByRoute({}); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [fromIso]);

  const title = t.admin?.intentRouting?.routeDistribution ?? 'Route Distribution';
  const routes = ['workflow_strong', 'docs_strong', 'both', 'unknown', 'not_run'];
  const total = routes.reduce((s, k) => s + (byRoute[k] ?? 0), 0);

  return (
    <div>
      <Typography.Title level={5} style={{ marginBottom: 12, textAlign: 'center' }}>{title}</Typography.Title>
      {loading ? (
        <div style={{ textAlign: 'center', padding: 40 }}><Spin /></div>
      ) : total === 0 ? (
        <Empty />
      ) : (
        <ReactECharts
          option={{
            tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' } },
            grid: { left: 8, right: 8, top: 8, bottom: 8, containLabel: true },
            xAxis: { type: 'value' },
            yAxis: { type: 'category', data: [''] },
            series: routes.map((r) => ({
              name: r,
              type: 'bar',
              stack: 'total',
              label: { show: true, formatter: '{c}' },
              emphasis: { focus: 'series' },
              data: [byRoute[r] ?? 0],
            })),
          }}
          style={{ height: 160 }}
        />
      )}
    </div>
  );
}
