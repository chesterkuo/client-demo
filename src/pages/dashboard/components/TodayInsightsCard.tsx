/**
 * Today's Insights Card Component
 * Main insights card for dashboard showing active insights
 */

import { useEffect, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { Card, Typography, Space, Button, Spin, Empty, Badge, Statistic, Row, Col, Tooltip } from 'antd';
import {
  BulbOutlined,
  ReloadOutlined,
  RightOutlined,
  ExclamationCircleOutlined,
  WarningOutlined,
  InfoCircleOutlined,
} from '@ant-design/icons';
import { useApp } from '@/contexts/AppContext';
import { insightsApi, type TodayInsightsSummary, type ActiveInsight } from '@/lib/api';
import InsightItem from './InsightItem';

const { Title, Text } = Typography;

// Refresh interval: 5 minutes
const REFRESH_INTERVAL = 5 * 60 * 1000;

interface TodayInsightsCardProps {
  maxInsights?: number;
}

export default function TodayInsightsCard({ maxInsights = 5 }: TodayInsightsCardProps) {
  const navigate = useNavigate();
  const { isDark, t } = useApp();
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [summary, setSummary] = useState<TodayInsightsSummary | null>(null);
  const [insights, setInsights] = useState<ActiveInsight[]>([]);

  const fetchInsights = useCallback(async (showLoader = true) => {
    if (showLoader) setLoading(true);
    else setRefreshing(true);

    try {
      const response = await insightsApi.getToday();
      if (response.data?.success && response.data.data) {
        setSummary(response.data.data);
        const topInsights = Array.isArray(response.data.data.topInsights)
          ? response.data.data.topInsights
          : [];
        setInsights(topInsights.slice(0, maxInsights));
      }
    } catch {
      // 403 or unavailable — silently show empty
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [maxInsights]);

  useEffect(() => {
    // Defer initial fetch to allow main dashboard to render first
    const timeoutId = setTimeout(() => {
      fetchInsights();
    }, 100);

    // Set up auto-refresh
    const interval = setInterval(() => {
      fetchInsights(false);
    }, REFRESH_INTERVAL);

    return () => {
      clearTimeout(timeoutId);
      clearInterval(interval);
    };
  }, [fetchInsights]);

  const handleDismiss = (insightId: string) => {
    setInsights(prev => prev.filter(i => i.id !== insightId));
    if (summary) {
      setSummary({
        ...summary,
        total: summary.total - 1,
      });
    }
  };

  const handleViewAll = () => {
    navigate('/dashboard/insights');
  };

  const handleRefresh = () => {
    fetchInsights(false);
  };

  const totalUrgent = (summary?.critical || 0) + (summary?.high || 0);

  return (
    <Card
      variant="borderless"
      styles={{
        body: { padding: '16px 20px' },
      }}
      style={{
        height: '100%',
        borderRadius: 8,
      }}
    >
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
        <Space>
          <BulbOutlined style={{ fontSize: 20, color: '#faad14' }} />
          <Title level={5} style={{ margin: 0 }}>
            {t.aiDashboard?.todaysInsights || "Today's Insights"}
          </Title>
          {totalUrgent > 0 && (
            <Badge count={totalUrgent} style={{ backgroundColor: '#ff4d4f' }} />
          )}
        </Space>
        <Space>
          <Tooltip title={t.aiDashboard?.refresh || 'Refresh'}>
            <Button
              type="text"
              size="small"
              icon={<ReloadOutlined spin={refreshing} />}
              onClick={handleRefresh}
              loading={refreshing}
            />
          </Tooltip>
          <Button
            type="link"
            size="small"
            onClick={handleViewAll}
            icon={<RightOutlined />}
            iconPosition="end"
          >
            {t.aiDashboard?.viewAll || 'View All'}
          </Button>
        </Space>
      </div>

      {/* Summary Stats */}
      {summary && summary.total > 0 && (
        <Row gutter={16} style={{ marginBottom: 16 }}>
          <Col span={6}>
            <div style={{ textAlign: 'center' }}>
              <Statistic
                value={summary.critical}
                valueStyle={{ fontSize: 20, color: '#ff4d4f', fontWeight: 600 }}
                prefix={<ExclamationCircleOutlined />}
              />
              <Text type="secondary" style={{ fontSize: 11 }}>{t.aiDashboard?.critical || 'Critical'}</Text>
            </div>
          </Col>
          <Col span={6}>
            <div style={{ textAlign: 'center' }}>
              <Statistic
                value={summary.high}
                valueStyle={{ fontSize: 20, color: '#fa8c16', fontWeight: 600 }}
                prefix={<WarningOutlined />}
              />
              <Text type="secondary" style={{ fontSize: 11 }}>{t.aiDashboard?.high || 'High'}</Text>
            </div>
          </Col>
          <Col span={6}>
            <div style={{ textAlign: 'center' }}>
              <Statistic
                value={summary.medium}
                valueStyle={{ fontSize: 20, color: '#faad14', fontWeight: 600 }}
                prefix={<InfoCircleOutlined />}
              />
              <Text type="secondary" style={{ fontSize: 11 }}>{t.aiDashboard?.medium || 'Medium'}</Text>
            </div>
          </Col>
          <Col span={6}>
            <div style={{ textAlign: 'center' }}>
              <Statistic
                value={summary.newToday}
                valueStyle={{ fontSize: 20, color: '#1890ff', fontWeight: 600 }}
              />
              <Text type="secondary" style={{ fontSize: 11 }}>{t.aiDashboard?.newToday || 'New Today'}</Text>
            </div>
          </Col>
        </Row>
      )}

      {/* Insights List */}
      <div style={{ minHeight: 200 }}>
        {loading ? (
          <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: 200 }}>
            <Spin />
          </div>
        ) : insights.length === 0 ? (
          <Empty
            image={Empty.PRESENTED_IMAGE_SIMPLE}
            description={t.aiDashboard?.noActiveInsights || 'No active insights'}
            style={{ margin: '40px 0' }}
          />
        ) : (
          <div>
            {insights.map((insight) => (
              <InsightItem
                key={insight.id}
                insight={insight}
                onDismiss={handleDismiss}
                compact
              />
            ))}
          </div>
        )}
      </div>

      {/* Footer */}
      {!loading && insights.length > 0 && summary && summary.total > maxInsights && (
        <div style={{ textAlign: 'center', marginTop: 12, paddingTop: 12, borderTop: `1px solid ${isDark ? '#303030' : '#f0f0f0'}` }}>
          <Button type="link" onClick={handleViewAll}>
            {(t.aiDashboard?.viewAllInsights || 'View all {count} insights').replace('{count}', String(summary.total))}
          </Button>
        </div>
      )}
    </Card>
  );
}
