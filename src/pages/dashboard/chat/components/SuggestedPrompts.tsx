/**
 * SuggestedPrompts Component
 * Shows suggested prompts from SQL query cache for the selected workflow
 */

import { useState, useEffect } from 'react';
import { Typography, Space, Spin, Empty } from 'antd';
import {
  HistoryOutlined,
  ThunderboltOutlined,
  QuestionCircleOutlined,
  FireOutlined,
} from '@ant-design/icons';
import { useApp } from '@/contexts/AppContext';
import { queryCacheApi, type QueryCache } from '@/lib/api';

const { Text } = Typography;

interface SuggestedPromptsProps {
  workflowId?: string;
  onSelect: (prompt: string) => void;
  compact?: boolean;
  maxItems?: number;
}

// Get icon based on hit count (popularity)
function getPopularityIcon(hitCount: number) {
  if (hitCount >= 10) return <FireOutlined style={{ color: '#ff4d4f' }} />;
  if (hitCount >= 5) return <ThunderboltOutlined style={{ color: '#faad14' }} />;
  return <HistoryOutlined style={{ color: '#1890ff' }} />;
}

// Get color based on hit count
function getPopularityColor(hitCount: number) {
  if (hitCount >= 10) return '#ff4d4f';
  if (hitCount >= 5) return '#faad14';
  return '#1890ff';
}

export function SuggestedPrompts({
  workflowId,
  onSelect,
  compact = false,
  maxItems = 6,
}: SuggestedPromptsProps) {
  const { isDark, t } = useApp();
  const [loading, setLoading] = useState(false);
  const [cachedQueries, setCachedQueries] = useState<QueryCache[]>([]);

  // Fetch cached queries when workflowId changes
  useEffect(() => {
    const fetchCachedQueries = async () => {
      setLoading(true);
      try {
        // Fetch cached queries, optionally filtered by workflow
        const params: { workflowId?: string; limit: number } = { limit: maxItems * 2 };
        if (workflowId) {
          params.workflowId = workflowId;
        }

        const response = await queryCacheApi.getAll(params);

        if (response.data?.data) {
          // Filter active queries and sort by hit count (most popular first)
          const activeQueries = response.data.data
            .filter((q) => q.isActive)
            .sort((a, b) => b.hitCount - a.hitCount)
            .slice(0, maxItems);

          setCachedQueries(activeQueries);
        }
      } catch {
        // 403 or unavailable
        setCachedQueries([]);
      } finally {
        setLoading(false);
      }
    };

    fetchCachedQueries();
  }, [workflowId, maxItems]);

  if (loading) {
    return (
      <div style={{ textAlign: 'center', padding: 24 }}>
        <Spin size="small" />
      </div>
    );
  }

  if (cachedQueries.length === 0) {
    // Show empty state with hint
    return (
      <div
        style={{
          padding: 24,
          borderRadius: 16,
          backgroundColor: isDark ? '#1f1f1f' : '#ffffff',
          border: `1px solid ${isDark ? '#303030' : '#f0f0f0'}`,
          textAlign: 'center',
        }}
      >
        <QuestionCircleOutlined style={{ fontSize: 32, color: '#bfbfbf', marginBottom: 12 }} />
        <Text type="secondary" style={{ display: 'block' }}>
          {t?.aiDashboard?.noSuggestionsYet || 'No suggestions yet. Start asking questions!'}
        </Text>
      </div>
    );
  }

  if (compact) {
    return (
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
        {cachedQueries.map((query) => (
          <div
            key={query.id}
            onClick={() => onSelect(query.taskQuery)}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              cursor: 'pointer',
              padding: '6px 12px',
              borderRadius: 16,
              border: `1px solid ${isDark ? '#404040' : '#d9d9d9'}`,
              backgroundColor: isDark ? '#262626' : '#fafafa',
              color: isDark ? '#e8e8e8' : '#1f1f1f',
              transition: 'all 0.2s ease',
              fontSize: 12,
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.borderColor = getPopularityColor(query.hitCount);
              e.currentTarget.style.transform = 'translateY(-1px)';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.borderColor = isDark ? '#404040' : '#d9d9d9';
              e.currentTarget.style.transform = 'translateY(0)';
            }}
          >
            {getPopularityIcon(query.hitCount)}
            <span style={{ maxWidth: 200, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {query.taskQuery}
            </span>
          </div>
        ))}
      </div>
    );
  }

  return (
    <div
      style={{
        padding: 24,
        borderRadius: 16,
        backgroundColor: isDark ? '#1f1f1f' : '#ffffff',
        border: `1px solid ${isDark ? '#303030' : '#f0f0f0'}`,
        boxShadow: isDark
          ? '0 4px 20px rgba(0,0,0,0.3)'
          : '0 4px 20px rgba(0,0,0,0.06)',
        maxWidth: 500,
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 16 }}>
        <span style={{ fontSize: 20 }}>💡</span>
        <Text strong style={{ fontSize: 15 }}>
          {t?.aiDashboard?.tryAsking || 'Try asking:'}
        </Text>
        <Text type="secondary" style={{ fontSize: 12, marginLeft: 'auto' }}>
          {t?.aiDashboard?.basedOnHistory || 'Based on popular queries'}
        </Text>
      </div>

      <Space direction="vertical" size={10} style={{ width: '100%' }}>
        {cachedQueries.map((query) => (
          <div
            key={query.id}
            onClick={() => onSelect(query.taskQuery)}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 12,
              padding: '12px 16px',
              borderRadius: 12,
              backgroundColor: isDark ? '#262626' : '#fafafa',
              border: `1px solid ${isDark ? '#303030' : '#f0f0f0'}`,
              cursor: 'pointer',
              transition: 'all 0.2s ease',
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.backgroundColor = isDark ? '#303030' : '#f0f0f0';
              e.currentTarget.style.borderColor = getPopularityColor(query.hitCount);
              e.currentTarget.style.transform = 'translateX(4px)';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.backgroundColor = isDark ? '#262626' : '#fafafa';
              e.currentTarget.style.borderColor = isDark ? '#303030' : '#f0f0f0';
              e.currentTarget.style.transform = 'translateX(0)';
            }}
          >
            <span
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                width: 32,
                height: 32,
                borderRadius: 8,
                backgroundColor: `${getPopularityColor(query.hitCount)}15`,
                color: getPopularityColor(query.hitCount),
                fontSize: 16,
              }}
            >
              {getPopularityIcon(query.hitCount)}
            </span>
            <div style={{ flex: 1, minWidth: 0 }}>
              <Text
                style={{
                  fontSize: 14,
                  display: 'block',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                }}
              >
                {query.taskQuery}
              </Text>
              {query.hitCount > 0 && (
                <Text type="secondary" style={{ fontSize: 11 }}>
                  {t?.aiDashboard?.askedTimes?.replace('{count}', String(query.hitCount)) ||
                   `Asked ${query.hitCount} time${query.hitCount > 1 ? 's' : ''}`}
                </Text>
              )}
            </div>
            <Text type="secondary" style={{ fontSize: 18 }}>→</Text>
          </div>
        ))}
      </Space>
    </div>
  );
}

export default SuggestedPrompts;
