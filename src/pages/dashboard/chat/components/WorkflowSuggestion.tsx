/**
 * WorkflowSuggestion Component
 * Display auto-selected workflow with confidence and change option
 */

import { Tag, Space, Button, Tooltip, Typography, Progress } from 'antd';
import {
  RocketOutlined,
  CheckCircleOutlined,
  SwapOutlined,
  InfoCircleOutlined,
  LockOutlined,
  UnlockOutlined,
} from '@ant-design/icons';
import { useApp } from '@/contexts/AppContext';
import type { Workflow } from '@/lib/api';

const { Text } = Typography;

interface WorkflowSuggestionProps {
  workflow: Workflow;
  confidence: number; // 0-1
  isLocked?: boolean;
  onChangeWorkflow?: () => void;
  onToggleLock?: () => void;
  showConfidence?: boolean;
  compact?: boolean;
}

// Confidence level colors
const getConfidenceColor = (confidence: number): string => {
  if (confidence >= 0.9) return '#52c41a';
  if (confidence >= 0.7) return '#1890ff';
  if (confidence >= 0.5) return '#faad14';
  return '#ff4d4f';
};

const getConfidenceLabel = (confidence: number): string => {
  if (confidence >= 0.9) return 'High confidence';
  if (confidence >= 0.7) return 'Good match';
  if (confidence >= 0.5) return 'Moderate match';
  return 'Low confidence';
};

export function WorkflowSuggestion({
  workflow,
  confidence,
  isLocked = false,
  onChangeWorkflow,
  onToggleLock,
  showConfidence = true,
  compact = false,
}: WorkflowSuggestionProps) {
  const { isDark } = useApp();
  const confidencePercent = Math.round(confidence * 100);
  const confidenceColor = getConfidenceColor(confidence);

  if (compact) {
    return (
      <Space size={4}>
        <Tag
          icon={<RocketOutlined />}
          color="blue"
          style={{ margin: 0 }}
        >
          {workflow.name}
        </Tag>
        {showConfidence && (
          <Tooltip title={`${confidencePercent}% - ${getConfidenceLabel(confidence)}`}>
            <Tag
              color={confidenceColor}
              style={{ margin: 0, fontSize: 10 }}
            >
              {confidencePercent}%
            </Tag>
          </Tooltip>
        )}
        {onChangeWorkflow && (
          <Tooltip title="Change workflow">
            <Button
              type="text"
              size="small"
              icon={<SwapOutlined />}
              onClick={onChangeWorkflow}
            />
          </Tooltip>
        )}
      </Space>
    );
  }

  return (
    <div
      style={{
        padding: '12px 16px',
        borderRadius: 8,
        backgroundColor: isDark ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.02)',
        border: `1px solid ${isDark ? '#303030' : '#f0f0f0'}`,
      }}
    >
      <div
        style={{
          display: 'flex',
          alignItems: 'flex-start',
          justifyContent: 'space-between',
          marginBottom: 8,
        }}
      >
        <Space>
          <RocketOutlined style={{ color: '#1890ff', fontSize: 16 }} />
          <div>
            <Text strong>{workflow.name}</Text>
            {isLocked && (
              <Tooltip title="Workflow locked for this session">
                <LockOutlined style={{ marginLeft: 8, color: '#faad14' }} />
              </Tooltip>
            )}
          </div>
        </Space>
        <Space size={4}>
          {onToggleLock && (
            <Tooltip title={isLocked ? 'Unlock workflow' : 'Lock to this workflow'}>
              <Button
                type="text"
                size="small"
                icon={isLocked ? <LockOutlined /> : <UnlockOutlined />}
                onClick={onToggleLock}
              />
            </Tooltip>
          )}
          {onChangeWorkflow && (
            <Tooltip title="Change workflow">
              <Button
                type="text"
                size="small"
                icon={<SwapOutlined />}
                onClick={onChangeWorkflow}
              >
                Change
              </Button>
            </Tooltip>
          )}
        </Space>
      </div>

      {workflow.description && (
        <Text
          type="secondary"
          style={{
            display: 'block',
            fontSize: 12,
            marginBottom: 8,
          }}
        >
          {workflow.description}
        </Text>
      )}

      {showConfidence && (
        <div>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              marginBottom: 4,
            }}
          >
            <Space size={4}>
              <InfoCircleOutlined style={{ color: confidenceColor, fontSize: 12 }} />
              <Text style={{ fontSize: 12, color: confidenceColor }}>
                {getConfidenceLabel(confidence)}
              </Text>
            </Space>
            <Text style={{ fontSize: 12, color: confidenceColor }}>
              {confidencePercent}%
            </Text>
          </div>
          <Progress
            percent={confidencePercent}
            showInfo={false}
            strokeColor={confidenceColor}
            trailColor={isDark ? '#303030' : '#f0f0f0'}
            size="small"
          />
        </div>
      )}
    </div>
  );
}

export default WorkflowSuggestion;
