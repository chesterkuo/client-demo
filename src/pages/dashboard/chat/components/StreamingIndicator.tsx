/**
 * StreamingIndicator Component
 * Displays SSE streaming progress during chat execution
 */

import { Tag, Space, Steps } from 'antd';
import {
  LoadingOutlined,
  CheckCircleOutlined,
  SyncOutlined,
  DatabaseOutlined,
  RobotOutlined,
  FileSearchOutlined,
} from '@ant-design/icons';
import { useApp } from '@/contexts/AppContext';

export type StreamingStep =
  | 'detecting'      // Detecting follow-up
  | 'enriching'      // Enriching question
  | 'selecting'      // Selecting workflow
  | 'validating'     // Validating privacy
  | 'executing'      // Executing workflow
  | 'transforming'   // Transforming data
  | 'aggregating'    // Aggregating results
  | 'complete';      // Done

interface StreamingIndicatorProps {
  currentStep: StreamingStep | string;
  compact?: boolean;
}

const stepTranslations: Record<string, string> = {
  detecting: 'Detecting follow-up...',
  enriching: 'Enriching question...',
  selecting: 'Selecting workflow...',
  validating: 'Validating privacy...',
  executing: 'Executing query...',
  transforming: 'Processing data...',
  aggregating: 'Generating insights...',
  complete: 'Complete',
};

const stepIcons: Record<string, React.ReactNode> = {
  detecting: <FileSearchOutlined />,
  enriching: <RobotOutlined />,
  selecting: <SyncOutlined spin />,
  validating: <LoadingOutlined />,
  executing: <DatabaseOutlined />,
  transforming: <SyncOutlined spin />,
  aggregating: <RobotOutlined />,
  complete: <CheckCircleOutlined />,
};

export function StreamingIndicator({ currentStep, compact = false }: StreamingIndicatorProps) {
  const { isDark } = useApp();

  // Get label for current step
  const label = stepTranslations[currentStep] || currentStep;
  const icon = stepIcons[currentStep] || <LoadingOutlined />;
  const isComplete = currentStep === 'complete';

  if (compact) {
    return (
      <Tag
        color={isComplete ? 'success' : 'processing'}
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: 4,
        }}
      >
        {!isComplete && <LoadingOutlined spin style={{ marginRight: 4 }} />}
        {label}
      </Tag>
    );
  }

  // Full progress display with steps
  const allSteps: StreamingStep[] = [
    'detecting',
    'selecting',
    'executing',
    'aggregating',
  ];

  const currentIndex = allSteps.indexOf(currentStep as StreamingStep);
  const activeIndex = currentIndex >= 0 ? currentIndex : allSteps.length;

  return (
    <div
      style={{
        padding: '8px 12px',
        background: isDark ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.02)',
        borderRadius: 8,
        marginBottom: 8,
      }}
    >
      <Space size="middle">
        {!isComplete && <LoadingOutlined spin style={{ color: '#1890ff' }} />}
        {isComplete && <CheckCircleOutlined style={{ color: '#52c41a' }} />}
        <span style={{ fontSize: 13 }}>{label}</span>
      </Space>
    </div>
  );
}

export default StreamingIndicator;
