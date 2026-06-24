/**
 * DataSensitivitySelector Component
 * Select data sensitivity level for workflow configuration
 */

import { Select, Space, Typography, Tag } from 'antd';
import {
  GlobalOutlined,
  TeamOutlined,
  SafetyOutlined,
  LockOutlined,
  InfoCircleOutlined,
} from '@ant-design/icons';
import { useApp } from '@/contexts/AppContext';
import type { DataSensitivity } from '@/lib/api';

const { Text } = Typography;

interface DataSensitivitySelectorProps {
  value?: DataSensitivity;
  onChange?: (value: DataSensitivity) => void;
  disabled?: boolean;
  showDescription?: boolean;
  size?: 'small' | 'middle' | 'large';
}

const sensitivityIcons: Record<DataSensitivity, React.ReactNode> = {
  public: <GlobalOutlined style={{ color: '#52c41a' }} />,
  internal: <TeamOutlined style={{ color: '#1890ff' }} />,
  confidential: <SafetyOutlined style={{ color: '#faad14' }} />,
  secret: <LockOutlined style={{ color: '#ff4d4f' }} />,
};

const sensitivityColors: Record<DataSensitivity, string> = {
  public: 'green',
  internal: 'blue',
  confidential: 'orange',
  secret: 'red',
};

export function DataSensitivitySelector({
  value,
  onChange,
  disabled = false,
  showDescription = true,
  size = 'middle',
}: DataSensitivitySelectorProps) {
  const { t } = useApp();

  // Helper to get sensitivity text from translations
  const getSensitivityText = (sens: DataSensitivity) => {
    const texts: Record<DataSensitivity, { name: string; desc: string }> = {
      public: {
        name: t?.workflows?.sensitivityPublicName || 'Public',
        desc: t?.workflows?.sensitivityPublicDesc || 'Data can be freely shared. No restrictions.',
      },
      internal: {
        name: t?.workflows?.sensitivityInternalName || 'Internal',
        desc: t?.workflows?.sensitivityInternalDesc || 'For internal use only. Not for external sharing.',
      },
      confidential: {
        name: t?.workflows?.sensitivityConfidentialName || 'Confidential',
        desc: t?.workflows?.sensitivityConfidentialDesc || 'Restricted access. Contains sensitive business data.',
      },
      secret: {
        name: t?.workflows?.sensitivitySecretName || 'Secret',
        desc: t?.workflows?.sensitivitySecretDesc || 'Highly restricted. Contains PII or critical data.',
      },
    };
    return texts[sens];
  };

  const allSensitivities: DataSensitivity[] = ['public', 'internal', 'confidential', 'secret'];

  const options = allSensitivities.map((sens) => {
    const sensText = getSensitivityText(sens);
    return {
      value: sens,
      label: (
        <Space>
          {sensitivityIcons[sens]}
          <span>{sensText.name}</span>
          <Tag color={sensitivityColors[sens]} style={{ marginLeft: 8 }}>
            {sens.toUpperCase()}
          </Tag>
        </Space>
      ),
    };
  });

  const currentSensText = getSensitivityText(value || 'internal');

  return (
    <div>
      <Select
        value={value}
        onChange={onChange}
        disabled={disabled}
        size={size}
        style={{ width: '100%' }}
        options={options}
        optionLabelProp="label"
      />
      {showDescription && value && (
        <div style={{ marginTop: 8 }}>
          <Text type="secondary" style={{ fontSize: 12 }}>
            <InfoCircleOutlined style={{ marginRight: 4 }} />
            {currentSensText.desc}
          </Text>
        </div>
      )}
    </div>
  );
}

export default DataSensitivitySelector;
