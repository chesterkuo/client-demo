/**
 * QuickActionsBar Component
 * Personalized query shortcuts with frequent and recommended actions
 */

import { useState, useEffect, useCallback } from 'react';
import { Button, Space, Tooltip, Divider, Spin, Empty, Typography } from 'antd';
import {
  BarChartOutlined,
  LineChartOutlined,
  TableOutlined,
  ThunderboltOutlined,
  StarOutlined,
  BulbOutlined,
  RightOutlined,
  ReloadOutlined,
} from '@ant-design/icons';
import { useApp } from '@/contexts/AppContext';
import { userIntelligenceApi } from '@/lib/api';
import { QuickActionButton, type QuickActionItem } from './QuickActionButton';

const { Text } = Typography;

interface QuickActionsBarProps {
  onQuickAction: (query: string) => void;
  disabled?: boolean;
  currentQuery?: string;
  workflowId?: string;
  showSections?: boolean;
}

// Default quick actions (fallback)
const defaultActions: QuickActionItem[] = [
  {
    id: 'summary',
    label: 'Summary',
    icon: <BarChartOutlined />,
    query: 'Show me a summary of the data',
    description: 'Get a quick overview',
    type: 'frequent',
  },
  {
    id: 'trends',
    label: 'Trends',
    icon: <LineChartOutlined />,
    query: 'What are the recent trends?',
    description: 'Analyze recent patterns',
    type: 'frequent',
  },
  {
    id: 'compare',
    label: 'Compare',
    icon: <TableOutlined />,
    query: 'Compare this month vs last month',
    description: 'Period comparison',
    type: 'frequent',
  },
  {
    id: 'anomalies',
    label: 'Anomalies',
    icon: <ThunderboltOutlined />,
    query: 'Are there any anomalies in the data?',
    description: 'Find unusual patterns',
    type: 'frequent',
  },
];

