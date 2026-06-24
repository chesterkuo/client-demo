import { lazy, Suspense } from 'react';
import { Typography, Tabs, Spin, Tooltip } from 'antd';
import { BookOutlined, QuestionCircleOutlined } from '@ant-design/icons';
import { useSearchParams } from 'react-router-dom';
import { useApp } from '@/contexts/AppContext';

const KnowledgeTab = lazy(() => import('./KnowledgeTab'));
const DocumentsTab = lazy(() => import('./DocumentsTab'));

const { Title, Text } = Typography;

const TabLoader = () => (
  <div style={{ textAlign: 'center', padding: 60 }}>
    <Spin size="large" />
  </div>
);

export default function DocumentsKnowledgePage() {
  const { t, canAccessFeature } = useApp();
  const [searchParams, setSearchParams] = useSearchParams();

  const hasKnowledge = canAccessFeature('knowledge_base');
  const hasDocreview = canAccessFeature('docreview');

  // Determine active tab from URL or default
  const tabParam = searchParams.get('tab');
  const defaultTab = hasKnowledge ? 'knowledge' : 'intelligence';
  const activeTab = (tabParam === 'knowledge' && hasKnowledge) || (tabParam === 'intelligence' && hasDocreview)
    ? tabParam
    : defaultTab;

  const handleTabChange = (key: string) => {
    setSearchParams({ tab: key }, { replace: true });
  };

  // Build tab items based on permissions
  const tabItems = [
    ...(hasKnowledge ? [{
      key: 'knowledge',
      label: t.documentsKnowledge.tabKnowledge,
      children: (
        <Suspense fallback={<TabLoader />}>
          <KnowledgeTab />
        </Suspense>
      ),
    }] : []),
    ...(hasDocreview ? [{
      key: 'intelligence',
      label: t.documentsKnowledge.tabIntelligence,
      children: (
        <Suspense fallback={<TabLoader />}>
          <DocumentsTab />
        </Suspense>
      ),
    }] : []),
  ];

  // Page header (shared across all views)
  const pageHeader = (
    <div className="page-title-section" style={{ marginBottom: 24 }}>
      <Title level={2} style={{ margin: 0 }}>
        <BookOutlined style={{ marginRight: 8 }} />
        {t.documentsKnowledge.pageTitle}
        <Tooltip title={t.documentsKnowledge.pageSubtitle}>
          <QuestionCircleOutlined style={{ marginLeft: 8, fontSize: 16, color: '#999', cursor: 'help' }} />
        </Tooltip>
      </Title>
      <Text type="secondary">{t.documentsKnowledge.pageSubtitle}</Text>
    </div>
  );

  // If only one tab, render it directly without tab bar
  if (tabItems.length === 1) {
    return (
      <div>
        {pageHeader}
        <Suspense fallback={<TabLoader />}>
          {hasKnowledge ? <KnowledgeTab /> : <DocumentsTab />}
        </Suspense>
      </div>
    );
  }

  return (
    <div>
      {pageHeader}
      <Tabs
        activeKey={activeTab}
        onChange={handleTabChange}
        items={tabItems}
        size="large"
      />
    </div>
  );
}
