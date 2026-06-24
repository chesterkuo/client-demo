/**
 * MyMetricsCard Component
 * Display user's favorite metrics with current values and anomaly indicators
 */

import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Card, Row, Col, Space, Typography, Button, Spin, Empty, Tooltip, Badge } from 'antd';
import {
  StarOutlined,
  SettingOutlined,
  ReloadOutlined,
  ExclamationCircleOutlined,
} from '@ant-design/icons';
import { useApp } from '@/contexts/AppContext';
import { userIntelligenceApi, insightsApi } from '@/lib/api';
import { MetricWidget, type MetricData } from './MetricWidget';

const { Title, Text } = Typography;

interface MyMetricsCardProps {
  maxMetrics?: number;
  onMetricClick?: (metric: MetricData) => void;
}

// Mock metric values - in production, these would come from an API
const getMetricValue = (metricName: string): Partial<MetricData> => {
  const mockData: Record<string, Partial<MetricData>> = {
    revenue: { value: 125430, previousValue: 118200, changePercent: 6.1, format: 'currency' },
    retention: { value: 78.5, previousValue: 76.2, changePercent: 3.0, format: 'percent' },
    conversion: { value: 4.2, previousValue: 3.9, changePercent: 7.7, format: 'percent' },
    dau: { value: 15420, previousValue: 14850, changePercent: 3.8, unit: 'users' },
    mau: { value: 89500, previousValue: 85200, changePercent: 5.0, unit: 'users' },
    cost: { value: 45200, previousValue: 48500, changePercent: -6.8, format: 'currency' },
    ltv: { value: 245, previousValue: 232, changePercent: 5.6, format: 'currency' },
    churn: { value: 2.8, previousValue: 3.1, changePercent: -9.7, format: 'percent' },
    acquisition: { value: 1250, previousValue: 1180, changePercent: 5.9, unit: 'users' },
    engagement: { value: 68.3, previousValue: 65.8, changePercent: 3.8, format: 'percent' },
  };
  return mockData[metricName] || { value: 0, changePercent: 0 };
};

export function MyMetricsCard({ maxMetrics = 4, onMetricClick }: MyMetricsCardProps) {
  const navigate = useNavigate();
  const { isDark, t } = useApp();

  // Get metric labels from translations
  const getMetricLabel = (metricName: string): string => {
    const labels = t.aiDashboard?.metricLabels || {};
    return (labels as Record<string, string>)[metricName] || metricName;
  };

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [metrics, setMetrics] = useState<MetricData[]>([]);
  const [anomalies, setAnomalies] = useState<Map<string, string>>(new Map());

  const fetchMetrics = async () => {
    try {
      setLoading(true);

      // Get user's favorite metrics
      const prefsRes = await userIntelligenceApi.getPreferences();
      let favoriteMetrics: string[] = [];

      if (prefsRes.data?.success && prefsRes.data.data?.favoriteMetrics) {
        favoriteMetrics = prefsRes.data.data.favoriteMetrics.slice(0, maxMetrics);
      }

      // If no favorites, use defaults
      if (favoriteMetrics.length === 0) {
        favoriteMetrics = ['revenue', 'dau', 'conversion', 'retention'].slice(0, maxMetrics);
      }

      // Get anomalies for these metrics
      try {
        const anomaliesRes = await insightsApi.getActive(10);
        if (anomaliesRes.data?.success && Array.isArray(anomaliesRes.data.data)) {
          const anomalyMap = new Map<string, string>();
          anomaliesRes.data.data.forEach((insight: any) => {
            // Match anomaly to metric by checking if metric name appears in anomaly
            favoriteMetrics.forEach((metric) => {
              if (
                insight.title?.toLowerCase().includes(metric) ||
                insight.description?.toLowerCase().includes(metric)
              ) {
                anomalyMap.set(metric, insight.severity || 'medium');
              }
            });
          });
          setAnomalies(anomalyMap);
        }
      } catch {
        // Anomalies unavailable — silently skip
      }

      // Build metrics data
      const metricsData: MetricData[] = favoriteMetrics.map((metricName) => {
        const data = getMetricValue(metricName);
        return {
          name: metricName,
          label: getMetricLabel(metricName),
          value: data.value ?? 0,
          previousValue: data.previousValue,
          changePercent: data.changePercent,
          format: data.format,
          unit: data.unit,
          hasAnomaly: anomalies.has(metricName),
          anomalySeverity: anomalies.get(metricName) as any,
        };
      });

      setMetrics(metricsData);
    } catch {
      // 403 or unavailable — silently show empty
    } finally {
      setLoading(false);
    }
  };

  const handleRefresh = async () => {
    setRefreshing(true);
    await fetchMetrics();
    setRefreshing(false);
  };

  useEffect(() => {
    // Defer initial fetch to allow main dashboard to render first
    const timeoutId = setTimeout(() => {
      fetchMetrics();
    }, 150);
    return () => clearTimeout(timeoutId);
  }, []);

  const handleConfigure = () => {
    navigate('/dashboard/settings/preferences');
  };

  const handleMetricClick = (metric: MetricData) => {
    if (onMetricClick) {
      onMetricClick(metric);
    } else {
      // Navigate to chat with pre-filled question
      navigate(`/dashboard/chat?question=Show me ${metric.label.toLowerCase()} analysis`);
    }
  };

  const anomalyCount = metrics.filter((m) => m.hasAnomaly).length;

  return (
    <Card
      title={
        <Space>
          <StarOutlined style={{ color: '#faad14' }} />
          <span>{t.aiDashboard?.myMetrics || 'My Metrics'}</span>
          {anomalyCount > 0 && (
            <Tooltip title={(t.aiDashboard?.anomaliesDetected || '{count} anomalies detected in your metrics').replace('{count}', String(anomalyCount))}>
              <Badge count={anomalyCount} style={{ backgroundColor: '#ff4d4f' }}>
                <ExclamationCircleOutlined style={{ color: '#ff4d4f', marginLeft: 4 }} />
              </Badge>
            </Tooltip>
          )}
        </Space>
      }
      extra={
        <Space>
          <Tooltip title={t.aiDashboard?.refreshMetrics || 'Refresh metrics'}>
            <Button
              type="text"
              size="small"
              icon={<ReloadOutlined spin={refreshing} />}
              onClick={handleRefresh}
              disabled={refreshing}
            />
          </Tooltip>
          <Tooltip title={t.aiDashboard?.configureFavoriteMetrics || 'Configure favorite metrics'}>
            <Button
              type="text"
              size="small"
              icon={<SettingOutlined />}
              onClick={handleConfigure}
            />
          </Tooltip>
        </Space>
      }
      variant="borderless"
    >
      {loading ? (
        <div style={{ textAlign: 'center', padding: '24px 0' }}>
          <Spin />
        </div>
      ) : metrics.length === 0 ? (
        <Empty
          image={Empty.PRESENTED_IMAGE_SIMPLE}
          description={t.aiDashboard?.noFavoriteMetrics || 'No favorite metrics configured'}
        >
          <Button type="primary" onClick={handleConfigure}>
            {t.aiDashboard?.configureMetrics || 'Configure Metrics'}
          </Button>
        </Empty>
      ) : (
        <Row gutter={[16, 16]}>
          {metrics.map((metric) => (
            <Col key={metric.name} xs={24} sm={12} md={12} lg={6}>
              <MetricWidget
                metric={metric}
                onClick={() => handleMetricClick(metric)}
              />
            </Col>
          ))}
        </Row>
      )}
    </Card>
  );
}

export default MyMetricsCard;
