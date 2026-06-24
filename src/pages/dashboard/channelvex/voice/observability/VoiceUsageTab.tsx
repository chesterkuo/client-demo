import React from 'react';
import { Card, Row, Col, Statistic, Spin } from 'antd';
import ReactECharts from 'echarts-for-react';
import { channelVexApi } from '../../../../../lib/api';
import { useApp } from '../../../../../contexts/AppContext';

export function VoiceUsageTab({ tenantId }: { tenantId: string }) {
  const { t } = useApp();
  const [days, setDays] = React.useState<any[] | null>(null);

  React.useEffect(() => {
    channelVexApi.voiceGetUsage(tenantId).then((r: any) => setDays(r.data.data.days ?? []));
  }, [tenantId]);

  if (!days) return <Spin />;

  const totalCost = days.reduce((s, d) => s + (d.totalCostUsd ?? 0), 0);
  const totalCalls = days.reduce((s, d) => s + (d.totalCalls ?? 0), 0);
  const avgPerDay = days.length ? totalCost / Math.min(days.length, 30) : 0;
  const projected = avgPerDay * 30;

  const option = {
    tooltip: { trigger: 'axis' },
    xAxis: { type: 'category', data: days.map((d) => d.day) },
    yAxis: [{ type: 'value', name: 'Calls' }, { type: 'value', name: 'USD' }],
    series: [
      { name: 'Calls', type: 'bar', data: days.map((d) => d.totalCalls), yAxisIndex: 0 },
      { name: 'Cost (USD)', type: 'line', data: days.map((d) => d.totalCostUsd), yAxisIndex: 1 },
    ],
  };

  return (
    <>
      <Row gutter={16}>
        <Col span={8}>
          <Card>
            <Statistic
              title={t.channelVex?.voice?.usage?.monthCost ?? 'This month cost'}
              value={totalCost} precision={2} prefix="$"
            />
          </Card>
        </Col>
        <Col span={8}>
          <Card>
            <Statistic
              title={t.channelVex?.voice?.usage?.projectedCost ?? 'Projected'}
              value={projected} precision={2} prefix="$"
            />
          </Card>
        </Col>
        <Col span={8}>
          <Card><Statistic title="Calls (30d)" value={totalCalls} /></Card>
        </Col>
      </Row>
      <Card style={{ marginTop: 16 }}>
        <ReactECharts option={option} style={{ height: 320 }} />
      </Card>
    </>
  );
}
