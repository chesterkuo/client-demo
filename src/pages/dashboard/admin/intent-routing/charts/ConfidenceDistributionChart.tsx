import { useEffect, useState } from 'react';
import { Spin, Empty, Typography } from 'antd';
import ReactECharts from 'echarts-for-react';
import { intentRoutingApi } from '@/lib/api';
import { useApp } from '@/contexts/AppContext';

interface Props { fromIso: string; }

export function ConfidenceDistributionChart({ fromIso }: Props) {
  const { t } = useApp();
  const [loading, setLoading] = useState(true);
  const [byConfidence, setByConfidence] = useState<Record<string, number>>({});

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    intentRoutingApi.distribution({ from: fromIso })
      .then((r) => {
        if (cancelled) return;
        setByConfidence(r.data?.data?.totals?.byConfidence ?? {});
      })
      .catch(() => { if (!cancelled) setByConfidence({}); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [fromIso]);

  const title = t.admin?.intentRouting?.confidenceDistribution ?? 'Confidence Distribution';
  const data = Object.entries(byConfidence).map(([name, value]) => ({ name, value }));
  const total = data.reduce((s, d) => s + d.value, 0);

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
            tooltip: { trigger: 'item' },
            legend: { orient: 'vertical', left: 'left' },
            series: [{
              type: 'pie',
              radius: '70%',
              data,
              emphasis: { itemStyle: { shadowBlur: 10, shadowOffsetX: 0, shadowColor: 'rgba(0, 0, 0, 0.5)' } },
            }],
          }}
          style={{ height: 240 }}
        />
      )}
    </div>
  );
}
