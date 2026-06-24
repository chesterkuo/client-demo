/**
 * RecommendedQueriesCard Component
 * Display personalized query recommendations on the dashboard
 */

import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Card, List, Space, Typography, Button, Spin, Empty, Tag, Tooltip } from 'antd';
import {
  BulbOutlined,
  RightOutlined,
  ReloadOutlined,
  StarOutlined,
  ThunderboltOutlined,
  ClockCircleOutlined,
} from '@ant-design/icons';
import { useApp } from '@/contexts/AppContext';
import { userIntelligenceApi } from '@/lib/api';

const { Text, Paragraph } = Typography;

interface Recommendation {
  id: string;
  type: 'metric' | 'anomaly' | 'temporal' | 'sequential';
  title: string;
  description?: string;
  suggestedQuery: string;
  reason?: string;
  score?: number;
  icon?: React.ReactNode;
}

interface RecommendedQueriesCardProps {
  maxItems?: number;
  compact?: boolean;
}

// Type config is now dynamic with translations - see getTypeConfig() in component

export function RecommendedQueriesCard({ maxItems = 5, compact = false }: RecommendedQueriesCardProps) {
  const navigate = useNavigate();
  const { isDark, t } = useApp();

  // Get type labels from translations
  const getTypeConfig = (type: string) => {
    const configs: Record<string, { color: string; icon: React.ReactNode; label: string }> = {
      metric: {
        color: '#1890ff',
        icon: <StarOutlined />,
        label: t.aiDashboard?.basedOnFavorites || 'Based on favorites',
      },
      anomaly: {
        color: '#ff4d4f',
        icon: <ThunderboltOutlined />,
        label: t.aiDashboard?.anomalyDetected || 'Anomaly detected',
      },
      temporal: {
        color: '#52c41a',
        icon: <ClockCircleOutlined />,
        label: t.aiDashboard?.timeBasedPattern || 'Time-based pattern',
      },
      sequential: {
        color: '#faad14',
        icon: <RightOutlined />,
        label: t.aiDashboard?.suggestedFollowUp || 'Suggested follow-up',
      },
    };
    return configs[type] || configs.metric;
  };

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [recommendations, setRecommendations] = useState<Recommendation[]>([]);

  const fetchRecommendations = async () => {
    try {
      setLoading(true);

      const res = await userIntelligenceApi.getRecommendations(maxItems);

      if (res.data?.success && Array.isArray(res.data.data)) {
        const recs: Recommendation[] = res.data.data.map((rec: any) => ({
          id: rec.id || `rec-${Math.random()}`,
          type: rec.type || 'metric',
          title: rec.title || rec.label,
          description: rec.description,
          suggestedQuery: rec.suggestedQuery || rec.query,
          reason: rec.reason,
          score: rec.score,
        }));
        setRecommendations(recs);
      }
    } catch {
      // 403 or unavailable — silently fall back to defaults
      // Set some default recommendations
      setRecommendations([
        {
          id: 'default-1',
          type: 'metric',
          title: 'Check Revenue Trends',
          description: 'See how revenue has changed over time',
          suggestedQuery: 'Show me revenue trends for the last 30 days',
        },
        {
          id: 'default-2',
          type: 'metric',
          title: 'User Engagement Overview',
          description: 'Analyze user engagement metrics',
          suggestedQuery: 'What is the current user engagement level?',
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const handleRefresh = async () => {
    setRefreshing(true);
    await fetchRecommendations();
    setRefreshing(false);
  };

  useEffect(() => {
    // Defer initial fetch to allow main dashboard to render first
    const timeoutId = setTimeout(() => {
      fetchRecommendations();
    }, 200);
    return () => clearTimeout(timeoutId);
  }, []);

  const handleQueryClick = (rec: Recommendation) => {
    navigate(`/dashboard/chat?question=${encodeURIComponent(rec.suggestedQuery)}`);
  };

  const handleFeedback = async (recId: string, helpful: boolean) => {
    try {
      await userIntelligenceApi.submitFeedback(recId, helpful);
      // Could show a success message or update UI
    } catch (err) {
      console.error('Failed to submit feedback:', err);
    }
  };

  if (compact) {
    return (
      <Card
        size="small"
        title={
          <Space>
            <BulbOutlined style={{ color: '#faad14' }} />
            <span style={{ fontSize: 14 }}>{t.aiDashboard?.recommendedQueries || 'Recommended Queries'}</span>
          </Space>
        }
        extra={
          <Button
            type="text"
            size="small"
            icon={<ReloadOutlined spin={refreshing} />}
            onClick={handleRefresh}
            disabled={refreshing}
          />
        }
        variant="borderless"
        style={{ height: '100%' }}
      >
        {loading ? (
          <div style={{ textAlign: 'center', padding: '16px 0' }}>
            <Spin size="small" />
          </div>
        ) : recommendations.length === 0 ? (
          <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={t.aiDashboard?.noRecommendations || 'No recommendations'} />
        ) : (
          <Space direction="vertical" style={{ width: '100%' }} size={8}>
            {recommendations.slice(0, 3).map((rec) => (
              <div
                key={rec.id}
                onClick={() => handleQueryClick(rec)}
                style={{
                  padding: '8px 12px',
                  borderRadius: 8,
                  background: isDark ? '#1f1f1f' : '#fafafa',
                  cursor: 'pointer',
                  transition: 'all 0.2s',
                }}
                className="recommendation-item-hover"
              >
                <Space size={8}>
                  {getTypeConfig(rec.type)?.icon}
                  <Text ellipsis style={{ flex: 1 }}>
                    {rec.title}
                  </Text>
                  <RightOutlined style={{ color: '#999', fontSize: 12 }} />
                </Space>
              </div>
            ))}
          </Space>
        )}
      </Card>
    );
  }

  return (
    <Card
      title={
        <Space>
          <BulbOutlined style={{ color: '#faad14' }} />
          <span>{t.aiDashboard?.recommendedQueries || 'Recommended Queries'}</span>
        </Space>
      }
      extra={
        <Tooltip title={t.aiDashboard?.refreshRecommendations || 'Refresh recommendations'}>
          <Button
            type="text"
            size="small"
            icon={<ReloadOutlined spin={refreshing} />}
            onClick={handleRefresh}
            disabled={refreshing}
          />
        </Tooltip>
      }
      variant="borderless"
    >
      {loading ? (
        <div style={{ textAlign: 'center', padding: '24px 0' }}>
          <Spin />
        </div>
      ) : recommendations.length === 0 ? (
        <Empty
          image={Empty.PRESENTED_IMAGE_SIMPLE}
          description={t.aiDashboard?.noRecommendations || 'No recommendations available'}
        >
          <Text type="secondary">
            {t.aiDashboard?.useMoreForRecommendations || 'Use the chat more to get personalized recommendations'}
          </Text>
        </Empty>
      ) : (
        <List
          itemLayout="horizontal"
          dataSource={recommendations}
          renderItem={(rec) => (
            <List.Item
              style={{ cursor: 'pointer', padding: '12px 0' }}
              onClick={() => handleQueryClick(rec)}
              actions={[
                <RightOutlined key="go" style={{ color: '#999' }} />,
              ]}
            >
              <List.Item.Meta
                avatar={
                  <div
                    style={{
                      width: 36,
                      height: 36,
                      borderRadius: 8,
                      background: isDark
                        ? `${getTypeConfig(rec.type)?.color}20`
                        : `${getTypeConfig(rec.type)?.color}10`,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      color: getTypeConfig(rec.type)?.color,
                      fontSize: 18,
                    }}
                  >
                    {getTypeConfig(rec.type)?.icon}
                  </div>
                }
                title={
                  <Space>
                    <Text strong>{rec.title}</Text>
                    <Tag color={getTypeConfig(rec.type)?.color} style={{ fontSize: 11 }}>
                      {getTypeConfig(rec.type)?.label}
                    </Tag>
                  </Space>
                }
                description={
                  <div>
                    {rec.description && (
                      <Paragraph
                        type="secondary"
                        ellipsis={{ rows: 1 }}
                        style={{ marginBottom: 4 }}
                      >
                        {rec.description}
                      </Paragraph>
                    )}
                    {rec.reason && (
                      <Text type="secondary" style={{ fontSize: 12 }}>
                        {rec.reason}
                      </Text>
                    )}
                  </div>
                }
              />
            </List.Item>
          )}
        />
      )}
    </Card>
  );
}

export default RecommendedQueriesCard;
