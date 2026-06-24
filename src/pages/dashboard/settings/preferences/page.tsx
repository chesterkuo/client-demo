/**
 * User Preferences Settings Page
 * Allows users to configure their personalization preferences
 */

import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Card,
  Form,
  Select,
  Switch,
  Slider,
  Button,
  Space,
  Typography,
  Divider,
  Spin,
  Tag,
  Row,
  Col,
  App,
  Alert,
} from 'antd';
import {
  SettingOutlined,
  ClockCircleOutlined,
  BellOutlined,
  LineChartOutlined,
  SaveOutlined,
  UndoOutlined,
  BulbOutlined,
  StarOutlined,
} from '@ant-design/icons';
import { useApp } from '@/contexts/AppContext';
import {
  userIntelligenceApi,
  type UserPreferences,
  type UpdatePreferencesRequest,
  type TimeRangeOption,
  type ChartTypeOption,
} from '@/lib/api';

const { Title, Text, Paragraph } = Typography;
const { Option } = Select;

// Available metrics for selection - labels will be set dynamically based on locale
const METRIC_VALUES = ['revenue', 'retention', 'conversion', 'dau', 'mau', 'cost', 'ltv', 'churn', 'acquisition', 'engagement'] as const;
const METRIC_ICONS: Record<string, string> = {
  revenue: '💰',
  retention: '🔄',
  conversion: '📈',
  dau: '👥',
  mau: '📅',
  cost: '💸',
  ltv: '💎',
  churn: '📉',
  acquisition: '🎯',
  engagement: '⚡',
};

// Time range option values
const TIME_RANGE_VALUES: TimeRangeOption[] = ['last_24h', 'last_7_days', 'last_30_days', 'this_month', 'this_quarter', 'this_year'];

// Chart type option values
const CHART_TYPE_VALUES: ChartTypeOption[] = ['line', 'bar', 'area', 'pie', 'table'];

// Color theme option values
const COLOR_THEME_VALUES = ['default', 'colorblind', 'dark', 'light'] as const;

// Severity option values
const SEVERITY_VALUES = ['low', 'medium', 'high', 'critical'] as const;

// Digest frequency option values
const DIGEST_FREQUENCY_VALUES = ['daily', 'weekly', 'never'] as const;

