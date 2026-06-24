/**
 * Severity Badge Component
 * Displays severity level with appropriate styling
 */

import { Tag } from 'antd';
import {
  ExclamationCircleOutlined,
  WarningOutlined,
  InfoCircleOutlined,
  CheckCircleOutlined,
} from '@ant-design/icons';
import type { SeverityLevel } from '@/lib/api';

interface SeverityBadgeProps {
  severity: SeverityLevel;
  showIcon?: boolean;
  size?: 'small' | 'default';
}

const severityConfig: Record<SeverityLevel, { color: string; icon: React.ReactNode; label: string }> = {
  critical: {
    color: '#ff4d4f',
    icon: <ExclamationCircleOutlined />,
    label: 'Critical',
  },
  high: {
    color: '#fa8c16',
    icon: <WarningOutlined />,
    label: 'High',
  },
  medium: {
    color: '#faad14',
    icon: <InfoCircleOutlined />,
    label: 'Medium',
  },
  low: {
    color: '#52c41a',
    icon: <CheckCircleOutlined />,
    label: 'Low',
  },
};

export default function SeverityBadge({ severity, showIcon = true, size = 'default' }: SeverityBadgeProps) {
  const config = severityConfig[severity] || severityConfig.low;

  return (
    <Tag
      color={config.color}
      icon={showIcon ? config.icon : undefined}
      style={{
        fontSize: size === 'small' ? 11 : 12,
        padding: size === 'small' ? '0 4px' : '0 7px',
        margin: 0,
      }}
    >
      {config.label}
    </Tag>
  );
}

// Export config for use in other components
export { severityConfig };
