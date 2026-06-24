/**
 * RelatedInsights Component
 * Show insights related to the current conversation topic or workflow
 * Uses unified investigation flow with progress tracking
 */

import { useState, useEffect, useCallback } from 'react';
import { Card, List, Tag, Typography, Empty, Space, Button, Tooltip, Spin } from 'antd';
import {
  BulbOutlined,
  ExclamationCircleOutlined,
  WarningOutlined,
  InfoCircleOutlined,
  CheckCircleOutlined,
  SearchOutlined,
  LinkOutlined,
  SyncOutlined,
  LoadingOutlined,
} from '@ant-design/icons';
import { useApp } from '@/contexts/AppContext';
import { insightsApi, type ActiveInsight, type SeverityLevel } from '@/lib/api';
import { useInvestigation } from '@/hooks/useInvestigation';
import InvestigationProgress from '@/components/InvestigationProgress';

const { Text } = Typography;

interface RelatedInsightsProps {
  // Current workflow ID to find related insights
  workflowId?: string;
  // Keywords from conversation to find related insights
  conversationKeywords?: string[];
  // Callback when user wants to investigate an insight
  onInvestigate?: (insight: ActiveInsight) => void;
  // Max items to show
  maxItems?: number;
  // Title for the card
  title?: string;
  // Show compact view
  compact?: boolean;
  // If provided, investigation will be added to existing chat session
  existingSessionId?: string;
}

const severityConfig: Record<SeverityLevel, {
  color: string;
  icon: React.ReactNode;
}> = {
  critical: {
    color: '#ff4d4f',
    icon: <ExclamationCircleOutlined />,
  },
  high: {
    color: '#fa8c16',
    icon: <WarningOutlined />,
  },
  medium: {
    color: '#faad14',
    icon: <InfoCircleOutlined />,
  },
  low: {
    color: '#52c41a',
    icon: <CheckCircleOutlined />,
  },
};

