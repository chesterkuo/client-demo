/**
 * TemplateSelector Component
 * Displays available monitoring templates in a card grid for selection
 *
 * Features:
 * - Category filter tabs (All, Custom, ChannelVex)
 * - Template cards with name, description, category badges
 * - Feature indicators (Requires Google Sheets, Includes Sentiment Analysis)
 * - Selection highlighting
 */

import { useState, useEffect } from 'react';
import { Card, Typography, Tag, Space, Tabs, Spin, Empty, Badge, message } from 'antd';
import {
  CheckCircleOutlined,
  FileSearchOutlined,
  RobotOutlined,
  BarChartOutlined,
  WarningOutlined,
  TableOutlined,
} from '@ant-design/icons';
import { useApp } from '@/contexts/AppContext';
import { monitoringApi, type MonitoringTemplate } from '@/lib/api';

const { Text, Title } = Typography;

interface TemplateSelectorProps {
  onSelect: (template: MonitoringTemplate | null) => void;
  selectedTemplateId?: string;
}

export default function TemplateSelector({ onSelect, selectedTemplateId }: TemplateSelectorProps) {
  const { t, locale } = useApp();
  const [templates, setTemplates] = useState<MonitoringTemplate[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeCategory, setActiveCategory] = useState<string>('all');

  useEffect(() => {
    fetchTemplates();
  }, []);

  const fetchTemplates = async () => {
    try {
      setLoading(true);
      const response = await monitoringApi.getTemplates();
      if (response.data?.data?.templates) {
        setTemplates(response.data.data.templates);
      }
    } catch (error: any) {
      console.error('Failed to fetch templates:', error);
      message.error(t.monitoring.loadFailed || 'Failed to load templates');
    } finally {
      setLoading(false);
    }
  };

  // Get localized text based on current locale
  // Supports all locales with fallback to English
  const getLocalizedText = (text: Record<string, string> | string): string => {
    if (typeof text === 'string') return text;

    // Map locale to text key
    switch (locale) {
      case 'zh-TW':
      case 'zh-CN':
        return text.zh || text.en;
      case 'ja':
        return text.ja || text.en;
      case 'ko':
        return text.ko || text.en;
      case 'de':
        return text.de || text.en;
      case 'fr':
        return text.fr || text.en;
      case 'es':
        return text.es || text.en;
      case 'pt':
        return text.pt || text.en;
      case 'id':
        return text.id || text.en;
      case 'vi':
        return text.vi || text.en;
      case 'th':
        return text.th || text.en;
      case 'tr':
        return text.tr || text.en;
      default:
        return text.en;
    }
  };

  // Filter templates by category
  const filteredTemplates = activeCategory === 'all'
    ? templates
    : templates.filter(t => t.category === activeCategory);

  // Get template icon based on type
  const getTemplateIcon = (templateId: string) => {
    switch (templateId) {
      case 'custom':
        return <FileSearchOutlined style={{ fontSize: 24 }} />;
      case 'channelvex_sentiment':
        return <RobotOutlined style={{ fontSize: 24 }} />;
      case 'channelvex_vip_priority':
        return <WarningOutlined style={{ fontSize: 24 }} />;
      case 'channelvex_volume_spike':
        return <BarChartOutlined style={{ fontSize: 24 }} />;
      default:
        return <FileSearchOutlined style={{ fontSize: 24 }} />;
    }
  };

  // Get category badge color
  const getCategoryBadgeColor = (category: string) => {
    return category === 'channelvex' ? 'green' : 'blue';
  };

  // Get category label
  const getCategoryLabel = (category: string) => {
    if (category === 'channelvex') {
      return t.monitoring.templateCategory?.channelvex || 'ChannelVex';
    }
    return t.monitoring.templateCategory?.custom || 'Custom';
  };

  // Handle template selection
  const handleSelect = (template: MonitoringTemplate) => {
    if (selectedTemplateId === template.id) {
      onSelect(null); // Deselect
    } else {
      onSelect(template);
    }
  };

  // Render feature tags for a template
  const renderFeatureTags = (template: MonitoringTemplate) => {
    const tags: JSX.Element[] = [];

    // Check if it's a ChannelVex template (requires Google Sheets)
    if (template.category === 'channelvex') {
      tags.push(
        <Tag key="sheets" icon={<TableOutlined />} color="orange">
          {t.monitoring.requiresGoogleSheets || 'Requires Google Sheets'}
        </Tag>
      );
    }

    // Check if it requires LLM (includes sentiment analysis)
    if (template.requiresLlm) {
      tags.push(
        <Tag key="sentiment" icon={<RobotOutlined />} color="purple">
          {t.monitoring.requiresSentimentAnalysis || 'Includes Sentiment Analysis'}
        </Tag>
      );
    }

    return tags.length > 0 ? (
      <Space size={[0, 4]} wrap style={{ marginTop: 8 }}>
        {tags}
      </Space>
    ) : null;
  };

  // Category tabs
  const categoryTabs = [
    { key: 'all', label: t.common.all || 'All' },
    { key: 'custom', label: t.monitoring.templateCategory?.custom || 'Custom' },
    { key: 'channelvex', label: t.monitoring.templateCategory?.channelvex || 'ChannelVex' },
  ];

  if (loading) {
    return (
      <div style={{ textAlign: 'center', padding: 40 }}>
        <Spin size="large" />
        <div style={{ marginTop: 16 }}>
          <Text type="secondary">{t.common.loading || 'Loading...'}</Text>
        </div>
      </div>
    );
  }

  return (
    <div className="template-selector">
      <div style={{ marginBottom: 16 }}>
        <Title level={5} style={{ margin: 0, marginBottom: 8 }}>
          {t.monitoring.templates || 'Monitoring Templates'}
        </Title>
        <Text type="secondary">
          {t.monitoring.selectTemplate || 'Select a template to quickly create a monitor'}
        </Text>
      </div>

      {/* Category Tabs */}
      <Tabs
        activeKey={activeCategory}
        onChange={setActiveCategory}
        items={categoryTabs}
        style={{ marginBottom: 16 }}
      />

      {/* Template Grid */}
      {filteredTemplates.length === 0 ? (
        <Empty
          image={Empty.PRESENTED_IMAGE_SIMPLE}
          description={t.common.noData || 'No templates available'}
        />
      ) : (
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))',
            gap: 16
          }}
        >
          {filteredTemplates.map(template => {
            const isSelected = selectedTemplateId === template.id;
            return (
              <Card
                key={template.id}
                hoverable
                onClick={() => handleSelect(template)}
                style={{
                  borderColor: isSelected ? '#1890ff' : undefined,
                  borderWidth: isSelected ? 2 : 1,
                  backgroundColor: isSelected ? 'rgba(24, 144, 255, 0.04)' : undefined,
                  position: 'relative',
                }}
                bodyStyle={{ padding: 16 }}
              >
                {/* Selection indicator */}
                {isSelected && (
                  <div style={{ position: 'absolute', top: 12, right: 12 }}>
                    <CheckCircleOutlined style={{ color: '#1890ff', fontSize: 20 }} />
                  </div>
                )}

                {/* Template header */}
                <Space align="start" style={{ marginBottom: 12 }}>
                  <div
                    style={{
                      width: 48,
                      height: 48,
                      borderRadius: 8,
                      backgroundColor: isSelected ? '#1890ff' : '#f0f0f0',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      color: isSelected ? '#fff' : '#666',
                    }}
                  >
                    {getTemplateIcon(template.id)}
                  </div>
                  <div style={{ flex: 1 }}>
                    <Space size={4}>
                      <Text strong style={{ fontSize: 15 }}>
                        {getLocalizedText(template.name)}
                      </Text>
                      <Tag color={getCategoryBadgeColor(template.category)} style={{ marginLeft: 4 }}>
                        {getCategoryLabel(template.category)}
                      </Tag>
                    </Space>
                  </div>
                </Space>

                {/* Description */}
                <Text
                  type="secondary"
                  style={{
                    display: 'block',
                    fontSize: 13,
                    lineHeight: 1.5,
                    minHeight: 42,
                  }}
                >
                  {getLocalizedText(template.description)}
                </Text>

                {/* Feature tags */}
                {renderFeatureTags(template)}

                {/* Parameter count indicator */}
                {template.parameters && template.parameters.length > 0 && (
                  <div style={{ marginTop: 8 }}>
                    <Badge
                      count={template.parameters.length}
                      size="small"
                      style={{ backgroundColor: '#8c8c8c' }}
                    />
                    <Text type="secondary" style={{ fontSize: 12, marginLeft: 8 }}>
                      {t.monitoring.configurableParameters || 'configurable parameters'}
                    </Text>
                  </div>
                )}
              </Card>
            );
          })}
        </div>
      )}

      {/* Styles */}
      <style>{`
        .template-selector .ant-card:hover {
          box-shadow: 0 4px 12px rgba(0, 0, 0, 0.1);
        }
        .template-selector .ant-card-body {
          transition: all 0.2s;
        }
      `}</style>
    </div>
  );
}
