/**
 * InsightsPanel Component
 * Right panel container with insights, charts, quick actions, and suggestions
 */

import { Card, Button, Space, Tooltip, Divider } from 'antd';
import {
  BulbOutlined,
  MenuFoldOutlined,
  MenuUnfoldOutlined,
} from '@ant-design/icons';
import { useApp } from '@/contexts/AppContext';
import { QuickActionsBar } from './QuickActionsBar';
import { SuggestedFollowUps } from './SuggestedFollowUps';
import { ActiveInsightsCard } from './ActiveInsightsCard';
import { RelatedInsights } from './RelatedInsights';
import { RelatedChartsWidget, type ChartData } from './RelatedChartsWidget';
import { ColleaguesViewing } from './ColleaguesViewing';
import { CustomWatchList } from './CustomWatchList';
import type { ActiveInsight } from '@/lib/api';

interface InsightsPanelProps {
  // If provided, use these insights; otherwise fetch from API
  insights?: ActiveInsight[];
  charts: ChartData[];
  suggestions: string[];
  collapsed?: boolean;
  width?: number;
  loading?: boolean;
  onQuickAction: (query: string) => void;
  onSelectSuggestion: (suggestion: string) => void;
  onInvestigateInsight?: (insight: ActiveInsight) => void;
  onExpandChart?: (chart: ChartData) => void;
  onToggleCollapse?: () => void;
  disabled?: boolean;
  // Current workflow ID for related insights
  workflowId?: string;
  // Keywords from conversation for related insights
  conversationKeywords?: string[];
}

export function InsightsPanel({
  insights,
  charts,
  suggestions,
  collapsed = false,
  width = 320,
  loading = false,
  onQuickAction,
  onSelectSuggestion,
  onInvestigateInsight,
  onExpandChart,
  onToggleCollapse,
  disabled = false,
  workflowId,
  conversationKeywords = [],
}: InsightsPanelProps) {
  const { isDark } = useApp();

  // Collapsed state - show only toggle button
  if (collapsed) {
    return (
      <div
        style={{
          width: 48,
          display: 'flex',
          flexDirection: 'column',
          borderLeft: `1px solid ${isDark ? '#303030' : '#f0f0f0'}`,
          backgroundColor: isDark ? '#1f1f1f' : '#fff',
        }}
      >
        <div style={{ padding: 8 }}>
          {onToggleCollapse && (
            <Tooltip title="Expand Insights" placement="left">
              <Button
                type="text"
                icon={<MenuUnfoldOutlined />}
                onClick={onToggleCollapse}
              />
            </Tooltip>
          )}
        </div>
        <div style={{ padding: 8 }}>
          <Tooltip title="Insights" placement="left">
            <Button
              type="text"
              icon={<BulbOutlined style={{ color: '#faad14' }} />}
            />
          </Tooltip>
        </div>
      </div>
    );
  }

  return (
    <Card
      style={{
        width,
        display: 'flex',
        flexDirection: 'column',
        height: '100%',
      }}
      styles={{
        body: {
          flex: 1,
          padding: 0,
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
        }
      }}
      title={
        <Space>
          <BulbOutlined style={{ color: '#faad14' }} />
          <span>Insights</span>
        </Space>
      }
      extra={
        onToggleCollapse && (
          <Tooltip title="Collapse">
            <Button
              type="text"
              size="small"
              icon={<MenuFoldOutlined />}
              onClick={onToggleCollapse}
            />
          </Tooltip>
        )
      }
    >
      <div
        style={{
          flex: 1,
          overflow: 'auto',
        }}
      >
        {/* Quick Actions */}
        <QuickActionsBar
          onQuickAction={onQuickAction}
          disabled={disabled}
        />

        {/* Suggested Follow-ups */}
        {suggestions.length > 0 && (
          <SuggestedFollowUps
            suggestions={suggestions}
            onSelectSuggestion={onSelectSuggestion}
            disabled={disabled}
          />
        )}

        {/* Insights Section */}
        <div style={{ padding: '12px 16px' }}>
          {/* Custom Watch List - compact view */}
          <CustomWatchList
            compact
            onExecuteQuery={onQuickAction}
            style={{ marginBottom: 16 }}
          />

          <Divider style={{ margin: '12px 0' }} />

          {/* Colleagues Activity - compact view */}
          <ColleaguesViewing
            workflowId={workflowId}
            compact
            maxItems={5}
            style={{ marginBottom: 16 }}
          />

          <Divider style={{ margin: '12px 0' }} />

          {/* Active Insights - fetch from API if not provided */}
          <ActiveInsightsCard
            insights={insights}
            loading={loading}
            onInvestigate={onInvestigateInsight}
            fetchFromApi={!insights}
            workflowId={workflowId}
            maxItems={4}
          />

          {/* Related Insights - show if we have workflow or keywords */}
          {(workflowId || conversationKeywords.length > 0) && (
            <RelatedInsights
              workflowId={workflowId}
              conversationKeywords={conversationKeywords}
              onInvestigate={onInvestigateInsight}
              maxItems={3}
              title="Related to Current Topic"
            />
          )}

          {/* Related Charts */}
          <RelatedChartsWidget
            charts={charts}
            loading={loading}
            onExpandChart={onExpandChart}
          />
        </div>
      </div>
    </Card>
  );
}

export default InsightsPanel;
