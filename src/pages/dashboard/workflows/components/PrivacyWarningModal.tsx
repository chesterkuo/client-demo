/**
 * PrivacyWarningModal Component
 * Warning modal when changing to less restrictive privacy mode
 */

import { Modal, Alert, Space, Typography, List, Tag, Checkbox, Button } from 'antd';
import {
  WarningOutlined,
  ExclamationCircleOutlined,
  ArrowRightOutlined,
} from '@ant-design/icons';
import { useState } from 'react';
import { useApp } from '@/contexts/AppContext';
import type { PrivacyMode, DataSensitivity } from '@/lib/api';

const { Text, Title, Paragraph } = Typography;

interface PrivacyWarningModalProps {
  open: boolean;
  onConfirm: () => void;
  onCancel: () => void;
  currentMode: PrivacyMode;
  newMode: PrivacyMode;
  dataSensitivity?: DataSensitivity;
  workflowName?: string;
}

const modeRiskLevel: Record<PrivacyMode, number> = {
  zero_data: 1,
  summary_only: 2,
  full_ai: 3,
};

// modeLabels will be populated from translations

const modeColors: Record<PrivacyMode, string> = {
  zero_data: 'green',
  summary_only: 'orange',
  full_ai: 'red',
};

export function PrivacyWarningModal({
  open,
  onConfirm,
  onCancel,
  currentMode,
  newMode,
  dataSensitivity = 'internal',
  workflowName,
}: PrivacyWarningModalProps) {
  const { isDark, t } = useApp();
  const [acknowledged, setAcknowledged] = useState(false);

  // Get localized mode labels
  const getModeLabel = (mode: PrivacyMode): string => {
    const labels: Record<PrivacyMode, string> = {
      zero_data: t?.workflows?.privacyModeZeroDataName || 'Zero Data',
      summary_only: t?.workflows?.privacyModeSummaryOnlyName || 'Summary Only',
      full_ai: t?.workflows?.privacyModeFullAiName || 'Full AI',
    };
    return labels[mode];
  };

  const isDowngrade = modeRiskLevel[newMode] > modeRiskLevel[currentMode];
  const riskIncrease = modeRiskLevel[newMode] - modeRiskLevel[currentMode];

  const getWarnings = (): string[] => {
    const warnings: string[] = [];

    if (newMode === 'full_ai') {
      warnings.push(t?.workflows?.privacyWarningFullAiAccess || 'AI will have access to full query result data');
      warnings.push(t?.workflows?.privacyWarningSensitiveData || 'Sensitive data may be sent to AI models');

      if (dataSensitivity === 'confidential' || dataSensitivity === 'secret') {
        warnings.push(t?.workflows?.privacyWarningConflictSensitivity || 'This conflicts with the current data sensitivity level');
      }
    }

    if (newMode === 'summary_only' && currentMode === 'zero_data') {
      warnings.push(t?.workflows?.privacyWarningSummaryStats || 'AI will receive aggregated statistics');
    }

    return warnings;
  };

  const warnings = getWarnings();

  const handleConfirm = () => {
    setAcknowledged(false);
    onConfirm();
  };

  const handleCancel = () => {
    setAcknowledged(false);
    onCancel();
  };

  return (
    <Modal
      open={open}
      onCancel={handleCancel}
      title={
        <Space>
          <WarningOutlined style={{ color: '#faad14', fontSize: 20 }} />
          <span>{t?.workflows?.privacyWarningTitle || 'Privacy Mode Change Warning'}</span>
        </Space>
      }
      footer={[
        <Button key="cancel" onClick={handleCancel}>
          {t?.workflows?.privacyWarningCancel || 'Cancel'}
        </Button>,
        <Button
          key="confirm"
          type="primary"
          danger
          disabled={!acknowledged}
          onClick={handleConfirm}
        >
          {t?.workflows?.privacyWarningConfirm || 'Confirm Change'}
        </Button>,
      ]}
      width={520}
    >
      <Space direction="vertical" size="large" style={{ width: '100%' }}>
        {/* Change Summary */}
        <Alert
          type="warning"
          showIcon
          icon={<ExclamationCircleOutlined />}
          message={t?.workflows?.privacyWarningReducingLevel || 'You are reducing the privacy protection level'}
          description={
            workflowName && (
              <Text>
                {t?.workflows?.privacyWarningWorkflow || 'Workflow'}: <Text strong>{workflowName}</Text>
              </Text>
            )
          }
        />

        {/* Mode Change Visualization */}
        <div style={{ textAlign: 'center', padding: '16px 0' }}>
          <Space size="large" align="center">
            <div style={{ textAlign: 'center' }}>
              <Tag color={modeColors[currentMode]} style={{ fontSize: 14, padding: '4px 12px' }}>
                {getModeLabel(currentMode)}
              </Tag>
              <div style={{ marginTop: 4 }}>
                <Text type="secondary" style={{ fontSize: 12 }}>
                  {t?.workflows?.privacyWarningCurrent || 'Current'}
                </Text>
              </div>
            </div>

            <ArrowRightOutlined style={{ fontSize: 24, color: '#ff4d4f' }} />

            <div style={{ textAlign: 'center' }}>
              <Tag color={modeColors[newMode]} style={{ fontSize: 14, padding: '4px 12px' }}>
                {getModeLabel(newMode)}
              </Tag>
              <div style={{ marginTop: 4 }}>
                <Text type="secondary" style={{ fontSize: 12 }}>
                  {t?.workflows?.privacyWarningNew || 'New'}
                </Text>
              </div>
            </div>
          </Space>
        </div>

        {/* Warnings List */}
        {warnings.length > 0 && (
          <div>
            <Text strong style={{ color: '#ff4d4f' }}>
              {t?.workflows?.privacyWarningRiskWarnings || 'Risk Warnings:'}
            </Text>
            <List
              size="small"
              dataSource={warnings}
              renderItem={(item) => (
                <List.Item style={{ borderBottom: 'none', padding: '4px 0' }}>
                  <Space>
                    <ExclamationCircleOutlined style={{ color: '#ff4d4f' }} />
                    <Text>{item}</Text>
                  </Space>
                </List.Item>
              )}
            />
          </div>
        )}

        {/* Acknowledgment Checkbox */}
        <div
          style={{
            background: isDark ? '#3d3019' : '#fff7e6',
            padding: 16,
            borderRadius: 8,
            border: `1px solid ${isDark ? '#5c4a1f' : '#ffd591'}`,
          }}
        >
          <Checkbox
            checked={acknowledged}
            onChange={(e) => setAcknowledged(e.target.checked)}
          >
            <Text style={{ color: isDark ? '#e8d5b0' : undefined }}>
              {t?.workflows?.privacyWarningAcknowledge || 'I understand the risks of this change and confirm it complies with our data handling policies'}
            </Text>
          </Checkbox>
        </div>
      </Space>
    </Modal>
  );
}

export default PrivacyWarningModal;
