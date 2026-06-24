import { useEffect, useState } from 'react';
import { Spin, Alert, Descriptions } from 'antd';
import { intentRoutingApi } from '@/lib/api';
import { useApp } from '@/contexts/AppContext';

export function ThresholdReadout() {
  const { t } = useApp();
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<{
    high: number; medium: number;
    stickyTtlDays: number; metricsRetentionDays: number;
    notice: string;
  } | null>(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    intentRoutingApi.thresholds()
      .then((r) => {
        if (cancelled) return;
        setData(r.data?.data ?? null);
      })
      .catch(() => { if (!cancelled) setData(null); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, []);

  const labels = t.admin?.intentRouting;

  if (loading) return <div style={{ textAlign: 'center', padding: 40 }}><Spin /></div>;
  if (!data) return <Alert type="warning" message="Failed to load thresholds" />;

  return (
    <>
      <Descriptions bordered column={2} size="small" style={{ marginBottom: 12 }}>
        <Descriptions.Item label={labels?.thresholdHigh ?? 'INTENT_ROUTING_HIGH_THRESHOLD'}>{data.high.toFixed(2)}</Descriptions.Item>
        <Descriptions.Item label={labels?.thresholdMedium ?? 'INTENT_ROUTING_MEDIUM_THRESHOLD'}>{data.medium.toFixed(2)}</Descriptions.Item>
        <Descriptions.Item label={labels?.stickyTtlDays ?? 'INTENT_STICKY_PROMOTION_TTL_DAYS'}>{data.stickyTtlDays} days</Descriptions.Item>
        <Descriptions.Item label={labels?.metricsRetentionDays ?? 'INTENT_METRICS_RETENTION_DAYS'}>{data.metricsRetentionDays} days</Descriptions.Item>
      </Descriptions>
      <Alert type="info" message={labels?.thresholdsNotice ?? data.notice} showIcon />
    </>
  );
}
