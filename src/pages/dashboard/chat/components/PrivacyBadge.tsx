/**
 * PrivacyBadge Component
 * Displays the current privacy mode during chat execution
 */

import { Tag, Tooltip } from 'antd';
import { SafetyOutlined, ThunderboltOutlined } from '@ant-design/icons';
import type { PrivacyMode } from '@/lib/api';

interface PrivacyBadgeProps {
  mode: PrivacyMode;
  size?: 'small' | 'default';
  showTooltip?: boolean;
}

const privacyModeConfig: Record<PrivacyMode, {
  color: string;
  label: string;
  description: string;
  icon: React.ReactNode;
}> = {
  zero_data: {
    color: 'green',
    label: 'Zero Data',
    description: 'No data leaves the system. Only aggregated statistics are shown.',
    icon: <SafetyOutlined />,
  },
  summary_only: {
    color: 'blue',
    label: 'Summary Only',
    description: 'AI receives statistical summaries only, not raw data.',
    icon: <SafetyOutlined />,
  },
  full_ai: {
    color: 'orange',
    label: 'Full AI',
    description: 'AI has full access to data for detailed analysis.',
    icon: <ThunderboltOutlined />,
  },
};

export function PrivacyBadge({ mode, size = 'default', showTooltip = true }: PrivacyBadgeProps) {
  const config = privacyModeConfig[mode];

  if (!config) {
    return null;
  }

  const badge = (
    <Tag
      color={config.color}
      style={{
        fontSize: size === 'small' ? 10 : 12,
        margin: 0,
        display: 'inline-flex',
        alignItems: 'center',
        gap: 4,
      }}
    >
      {config.icon}
      <span>{config.label}</span>
    </Tag>
  );

  if (showTooltip) {
    return (
      <Tooltip title={config.description}>
        {badge}
      </Tooltip>
    );
  }

  return badge;
}

export default PrivacyBadge;
