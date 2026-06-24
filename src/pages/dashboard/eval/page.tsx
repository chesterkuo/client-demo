import { lazy, Suspense } from 'react';
import { Tabs, Space, Typography, Spin, Tooltip } from 'antd';
import {
  ExperimentOutlined,
  FileTextOutlined,
  PlayCircleOutlined,
  SwapOutlined,
  HeartOutlined,
  QuestionCircleOutlined,
} from '@ant-design/icons';
import { useApp } from '@/contexts/AppContext';

const { Title, Text } = Typography;

const TestCasesTab = lazy(() => import('./TestCasesTab'));
const EvalRunsTab = lazy(() => import('./EvalRunsTab'));
const CompareTab = lazy(() => import('./CompareTab'));
const ProductionHealthTab = lazy(() => import('./ProductionHealthTab'));

const TabLoading = () => (
  <div style={{ textAlign: 'center', padding: '60px 0' }}>
    <Spin size="large">
      <div style={{ padding: 30 }} />
    </Spin>
  </div>
);

export default function EvalPage() {
  const { t } = useApp();

  const items = [
    {
      key: 'test-cases',
      label: (
        <span><FileTextOutlined style={{ marginRight: 6 }} />{t.eval?.tabTestCases || 'Test Cases'}</span>
      ),
      children: (
        <Suspense fallback={<TabLoading />}>
          <TestCasesTab />
        </Suspense>
      ),
    },
    {
      key: 'eval-runs',
      label: (
        <span><PlayCircleOutlined style={{ marginRight: 6 }} />{t.eval?.tabEvalRuns || 'Eval Runs'}</span>
      ),
      children: (
        <Suspense fallback={<TabLoading />}>
          <EvalRunsTab />
        </Suspense>
      ),
    },
    {
      key: 'compare',
      label: (
        <span><SwapOutlined style={{ marginRight: 6 }} />{t.eval?.tabCompare || 'Compare'}</span>
      ),
      children: (
        <Suspense fallback={<TabLoading />}>
          <CompareTab />
        </Suspense>
      ),
    },
    {
      key: 'production-health',
      label: (
        <span><HeartOutlined style={{ marginRight: 6 }} />{t.eval?.tabProductionHealth || 'Production Health'}</span>
      ),
      children: (
        <Suspense fallback={<TabLoading />}>
          <ProductionHealthTab />
        </Suspense>
      ),
    },
  ];

  return (
    <Space direction="vertical" size="large" style={{ width: '100%' }}>
      <div className="page-title-section">
        <Title level={2} style={{ margin: 0 }}>
          <ExperimentOutlined style={{ marginRight: 8 }} />
          {t.eval?.title || 'Agent Evaluation'}
          <Tooltip title="Evaluate agent performance with test cases, run comparisons, and monitor production health">
            <QuestionCircleOutlined style={{ marginLeft: 8, fontSize: 16, color: '#999', cursor: 'help' }} />
          </Tooltip>
        </Title>
        <Text type="secondary">Manage test cases, run evaluations, compare models, and monitor production quality</Text>
      </div>

      <Tabs items={items} destroyInactiveTabPane={false} />
    </Space>
  );
}