export default function PreferencesPage() {
  const navigate = useNavigate();
  const { t, isDark } = useApp();
  const { message: messageApi } = App.useApp();
  const [form] = Form.useForm();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [inferring, setInferring] = useState(false);
  const [preferences, setPreferences] = useState<UserPreferences | null>(null);
  const [hasChanges, setHasChanges] = useState(false);

  // Translation mappings for dynamic options
  const metricLabels: Record<string, string> = {
    revenue: t.settings.metricRevenue,
    retention: t.settings.metricRetention,
    conversion: t.settings.metricConversion,
    dau: t.settings.metricDAU,
    mau: t.settings.metricMAU,
    cost: t.settings.metricCost,
    ltv: t.settings.metricLTV,
    churn: t.settings.metricChurn,
    acquisition: t.settings.metricAcquisition,
    engagement: t.settings.metricEngagement,
  };

  const timeRangeLabels: Record<TimeRangeOption, string> = {
    last_24h: t.settings.timeLast24h,
    last_7_days: t.settings.timeLast7Days,
    last_30_days: t.settings.timeLast30Days,
    this_month: t.settings.timeThisMonth,
    this_quarter: t.settings.timeThisQuarter,
    this_year: t.settings.timeThisYear,
  };

  const chartTypeLabels: Record<ChartTypeOption, string> = {
    line: t.settings.chartLine,
    bar: t.settings.chartBar,
    area: t.settings.chartArea,
    pie: t.settings.chartPie,
    scatter: t.settings.chartScatter,
    table: t.settings.chartTable,
  };

  const colorThemeLabels: Record<string, string> = {
    default: t.settings.themeDefault,
    colorblind: t.settings.themeColorblind,
    dark: t.settings.themeDark,
    light: t.settings.themeLight,
  };

  const severityLabels: Record<string, string> = {
    low: t.settings.severityLowAbove,
    medium: t.settings.severityMediumAbove,
    high: t.settings.severityHighAbove,
    critical: t.settings.severityCriticalOnly,
  };

  const digestFrequencyLabels: Record<string, string> = {
    daily: t.settings.frequencyDaily,
    weekly: t.settings.frequencyWeekly,
    never: t.settings.frequencyNever,
  };

  // Load preferences on mount
  useEffect(() => {
    loadPreferences();
  }, []);

  const loadPreferences = async () => {
    try {
      setLoading(true);
      const response = await userIntelligenceApi.getPreferences();
      if (response.data?.success) {
        setPreferences(response.data.data);
        form.setFieldsValue({
          favoriteMetrics: response.data.data.favoriteMetrics,
          defaultTimeRange: response.data.data.defaultTimeRange,
          defaultGroupBy: response.data.data.defaultGroupBy,
          preferredChartType: response.data.data.chartPreferences.preferredChartType,
          colorTheme: response.data.data.chartPreferences.colorTheme,
          showDataLabels: response.data.data.chartPreferences.showDataLabels,
          showLegend: response.data.data.chartPreferences.showLegend,
          anomalyAlerts: response.data.data.notificationSettings.anomalyAlerts,
          anomalyMinSeverity: response.data.data.notificationSettings.anomalyMinSeverity,
          scheduledDigest: response.data.data.notificationSettings.scheduledDigest,
          digestFrequency: response.data.data.notificationSettings.digestFrequency,
          metricChangeAlerts: response.data.data.notificationSettings.metricChangeAlerts,
          metricChangeThreshold: response.data.data.notificationSettings.metricChangeThreshold,
        });
      }
    } catch (error) {
      console.error('Failed to load preferences:', error);
      messageApi.error(t.settings.preferencesSaveFailed);
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async () => {
    try {
      setSaving(true);
      const values = form.getFieldsValue();

      const updates: UpdatePreferencesRequest = {
        favoriteMetrics: values.favoriteMetrics,
        defaultTimeRange: values.defaultTimeRange,
        defaultGroupBy: values.defaultGroupBy,
        chartPreferences: {
          preferredChartType: values.preferredChartType,
          colorTheme: values.colorTheme,
          showDataLabels: values.showDataLabels,
          showLegend: values.showLegend,
        },
        notificationSettings: {
          anomalyAlerts: values.anomalyAlerts,
          anomalyMinSeverity: values.anomalyMinSeverity,
          scheduledDigest: values.scheduledDigest,
          digestFrequency: values.digestFrequency,
          metricChangeAlerts: values.metricChangeAlerts,
          metricChangeThreshold: values.metricChangeThreshold,
        },
      };

      const response = await userIntelligenceApi.updatePreferences(updates);
      if (response.data?.success) {
        setPreferences(response.data.data);
        setHasChanges(false);
        messageApi.success(t.settings.preferencesSaved);
      }
    } catch (error) {
      console.error('Failed to save preferences:', error);
      messageApi.error(t.settings.preferencesSaveFailed);
    } finally {
      setSaving(false);
    }
  };

  const handleInferFromBehavior = async () => {
    try {
      setInferring(true);
      const response = await userIntelligenceApi.inferPreferences();
      if (response.data?.success) {
        const inferred = response.data.data;
        if (inferred.favoriteMetrics && inferred.favoriteMetrics.length > 0) {
          form.setFieldsValue({ favoriteMetrics: inferred.favoriteMetrics });
          setHasChanges(true);
          messageApi.success(t.settings.preferencesSaved);
        } else {
          messageApi.info(t.settings.favoriteMetricsDesc);
        }
      }
    } catch (error) {
      console.error('Failed to infer preferences:', error);
      messageApi.error(t.settings.preferencesSaveFailed);
    } finally {
      setInferring(false);
    }
  };

  const handleReset = () => {
    if (preferences) {
      form.setFieldsValue({
        favoriteMetrics: preferences.favoriteMetrics,
        defaultTimeRange: preferences.defaultTimeRange,
        defaultGroupBy: preferences.defaultGroupBy,
        preferredChartType: preferences.chartPreferences.preferredChartType,
        colorTheme: preferences.chartPreferences.colorTheme,
        showDataLabels: preferences.chartPreferences.showDataLabels,
        showLegend: preferences.chartPreferences.showLegend,
        anomalyAlerts: preferences.notificationSettings.anomalyAlerts,
        anomalyMinSeverity: preferences.notificationSettings.anomalyMinSeverity,
        scheduledDigest: preferences.notificationSettings.scheduledDigest,
        digestFrequency: preferences.notificationSettings.digestFrequency,
        metricChangeAlerts: preferences.notificationSettings.metricChangeAlerts,
        metricChangeThreshold: preferences.notificationSettings.metricChangeThreshold,
      });
      setHasChanges(false);
    }
  };

  const handleValuesChange = () => {
    setHasChanges(true);
  };

  if (loading) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: 400 }}>
        <Spin size="large" />
      </div>
    );
  }

  return (
    <div style={{ maxWidth: 900, margin: '0 auto' }}>
      {/* Page Title */}
      <div className="page-title-section" style={{ marginBottom: 24 }}>
        <Space>
          <SettingOutlined style={{ fontSize: 24, color: '#1890ff' }} />
          <div>
            <Title level={4} style={{ margin: 0 }}>
              {t.settings.myPreferences}
            </Title>
            <Text type="secondary">
              {t.settings.customizeDashboard}
            </Text>
          </div>
        </Space>
      </div>

      <Form
        form={form}
        layout="vertical"
        onValuesChange={handleValuesChange}
      >
        {/* Favorite Metrics */}
        <Card
          title={
            <Space>
              <StarOutlined style={{ color: '#faad14' }} />
              <span>{t.settings.favoriteMetrics}</span>
            </Space>
          }
          style={{ marginBottom: 16 }}
          extra={
            <Button
              type="link"
              icon={<BulbOutlined />}
              onClick={handleInferFromBehavior}
              loading={inferring}
            >
              {t.settings.inferFromUsage}
            </Button>
          }
        >
          <Paragraph type="secondary" style={{ marginBottom: 16 }}>
            {t.settings.favoriteMetricsDesc}
          </Paragraph>
          <Form.Item name="favoriteMetrics" noStyle>
            <Select
              mode="multiple"
              placeholder={t.settings.selectFavoriteMetrics}
              style={{ width: '100%' }}
              optionLabelProp="label"
            >
              {METRIC_VALUES.map((value) => (
                <Option key={value} value={value} label={metricLabels[value]}>
                  <Space>
                    <span>{METRIC_ICONS[value]}</span>
                    <span>{metricLabels[value]}</span>
                  </Space>
                </Option>
              ))}
            </Select>
          </Form.Item>
        </Card>

        {/* Default Time Range */}
        <Card
          title={
            <Space>
              <ClockCircleOutlined style={{ color: '#1890ff' }} />
              <span>{t.settings.defaultTimeRange}</span>
            </Space>
          }
          style={{ marginBottom: 16 }}
        >
          <Row gutter={24}>
            <Col span={12}>
              <Form.Item
                name="defaultTimeRange"
                label={t.settings.defaultTimeRange}
                tooltip={t.settings.defaultTimeRangeTooltip}
              >
                <Select>
                  {TIME_RANGE_VALUES.map((value) => (
                    <Option key={value} value={value}>
                      {timeRangeLabels[value]}
                    </Option>
                  ))}
                </Select>
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item
                name="defaultGroupBy"
                label={t.settings.defaultGrouping}
                tooltip={t.settings.defaultGroupingTooltip}
              >
                <Select mode="multiple">
                  <Option value="game">{t.settings.groupGame}</Option>
                  <Option value="region">{t.settings.groupRegion}</Option>
                  <Option value="platform">{t.settings.groupPlatform}</Option>
                  <Option value="channel">{t.settings.groupChannel}</Option>
                </Select>
              </Form.Item>
            </Col>
          </Row>
        </Card>

        {/* Chart Preferences */}
        <Card
          title={
            <Space>
              <LineChartOutlined style={{ color: '#52c41a' }} />
              <span>{t.settings.chartPreferences}</span>
            </Space>
          }
          style={{ marginBottom: 16 }}
        >
          <Row gutter={24}>
            <Col span={12}>
              <Form.Item
                name="preferredChartType"
                label={t.settings.preferredChartType}
              >
                <Select>
                  {CHART_TYPE_VALUES.map((value) => (
                    <Option key={value} value={value}>
                      {chartTypeLabels[value]}
                    </Option>
                  ))}
                </Select>
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item
                name="colorTheme"
                label={t.settings.colorTheme}
              >
                <Select>
                  {COLOR_THEME_VALUES.map((value) => (
                    <Option key={value} value={value}>
                      {colorThemeLabels[value]}
                    </Option>
                  ))}
                </Select>
              </Form.Item>
            </Col>
          </Row>
          <Row gutter={24}>
            <Col span={12}>
              <Form.Item
                name="showDataLabels"
                label={t.settings.showDataLabels}
                valuePropName="checked"
              >
                <Switch />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item
                name="showLegend"
                label={t.settings.showLegend}
                valuePropName="checked"
              >
                <Switch />
              </Form.Item>
            </Col>
          </Row>
        </Card>

        {/* Notification Settings */}
        <Card
          title={
            <Space>
              <BellOutlined style={{ color: '#fa8c16' }} />
              <span>{t.settings.notificationSettings}</span>
            </Space>
          }
          style={{ marginBottom: 16 }}
        >
          <Row gutter={24}>
            <Col span={12}>
              <Form.Item
                name="anomalyAlerts"
                label={t.settings.anomalyAlerts}
                valuePropName="checked"
                tooltip={t.settings.anomalyAlertsTooltip}
              >
                <Switch />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item
                name="anomalyMinSeverity"
                label={t.settings.minimumSeverity}
                tooltip={t.settings.minimumSeverityTooltip}
              >
                <Select>
                  {SEVERITY_VALUES.map((value) => (
                    <Option key={value} value={value}>
                      {severityLabels[value]}
                    </Option>
                  ))}
                </Select>
              </Form.Item>
            </Col>
          </Row>

          <Divider style={{ margin: '16px 0' }} />

          <Row gutter={24}>
            <Col span={12}>
              <Form.Item
                name="scheduledDigest"
                label={t.settings.scheduledDigest}
                valuePropName="checked"
                tooltip={t.settings.scheduledDigestTooltip}
              >
                <Switch />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item
                name="digestFrequency"
                label={t.settings.digestFrequency}
              >
                <Select>
                  {DIGEST_FREQUENCY_VALUES.map((value) => (
                    <Option key={value} value={value}>
                      {digestFrequencyLabels[value]}
                    </Option>
                  ))}
                </Select>
              </Form.Item>
            </Col>
          </Row>

          <Divider style={{ margin: '16px 0' }} />

          <Row gutter={24}>
            <Col span={12}>
              <Form.Item
                name="metricChangeAlerts"
                label={t.settings.metricChangeAlerts}
                valuePropName="checked"
                tooltip={t.settings.metricChangeAlertsTooltip}
              >
                <Switch />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item
                name="metricChangeThreshold"
                label={t.settings.changeThreshold}
                tooltip={t.settings.changeThresholdTooltip}
              >
                <Slider
                  min={5}
                  max={50}
                  step={5}
                  marks={{ 5: '5%', 20: '20%', 35: '35%', 50: '50%' }}
                />
              </Form.Item>
            </Col>
          </Row>
        </Card>

        {/* Action Buttons */}
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 12 }}>
          <Button
            icon={<UndoOutlined />}
            onClick={handleReset}
            disabled={!hasChanges}
          >
            {t.common.reset}
          </Button>
          <Button
            type="primary"
            icon={<SaveOutlined />}
            onClick={handleSave}
            loading={saving}
            disabled={!hasChanges}
          >
            {t.settings.savePreferences}
          </Button>
        </div>
      </Form>
    </div>
  );
}
