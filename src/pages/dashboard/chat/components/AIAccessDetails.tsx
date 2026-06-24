/**
 * AIAccessDetails Component
 * Displays AI access details during/after chat execution for transparency
 */

import { Card, Typography, Tag, Space, Collapse, Tooltip, Progress, Statistic, Row, Col, Divider } from 'antd';
import {
  RobotOutlined,
  SafetyOutlined,
  DatabaseOutlined,
  ClockCircleOutlined,
  CloudOutlined,
  ApiOutlined,
  EyeOutlined,
  InfoCircleOutlined,
  ThunderboltOutlined,
} from '@ant-design/icons';
import { useApp } from '@/contexts/AppContext';
import type { PrivacyMode } from '@/lib/api';

const { Text, Paragraph } = Typography;

export interface AIAccessInfo {
  privacyMode: PrivacyMode;
  aiProvider?: string;
  aiModel?: string;
  actionType?: string;
  dataAccessed?: string;
  recordCount?: number;
  requestSize?: number;
  responseSize?: number;
  latencyMs?: number;
  success?: boolean;
  timestamp?: string;
}

interface AIAccessDetailsProps {
  accessInfo: AIAccessInfo | null;
  showCompact?: boolean;
  showInline?: boolean;
  style?: React.CSSProperties;
}

// Privacy mode configurations
const getPrivacyModeConfig = (mode: PrivacyMode) => ({
  zero_data: {
    color: 'green',
    icon: <SafetyOutlined />,
    label: 'Zero Data',
    description: 'No raw data sent to AI. Only metadata and schema information used.',
    dataExposure: 0,
  },
  summary_only: {
    color: 'blue',
    icon: <EyeOutlined />,
    label: 'Summary Only',
    description: 'Only aggregated summaries sent to AI. No individual records.',
    dataExposure: 30,
  },
  full_ai: {
    color: 'orange',
    icon: <ThunderboltOutlined />,
    label: 'Full AI',
    description: 'Full data access enabled for detailed AI analysis.',
    dataExposure: 100,
  },
})[mode] || {
  color: 'default',
  icon: <SafetyOutlined />,
  label: mode,
  description: '',
  dataExposure: 50,
};

// Action type configurations
const getActionTypeConfig = (action: string) => ({
  sql_generation: {
    icon: <DatabaseOutlined />,
    label: 'SQL Generation',
    description: 'AI generated SQL query based on your question',
  },
  data_analysis: {
    icon: <RobotOutlined />,
    label: 'Data Analysis',
    description: 'AI analyzed the query results',
  },
  aggregation: {
    icon: <ApiOutlined />,
    label: 'Aggregation',
    description: 'AI aggregated and summarized data',
  },
  natural_language: {
    icon: <RobotOutlined />,
    label: 'Natural Language',
    description: 'AI processed natural language request',
  },
})[action] || {
  icon: <ApiOutlined />,
  label: action,
  description: '',
};

