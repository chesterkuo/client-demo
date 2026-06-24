/**
 * PrivacyConfigSummary Component
 * Show current privacy configuration summary and compliance status
 */

import { useState, useEffect } from 'react';
import { Card, Space, Typography, Tag, Descriptions, Badge, Spin, Statistic, Row, Col, Alert } from 'antd';
import {
  LockOutlined,
  SafetyOutlined,
  UnlockOutlined,
  CheckCircleOutlined,
  ExclamationCircleOutlined,
  GlobalOutlined,
  TeamOutlined,
  HistoryOutlined,
  EyeOutlined,
} from '@ant-design/icons';
import { useApp } from '@/contexts/AppContext';
import { privacyApi, type PrivacyMode, type DataSensitivity, type WorkflowPrivacySummary } from '@/lib/api';

const { Text, Title } = Typography;

interface PrivacyConfigSummaryProps {
  workflowId: string;
  compact?: boolean;
}

const modeIcons: Record<PrivacyMode, React.ReactNode> = {
  zero_data: <LockOutlined />,
  summary_only: <SafetyOutlined />,
  full_ai: <UnlockOutlined />,
};

const modeColors: Record<PrivacyMode, string> = {
  zero_data: 'green',
  summary_only: 'orange',
  full_ai: 'red',
};

const sensitivityIcons: Record<DataSensitivity, React.ReactNode> = {
  public: <GlobalOutlined />,
  internal: <TeamOutlined />,
  confidential: <SafetyOutlined />,
  secret: <LockOutlined />,
};

const sensitivityColors: Record<DataSensitivity, string> = {
  public: 'green',
  internal: 'blue',
  confidential: 'orange',
  secret: 'red',
};

