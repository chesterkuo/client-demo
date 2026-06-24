import { useState } from 'react';
import { Typography, Tabs, Tooltip } from 'antd';
import { BarChartOutlined, QuestionCircleOutlined } from '@ant-design/icons';
import { useApp } from '@/contexts/AppContext';
import PlatformUsageTab from './PlatformUsageTab';
import WorkflowAnalyticsTab from './WorkflowAnalyticsTab';

const { Title } = Typography;

export default function AnalyticsUsagePage() {
  const { t } = useApp();

  // Read initial tab from URL hash
  const hash = window.location.hash.replace('#', '');
  const [activeTab, setActiveTab] = useState(
    hash === 'analytics' ? 'analytics' : 'usage'
  );

  const handleTabChange = (key: string) => {
    setActiveTab(key);
    window.location.hash = key;
  };

  return (
    <div>
      <div className="page-title-section" style={{ marginBottom: 24 }}>
        <Title level={2} style={{ margin: 0 }}>
          <BarChartOutlined style={{ marginRight: 8 }} />
          {t.analyticsUsage.title}
          <Tooltip title={t.pageTips.analyticsUsage}>
            <QuestionCircleOutlined style={{ marginLeft: 8, fontSize: 16, color: '#999', cursor: 'help' }} />
          </Tooltip>
        </Title>
        <span>{t.analyticsUsage.subtitle}</span>
      </div>
      <Tabs
        activeKey={activeTab}
        onChange={handleTabChange}
        items={[
          { key: 'usage', label: t.analyticsUsage.tabUsage, children: <PlatformUsageTab /> },
          { key: 'analytics', label: t.analyticsUsage.tabAnalytics, children: <WorkflowAnalyticsTab /> },
        ]}
      />
    </div>
  );
}