export function QuickActionsBar({
  onQuickAction,
  disabled = false,
  currentQuery,
  workflowId,
  showSections = true,
}: QuickActionsBarProps) {
  const { isDark, t } = useApp();

  const [loading, setLoading] = useState(false);
  const [frequentActions, setFrequentActions] = useState<QuickActionItem[]>([]);
  const [recommendedActions, setRecommendedActions] = useState<QuickActionItem[]>([]);
  const [sequentialActions, setSequentialActions] = useState<QuickActionItem[]>([]);
  const [error, setError] = useState<string | null>(null);

  // Fetch personalized quick actions
  const fetchQuickActions = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);

      const [quickActionsRes, topQueriesRes] = await Promise.all([
        userIntelligenceApi.getQuickActions(6),
        userIntelligenceApi.getTopQueries(4),
      ]);

      // Process quick actions (AI recommendations)
      if (quickActionsRes.data?.success && Array.isArray(quickActionsRes.data.data)) {
        const actions = quickActionsRes.data.data.map((qa: any) => ({
          id: qa.id || `rec-${Math.random()}`,
          label: qa.label || qa.title,
          query: qa.query || qa.suggestedQuery,
          description: qa.description || qa.reason,
          score: qa.score,
          type: 'recommended' as const,
          icon: <BulbOutlined />,
        }));
        setRecommendedActions(actions);
      }

      // Process top queries (frequent actions)
      if (topQueriesRes.data?.success && Array.isArray(topQueriesRes.data.data)) {
        const frequent = topQueriesRes.data.data.map((q: any) => ({
          id: q.queryType || `freq-${Math.random()}`,
          label: formatQueryTypeLabel(q.queryType),
          query: generateQueryFromType(q.queryType),
          description: `Used ${q.count} times`,
          type: 'frequent' as const,
          icon: <StarOutlined />,
        }));
        setFrequentActions(frequent);
      }
    } catch {
      // 403 or unavailable — fall back to defaults
      setFrequentActions(defaultActions);
    } finally {
      setLoading(false);
    }
  }, []);

  // Fetch sequential recommendations when current query changes
  const fetchSequentialActions = useCallback(async () => {
    if (!currentQuery) {
      setSequentialActions([]);
      return;
    }

    try {
      const res = await userIntelligenceApi.getSequentialRecommendations(currentQuery);
      if (res.data?.success && Array.isArray(res.data.data)) {
        const actions = res.data.data.map((rec: any) => ({
          id: rec.id || `seq-${Math.random()}`,
          label: rec.label || rec.title,
          query: rec.query || rec.suggestedQuery,
          description: rec.description || 'Suggested next query',
          score: rec.score,
          type: 'sequential' as const,
          icon: <RightOutlined />,
          isNew: true,
        }));
        setSequentialActions(actions);
      }
    } catch {
      // silently skip
    }
  }, [currentQuery]);

  // Initial load
  useEffect(() => {
    fetchQuickActions();
  }, [fetchQuickActions]);

  // Update sequential when current query changes
  useEffect(() => {
    const timer = setTimeout(() => {
      fetchSequentialActions();
    }, 500);
    return () => clearTimeout(timer);
  }, [fetchSequentialActions]);

  const handleRefresh = () => {
    fetchQuickActions();
  };

  // Simple view (no sections)
  if (!showSections) {
    const safeFrequentActions = Array.isArray(frequentActions) ? frequentActions : [];
    const safeRecommendedActions = Array.isArray(recommendedActions) ? recommendedActions : [];
    const allActions = [...safeFrequentActions, ...safeRecommendedActions].slice(0, 6);
    const actions = allActions.length > 0 ? allActions : defaultActions;

    return (
      <div
        style={{
          padding: '12px 16px',
          borderBottom: `1px solid ${isDark ? '#303030' : '#f0f0f0'}`,
        }}
      >
        <div
          style={{
            fontSize: 12,
            fontWeight: 500,
            color: isDark ? 'rgba(255,255,255,0.65)' : 'rgba(0,0,0,0.65)',
            marginBottom: 8,
          }}
        >
          <ThunderboltOutlined style={{ marginRight: 6 }} />
          {t.aiDashboard?.quickActions || 'Quick Actions'}
        </div>
        <Space wrap size={[8, 8]}>
          {actions.map((action) => (
            <QuickActionButton
              key={action.id}
              action={action}
              onClick={onQuickAction}
              disabled={disabled}
            />
          ))}
        </Space>
      </div>
    );
  }

  // Full view with sections
  return (
    <div
      style={{
        padding: '12px 16px',
        borderBottom: `1px solid ${isDark ? '#303030' : '#f0f0f0'}`,
      }}
    >
      {/* Header */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: 12,
        }}
      >
        <Text
          style={{
            fontSize: 12,
            fontWeight: 500,
            color: isDark ? 'rgba(255,255,255,0.65)' : 'rgba(0,0,0,0.65)',
          }}
        >
          <ThunderboltOutlined style={{ marginRight: 6 }} />
          {t.aiDashboard?.quickActions || 'Quick Actions'}
        </Text>
        <Button
          type="text"
          size="small"
          icon={<ReloadOutlined spin={loading} />}
          onClick={handleRefresh}
          disabled={loading}
          style={{ fontSize: 12 }}
        >
          {t.common?.refresh || 'Refresh'}
        </Button>
      </div>

      {loading ? (
        <div style={{ textAlign: 'center', padding: '16px 0' }}>
          <Spin size="small" />
        </div>
      ) : error && frequentActions.length === 0 && recommendedActions.length === 0 ? (
        <Empty
          image={Empty.PRESENTED_IMAGE_SIMPLE}
          description={error}
          style={{ margin: '8px 0' }}
        />
      ) : (
        <>
          {/* Sequential Recommendations (context-aware) */}
          {sequentialActions.length > 0 && (
            <div style={{ marginBottom: 12 }}>
              <Text
                style={{
                  fontSize: 11,
                  color: isDark ? 'rgba(255,255,255,0.45)' : 'rgba(0,0,0,0.45)',
                  display: 'block',
                  marginBottom: 6,
                }}
              >
                <RightOutlined style={{ marginRight: 4 }} />
                Suggested Next
              </Text>
              <Space wrap size={[8, 8]}>
                {sequentialActions.map((action) => (
                  <QuickActionButton
                    key={action.id}
                    action={action}
                    onClick={onQuickAction}
                    disabled={disabled}
                  />
                ))}
              </Space>
            </div>
          )}

          {/* Frequent Queries */}
          {frequentActions.length > 0 && (
            <div style={{ marginBottom: 12 }}>
              <Text
                style={{
                  fontSize: 11,
                  color: isDark ? 'rgba(255,255,255,0.45)' : 'rgba(0,0,0,0.45)',
                  display: 'block',
                  marginBottom: 6,
                }}
              >
                <StarOutlined style={{ marginRight: 4 }} />
                Frequently Used
              </Text>
              <Space wrap size={[8, 8]}>
                {frequentActions.map((action) => (
                  <QuickActionButton
                    key={action.id}
                    action={action}
                    onClick={onQuickAction}
                    disabled={disabled}
                  />
                ))}
              </Space>
            </div>
          )}

          {/* AI Recommendations */}
          {recommendedActions.length > 0 && (
            <div>
              <Text
                style={{
                  fontSize: 11,
                  color: isDark ? 'rgba(255,255,255,0.45)' : 'rgba(0,0,0,0.45)',
                  display: 'block',
                  marginBottom: 6,
                }}
              >
                <BulbOutlined style={{ marginRight: 4 }} />
                Recommended
              </Text>
              <Space wrap size={[8, 8]}>
                {recommendedActions.map((action) => (
                  <QuickActionButton
                    key={action.id}
                    action={action}
                    onClick={onQuickAction}
                    disabled={disabled}
                  />
                ))}
              </Space>
            </div>
          )}

          {/* Fallback to defaults if no personalized actions */}
          {frequentActions.length === 0 && recommendedActions.length === 0 && (
            <Space wrap size={[8, 8]}>
              {defaultActions.map((action) => (
                <QuickActionButton
                  key={action.id}
                  action={action}
                  onClick={onQuickAction}
                  disabled={disabled}
                />
              ))}
            </Space>
          )}
        </>
      )}
    </div>
  );
}

