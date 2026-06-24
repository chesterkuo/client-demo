/**
 * Insight Item Component
 * Individual insight display with severity badge and actions
 * Uses unified investigation flow with progress tracking
 */

import { useState } from 'react';
import { Typography, Space, Button, Tooltip, message } from 'antd';
import {
  SearchOutlined,
  CloseOutlined,
  ClockCircleOutlined,
  RightOutlined,
} from '@ant-design/icons';
import { useApp } from '@/contexts/AppContext';
import { insightsApi, type ActiveInsight } from '@/lib/api';
import SeverityBadge from './SeverityBadge';
import { formatRelativeTime } from '@/lib/i18n/utils';
import { useInvestigation } from '@/hooks/useInvestigation';
import InvestigationProgress from '@/components/InvestigationProgress';

const { Text, Paragraph } = Typography;

interface InsightItemProps {
  insight: ActiveInsight;
  onDismiss?: (insightId: string) => void;
  showActions?: boolean;
  compact?: boolean;
}

export default function InsightItem({
  insight,
  onDismiss,
  showActions = true,
  compact = false,
}: InsightItemProps) {
  const { locale, isDark, t } = useApp();
  const [dismissing, setDismissing] = useState(false);

  // Unified investigation hook with progress tracking
  const { investigate, isInvestigating, progress, cancel } = useInvestigation();

  const handleInvestigate = async () => {
    await investigate(insight, {
      navigateOnComplete: true,
    });
  };

  const handleDismiss = async () => {
    setDismissing(true);
    try {
      await insightsApi.dismiss(insight.id);
      message.success(t.common?.insightDismissed || 'Insight dismissed');
      onDismiss?.(insight.id);
    } catch (error: any) {
      message.error(error.response?.data?.error?.message || t.common?.failedToDismissInsight || 'Failed to dismiss insight');
    } finally {
      setDismissing(false);
    }
  };

  const borderLeftColor = {
    critical: '#ff4d4f',
    high: '#fa8c16',
    medium: '#faad14',
    low: '#52c41a',
  }[insight.severity] || '#d9d9d9';

  return (
    <>
      <div
        style={{
          padding: compact ? '8px 12px' : '12px 16px',
          borderLeft: `3px solid ${borderLeftColor}`,
          backgroundColor: isDark ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.02)',
          borderRadius: '0 6px 6px 0',
          marginBottom: 8,
          transition: 'all 0.2s',
        }}
        className="insight-item-hover"
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12, overflow: 'hidden' }}>
          <div style={{ flex: 1, minWidth: 0, overflow: 'hidden' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4, minWidth: 0, overflow: 'hidden' }}>
              <SeverityBadge severity={insight.severity} size={compact ? 'small' : 'default'} />
              {insight.workflowName && (
                <Text type="secondary" style={{ fontSize: 12, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={insight.workflowName}>
                  {insight.workflowName}
                </Text>
              )}
            </div>

            <Text
              strong
              style={{
                display: 'block',
                fontSize: compact ? 13 : 14,
                marginBottom: 4,
                lineHeight: 1.4,
                maxWidth: '100%',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
              }}
              title={insight.title}
            >
              {insight.title}
            </Text>

            {!compact && (
              <Paragraph
                type="secondary"
                style={{
                  fontSize: 12,
                  marginBottom: 4,
                  lineHeight: 1.5,
                }}
                ellipsis={{ rows: 2 }}
              >
                {insight.description}
              </Paragraph>
            )}

            <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0, overflow: 'hidden' }}>
              <ClockCircleOutlined style={{ fontSize: 11, color: '#999', flexShrink: 0 }} />
              <Text type="secondary" style={{ fontSize: 11, flexShrink: 0 }}>
                {formatRelativeTime(insight.detectedAt, locale)}
              </Text>
              {insight.metric && (
                <>
                  <span style={{ color: '#d9d9d9', flexShrink: 0 }}>|</span>
                  <Text
                    type={insight.metric.trend === 'up' ? 'danger' : insight.metric.trend === 'down' ? 'success' : 'secondary'}
                    style={{ fontSize: 11, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}
                  >
                    {insight.metric.name}: {insight.metric.currentValue}
                    {insight.metric.deviation && (
                      <span> ({insight.metric.deviation > 0 ? '+' : ''}{insight.metric.deviation.toFixed(1)}%)</span>
                    )}
                  </Text>
                </>
              )}
            </div>
          </div>

          {showActions && (
            <Space size={4}>
              <Tooltip title="Investigate">
                <Button
                  type="primary"
                  size="small"
                  icon={<SearchOutlined />}
                  onClick={handleInvestigate}
                  loading={isInvestigating}
                  disabled={dismissing}
                />
              </Tooltip>
              <Tooltip title="Dismiss">
                <Button
                  size="small"
                  icon={<CloseOutlined />}
                  onClick={handleDismiss}
                  loading={dismissing}
                  disabled={isInvestigating}
                />
              </Tooltip>
            </Space>
          )}

          {!showActions && (
            <Button
              type="text"
              size="small"
              icon={<RightOutlined />}
              onClick={handleInvestigate}
              loading={isInvestigating}
            />
          )}
        </div>
      </div>

      {/* Investigation Progress Modal */}
      <InvestigationProgress
        open={isInvestigating}
        progress={progress}
        onCancel={cancel}
        insightTitle={insight.title}
      />
    </>
  );
}
