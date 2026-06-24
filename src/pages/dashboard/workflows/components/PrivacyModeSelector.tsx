/**
 * PrivacyModeSelector Component
 * Select privacy mode with descriptions for workflow configuration
 */

import { useState, useEffect } from 'react';
import { Radio, Space, Typography, Card, Tag, Tooltip, Spin, Alert } from 'antd';
import {
  LockOutlined,
  SafetyOutlined,
  UnlockOutlined,
  InfoCircleOutlined,
} from '@ant-design/icons';
import { useApp } from '@/contexts/AppContext';
import { privacyApi, type PrivacyMode, type DataSensitivity } from '@/lib/api';

const { Text, Paragraph } = Typography;

interface PrivacyModeSelectorProps {
  value?: PrivacyMode;
  onChange?: (value: PrivacyMode) => void;
  dataSensitivity?: DataSensitivity;
  disabled?: boolean;
  showDescriptions?: boolean;
}

interface ModeInfo {
  name: { en: string; zh: string };
  description: { en: string; zh: string };
}

const modeIcons: Record<PrivacyMode, React.ReactNode> = {
  zero_data: <LockOutlined style={{ color: '#52c41a' }} />,
  summary_only: <SafetyOutlined style={{ color: '#faad14' }} />,
  full_ai: <UnlockOutlined style={{ color: '#ff4d4f' }} />,
};

const modeColors: Record<PrivacyMode, string> = {
  zero_data: 'green',
  summary_only: 'orange',
  full_ai: 'red',
};

// Fallback descriptions if API fails
const fallbackModes: Record<PrivacyMode, ModeInfo> = {
  zero_data: {
    name: { en: 'Zero Data', zh: '零數據模式' },
    description: {
      en: 'AI receives no actual data. Uses only metadata and schema information.',
      zh: 'AI 不接收任何實際數據。僅使用元數據和架構信息。',
    },
  },
  summary_only: {
    name: { en: 'Summary Only', zh: '僅摘要模式' },
    description: {
      en: 'AI receives aggregated statistics only. No individual records exposed.',
      zh: 'AI 僅接收聚合統計數據。不暴露個別記錄。',
    },
  },
  full_ai: {
    name: { en: 'Full AI', zh: '完整 AI 模式' },
    description: {
      en: 'AI has full access to query results. Use only with non-sensitive data.',
      zh: 'AI 可完全訪問查詢結果。僅用於非敏感數據。',
    },
  },
};

