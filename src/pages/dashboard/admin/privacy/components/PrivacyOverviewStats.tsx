/**
 * PrivacyOverviewStats Component
 * Show privacy mode distribution and access statistics
 */

import { useState, useEffect } from 'react';
import { Card, Row, Col, Statistic, Progress, Spin, Space, Typography, Tag } from 'antd';
import {
  LockOutlined,
  SafetyOutlined,
  UnlockOutlined,
  EyeOutlined,
  CheckCircleOutlined,
  CloseCircleOutlined,
  FileTextOutlined,
} from '@ant-design/icons';
import { useApp } from '@/contexts/AppContext';
import { privacyApi, type PrivacyStats } from '@/lib/api';
import ReactECharts from 'echarts-for-react';

const { Text, Title } = Typography;

interface PrivacyOverviewStatsProps {
  dateFrom?: Date;
  dateTo?: Date;
}

export function PrivacyOverviewStats({ dateFrom, dateTo }: PrivacyOverviewStatsProps) {
  const { isDark, t } = useApp();

  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState<PrivacyStats | null>(null);

  useEffect(() => {
    const fetchStats = async () => {
      try {
        setLoading(true);
        const params: any = {};
        if (dateFrom) params.dateFrom = dateFrom.toISOString();
        if (dateTo) params.dateTo = dateTo.toISOString();

        const res = await privacyApi.getStats(params);
        if (res.data?.success) {
          setStats(res.data.data);
        }
      } catch (err) {
        console.error('Failed to fetch privacy stats:', err);
      } finally {
        setLoading(false);
      }
    };

    fetchStats();
  }, [dateFrom, dateTo]);

  if (loading) {
    return (
      <Card>
        <div style={{ textAlign: 'center', padding: 48 }}>
          <Spin size="large" />
        </div>
      </Card>
    );
  }

  if (!stats) {
    return null;
  }

  const modeColors = {
    zero_data: '#52c41a',
    summary_only: '#faad14',
    full_ai: '#ff4d4f',
  };

  const modeLabels = {
    zero_data: t.privacy?.zeroData || 'Zero Data',
    summary_only: t.privacy?.summaryOnly || 'Summary Only',
    full_ai: t.privacy?.fullAi || 'Full AI',
  };

  const totalWorkflows = (stats.modeDistribution?.zero_data || 0) +
    (stats.modeDistribution?.summary_only || 0) +
    (stats.modeDistribution?.full_ai || 0);

  const pieOption = {
    tooltip: {
      trigger: 'item',
      formatter: '{b}: {c} ({d}%)',
    },
    legend: {
      bottom: '5%',
      left: 'center',
      textStyle: { color: isDark ? '#e8e8e8' : '#333' },
    },
    series: [
      {
        type: 'pie',
        radius: ['40%', '70%'],
        avoidLabelOverlap: false,
        itemStyle: {
          borderRadius: 10,
          borderColor: isDark ? '#1f1f1f' : '#fff',
          borderWidth: 2,
        },
        label: { show: false },
        emphasis: {
          label: { show: true, fontSize: 16, fontWeight: 'bold' },
        },
        data: [
          {
            value: stats.modeDistribution?.zero_data || 0,
            name: modeLabels.zero_data,
            itemStyle: { color: modeColors.zero_data },
          },
          {
            value: stats.modeDistribution?.summary_only || 0,
            name: modeLabels.summary_only,
            itemStyle: { color: modeColors.summary_only },
          },
          {
            value: stats.modeDistribution?.full_ai || 0,
            name: modeLabels.full_ai,
            itemStyle: { color: modeColors.full_ai },
          },
        ],
      },
    ],
  };

  return (
    <Space direction="vertical" size={16} style={{ width: '100%' }}>
      {/* Key Stats */}
      <Row gutter={[16, 16]}>
        <Col xs={24} sm={12} lg={6}>
          <Card>
            <Statistic
              title={t.privacy?.totalAiAccesses || 'Total AI Accesses'}
              value={stats.totalAccesses || 0}
              prefix={<EyeOutlined style={{ color: '#1890ff' }} />}
              valueStyle={{ color: '#1890ff' }}
            />
          </Card>
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <Card>
            <Statistic
              title={t.privacy?.successfulAccesses || 'Successful Accesses'}
              value={stats.successfulAccesses || 0}
              prefix={<CheckCircleOutlined style={{ color: '#52c41a' }} />}
              valueStyle={{ color: '#52c41a' }}
            />
          </Card>
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <Card>
            <Statistic
              title={t.privacy?.deniedAccesses || 'Denied Accesses'}
              value={stats.deniedAccesses || 0}
              prefix={<CloseCircleOutlined style={{ color: '#ff4d4f' }} />}
              valueStyle={{ color: stats.deniedAccesses ? '#ff4d4f' : undefined }}
            />
          </Card>
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <Card>
            <Statistic
              title={t.privacy?.auditLogs || 'Audit Logs'}
              value={stats.totalLogs || 0}
              prefix={<FileTextOutlined style={{ color: '#722ed1' }} />}
              valueStyle={{ color: '#722ed1' }}
            />
          </Card>
        </Col>
      </Row>

      {/* Mode Distribution Chart */}
      <Row gutter={[16, 16]}>
        <Col xs={24} lg={12}>
          <Card title={t.privacy?.modeDistribution || 'Privacy Mode Distribution'}>
            <ReactECharts option={pieOption} style={{ height: 300 }} />
          </Card>
        </Col>
        <Col xs={24} lg={12}>
          <Card title={t.privacy?.modeDetails || 'Mode Details'}>
            <Space direction="vertical" style={{ width: '100%' }} size={16}>
              {(['zero_data', 'summary_only', 'full_ai'] as const).map((mode) => {
                const count = stats.modeDistribution?.[mode] || 0;
                const percent = totalWorkflows > 0 ? (count / totalWorkflows) * 100 : 0;
                return (
                  <div key={mode}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                      <Space>
                        {mode === 'zero_data' && <LockOutlined style={{ color: modeColors[mode] }} />}
                        {mode === 'summary_only' && <SafetyOutlined style={{ color: modeColors[mode] }} />}
                        {mode === 'full_ai' && <UnlockOutlined style={{ color: modeColors[mode] }} />}
                        <Text>{modeLabels[mode]}</Text>
                      </Space>
                      <Text strong>
                        {count} {t.privacy?.workflows || 'workflows'}
                      </Text>
                    </div>
                    <Progress
                      percent={percent}
                      strokeColor={modeColors[mode]}
                      showInfo={false}
                    />
                  </div>
                );
              })}
            </Space>
          </Card>
        </Col>
      </Row>
    </Space>
  );
}

export default PrivacyOverviewStats;
