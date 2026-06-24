/**
 * Tenant Portal - Templates
 *
 * Editor for 8 template types with locale selector.
 */

import { useState, useEffect } from 'react';
import { Card, Typography, Input, Select, Button, Space, App, Spin } from 'antd';
import { SaveOutlined } from '@ant-design/icons';
import { useApp } from '@/contexts/AppContext';
import { tenantPortalApi } from '@/lib/api';
import { locales, localeNames } from '@/lib/i18n/locales';

const { Title } = Typography;
const { TextArea } = Input;

const TEMPLATE_TYPES = [
  'welcome',
  'menu',
  'searching',
  'post_query',
  'transfer',
  'end',
  'error',
  'idle_close',
] as const;

type TemplateType = typeof TEMPLATE_TYPES[number];

interface TemplateData {
  templateType: TemplateType;
  content: string;
  locale: string;
}

export default function TenantTemplatesPage() {
  const { t, locale } = useApp();
  const { message } = App.useApp();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [templates, setTemplates] = useState<TemplateData[]>([]);
  const [selectedLocale, setSelectedLocale] = useState(locale);

  useEffect(() => {
    fetchTemplates();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const fetchTemplates = async () => {
    setLoading(true);
    try {
      const response = await tenantPortalApi.getTemplates();
      const data = response.data?.data || response.data;
      if (Array.isArray(data) && data.length > 0) {
        // Backend returns { templateType, content, locale, ... }
        setTemplates(data.map((item: any) => ({
          templateType: item.templateType,
          content: item.content || '',
          locale: item.locale || 'zh-TW',
        })));
      } else {
        // Initialize empty templates for current locale
        setTemplates(TEMPLATE_TYPES.map(tt => ({ templateType: tt, content: '', locale: selectedLocale })));
      }
    } catch {
      setTemplates(TEMPLATE_TYPES.map(tt => ({ templateType: tt, content: '', locale: selectedLocale })));
    } finally {
      setLoading(false);
    }
  };

  const handleChange = (templateType: TemplateType, content: string) => {
    setTemplates(prev => {
      const existing = prev.find(t => t.templateType === templateType && t.locale === selectedLocale);
      if (existing) {
        return prev.map(t =>
          (t.templateType === templateType && t.locale === selectedLocale) ? { ...t, content } : t
        );
      }
      // Add new entry for this locale if it doesn't exist
      return [...prev, { templateType, content, locale: selectedLocale }];
    });
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      // Send all templates for the selected locale
      const toSave = TEMPLATE_TYPES.map(tt => {
        const found = templates.find(t => t.templateType === tt && t.locale === selectedLocale);
        return {
          templateType: tt,
          content: found?.content || '',
          locale: selectedLocale,
        };
      });
      await tenantPortalApi.updateTemplates(toSave);
      message.success(t.common.savedSuccessfully);
    } catch {
      message.error(t.common.error);
    } finally {
      setSaving(false);
    }
  };

  const getTemplateLabel = (templateType: TemplateType): string => {
    const labelKey = `template_${templateType}` as keyof typeof t.channelVex;
    return (t.channelVex?.[labelKey] as string) || templateType.replace(/_/g, ' ');
  };

  const getTemplateContent = (templateType: TemplateType): string => {
    const found = templates.find(t => t.templateType === templateType && t.locale === selectedLocale);
    return found?.content || '';
  };

  if (loading) {
    return <div style={{ display: 'flex', justifyContent: 'center', padding: 80 }}><Spin size="large" /></div>;
  }

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 }}>
        <Title level={3} style={{ margin: 0 }}>{t.tenantPortal?.templates || 'Templates'}</Title>
        <Space>
          <Select
            value={selectedLocale}
            onChange={setSelectedLocale}
            style={{ width: 200 }}
            showSearch
            optionFilterProp="children"
          >
            {locales.map((loc) => (
              <Select.Option key={loc} value={loc}>{localeNames[loc]}</Select.Option>
            ))}
          </Select>
          <Button type="primary" icon={<SaveOutlined />} loading={saving} onClick={handleSave}>
            {t.tenantPortal?.saveTemplates || 'Save All'}
          </Button>
        </Space>
      </div>

      <Space direction="vertical" style={{ width: '100%' }} size={16}>
        {TEMPLATE_TYPES.map(tt => (
          <Card key={tt} size="small" title={getTemplateLabel(tt)}>
            <TextArea
              rows={3}
              value={getTemplateContent(tt)}
              onChange={(e) => handleChange(tt, e.target.value)}
              placeholder={t.channelVex?.templatePlaceholder || 'Enter template content...'}
            />
          </Card>
        ))}
      </Space>
    </div>
  );
}