// Format bytes to human readable
const formatBytes = (bytes: number): string => {
  if (bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
};

// Format latency
const formatLatency = (ms: number): string => {
  if (ms < 1000) return `${ms}ms`;
  return `${(ms / 1000).toFixed(2)}s`;
};

export function AIAccessDetails({
  accessInfo,
  showCompact = false,
  showInline = false,
  style,
}: AIAccessDetailsProps) {
  const { isDark } = useApp();

  if (!accessInfo) return null;

  const privacyConfig = getPrivacyModeConfig(accessInfo.privacyMode);
  const actionConfig = accessInfo.actionType ? getActionTypeConfig(accessInfo.actionType) : null;

  // Inline compact view (for message bubble)
  if (showInline) {
    return (
      <div style={{ display: 'inline-flex', alignItems: 'center', gap: 8, ...style }}>
        <Tooltip title={privacyConfig.description}>
          <Tag color={privacyConfig.color} icon={privacyConfig.icon} style={{ margin: 0 }}>
            {privacyConfig.label}
          </Tag>
        </Tooltip>
        {accessInfo.aiProvider && (
          <Tooltip title={`Processed by: ${accessInfo.aiProvider} (${accessInfo.aiModel || 'unknown'})`}>
            <Tag icon={<CloudOutlined />} style={{ margin: 0 }}>
              {accessInfo.aiProvider}
            </Tag>
          </Tooltip>
        )}
        {accessInfo.latencyMs && (
          <Text type="secondary" style={{ fontSize: 11 }}>
            <ClockCircleOutlined style={{ marginRight: 4 }} />
            {formatLatency(accessInfo.latencyMs)}
          </Text>
        )}
      </div>
    );
  }

  // Compact view (for sidebar)
  if (showCompact) {
    return (
      <Card
        size="small"
        style={{
          backgroundColor: isDark ? '#1f1f1f' : '#fafafa',
          borderRadius: 8,
          ...style,
        }}
        styles={{ body: { padding: 12 } }}
      >
        <Space direction="vertical" size={8} style={{ width: '100%' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <Tag color={privacyConfig.color} icon={privacyConfig.icon}>
              {privacyConfig.label}
            </Tag>
            <Text type="secondary" style={{ fontSize: 11 }}>
              {accessInfo.success !== false ? (
                <span style={{ color: '#52c41a' }}>✓ Success</span>
              ) : (
                <span style={{ color: '#ff4d4f' }}>✗ Failed</span>
              )}
            </Text>
          </div>
          {accessInfo.aiProvider && (
            <Text type="secondary" style={{ fontSize: 12 }}>
              <CloudOutlined style={{ marginRight: 4 }} />
              {accessInfo.aiProvider} / {accessInfo.aiModel || 'default'}
            </Text>
          )}
          <div style={{ display: 'flex', gap: 16 }}>
            {accessInfo.recordCount !== undefined && (
              <Text type="secondary" style={{ fontSize: 11 }}>
                <DatabaseOutlined style={{ marginRight: 4 }} />
                {accessInfo.recordCount.toLocaleString()} records
              </Text>
            )}
            {accessInfo.latencyMs && (
              <Text type="secondary" style={{ fontSize: 11 }}>
                <ClockCircleOutlined style={{ marginRight: 4 }} />
                {formatLatency(accessInfo.latencyMs)}
              </Text>
            )}
          </div>
        </Space>
      </Card>
    );
  }

  // Full expanded view
  return (
    <Card
      title={
        <Space>
          <SafetyOutlined style={{ color: privacyConfig.color === 'green' ? '#52c41a' : privacyConfig.color === 'blue' ? '#1890ff' : '#faad14' }} />
          <span>AI Access Details</span>
        </Space>
      }
      size="small"
      style={{
        backgroundColor: isDark ? '#1f1f1f' : '#fff',
        ...style,
      }}
      extra={
        <Tooltip title="Transparency information about AI data access">
          <InfoCircleOutlined style={{ color: isDark ? '#8c8c8c' : '#bfbfbf' }} />
        </Tooltip>
      }
    >
      {/* Privacy Mode Section */}
      <div style={{ marginBottom: 16 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
          <Tag color={privacyConfig.color} icon={privacyConfig.icon} style={{ fontSize: 13 }}>
            {privacyConfig.label}
          </Tag>
          <Text type="secondary" style={{ fontSize: 12 }}>
            Data Exposure
          </Text>
        </div>
        <Progress
          percent={privacyConfig.dataExposure}
          size="small"
          strokeColor={privacyConfig.color === 'green' ? '#52c41a' : privacyConfig.color === 'blue' ? '#1890ff' : '#faad14'}
          showInfo={false}
        />
        <Paragraph type="secondary" style={{ fontSize: 12, marginTop: 8, marginBottom: 0 }}>
          {privacyConfig.description}
        </Paragraph>
      </div>

      <Divider style={{ margin: '12px 0' }} />

      {/* Action Type */}
      {actionConfig && (
        <div style={{ marginBottom: 12 }}>
          <Text type="secondary" style={{ fontSize: 12, display: 'block', marginBottom: 4 }}>
            Action Type
          </Text>
          <Space>
            {actionConfig.icon}
            <Text>{actionConfig.label}</Text>
          </Space>
        </div>
      )}

      {/* Statistics */}
      <Row gutter={16}>
        {accessInfo.aiProvider && (
          <Col span={12}>
            <Statistic
              title={<Text type="secondary" style={{ fontSize: 11 }}>AI Provider</Text>}
              value={accessInfo.aiProvider}
              valueStyle={{ fontSize: 14 }}
              prefix={<CloudOutlined />}
            />
          </Col>
        )}
        {accessInfo.aiModel && (
          <Col span={12}>
            <Statistic
              title={<Text type="secondary" style={{ fontSize: 11 }}>Model</Text>}
              value={accessInfo.aiModel}
              valueStyle={{ fontSize: 14 }}
              prefix={<RobotOutlined />}
            />
          </Col>
        )}
      </Row>

      <Row gutter={16} style={{ marginTop: 12 }}>
        {accessInfo.recordCount !== undefined && (
          <Col span={8}>
            <Statistic
              title={<Text type="secondary" style={{ fontSize: 11 }}>Records</Text>}
              value={accessInfo.recordCount}
              valueStyle={{ fontSize: 14 }}
              prefix={<DatabaseOutlined />}
            />
          </Col>
        )}
        {accessInfo.latencyMs && (
          <Col span={8}>
            <Statistic
              title={<Text type="secondary" style={{ fontSize: 11 }}>Latency</Text>}
              value={formatLatency(accessInfo.latencyMs)}
              valueStyle={{ fontSize: 14 }}
              prefix={<ClockCircleOutlined />}
            />
          </Col>
        )}
        {(accessInfo.requestSize || accessInfo.responseSize) && (
          <Col span={8}>
            <Statistic
              title={<Text type="secondary" style={{ fontSize: 11 }}>Data Size</Text>}
              value={formatBytes((accessInfo.requestSize || 0) + (accessInfo.responseSize || 0))}
              valueStyle={{ fontSize: 14 }}
              prefix={<ApiOutlined />}
            />
          </Col>
        )}
      </Row>

      {/* Data Accessed Description */}
      {accessInfo.dataAccessed && (
        <Collapse
          ghost
          items={[
            {
              key: 'data',
              label: (
                <Text type="secondary" style={{ fontSize: 12 }}>
                  Data Accessed Details
                </Text>
              ),
              children: (
                <Paragraph
                  style={{
                    backgroundColor: isDark ? '#262626' : '#f5f5f5',
                    padding: 8,
                    borderRadius: 4,
                    fontSize: 12,
                    marginBottom: 0,
                  }}
                >
                  {accessInfo.dataAccessed}
                </Paragraph>
              ),
            },
          ]}
          style={{ marginTop: 12 }}
        />
      )}
    </Card>
  );
}

export default AIAccessDetails;