// Helper to format query type labels
function formatQueryTypeLabel(queryType: string): string {
  const labels: Record<string, string> = {
    revenue: 'Revenue',
    retention: 'Retention',
    conversion: 'Conversion',
    dau: 'DAU',
    mau: 'MAU',
    cost: 'Cost',
    ltv: 'LTV',
    churn: 'Churn',
    acquisition: 'Acquisition',
    engagement: 'Engagement',
    comparison: 'Compare',
    trend: 'Trends',
    anomaly: 'Anomalies',
    general: 'General',
  };
  return labels[queryType] || queryType.charAt(0).toUpperCase() + queryType.slice(1);
}

// Helper to generate query from type
function generateQueryFromType(queryType: string): string {
  const queries: Record<string, string> = {
    revenue: 'Show me the revenue overview',
    retention: 'What is the current retention rate?',
    conversion: 'Show me conversion metrics',
    dau: 'What are the daily active users?',
    mau: 'Show monthly active users trend',
    cost: 'What are the current costs?',
    ltv: 'Show customer lifetime value analysis',
    churn: 'What is the churn rate?',
    acquisition: 'Show user acquisition metrics',
    engagement: 'How is user engagement performing?',
    comparison: 'Compare this period vs last period',
    trend: 'Show me recent trends',
    anomaly: 'Are there any anomalies?',
    general: 'Give me an overview',
  };
  return queries[queryType] || `Show me ${queryType} analysis`;
}

export default QuickActionsBar;