export function PrivacyModeSelector({
  value,
  onChange,
  dataSensitivity = 'internal',
  disabled = false,
  showDescriptions = true,
}: PrivacyModeSelectorProps) {
  const { locale, t } = useApp();
  const lang = locale.startsWith('zh') ? 'zh' : 'en';

  // Get localized mode names and descriptions
  const getModeText = (mode: PrivacyMode) => {
    const modeTexts: Record<PrivacyMode, { name: string; desc: string }> = {
      zero_data: {
        name: t?.workflows?.privacyModeZeroDataName || 'Zero Data',
        desc: t?.workflows?.privacyModeZeroDataDesc || 'AI receives no actual data. Uses only metadata and schema information.',
      },
      summary_only: {
        name: t?.workflows?.privacyModeSummaryOnlyName || 'Summary Only',
        desc: t?.workflows?.privacyModeSummaryOnlyDesc || 'AI receives aggregated statistics only. No individual records exposed.',
      },
      full_ai: {
        name: t?.workflows?.privacyModeFullAiName || 'Full AI',
        desc: t?.workflows?.privacyModeFullAiDesc || 'AI has full access to query results. Use only with non-sensitive data.',
      },
    };
    return modeTexts[mode];
  };

  const [loading, setLoading] = useState(true);
  const [modes, setModes] = useState<Record<PrivacyMode, ModeInfo>>(fallbackModes);
  const [allowedModes, setAllowedModes] = useState<PrivacyMode[]>(['zero_data', 'summary_only', 'full_ai']);
  const [defaultMode, setDefaultMode] = useState<PrivacyMode>('summary_only');

  useEffect(() => {
    const fetchModes = async () => {
      try {
        const res = await privacyApi.getModes();
        if (res.data?.success && res.data.data) {
          setModes(res.data.data.modes);
          if (res.data.data.matrix && res.data.data.matrix[dataSensitivity]) {
            setAllowedModes(res.data.data.matrix[dataSensitivity].allowedModes);
            setDefaultMode(res.data.data.matrix[dataSensitivity].defaultMode);
          }
        }
      } catch (err) {
        console.error('Failed to fetch privacy modes:', err);
      } finally {
        setLoading(false);
      }
    };

    fetchModes();
  }, [dataSensitivity]);

  // Update allowed modes when sensitivity changes
  useEffect(() => {
    const fetchMatrix = async () => {
      try {
        const res = await privacyApi.getModes();
        if (res.data?.success && res.data.data?.matrix) {
          const matrix = res.data.data.matrix;
          if (matrix[dataSensitivity]) {
            setAllowedModes(matrix[dataSensitivity].allowedModes);
            setDefaultMode(matrix[dataSensitivity].defaultMode);

            // If current value is not allowed, reset to default
            if (value && !matrix[dataSensitivity].allowedModes.includes(value)) {
              onChange?.(matrix[dataSensitivity].defaultMode);
            }
          }
        }
      } catch (err) {
        console.error('Failed to update allowed modes:', err);
      }
    };

    fetchMatrix();
  }, [dataSensitivity]);

  if (loading) {
    return <Spin size="small" />;
  }

  const allModes: PrivacyMode[] = ['zero_data', 'summary_only', 'full_ai'];

  return (
    <div>
      <Radio.Group
        value={value}
        onChange={(e) => onChange?.(e.target.value)}
        disabled={disabled}
        style={{ width: '100%' }}
      >
        <Space direction="vertical" style={{ width: '100%' }} size={12}>
          {allModes.map((mode) => {
            const isAllowed = allowedModes.includes(mode);
            const isDefault = mode === defaultMode;
            const modeText = getModeText(mode);
            const displayName = modeText.name;
            const displayDesc = modeText.desc;

            return (
              <Card
                key={mode}
                size="small"
                style={{
                  opacity: isAllowed ? 1 : 0.5,
                  cursor: isAllowed && !disabled ? 'pointer' : 'not-allowed',
                  border: value === mode ? '2px solid #1890ff' : undefined,
                }}
                onClick={() => isAllowed && !disabled && onChange?.(mode)}
              >
                <Radio value={mode} disabled={!isAllowed || disabled}>
                  <Space>
                    {modeIcons[mode]}
                    <Text strong>{displayName}</Text>
                    <Tag color={modeColors[mode]}>{mode.replace('_', ' ').toUpperCase()}</Tag>
                    {isDefault && <Tag color="blue">{t?.workflows?.privacyModeDefault || 'Default'}</Tag>}
                    {!isAllowed && (
                      <Tooltip title={(t?.workflows?.privacyModeNotAllowedFor || 'Not allowed for {sensitivity} sensitivity level').replace('{sensitivity}', dataSensitivity)}>
                        <Tag color="default">{t?.workflows?.privacyModeRestricted || 'Restricted'}</Tag>
                      </Tooltip>
                    )}
                  </Space>
                </Radio>
                {showDescriptions && (
                  <Paragraph
                    type="secondary"
                    style={{ marginTop: 8, marginBottom: 0, marginLeft: 24 }}
                  >
                    {displayDesc}
                  </Paragraph>
                )}
              </Card>
            );
          })}
        </Space>
      </Radio.Group>

      {!allowedModes.includes(value as PrivacyMode) && value && (
        <Alert
          type="warning"
          showIcon
          style={{ marginTop: 12 }}
          message={t?.workflows?.privacyModeCurrentNotAllowed || 'Current mode not allowed'}
          description={(t?.workflows?.privacyModeSelectAllowed || 'The "{mode}" mode is not allowed for {sensitivity} sensitivity level. Please select an allowed mode.')
            .replace('{mode}', value)
            .replace('{sensitivity}', dataSensitivity)}
        />
      )}
    </div>
  );
}

export default PrivacyModeSelector;
