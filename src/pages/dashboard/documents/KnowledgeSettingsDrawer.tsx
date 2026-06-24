import { useState, useEffect } from 'react';
import {
  Drawer,
  Form,
  Select,
  Switch,
  InputNumber,
  Radio,
  Slider,
  Button,
  Space,
  Divider,
  Spin,
  message,
  Typography,
} from 'antd';
import { useApp } from '@/contexts/AppContext';
import { knowledgeApi, llmConfigApi, type KnowledgeBaseSettings } from '@/lib/api';

const { Text } = Typography;

interface Props {
  visible: boolean;
  onClose: () => void;
}

export default function KnowledgeSettingsDrawer({ visible, onClose }: Props) {
  const { t } = useApp();
  const [form] = Form.useForm();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [llmConfigs, setLlmConfigs] = useState<{ id: string; name: string; provider: string; model: string }[]>([]);
  const [filingMode, setFilingMode] = useState<string>('manual');

  useEffect(() => {
    if (visible) {
      loadData();
    }
  }, [visible]);

  const loadData = async () => {
    setLoading(true);
    try {
      const [settingsRes, llmRes] = await Promise.all([
        knowledgeApi.getSettings(),
        llmConfigApi.getAll(),
      ]);
      const settings = settingsRes.data.data;
      setFilingMode(settings.articleFilingMode);
      form.setFieldsValue({
        summaryLlmConfigId: settings.summaryLlmConfigId,
        synthesizerLlmConfigId: settings.synthesizerLlmConfigId,
        autoSummaryEnabled: settings.autoSummaryEnabled,
        autoSummaryBatchSize: settings.autoSummaryBatchSize,
        autoSummaryIntervalSecs: settings.autoSummaryIntervalSecs,
        articleFilingMode: settings.articleFilingMode,
        autoFileConfidenceThreshold: settings.autoFileConfidenceThreshold,
      });

      // llmConfigApi.getAll() returns array directly (axios wraps as { data: [...] })
      const configs = Array.isArray(llmRes.data) ? llmRes.data : (llmRes.data?.data || []);
      setLlmConfigs(Array.isArray(configs) ? configs : []);
    } catch (err) {
      console.error('Failed to load KB settings:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const values = form.getFieldsValue();
      await knowledgeApi.updateSettings(values);
      message.success(t.knowledgeSettings.savedSuccess);
      onClose();
    } catch (err) {
      console.error('Failed to save KB settings:', err);
      message.error('Failed to save settings');
    } finally {
      setSaving(false);
    }
  };

  const llmOptions = llmConfigs.map((c) => ({
    value: c.id,
    label: `${c.name} (${c.provider}/${c.model})`,
  }));

  return (
    <Drawer
      title={t.knowledgeSettings.title}
      open={visible}
      onClose={onClose}
      width={480}
      footer={
        <Space style={{ float: 'right' }}>
          <Button onClick={onClose}>{t.common.cancel}</Button>
          <Button type="primary" loading={saving} onClick={handleSave}>
            {t.common.save}
          </Button>
        </Space>
      }
    >
      {loading ? (
        <div style={{ textAlign: 'center', padding: 40 }}><Spin size="large" /></div>
      ) : (
        <Form form={form} layout="vertical">
          <Text type="secondary">{t.knowledgeSettings.subtitle}</Text>

          <Divider>{t.knowledgeSettings.summaryLlm}</Divider>

          <Form.Item name="summaryLlmConfigId" label={t.knowledgeSettings.summaryLlm}>
            <Select
              placeholder={t.knowledgeSettings.selectLlm}
              allowClear
              options={llmOptions}
            />
          </Form.Item>
          <Text type="secondary" style={{ fontSize: 12 }}>{t.knowledgeSettings.summaryLlmDesc}</Text>

          <Divider>{t.knowledgeSettings.autoSummaryEnabled}</Divider>

          <Form.Item name="autoSummaryEnabled" label={t.knowledgeSettings.autoSummaryEnabled} valuePropName="checked">
            <Switch />
          </Form.Item>
          <Text type="secondary" style={{ fontSize: 12 }}>{t.knowledgeSettings.autoSummaryEnabledDesc}</Text>

          <Form.Item name="autoSummaryBatchSize" label={t.knowledgeSettings.autoSummaryBatchSize}>
            <InputNumber min={1} max={20} style={{ width: '100%' }} />
          </Form.Item>

          <Form.Item name="autoSummaryIntervalSecs" label={t.knowledgeSettings.autoSummaryInterval}>
            <InputNumber min={30} max={600} step={30} style={{ width: '100%' }} />
          </Form.Item>

          <Divider>{t.knowledgeSettings.synthesizerLlm}</Divider>

          <Form.Item name="synthesizerLlmConfigId" label={t.knowledgeSettings.synthesizerLlm}>
            <Select
              placeholder={t.knowledgeSettings.selectLlm}
              allowClear
              options={llmOptions}
            />
          </Form.Item>
          <Text type="secondary" style={{ fontSize: 12 }}>{t.knowledgeSettings.synthesizerLlmDesc}</Text>

          <Divider>{t.knowledgeSettings.articleFilingMode}</Divider>

          <Form.Item name="articleFilingMode" label={t.knowledgeSettings.articleFilingMode}>
            <Radio.Group onChange={(e) => setFilingMode(e.target.value)}>
              <Radio value="auto">{t.knowledgeSettings.filingAuto}</Radio>
              <Radio value="manual">{t.knowledgeSettings.filingManual}</Radio>
              <Radio value="disabled">{t.knowledgeSettings.filingDisabled}</Radio>
            </Radio.Group>
          </Form.Item>

          {filingMode === 'auto' && (
            <Form.Item name="autoFileConfidenceThreshold" label={t.knowledgeSettings.confidenceThreshold}>
              <Slider min={0.5} max={1.0} step={0.05} marks={{ 0.5: '0.5', 0.8: '0.8', 1.0: '1.0' }} />
            </Form.Item>
          )}
        </Form>
      )}
    </Drawer>
  );
}
