/**
 * ColleaguesViewing Component
 * Shows what colleagues are also viewing/querying in the same workflow
 */

import { useState, useEffect } from 'react';
import { Card, Avatar, Typography, Space, Tag, Tooltip, Skeleton, Empty, Badge } from 'antd';
import {
  TeamOutlined,
  UserOutlined,
  FireOutlined,
  ClockCircleOutlined,
  RiseOutlined,
} from '@ant-design/icons';
import { useApp } from '@/contexts/AppContext';
import api from '@/lib/api';

const { Text, Paragraph } = Typography;

export interface ColleagueActivity {
  userId: string;
  userName: string;
  userEmail?: string;
  workflowId: string;
  workflowName: string;
  queryType: string;
  queryCount: number;
  lastActiveAt: string;
  isOnline?: boolean;
}

export interface TrendingQuery {
  queryType: string;
  count: number;
  trend: 'up' | 'down' | 'stable';
  trendPercent?: number;
}

interface ColleaguesViewingProps {
  workflowId?: string;
  maxItems?: number;
  showTrending?: boolean;
  compact?: boolean;
  style?: React.CSSProperties;
}

// Query type display configurations
const getQueryTypeConfig = (queryType: string) => {
  const configs: Record<string, { color: string; label: string }> = {
    revenue: { color: 'green', label: 'Revenue' },
    dau: { color: 'blue', label: 'DAU' },
    retention: { color: 'purple', label: 'Retention' },
    conversion: { color: 'orange', label: 'Conversion' },
    cost: { color: 'red', label: 'Cost' },
    user: { color: 'cyan', label: 'Users' },
    performance: { color: 'gold', label: 'Performance' },
    sales: { color: 'lime', label: 'Sales' },
    inventory: { color: 'volcano', label: 'Inventory' },
  };
  return configs[queryType.toLowerCase()] || { color: 'default', label: queryType };
};

// Format relative time
const formatRelativeTime = (dateStr: string): string => {
  const date = new Date(dateStr);
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffMins = Math.floor(diffMs / 60000);
  const diffHours = Math.floor(diffMs / 3600000);
  const diffDays = Math.floor(diffMs / 86400000);

  if (diffMins < 1) return 'Just now';
  if (diffMins < 60) return `${diffMins}m ago`;
  if (diffHours < 24) return `${diffHours}h ago`;
  if (diffDays < 7) return `${diffDays}d ago`;
  return date.toLocaleDateString();
};

