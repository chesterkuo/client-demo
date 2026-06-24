/**
 * ActiveInsightsCard Component
 * Display active insights/anomalies from AI monitoring
 * Can fetch from API or receive insights as props
 * Uses unified investigation flow with progress tracking
 */

import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { Card, List, Tag, Typography, Empty, Badge, Space, Button, Spin } from 'antd';
import {
  AlertOutlined,
  ExclamationCircleOutlined,
  WarningOutlined,
  InfoCircleOutlined,
  CheckCircleOutlined,
  ReloadOutlined,
  SearchOutlined,
  LoadingOutlined,
} from '@ant-design/icons';
import { useApp } from '@/contexts/AppContext';
import { insightsApi, type ActiveInsight, type SeverityLevel } from '@/lib/api';
import { useInvestigation } from '@/hooks/useInvestigation';
import InvestigationProgress from '@/components/InvestigationProgress';

const { Text } = Typography;

interface ActiveInsightsCardProps {
  // If insights are provided, use them; otherwise fetch from API
  insights?: ActiveInsight[];
  loading?: boolean;
  onInvestigate?: (insight: ActiveInsight) => void;
  maxItems?: number;
  title?: string;
  // If true, will fetch insights from API
  fetchFromApi?: boolean;
  // Refresh interval in ms (default: 5 minutes)
  refreshInterval?: number;
  // Current conversation topic for filtering related insights
  conversationTopic?: string;
  // Workflow ID to filter insights
  workflowId?: string;
  // If provided, investigation will be added to existing chat session
  existingSessionId?: string;
  // Callback when investigation completes for existing session (to refresh messages)
  onInvestigationComplete?: (sessionId: string) => void;
}

const severityConfig: Record<SeverityLevel, {
  color: string;
  icon: React.ReactNode;
  tagColor: string;
}> = {
  critical: {
    color: '#ff4d4f',
    icon: <ExclamationCircleOutlined />,
    tagColor: 'error',
  },
  high: {
    color: '#fa8c16',
    icon: <WarningOutlined />,
    tagColor: 'warning',
  },
  medium: {
    color: '#faad14',
    icon: <InfoCircleOutlined />,
    tagColor: 'gold',
  },
  low: {
    color: '#52c41a',
    icon: <CheckCircleOutlined />,
    tagColor: 'success',
  },
};