export function PrivacyConfigSummary({ workflowId, compact = false }: PrivacyConfigSummaryProps) {
  const { t } = useApp();

  // Helper to get mode label
  const getModeLabel = (mode: PrivacyMode): string => {
    const labels: Record<PrivacyMode, string> = {
      zero_data: t?.workflows?.privacyModeZeroDataName || 'Zero Data',
      summary_only: t?.workflows?.privacyModeSummaryOnlyName || 'Summary Only',
      full_ai: t?.workflows?.privacyModeFullAiName || 'Full AI',
    };
    return labels[mode];
  };

  const [loading, setLoading] = useState(true);
  const [summary, setSummary] = useState<WorkflowPrivacySummary | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchSummary = async () => {
      try {
        setLoading(true);
        setError(null);
        const res = await privacyApi.getWorkflowSummary(workflowId);
        if (res.data?.success) {
          setSummary(res.data.data);
        }
      } catch (err) {
        console.error('Failed to fetch privacy summary:', err);
        setError('Failed to load privacy summary');
      } finally {
        setLoading(false);
      }
    };

    if (workflowId) {
      fetchSummary();
    }
  }, [workflowId]);

  if (loading) {
    return (
      <Card size="small">
        <div style={{ textAlign: 'center', padding: 24 }}>
          <Spin />
        </div>
      </Card>
    );
  }

  if (error || !summary) {
    return (
      <Alert
        type="error"
        message={error || t?.workflows?.privacyConfigLoadFailed || 'Failed to load privacy configuration'}
        showIcon
      />
    );
  }

  const { workflow, effectiveMode, allowedModes, auditSummary } = summary;

  const isCompliant = allowedModes.includes(effectiveMode);
  const sensitivity = (workflow.dataSensitivity || 'internal') as DataSensitivity;

  if (compact) {
    return (
      <Space size={16}>
        <Tag icon={modeIcons[effectiveMode]} color={modeColors[effectiveMode]}>
          {getModeLabel(effectiveMode)}
        </Tag>
        <Tag icon={sensitivityIcons[sensitivity]} color={sensitivityColors[sensitivity]}>
          {sensitivity.toUpperCase()}
        </Tag>
        {isCompliant ? (
          <Tag icon={<CheckCircleOutlined />} color="success">
            {t?.workflows?.privacyConfigCompliant || 'Compliant'}
          </Tag>
        ) : (
          <Tag icon={<ExclamationCircleOutlined />} color="error">
            {t?.workflows?.privacyConfigNonCompliantLabel || 'Non-Compliant'}
          </Tag>
        )}
      </Space>
    );
  }

  return (
    <Card
      size="small"
      title={
        <Space>
          <SafetyOutlined style={{ color: '#1890ff' }} />
          <span>{t?.workflows?.privacyConfigSummary || 'Privacy Configuration Summary'}</span>
        </Space>
      }
    >
      <Space direction="vertical" style={{ width: '100%' }} size={16}>
        {/* Compliance Status */}
        {!isCompliant && (
          <Alert
            type="error"
            showIcon
            message={t?.workflows?.privacyConfigNonCompliant || 'Privacy Configuration Non-Compliant'}
            description={
              (t?.workflows?.privacyConfigModeNotAllowed || 'Current mode "{mode}" is not allowed for "{sensitivity}" sensitivity level')
                .replace('{mode}', getModeLabel(effectiveMode))
                .replace('{sensitivity}', sensitivity)
            }
          />
        )}

        {/* Current Configuration */}
        <Descriptions column={2} size="small" bordered>
          <Descriptions.Item label={t?.workflows?.privacyMode || 'Privacy Mode'}>
            <Tag icon={modeIcons[effectiveMode]} color={modeColors[effectiveMode]}>
              {getModeLabel(effectiveMode)}
            </Tag>
          </Descriptions.Item>
          <Descriptions.Item label={t?.workflows?.dataSensitivityLevel || 'Data Sensitivity'}>
            <Tag icon={sensitivityIcons[sensitivity]} color={sensitivityColors[sensitivity]}>
              {sensitivity.toUpperCase()}
            </Tag>
          </Descriptions.Item>
          <Descriptions.Item label={t?.common?.status || 'Compliance'}>
            {isCompliant ? (
              <Badge status="success" text={t?.workflows?.privacyConfigCompliant || 'Compliant'} />
            ) : (
              <Badge status="error" text={t?.workflows?.privacyConfigNonCompliantLabel || 'Non-Compliant'} />
            )}
          </Descriptions.Item>
          <Descriptions.Item label={t?.workflows?.logAiAccess || 'Log AI Access'}>
            <Badge
              status={workflow.logAiAccess ? 'success' : 'default'}
              text={workflow.logAiAccess
                ? (t?.workflows?.privacyConfigEnabled || 'Enabled')
                : (t?.workflows?.privacyConfigDisabled || 'Disabled')}
            />
          </Descriptions.Item>
        </Descriptions>

        {/* Allowed Modes */}
        <div>
          <Text type="secondary" style={{ fontSize: 12, marginBottom: 8, display: 'block' }}>
            {t?.workflows?.privacyConfigAllowedModesFor || 'Allowed modes for this sensitivity level:'}
          </Text>
          <Space>
            {(['zero_data', 'summary_only', 'full_ai'] as PrivacyMode[]).map((mode) => (
              <Tag
                key={mode}
                color={allowedModes.includes(mode) ? modeColors[mode] : 'default'}
                style={{ opacity: allowedModes.includes(mode) ? 1 : 0.4 }}
              >
                {getModeLabel(mode)}
              </Tag>
            ))}
          </Space>
        </div>

        {/* Audit Summary */}
        {auditSummary && (
          <Row gutter={16}>
            <Col span={8}>
              <Statistic
                title={t?.workflows?.privacyConfigAiAccessCount || 'AI Access Count'}
                value={auditSummary.totalAccesses || 0}
                prefix={<EyeOutlined />}
                valueStyle={{ fontSize: 20 }}
              />
            </Col>
            <Col span={8}>
              <Statistic
                title={t?.workflows?.privacyConfigLast7Days || 'Last 7 Days'}
                value={auditSummary.recentAccesses || 0}
                prefix={<HistoryOutlined />}
                valueStyle={{ fontSize: 20 }}
              />
            </Col>
            <Col span={8}>
              <Statistic
                title={t?.workflows?.privacyConfigDenied || 'Denied'}
                value={auditSummary.deniedAccesses || 0}
                prefix={<ExclamationCircleOutlined />}
                valueStyle={{ fontSize: 20, color: auditSummary.deniedAccesses ? '#ff4d4f' : undefined }}
              />
            </Col>
          </Row>
        )}
      </Space>
    </Card>
  );
}

export default PrivacyConfigSummary;