export function ColleaguesViewing({
  workflowId,
  maxItems = 5,
  showTrending = true,
  compact = false,
  style,
}: ColleaguesViewingProps) {
  const { isDark } = useApp();
  const [loading, setLoading] = useState(true);
  const [colleagues, setColleagues] = useState<ColleagueActivity[]>([]);
  const [trending, setTrending] = useState<TrendingQuery[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetchColleaguesActivity();
  }, [workflowId]);

  const fetchColleaguesActivity = async () => {
    setLoading(true);
    setError(null);
    try {
      // Fetch colleagues viewing this workflow
      const params = workflowId ? { workflowId, limit: maxItems } : { limit: maxItems };
      const response = await api.get('/user/colleagues-activity', { params });

      if (response.data?.success) {
        setColleagues(response.data.data.colleagues || []);
        setTrending(response.data.data.trending || []);
      }
    } catch (err: any) {
      // API might not exist yet, use mock data for development
      console.warn('Colleagues activity API not available, using mock data');
      setColleagues([]);
      setTrending([]);
    } finally {
      setLoading(false);
    }
  };

  // Compact view for sidebar
  if (compact) {
    if (loading) {
      return <Skeleton active paragraph={{ rows: 2 }} />;
    }

    if (colleagues.length === 0 && trending.length === 0) {
      return null; // Hide when no data in compact mode
    }

    return (
      <div style={style}>
        {/* Colleagues Avatars */}
        {colleagues.length > 0 && (
          <div style={{ marginBottom: 12 }}>
            <Text type="secondary" style={{ fontSize: 11, display: 'block', marginBottom: 6 }}>
              <TeamOutlined style={{ marginRight: 4 }} />
              Also viewing
            </Text>
            <Avatar.Group maxCount={5} size="small">
              {colleagues.map((c) => (
                <Tooltip key={c.userId} title={`${c.userName} - ${c.queryType}`}>
                  <Avatar
                    style={{ backgroundColor: c.isOnline ? '#52c41a' : '#8c8c8c' }}
                  >
                    {c.userName.charAt(0).toUpperCase()}
                  </Avatar>
                </Tooltip>
              ))}
            </Avatar.Group>
          </div>
        )}

        {/* Trending Tags */}
        {showTrending && trending.length > 0 && (
          <div>
            <Text type="secondary" style={{ fontSize: 11, display: 'block', marginBottom: 6 }}>
              <FireOutlined style={{ marginRight: 4, color: '#ff4d4f' }} />
              Trending
            </Text>
            <Space wrap size={4}>
              {trending.slice(0, 4).map((q) => {
                const config = getQueryTypeConfig(q.queryType);
                return (
                  <Tag key={q.queryType} color={config.color} style={{ margin: 0, fontSize: 11 }}>
                    {config.label}
                    {q.trend === 'up' && <RiseOutlined style={{ marginLeft: 4, color: '#52c41a' }} />}
                  </Tag>
                );
              })}
            </Space>
          </div>
        )}
      </div>
    );
  }

  // Full card view
  return (
    <Card
      title={
        <Space>
          <TeamOutlined style={{ color: '#1890ff' }} />
          <span>Team Activity</span>
        </Space>
      }
      size="small"
      style={{
        backgroundColor: isDark ? '#1f1f1f' : '#fff',
        ...style,
      }}
      styles={{ body: { padding: colleagues.length === 0 ? 24 : 12 } }}
    >
      {loading ? (
        <Skeleton active paragraph={{ rows: 3 }} />
      ) : colleagues.length === 0 && trending.length === 0 ? (
        <Empty
          image={Empty.PRESENTED_IMAGE_SIMPLE}
          description={
            <Text type="secondary">
              No team activity to show
            </Text>
          }
        />
      ) : (
        <>
          {/* Colleagues List */}
          {colleagues.length > 0 && (
            <div style={{ marginBottom: showTrending && trending.length > 0 ? 16 : 0 }}>
              <Text
                type="secondary"
                style={{ fontSize: 11, display: 'block', marginBottom: 8, textTransform: 'uppercase' }}
              >
                Recently Active
              </Text>
              <Space direction="vertical" size={8} style={{ width: '100%' }}>
                {colleagues.map((colleague) => {
                  const queryConfig = getQueryTypeConfig(colleague.queryType);
                  return (
                    <div
                      key={colleague.userId}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        padding: 8,
                        borderRadius: 6,
                        backgroundColor: isDark ? '#262626' : '#fafafa',
                      }}
                    >
                      <Badge dot status={colleague.isOnline ? 'success' : 'default'} offset={[-2, 28]}>
                        <Avatar
                          size={32}
                          style={{ backgroundColor: '#1890ff' }}
                          icon={<UserOutlined />}
                        >
                          {colleague.userName.charAt(0).toUpperCase()}
                        </Avatar>
                      </Badge>
                      <div style={{ flex: 1, marginLeft: 10, minWidth: 0 }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          <Text strong style={{ fontSize: 13 }} ellipsis>
                            {colleague.userName}
                          </Text>
                          <Text type="secondary" style={{ fontSize: 10 }}>
                            <ClockCircleOutlined style={{ marginRight: 4 }} />
                            {formatRelativeTime(colleague.lastActiveAt)}
                          </Text>
                        </div>
                        <Space size={4} style={{ marginTop: 2 }}>
                          <Tag color={queryConfig.color} style={{ margin: 0, fontSize: 10, lineHeight: '16px' }}>
                            {queryConfig.label}
                          </Tag>
                          <Text type="secondary" style={{ fontSize: 10 }}>
                            {colleague.queryCount} queries
                          </Text>
                        </Space>
                      </div>
                    </div>
                  );
                })}
              </Space>
            </div>
          )}

          {/* Trending Queries */}
          {showTrending && trending.length > 0 && (
            <div>
              <Text
                type="secondary"
                style={{ fontSize: 11, display: 'block', marginBottom: 8, textTransform: 'uppercase' }}
              >
                <FireOutlined style={{ marginRight: 4, color: '#ff4d4f' }} />
                Trending This Week
              </Text>
              <Space wrap size={[8, 8]}>
                {trending.map((query) => {
                  const config = getQueryTypeConfig(query.queryType);
                  return (
                    <Tooltip
                      key={query.queryType}
                      title={`${query.count} queries ${query.trendPercent ? `(${query.trend === 'up' ? '+' : ''}${query.trendPercent}%)` : ''}`}
                    >
                      <Tag
                        color={config.color}
                        style={{ cursor: 'default' }}
                        icon={query.trend === 'up' ? <RiseOutlined /> : undefined}
                      >
                        {config.label}
                      </Tag>
                    </Tooltip>
                  );
                })}
              </Space>
            </div>
          )}
        </>
      )}
    </Card>
  );
}

export default ColleaguesViewing;
