/**
 * WorkflowCandidates Component
 * Show top 3 workflow candidates when confidence is low
 */

import { Card, List, Avatar, Typography, Space, Tag, Button, Progress } from 'antd';
import {
  RocketOutlined,
  QuestionCircleOutlined,
  CheckOutlined,
  DatabaseOutlined,
  RobotOutlined,
} from '@ant-design/icons';
import { useApp } from '@/contexts/AppContext';
import type { Workflow } from '@/lib/api';

const { Text, Paragraph } = Typography;

export interface WorkflowCandidate {
  workflow: Workflow;
  confidence: number; // 0-1
  reason?: string;
}

interface WorkflowCandidatesProps {
  candidates: WorkflowCandidate[];
  onSelect: (workflow: Workflow) => void;
  onSkip?: () => void;
  title?: string;
  description?: string;
}

// Confidence colors
const getConfidenceColor = (confidence: number): string => {
  if (confidence >= 0.7) return '#52c41a';
  if (confidence >= 0.5) return '#1890ff';
  if (confidence >= 0.3) return '#faad14';
  return '#ff4d4f';
};

const getWorkflowTypeIcon = (type?: string) => {
  switch (type) {
    case 'chatbot':
      return <RobotOutlined />;
    case 'data_analysis':
      return <DatabaseOutlined />;
    default:
      return <RocketOutlined />;
  }
};

export function WorkflowCandidates({
  candidates,
  onSelect,
  onSkip,
  title = 'Which workflow should I use?',
  description = 'I found multiple workflows that might match your question. Please select one:',
}: WorkflowCandidatesProps) {
  const { isDark } = useApp();

  if (candidates.length === 0) {
    return null;
  }

  return (
    <Card
      size="small"
      style={{
        marginBottom: 16,
        border: `1px solid ${isDark ? '#434343' : '#d9d9d9'}`,
      }}
      bodyStyle={{ padding: 16 }}
    >
      {/* Header */}
      <div style={{ marginBottom: 12 }}>
        <Space style={{ marginBottom: 8 }}>
          <QuestionCircleOutlined style={{ color: '#faad14', fontSize: 18 }} />
          <Text strong style={{ fontSize: 14 }}>
            {title}
          </Text>
        </Space>
        <Paragraph
          type="secondary"
          style={{ margin: 0, fontSize: 12 }}
        >
          {description}
        </Paragraph>
      </div>

      {/* Candidates List */}
      <List
        dataSource={candidates}
        renderItem={(candidate, index) => {
          const confidencePercent = Math.round(candidate.confidence * 100);
          const confidenceColor = getConfidenceColor(candidate.confidence);

          return (
            <List.Item
              style={{
                padding: '12px',
                marginBottom: 8,
                borderRadius: 8,
                backgroundColor: isDark
                  ? 'rgba(255,255,255,0.04)'
                  : 'rgba(0,0,0,0.02)',
                border: `1px solid ${isDark ? '#303030' : '#f0f0f0'}`,
                cursor: 'pointer',
                transition: 'all 0.2s',
              }}
              onClick={() => onSelect(candidate.workflow)}
              onMouseEnter={(e) => {
                e.currentTarget.style.borderColor = '#1890ff';
                e.currentTarget.style.backgroundColor = isDark
                  ? 'rgba(24, 144, 255, 0.1)'
                  : 'rgba(24, 144, 255, 0.05)';
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.borderColor = isDark ? '#303030' : '#f0f0f0';
                e.currentTarget.style.backgroundColor = isDark
                  ? 'rgba(255,255,255,0.04)'
                  : 'rgba(0,0,0,0.02)';
              }}
            >
              <div style={{ width: '100%' }}>
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    marginBottom: 8,
                  }}
                >
                  <Space>
                    <Avatar
                      size="small"
                      icon={getWorkflowTypeIcon(candidate.workflow.type)}
                      style={{ backgroundColor: '#1890ff' }}
                    />
                    <Text strong>{candidate.workflow.name}</Text>
                    {index === 0 && (
                      <Tag color="blue" style={{ margin: 0, fontSize: 10 }}>
                        Best match
                      </Tag>
                    )}
                  </Space>
                  <Button
                    type="primary"
                    size="small"
                    icon={<CheckOutlined />}
                    onClick={(e) => {
                      e.stopPropagation();
                      onSelect(candidate.workflow);
                    }}
                  >
                    Use
                  </Button>
                </div>

                {candidate.workflow.description && (
                  <Text
                    type="secondary"
                    style={{
                      display: 'block',
                      fontSize: 12,
                      marginBottom: 8,
                    }}
                  >
                    {candidate.workflow.description}
                  </Text>
                )}

                {candidate.reason && (
                  <Text
                    style={{
                      display: 'block',
                      fontSize: 11,
                      color: '#1890ff',
                      marginBottom: 8,
                    }}
                  >
                    {candidate.reason}
                  </Text>
                )}

                {/* Confidence bar */}
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 8,
                  }}
                >
                  <Progress
                    percent={confidencePercent}
                    showInfo={false}
                    strokeColor={confidenceColor}
                    trailColor={isDark ? '#303030' : '#f0f0f0'}
                    size="small"
                    style={{ flex: 1, margin: 0 }}
                  />
                  <Text style={{ fontSize: 11, color: confidenceColor, minWidth: 35 }}>
                    {confidencePercent}%
                  </Text>
                </div>
              </div>
            </List.Item>
          );
        }}
      />

      {/* Skip option */}
      {onSkip && (
        <div style={{ textAlign: 'center', marginTop: 8 }}>
          <Button type="link" size="small" onClick={onSkip}>
            Skip and let AI decide
          </Button>
        </div>
      )}
    </Card>
  );
}

export default WorkflowCandidates;
