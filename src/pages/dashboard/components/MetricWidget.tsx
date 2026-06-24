/**
 * MetricWidget Component
 * Individual metric display with value, change, and trend
 */

import { Card, Statistic, Tooltip, Badge, Space, Typography } from 'antd';
import {
  ArrowUpOutlined,
  ArrowDownOutlined,
  MinusOutlined,
  WarningOutlined,
  ExclamationCircleOutlined,
} from '@ant-design/icons';
import { useApp } from '@/contexts/AppContext';

const { Text } = Typography;

export interface MetricData {
  name: string;
  label: string;
  value: number;
  previousValue?: number;
  change?: number;
  changePercent?: number;
  unit?: string;
  format?: 'number' | 'currency' | 'percent';
  hasAnomaly?: boolean;
  anomalySeverity?: 'low' | 'medium' | 'high' | 'critical';
  trend?: 'up' | 'down' | 'stable';
}

interface MetricWidgetProps {
  metric: MetricData;
  onClick?: () => void;
  compact?: boolean;
}

export function MetricWidget({ metric, onClick, compact = false }: MetricWidgetProps) {
  const { isDark } = useApp();

  const formatValue = (value: number, format?: string, unit?: string): string => {
    switch (format) {
      case 'currency':
        return `$${value.toLocaleString()}`;
      case 'percent':
        return `${value.toFixed(1)}%`;
      default:
        return value.toLocaleString() + (unit ? ` ${unit}` : '');
    }
  };

  const getTrendIcon = () => {
    const change = metric.changePercent ?? metric.change ?? 0;
    if (change > 0) {
      return <ArrowUpOutlined style={{ color: '#52c41a' }} />;
    } else if (change < 0) {
      return <ArrowDownOutlined style={{ color: '#ff4d4f' }} />;
    }
    return <MinusOutlined style={{ color: '#999' }} />;
  };

  const getTrendColor = () => {
    const change = metric.changePercent ?? metric.change ?? 0;
    // For metrics like churn and cost, down is good
    const invertedMetrics = ['churn', 'cost'];
    const isInverted = invertedMetrics.some((m) =>
      metric.name.toLowerCase().includes(m)
    );

    if (change > 0) {
      return isInverted ? '#ff4d4f' : '#52c41a';
    } else if (change < 0) {
      return isInverted ? '#52c41a' : '#ff4d4f';
    }
    return '#999';
  };

  const getAnomalyBadge = () => {
    if (!metric.hasAnomaly) return null;

    const colorMap = {
      low: '#faad14',
      medium: '#fa8c16',
      high: '#ff4d4f',
      critical: '#cf1322',
    };

    return (
      <Tooltip title={`${metric.anomalySeverity || 'medium'} severity anomaly detected`}>
        <ExclamationCircleOutlined
          style={{
            color: colorMap[metric.anomalySeverity || 'medium'],
            marginLeft: 8,
          }}
        />
      </Tooltip>
    );
  };

  const changePercent = metric.changePercent ?? 0;
  const changeText = changePercent > 0 ? `+${changePercent.toFixed(1)}%` : `${changePercent.toFixed(1)}%`;

  if (compact) {
    return (
      <div
        onClick={onClick}
        style={{
          padding: '8px 12px',
          borderRadius: 8,
          background: isDark ? '#1f1f1f' : '#fafafa',
          cursor: onClick ? 'pointer' : 'default',
          transition: 'all 0.2s',
        }}
        className={onClick ? 'metric-widget-hover' : ''}
      >
        <Space size={4} align="center">
          <Text type="secondary" style={{ fontSize: 12 }}>
            {metric.label}
          </Text>
          {getAnomalyBadge()}
        </Space>
        <div style={{ display: 'flex', alignItems: 'baseline', gap: 8 }}>
          <Text strong style={{ fontSize: 18 }}>
            {formatValue(metric.value, metric.format, metric.unit)}
          </Text>
          <Text style={{ fontSize: 12, color: getTrendColor() }}>
            {getTrendIcon()} {changeText}
          </Text>
        </div>
      </div>
    );
  }

  return (
    <Card
      size="small"
      onClick={onClick}
      hoverable={!!onClick}
      style={{
        borderRadius: 8,
        cursor: onClick ? 'pointer' : 'default',
      }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <Space size={4}>
          <Text type="secondary" style={{ fontSize: 13 }}>
            {metric.label}
          </Text>
          {getAnomalyBadge()}
        </Space>
        {metric.hasAnomaly && (
          <Badge
            status="warning"
            text={
              <Text style={{ fontSize: 11, color: '#faad14' }}>
                Anomaly
              </Text>
            }
          />
        )}
      </div>
      <Statistic
        value={metric.value}
        precision={metric.format === 'percent' ? 1 : 0}
        valueStyle={{ fontSize: 24, fontWeight: 600 }}
        prefix={metric.format === 'currency' ? '$' : undefined}
        suffix={metric.format === 'percent' ? '%' : metric.unit}
      />
      <div style={{ marginTop: 8, display: 'flex', alignItems: 'center', gap: 4 }}>
        {getTrendIcon()}
        <Text style={{ color: getTrendColor(), fontSize: 13 }}>
          {changeText}
        </Text>
        <Text type="secondary" style={{ fontSize: 12, marginLeft: 4 }}>
          vs previous period
        </Text>
      </div>
    </Card>
  );
}

export default MetricWidget;