export function RelatedInsights({
  workflowId,
  conversationKeywords = [],
  onInvestigate,
  maxItems = 3,
  title = 'Related Insights',
  compact = false,
  existingSessionId,
}: RelatedInsightsProps) {
  const { isDark } = useApp();
  const [insights, setInsights] = useState<ActiveInsight[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [investigatingInsight, setInvestigatingInsight] = useState<ActiveInsight | null>(null);

  // Unified investigation hook with progress tracking
  const { investigate, isInvestigating, progress, cancel } = useInvestigation();

  // Fetch related insights
  const fetchRelatedInsights = useCallback(async () => {
    if (!workflowId && conversationKeywords.length === 0) {
      setInsights([]);
      return;
    }

    try {
      setLoading(true);
      setError(null);

      let fetchedInsights: ActiveInsight[] = [];

      // Fetch by workflow if provided
      if (workflowId) {
        const response = await insightsApi.getByWorkflow(workflowId, maxItems * 2);
        if (response.data?.success && Array.isArray(response.data.data)) {
          fetchedInsights = response.data.data;
        }
      } else {
        // Fetch active insights and filter by keywords
        const response = await insightsApi.getActive(20);
        if (response.data?.success && Array.isArray(response.data.data)) {
          fetchedInsights = response.data.data;
        }
      }

      // Filter by conversation keywords if provided
      if (conversationKeywords.length > 0 && fetchedInsights.length > 0) {
        const lowerKeywords = conversationKeywords.map((k) => k.toLowerCase());
        fetchedInsights = fetchedInsights.filter((insight) => {
          const searchText = `${insight.title} ${insight.description} ${insight.workflowName || ''}`.toLowerCase();
          return lowerKeywords.some((keyword) => searchText.includes(keyword));
        });
      }

      // Limit to maxItems
      setInsights(fetchedInsights.slice(0, maxItems));
    } catch {
      // 403 or unavailable — silently show empty
    } finally {
      setLoading(false);
    }
  }, [workflowId, conversationKeywords, maxItems]);

  // Fetch when dependencies change
  useEffect(() => {
    fetchRelatedInsights();
  }, [fetchRelatedInsights]);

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
      navigateOnComplete: true,
      onComplete: () => {
        setInvestigatingInsight(null);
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

  // Don't render if no workflow or keywords
  if (!workflowId && conversationKeywords.length === 0) {
    return null;
  }

  if (compact) {
    return (
      <>
        <div style={{ marginBottom: 12 }}>
          {loading ? (
            <div style={{ textAlign: 'center', padding: 8 }}>
              <Spin size="small" />
            </div>
          ) : insights.length > 0 ? (
            <div>
              <Space size={4} style={{ marginBottom: 8 }}>
                <LinkOutlined style={{ color: '#1890ff', fontSize: 12 }} />
                <Text type="secondary" style={{ fontSize: 12 }}>
                  Related to this topic:
                </Text>
              </Space>
              <Space wrap size={[4, 4]}>
                {insights.map((insight) => {
                  const config = severityConfig[insight.severity];
                  const isThisInvestigating = isInvestigating && investigatingInsight?.id === insight.id;
                  return (
                    <Tooltip key={insight.id} title={insight.description}>
                      <Tag
                        color={config.color}
                        style={{
                          cursor: isInvestigating ? 'not-allowed' : 'pointer',
                          margin: 0,
                          opacity: isInvestigating && !isThisInvestigating ? 0.5 : 1,
                        }}
                        onClick={() => !isInvestigating && handleInvestigate(insight)}
                      >
                        {isThisInvestigating ? <LoadingOutlined spin /> : config.icon}
                        <span style={{ marginLeft: 4 }}>{insight.title}</span>
                      </Tag>
                    </Tooltip>
                  );
                })}
              </Space>
            </div>
          ) : null}
        </div>

        {/* Investigation Progress Modal */}
        <InvestigationProgress
          open={isInvestigating}
          progress={progress}
          onCancel={handleCancelInvestigation}
          insightTitle={investigatingInsight?.title}
        />
      </>
    );
  }

  return (
    <Card
      size="small"
      title={
        <Space>
          <BulbOutlined style={{ color: '#faad14' }} />
          <span>{title}</span>
        </Space>
      }
      extra={
        <Tooltip title="Refresh">
          <Button
            type="text"
            size="small"
            icon={<SyncOutlined spin={loading} />}
            onClick={fetchRelatedInsights}
            disabled={loading}
          />
        </Tooltip>
      }
      style={{ marginBottom: 16 }}
      styles={{
        body: {
          padding: insights.length === 0 ? 16 : 0,
        }
      }}
    >
      {loading ? (
        <div style={{ display: 'flex', justifyContent: 'center', padding: 16 }}>
          <Spin size="small" />
        </div>
      ) : error ? (
        <Empty
          image={Empty.PRESENTED_IMAGE_SIMPLE}
          description={<Text type="secondary" style={{ fontSize: 12 }}>{error}</Text>}
          style={{ margin: 0 }}
        >
          <Button size="small" onClick={fetchRelatedInsights}>Retry</Button>
        </Empty>
      ) : insights.length === 0 ? (
        <Empty
          image={Empty.PRESENTED_IMAGE_SIMPLE}
          description={
            <Text type="secondary" style={{ fontSize: 12 }}>
              No related insights found
            </Text>
          }
          style={{ margin: 0 }}
        />
      ) : (
        <List
          size="small"
          dataSource={insights}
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
                <List.Item.Meta
                  avatar={
                    <div
                      style={{
                        width: 28,
                        height: 28,
                        borderRadius: 6,
                        backgroundColor: `${config.color}15`,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        color: config.color,
                        fontSize: 12,
                      }}
                    >
                      {config.icon}
                    </div>
                  }
                  title={
                    <Text ellipsis style={{ fontSize: 12 }}>
                      {insight.title}
                    </Text>
                  }
                  description={
                    <Text type="secondary" ellipsis style={{ fontSize: 11 }}>
                      {insight.workflowName || insight.source?.name || 'AI Monitor'}
                    </Text>
                  }
                />
                <Tooltip title="Investigate this insight">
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
                  />
                </Tooltip>
              </List.Item>
            );
          }}
        />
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

export default RelatedInsights;
