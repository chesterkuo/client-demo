/**
 * PrivacyBadge Component
 * Compact privacy mode badge for workflow list
 */

import { Tag, Tooltip, Space } from 'antd';
import {
  LockOutlined,
  SafetyOutlined,
  UnlockOutlined,
} from '@ant-design/icons';
import { useApp } from '@/contexts/AppContext';
import type { PrivacyMode } from '@/lib/api';

interface PrivacyBadgeProps {
  mode?: PrivacyMode | string | null;
  showLabel?: boolean;
  size?: 'small' | 'default';
}

const modeConfig: Record<PrivacyMode, {
  icon: React.ReactNode;
  color: string;
  label: { en: string; zh: string };
  tooltip: { en: string; zh: string };
}> = {
  zero_data: {
    icon: <LockOutlined />,
    color: 'green',
    label: { en: 'Zero Data', zh: '零數據' },
    tooltip: { en: 'AI receives no actual data', zh: 'AI 不接收任何實際數據' },
  },
  summary_only: {
    icon: <SafetyOutlined />,
    color: 'orange',
    label: { en: 'Summary', zh: '摘要' },
    tooltip: { en: 'AI receives aggregated data only', zh: 'AI 僅接收聚合數據' },
  },
  full_ai: {
    icon: <UnlockOutlined />,
    color: 'red',
    label: { en: 'Full AI', zh: '完整 AI' },
    tooltip: { en: 'AI has full data access', zh: 'AI 可完全訪問數據' },
  },
};

export function PrivacyBadge({ mode, showLabel = true, size = 'default' }: PrivacyBadgeProps) {
  const { locale } = useApp();
  const lang = locale.startsWith('zh') ? 'zh' : 'en';

  // Default to summary_only if no mode specified
  const privacyMode = (mode || 'summary_only') as PrivacyMode;
  const config = modeConfig[privacyMode] || modeConfig.summary_only;

  const tagStyle = size === 'small' ? { fontSize: 11, padding: '0 6px' } : undefined;

  return (
    <Tooltip title={config.tooltip[lang]}>
      <Tag
        icon={config.icon}
        color={config.color}
        style={tagStyle}
      >
        {showLabel && config.label[lang]}
      </Tag>
    </Tooltip>
  );
}

export default PrivacyBadge;