export function ActiveInsightsCard({
  insights: propInsights,
  loading: propLoading = false,
  onInvestigate,
  maxItems = 5,
  title = 'Active Insights',
  fetchFromApi = false,
  refreshInterval = 5 * 60 * 1000,
  workflowId,
  existingSessionId,
  onInvestigationComplete,
}: ActiveInsightsCardProps) {
  const { isDark } = useApp();
  const navigate = useNavigate();
  const [apiInsights, setApiInsights] = useState<ActiveInsight[]>([]);
  const [apiLoading, setApiLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [investigatingInsight, setInvestigatingInsight] = useState<ActiveInsight | null>(null);

  // Unified investigation hook with progress tracking
  const { investigate, isInvestigating, progress, cancel } = useInvestigation();

  // Use prop insights if provided, otherwise use API insights
  const insights = propInsights || apiInsights;
  const loading = propLoading || apiLoading;

  // Fetch insights from API
  // If workflowId is set, try workflow-specific first; fall back to all active insights
  const fetchInsights = useCallback(async () => {
    if (!fetchFromApi) return;

    try {
      setApiLoading(true);
      setError(null);

      let data: ActiveInsight[] = [];

      if (workflowId) {
        const response = await insightsApi.getByWorkflow(workflowId, maxItems + 5);
        if (response.data?.success && Array.isArray(response.data.data)) {
          data = response.data.data;
        }
      }

      // Fall back to all active insights if workflow-specific returned empty
      if (data.length === 0) {
        const response = await insightsApi.getActive(maxItems + 5);
        if (response.data?.success && Array.isArray(response.data.data)) {
          data = response.data.data;
        }
      }

      setApiInsights(data);
    } catch {
      // 403 or unavailable — silently show empty
    } finally {
      setApiLoading(false);
    }
  }, [fetchFromApi, workflowId, maxItems]);

  // Initial fetch and refresh interval
  useEffect(() => {
    if (fetchFromApi) {
      fetchInsights();

      const interval = setInterval(fetchInsights, refreshInterval);
      return () => clearInterval(interval);
    }
  }, [fetchFromApi, fetchInsights, refreshInterval]);

  // Handle investigate - use unified investigation flow with progress tracking
  const handleInvestigate = async (insight: ActiveInsight) => {
    if (onInvestigate) {
      onInvestigate(insight);
      return;
    }

    // Use unified investigation with progress tracking
    setInvestigatingInsight(insight);
    await investigate(insight, {
      existingSessionId,
      // If we have an existing session, don't navigate (we're already there)
      // Instead, call the completion callback to refresh the messages
      navigateOnComplete: !existingSessionId,
      onComplete: (result) => {
        setInvestigatingInsight(null);
        // If we're adding to an existing session, call the completion callback
        // so the chat page can refresh its messages
        if (existingSessionId && onInvestigationComplete) {
          onInvestigationComplete(result.sessionId);
        }
      },
      onError: () => {
        setInvestigatingInsight(null);
      },
    });
  };

  // Handle investigation cancel
  const handleCancelInvestigation = () => {
    cancel();
    setInvestigatingInsight(null);
  };

  // Count by severity
  const criticalCount = insights.filter((i) => i.severity === 'critical').length;
  const highCount = insights.filter((i) => i.severity === 'high').length;

  // Limit displayed insights
  const displayedInsights = insights.slice(0, maxItems);

  return (
    <Card
      size="small"
      title={
        <Space>
          <AlertOutlined style={{ color: criticalCount > 0 ? '#ff4d4f' : '#faad14' }} />
          <span>{title}</span>
          {criticalCount > 0 && (
            <Badge count={criticalCount} style={{ backgroundColor: '#ff4d4f' }} />
          )}
          {highCount > 0 && (
            <Badge count={highCount} style={{ backgroundColor: '#fa8c16' }} />
          )}
        </Space>
      }
      extra={
        fetchFromApi && (
          <Button
            type="text"
            size="small"
            icon={<ReloadOutlined spin={apiLoading} />}
            onClick={fetchInsights}
            disabled={apiLoading}
          />
        )
      }
      style={{
        marginBottom: 16,
      }}
      styles={{
        body: {
          padding: insights.length === 0 ? 16 : 0,
        }
      }}
    >
      {loading ? (
        <div style={{ display: 'flex', justifyContent: 'center', padding: 24 }}>
          <Spin size="small" />
        </div>
      ) : error ? (
        <Empty
          image={Empty.PRESENTED_IMAGE_SIMPLE}
          description={
            <Text type="secondary" style={{ fontSize: 12 }}>
              {error}
            </Text>
          }
          style={{ margin: 0 }}
        >
          <Button size="small" onClick={fetchInsights}>
            Retry
          </Button>
        </Empty>
      ) : insights.length === 0 ? (
        <Empty
          image={Empty.PRESENTED_IMAGE_SIMPLE}
          description={
            <Text type="secondary" style={{ fontSize: 12 }}>
              No active insights
            </Text>
          }
          style={{ margin: 0 }}
        />
      ) : (
        <List
          size="small"
          dataSource={displayedInsights}
          renderItem={(insight) => {
            const config = severityConfig[insight.severity];
            return (
              <List.Item
                style={{
                  padding: '8px 12px',
                  borderLeft: `3px solid ${config.color}`,
                  cursor: 'pointer',
                }}
                onClick={() => handleInvestigate(insight)}
              >
                <div className="insight-item-row">
                  {/* Avatar */}
                  <div
                    style={{
                      width: 32,
                      height: 32,
                      minWidth: 32,
                      borderRadius: 8,
                      backgroundColor: `${config.color}15`,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      color: config.color,
                      flexShrink: 0,
                    }}
                  >
                    {config.icon}
                  </div>
                  {/* Content - use CSS classes with !important for overflow */}
                  <div className="insight-item-content">
                    <div className="insight-item-title-row" style={{ marginBottom: 2 }}>
                      <span
                        className="insight-item-title"
                        style={{
                          fontSize: 13,
                          fontWeight: 500,
                          color: isDark ? 'rgba(255, 255, 255, 0.85)' : 'rgba(0, 0, 0, 0.85)',
                        }}
                        title={insight.title}
                      >
                        {insight.title}
                      </span>
                      <Tag color={config.tagColor} style={{ fontSize: 10, margin: 0, flexShrink: 0 }}>
                        {insight.severity.toUpperCase()}
                      </Tag>
                    </div>
                    <span
                      className="insight-item-description"
                      style={{
                        fontSize: 11,
                        color: isDark ? 'rgba(255, 255, 255, 0.45)' : 'rgba(0, 0, 0, 0.45)',
                      }}
                      title={insight.description}
                    >
                      {insight.description}
                    </span>
                  </div>
                  {/* Action Button */}
                  <Button
                    type="text"
                    size="small"
                    icon={isInvestigating && investigatingInsight?.id === insight.id ?
                      <LoadingOutlined spin /> : <SearchOutlined />}
                    onClick={(e) => {
                      e.stopPropagation();
                      handleInvestigate(insight);
                    }}
                    disabled={isInvestigating}
                    style={{ flexShrink: 0 }}
                  />
                </div>
              </List.Item>
            );
          }}
        />
      )}
      {insights.length > maxItems && (
        <div
          style={{
            padding: '8px 12px',
            textAlign: 'center',
            borderTop: `1px solid ${isDark ? '#303030' : '#f0f0f0'}`,
          }}
        >
          <Button
            type="link"
            size="small"
            onClick={() => navigate('/dashboard/insights')}
          >
            View all {insights.length} insights
          </Button>
        </div>
      )}

      {/* Investigation Progress Modal */}
      <InvestigationProgress
        open={isInvestigating}
        progress={progress}
        onCancel={handleCancelInvestigation}
        insightTitle={investigatingInsight?.title}
      />
    </Card>
  );
}

// Legacy Insight type for backwards compatibility
export type InsightSeverity = SeverityLevel;
export interface Insight extends ActiveInsight {}

export default ActiveInsightsCard;
