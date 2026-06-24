/**
 * Investigation Progress Component
 * Displays step-by-step progress during insight investigation
 */

import { useMemo } from 'react';
import { Modal, Steps, Typography, Space, Spin, Button, Result } from 'antd';
import {
  LoadingOutlined,
  CheckCircleOutlined,
  CloseCircleOutlined,
  FileSearchOutlined,
  DatabaseOutlined,
  RobotOutlined,
  RocketOutlined,
} from '@ant-design/icons';
import type { InvestigationProgress as IProgress, InvestigationStep } from '@/hooks/useInvestigation';
import { useApp } from '@/contexts/AppContext';

const { Text, Paragraph } = Typography;

interface InvestigationProgressProps {
  open: boolean;
  progress: IProgress;
  onCancel?: () => void;
  insightTitle?: string;
}

const STEP_ICONS: Record<InvestigationStep, React.ReactNode> = {
  idle: <RocketOutlined />,
  preparing: <LoadingOutlined spin />,
  generating_query: <FileSearchOutlined />,
  fetching_data: <DatabaseOutlined />,
  analyzing: <RobotOutlined />,
  complete: <CheckCircleOutlined style={{ color: '#52c41a' }} />,
  error: <CloseCircleOutlined style={{ color: '#ff4d4f' }} />,
};

export default function InvestigationProgress({
  open,
  progress,
  onCancel,
  insightTitle,
}: InvestigationProgressProps) {
  const { t } = useApp();

  const steps = useMemo(
    () => [
      {
        key: 'preparing',
        title: t.monitoring.investigationPreparing,
        description: t.monitoring.investigationPreparingDesc,
      },
      {
        key: 'generating_query',
        title: t.monitoring.investigationGenerateQuery,
        description: t.monitoring.investigationGenerateQueryDesc,
      },
      {
        key: 'fetching_data',
        title: t.monitoring.investigationFetchData,
        description: t.monitoring.investigationFetchDataDesc,
      },
      {
        key: 'analyzing',
        title: t.monitoring.investigationAiAnalysis,
        description: t.monitoring.investigationAiAnalysisDesc,
      },
    ],
    [t]
  );

  const currentStepIndex = useMemo(() => {
    const stepMap: Record<InvestigationStep, number> = {
      idle: -1,
      preparing: 0,
      generating_query: 1,
      fetching_data: 2,
      analyzing: 3,
      complete: 4,
      error: -1,
    };
    return stepMap[progress.step] ?? -1;
  }, [progress.step]);

  const getStepStatus = (index: number): 'wait' | 'process' | 'finish' | 'error' => {
    if (progress.step === 'error') {
      return index <= currentStepIndex ? 'error' : 'wait';
    }
    if (index < currentStepIndex) return 'finish';
    if (index === currentStepIndex) return 'process';
    return 'wait';
  };

  const getStepIcon = (index: number) => {
    const status = getStepStatus(index);
    if (status === 'process') {
      return <LoadingOutlined spin style={{ fontSize: 24 }} />;
    }
    if (status === 'finish') {
      return <CheckCircleOutlined style={{ fontSize: 24, color: '#52c41a' }} />;
    }
    if (status === 'error') {
      return <CloseCircleOutlined style={{ fontSize: 24, color: '#ff4d4f' }} />;
    }
    return undefined;
  };

  const renderContent = () => {
    if (progress.step === 'complete') {
      return (
        <Result
          status="success"
          title={t.monitoring.investigationComplete}
          subTitle={t.monitoring.investigationRedirecting}
        />
      );
    }

    if (progress.step === 'error') {
      return (
        <Result
          status="error"
          title={t.monitoring.investigationFailed}
          subTitle={progress.message}
          extra={
            onCancel && (
              <Button onClick={onCancel}>{t.common.close}</Button>
            )
          }
        />
      );
    }

    return (
      <Space direction="vertical" size="large" style={{ width: '100%' }}>
        {insightTitle && (
          <div style={{ textAlign: 'center', marginBottom: 16 }}>
            <Text type="secondary">{t.monitoring.investigating}:</Text>
            <Paragraph strong style={{ margin: '4px 0 0 0', fontSize: 16 }}>
              {insightTitle}
            </Paragraph>
          </div>
        )}

        <Steps
          direction="vertical"
          current={currentStepIndex}
          items={steps.map((step, index) => ({
            title: step.title,
            description: step.description,
            status: getStepStatus(index),
            icon: getStepIcon(index),
          }))}
        />

        <div style={{ textAlign: 'center', padding: '16px 0' }}>
          <Space direction="vertical" align="center">
            <Spin indicator={<LoadingOutlined style={{ fontSize: 32 }} spin />} />
            <Text type="secondary">{progress.message}</Text>
            {progress.data?.query && (
              <Text
                code
                style={{
                  maxWidth: 400,
                  display: 'block',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                }}
              >
                {progress.data.query}
              </Text>
            )}
          </Space>
        </div>

        {onCancel && (
          <div style={{ textAlign: 'center' }}>
            <Button onClick={onCancel}>{t.common.cancel}</Button>
          </div>
        )}
      </Space>
    );
  };

  return (
    <Modal
      open={open}
      title={
        <Space>
          {STEP_ICONS[progress.step]}
          <span>{t.monitoring.investigationInProgress}</span>
        </Space>
      }
      footer={null}
      closable={progress.step === 'error' || progress.step === 'complete'}
      maskClosable={false}
      onCancel={onCancel}
      width={520}
      centered
    >
      {renderContent()}
    </Modal>
  );
}
