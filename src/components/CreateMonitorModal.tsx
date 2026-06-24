import { useState, useEffect } from 'react';
import {
  Modal,
  Form,
  Input,
  Select,
  Checkbox,
  TimePicker,
  Space,
  Typography,
  Divider,
  Tag,
  message,
  Alert,
  Spin,
  Collapse,
} from 'antd';
import {
  AlertOutlined,
  ClockCircleOutlined,
  MailOutlined,
  SlackOutlined,
  RobotOutlined,
  LineChartOutlined,
  AimOutlined,
  BulbOutlined,
  WarningOutlined,
  CheckCircleOutlined,
  InfoCircleOutlined,
  SwapOutlined,
  CodeOutlined,
} from '@ant-design/icons';
import { useApp } from '@/contexts/AppContext';
import {
  monitoringApi,
  type CreateMonitorPayload,
  type TimeRangeInfo,
  type DynamicTimeWindow,
  type TimeWindowOptions,
  type TransformedSqlPreview,
  isAiTimeWindow,
} from '@/lib/api';
import dayjs from 'dayjs';

const { TextArea } = Input;
const { Text } = Typography;

interface CreateMonitorModalProps {
  visible: boolean;
  onClose: () => void;
  onSuccess?: () => void;
  initialData: {
    originalQuestion: string;
    sqlQuery: string;
    workflowId?: string;
    databaseConnectionId?: string;
    conversationId?: string;
  };
}

export default function CreateMonitorModal({
  visible,
  onClose,
  onSuccess,
  initialData,
}: CreateMonitorModalProps) {
  const { locale, t } = useApp();
  const [form] = Form.useForm();
  const [submitting, setSubmitting] = useState(false);
  const [timeRangeInfo, setTimeRangeInfo] = useState<TimeRangeInfo | null>(null);
  const [timeWindowOptions, setTimeWindowOptions] = useState<TimeWindowOptions | null>(null);
  const [selectedTimeWindow, setSelectedTimeWindow] = useState<DynamicTimeWindow>('none');
  const [sqlPreview, setSqlPreview] = useState<TransformedSqlPreview | null>(null);
  const [analyzingTimeRange, setAnalyzingTimeRange] = useState(false);
  const [loadingPreview, setLoadingPreview] = useState(false);

  // Analyze SQL time range when modal opens or SQL changes
  useEffect(() => {
    if (visible && initialData.sqlQuery) {
      analyzeTimeRange(initialData.sqlQuery);
      setSelectedTimeWindow('none');
      setSqlPreview(null);
    } else {
      setTimeRangeInfo(null);
      setTimeWindowOptions(null);
      setSqlPreview(null);
    }
  }, [visible, initialData.sqlQuery]);

  // Fetch SQL preview when time window changes
  useEffect(() => {
    if (selectedTimeWindow && selectedTimeWindow !== 'none' && initialData.sqlQuery) {
      fetchSqlPreview(initialData.sqlQuery, selectedTimeWindow);
    } else {
      setSqlPreview(null);
    }
  }, [selectedTimeWindow, initialData.sqlQuery]);

  const analyzeTimeRange = async (sql: string) => {
    try {
      setAnalyzingTimeRange(true);
      // First get the basic time range analysis
      const response = await monitoringApi.analyzeSql(sql);
      if (response.data?.data?.timeRangeInfo) {
        setTimeRangeInfo(response.data.data.timeRangeInfo);
      }

      // Fetch all time window options including AI options
      try {
        const optionsResponse = await monitoringApi.getTimeWindowOptions();
        if (optionsResponse.data?.data?.options) {
          setTimeWindowOptions(optionsResponse.data.data.options);
        }
      } catch {
        // Fallback to basic options from analyze response
        if (response.data?.data?.timeWindowOptions) {
          setTimeWindowOptions(response.data.data.timeWindowOptions);
        }
      }
    } catch (error) {
      console.error('Failed to analyze time range:', error);
    } finally {
      setAnalyzingTimeRange(false);
    }
  };

  const fetchSqlPreview = async (sql: string, timeWindow: DynamicTimeWindow) => {
    try {
      setLoadingPreview(true);

      // Check if this is an AI time window
      if (isAiTimeWindow(timeWindow)) {
        // Use AI transformation preview
        const response = await monitoringApi.previewSqlAi(
          sql,
          timeWindow,
          initialData.originalQuestion
        );
        if (response.data?.data) {
          setSqlPreview({
            originalPatterns: [], // AI preview doesn't return patterns
            transformedSql: response.data.data.transformedSql,
            hasChanges: response.data.data.hasChanges,
          });
        }
      } else {
        // Use regex-based transformation preview
        const response = await monitoringApi.previewSql(sql, timeWindow);
        if (response.data?.data) {
          setSqlPreview(response.data.data);
        }
      }
    } catch (error) {
      console.error('Failed to fetch SQL preview:', error);
    } finally {
      setLoadingPreview(false);
    }
  };

  const handleSubmit = async (values: any) => {
    try {
      setSubmitting(true);

      const time = values.time as dayjs.Dayjs;
      const emails = values.emailRecipients
        ? values.emailRecipients.split(',').map((e: string) => e.trim()).filter(Boolean)
        : [];
      const slackChannels = values.slackChannels
        ? values.slackChannels.split(',').map((c: string) => c.trim()).filter(Boolean)
        : [];

      const channels: string[] = [];
      if (values.emailEnabled && emails.length > 0) channels.push('email');
      if (values.slackEnabled && slackChannels.length > 0) channels.push('slack');

      const payload: CreateMonitorPayload = {
        name: values.name,
        originalQuestion: initialData.originalQuestion,
        sqlQuery: initialData.sqlQuery,
        workflowId: initialData.workflowId,
        databaseConnectionId: initialData.databaseConnectionId,
        conversationId: initialData.conversationId,
        schedule: {
          type: values.scheduleType,
          hour: time?.hour() || 0,
          minute: time?.minute() || 0,
          dayOfWeek: values.dayOfWeek,
        },
        aiFeatures: {
          anomalyDetection: values.anomalyDetection !== false,
          trendPrediction: values.trendPrediction !== false,
          rootCauseAnalysis: values.rootCauseAnalysis !== false,
          actionRecommendation: values.actionRecommendation !== false,
        },
        notifications: {
          channels,
          recipients: {
            emails,
            slackChannels,
          },
          severityThreshold: values.severityThreshold || 'medium',
        },
        useDefaultLlm: values.useDefaultLlm !== false,
        dynamicTimeWindow: selectedTimeWindow, // Include dynamic time window setting
      };

      await monitoringApi.createFromQuery(payload);

      message.success(t.monitoring.monitorCreated);
      form.resetFields();
      onClose();
      onSuccess?.();
    } catch (error: any) {
      console.error('Failed to create monitor:', error);
      message.error(
        error.response?.data?.error || t.monitoring.failedToCreateMonitor
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      title={
        <Space>
          <AlertOutlined style={{ color: '#1890ff' }} />
          {t.monitoring.setAsAiMonitor}
        </Space>
      }
      open={visible}
      onCancel={onClose}
      onOk={() => form.submit()}
      okText={t.monitoring.createMonitorButton}
      cancelText={t.common.cancel}
      confirmLoading={submitting}
      width={600}
      destroyOnHidden
    >
      <Form
        form={form}
        layout="vertical"
        onFinish={handleSubmit}
        initialValues={{
          name: initialData.originalQuestion.slice(0, 50),
          scheduleType: 'daily',
          time: dayjs().hour(10).minute(0),
          anomalyDetection: true,
          trendPrediction: true,
          rootCauseAnalysis: true,
          actionRecommendation: true,
          severityThreshold: 'medium',
          useDefaultLlm: true,
          emailEnabled: false,
          slackEnabled: false,
        }}
      >
        {/* Monitor Name */}
        <Form.Item
          name="name"
          label={t.monitoring.monitorName}
          rules={[{ required: true, message: t.monitoring.monitorNameRequired }]}
        >
          <Input placeholder={t.monitoring.monitorNamePlaceholder} />
        </Form.Item>

        {/* Original Question (readonly) */}
        <Form.Item label={t.monitoring.originalQuestion}>
          <TextArea
            value={initialData.originalQuestion}
            readOnly
            rows={2}
            style={{ backgroundColor: '#f5f5f5' }}
          />
        </Form.Item>

        {/* SQL Query Preview */}
        <Form.Item label={t.monitoring.sqlQueryAutoDetected}>
          <pre
            style={{
              padding: 12,
              backgroundColor: '#f5f5f5',
              borderRadius: 4,
              fontSize: 12,
              maxHeight: 100,
              overflow: 'auto',
              margin: 0,
            }}
          >
            {initialData.sqlQuery}
          </pre>
        </Form.Item>

        {/* Time Range Analysis */}
        {analyzingTimeRange ? (
          <div style={{ textAlign: 'center', padding: 12 }}>
            <Spin size="small" />
            <Text type="secondary" style={{ marginLeft: 8 }}>
              {t.monitoring.timeRangeAnalyzing}
            </Text>
          </div>
        ) : timeRangeInfo && (
          <div style={{ marginBottom: 16 }}>
            {/* Time Range Type Badge */}
            <Space style={{ marginBottom: 8 }}>
              <Text strong>
                {t.monitoring.timeRangeTypeLabel}
              </Text>
              {timeRangeInfo.type === 'relative' && (
                <Tag icon={<CheckCircleOutlined />} color="success">
                  {t.monitoring.timeRangeRelative}
                </Tag>
              )}
              {timeRangeInfo.type === 'absolute' && (
                <Tag icon={<WarningOutlined />} color="warning">
                  {t.monitoring.timeRangeAbsolute}
                </Tag>
              )}
              {timeRangeInfo.type === 'mixed' && (
                <Tag icon={<InfoCircleOutlined />} color="processing">
                  {t.monitoring.timeRangeMixed}
                </Tag>
              )}
              {timeRangeInfo.type === 'unknown' && (
                <Tag icon={<InfoCircleOutlined />} color="default">
                  {t.monitoring.timeRangeUnknown}
                </Tag>
              )}
            </Space>

            {/* Warning Alert */}
            {timeRangeInfo.warning && (
              <Alert
                type="warning"
                showIcon
                message={
                  locale === 'en'
                    ? timeRangeInfo.warning
                    : timeRangeInfo.type === 'absolute'
                      ? t.monitoring.absoluteDateWarningZh
                      : t.monitoring.mixedDateWarningZh
                }
                description={
                  timeRangeInfo.warningDetails && (
                    <ul style={{ margin: '8px 0 0 0', paddingLeft: 20 }}>
                      {timeRangeInfo.warningDetails.map((detail, index) => (
                        <li key={index}>
                          <Text type="secondary" style={{ fontSize: 12 }}>
                            {locale === 'en'
                              ? detail
                              : index === 0
                                ? t.monitoring.suggestRelativeDatesZh
                                : t.monitoring.fixedDatesNoteZh}
                          </Text>
                        </li>
                      ))}
                    </ul>
                  )
                }
                style={{ marginBottom: 8 }}
              />
            )}

            {/* Detected Patterns (collapsed by default) */}
            {timeRangeInfo.detectedPatterns.length > 0 && (
              <Text type="secondary" style={{ fontSize: 11 }}>
                {t.monitoring.detectedPatternsLabel}
                {timeRangeInfo.detectedPatterns.slice(0, 3).join(', ')}
                {timeRangeInfo.detectedPatterns.length > 3 && ` (+${timeRangeInfo.detectedPatterns.length - 3})`}
              </Text>
            )}

            {/* Dynamic Time Window Selector - Always show for all SQL types */}
            {timeWindowOptions && (
              <div style={{ marginTop: 12, padding: 12, backgroundColor: '#f0f5ff', borderRadius: 8 }}>
                <Space direction="vertical" style={{ width: '100%' }}>
                  <Space>
                    <ClockCircleOutlined style={{ color: '#1890ff' }} />
                    <Text strong style={{ color: '#1890ff' }}>
                      {t.monitoring.timeWindowSelectionTitle}
                    </Text>
                  </Space>

                  <Text type="secondary" style={{ fontSize: 12 }}>
                    {t.monitoring.timeWindowSelectionDesc}
                  </Text>

                  <Select
                    value={selectedTimeWindow}
                    onChange={(value: DynamicTimeWindow) => setSelectedTimeWindow(value)}
                    style={{ width: '100%' }}
                  >
                    {/* Regular time window options */}
                    <Select.OptGroup label={t.monitoring.standardRegexLabel}>
                      {Object.entries(timeWindowOptions)
                        .filter(([key]) => !key.startsWith('ai_'))
                        .map(([key, config]) => (
                          <Select.Option key={key} value={key}>
                            <Space>
                              {config.label[locale === 'en' ? 'en' : 'zh']}
                              {config.recommended && config.recommended.length > 0 && (
                                <Tag color="blue" style={{ fontSize: 10 }}>
                                  {t.monitoring.recommendedFor}
                                  {config.recommended.join(', ')}
                                </Tag>
                              )}
                            </Space>
                          </Select.Option>
                        ))}
                    </Select.OptGroup>
                    {/* AI-assisted time window options */}
                    <Select.OptGroup label={t.monitoring.aiAssistedLabel}>
                      {Object.entries(timeWindowOptions)
                        .filter(([key]) => key.startsWith('ai_'))
                        .map(([key, config]) => (
                          <Select.Option key={key} value={key}>
                            <Space>
                              {config.label[locale === 'en' ? 'en' : 'zh']}
                              <Tag color="purple" style={{ fontSize: 10 }}>
                                AI
                              </Tag>
                            </Space>
                          </Select.Option>
                        ))}
                    </Select.OptGroup>
                  </Select>

                  {/* SQL Preview - show for absolute/mixed dates only when transformed */}
                  {loadingPreview && (
                    <div style={{ textAlign: 'center', padding: 8 }}>
                      <Spin size="small" />
                      <Text type="secondary" style={{ marginLeft: 8 }}>
                        {t.monitoring.generatingPreviewMsg}
                      </Text>
                    </div>
                  )}

                  {sqlPreview && sqlPreview.hasChanges && (
                    <Collapse
                      size="small"
                      items={[
                        {
                          key: '1',
                          label: (
                            <Space>
                              <CodeOutlined />
                              <Text style={{ fontSize: 12 }}>
                                {t.monitoring.previewTransformedSqlLabel}
                              </Text>
                              <Tag color="green" style={{ fontSize: 10 }}>
                                {t.monitoring.dynamicTag}
                              </Tag>
                            </Space>
                          ),
                          children: (
                            <pre
                              style={{
                                padding: 8,
                                backgroundColor: '#f5f5f5',
                                borderRadius: 4,
                                fontSize: 11,
                                maxHeight: 150,
                                overflow: 'auto',
                                margin: 0,
                                whiteSpace: 'pre-wrap',
                                wordBreak: 'break-all',
                              }}
                            >
                              {sqlPreview.transformedSql}
                            </pre>
                          ),
                        },
                      ]}
                    />
                  )}

                  {selectedTimeWindow !== 'none' && (
                    <Alert
                      type={isAiTimeWindow(selectedTimeWindow) ? 'info' : 'success'}
                      showIcon
                      message={
                        isAiTimeWindow(selectedTimeWindow)
                          ? t.monitoring.aiTransformNote
                          : t.monitoring.sqlDynamicUpdateInfo.replace(
                              '{timeWindow}',
                              locale === 'en'
                                ? timeWindowOptions[selectedTimeWindow]?.label.en.toLowerCase()
                                : timeWindowOptions[selectedTimeWindow]?.label.zh
                            )
                      }
                      description={
                        isAiTimeWindow(selectedTimeWindow)
                          ? t.monitoring.aiTransformDescription
                          : undefined
                      }
                      style={{ marginTop: 8 }}
                    />
                  )}
                </Space>
              </div>
            )}
          </div>
        )}

        <Divider />

        {/* Schedule Section */}
        <Text strong style={{ display: 'block', marginBottom: 12 }}>
          <ClockCircleOutlined /> {t.monitoring.executionScheduleTitle}
        </Text>

        <Space style={{ marginBottom: 16 }}>
          <Form.Item
            name="scheduleType"
            noStyle
            rules={[{ required: true }]}
          >
            <Select style={{ width: 120 }}>
              <Select.Option value="hourly">{t.monitoring.scheduleHourly}</Select.Option>
              <Select.Option value="daily">{t.monitoring.scheduleDaily}</Select.Option>
              <Select.Option value="weekly">{t.monitoring.scheduleWeekly}</Select.Option>
            </Select>
          </Form.Item>

          <Form.Item name="time" noStyle>
            <TimePicker format="HH:mm" />
          </Form.Item>

          <Form.Item
            noStyle
            shouldUpdate={(prev, curr) => prev.scheduleType !== curr.scheduleType}
          >
            {({ getFieldValue }) =>
              getFieldValue('scheduleType') === 'weekly' ? (
                <Form.Item name="dayOfWeek" noStyle>
                  <Select style={{ width: 120 }} placeholder={t.monitoring.dayPlaceholder}>
                    {[
                      { value: 0, label: t.monitoring.sundayFull },
                      { value: 1, label: t.monitoring.mondayFull },
                      { value: 2, label: t.monitoring.tuesdayFull },
                      { value: 3, label: t.monitoring.wednesdayFull },
                      { value: 4, label: t.monitoring.thursdayFull },
                      { value: 5, label: t.monitoring.fridayFull },
                      { value: 6, label: t.monitoring.saturdayFull },
                    ].map((d) => (
                      <Select.Option key={d.value} value={d.value}>
                        {d.label}
                      </Select.Option>
                    ))}
                  </Select>
                </Form.Item>
              ) : null
            }
          </Form.Item>
        </Space>

        <Divider />

        {/* AI Features */}
        <Text strong style={{ display: 'block', marginBottom: 12 }}>
          <RobotOutlined /> {t.monitoring.aiFeaturesLabel}
        </Text>

        <Space wrap style={{ marginBottom: 16 }}>
          <Form.Item name="anomalyDetection" valuePropName="checked" noStyle>
            <Checkbox>
              <Tag icon={<AlertOutlined />} color="blue">
                {t.monitoring.anomalyDetection}
              </Tag>
            </Checkbox>
          </Form.Item>
          <Form.Item name="trendPrediction" valuePropName="checked" noStyle>
            <Checkbox>
              <Tag icon={<LineChartOutlined />} color="blue">
                {t.monitoring.trendPrediction}
              </Tag>
            </Checkbox>
          </Form.Item>
          <Form.Item name="rootCauseAnalysis" valuePropName="checked" noStyle>
            <Checkbox>
              <Tag icon={<AimOutlined />} color="blue">
                {t.monitoring.rootCauseAnalysis}
              </Tag>
            </Checkbox>
          </Form.Item>
          <Form.Item name="actionRecommendation" valuePropName="checked" noStyle>
            <Checkbox>
              <Tag icon={<BulbOutlined />} color="blue">
                {t.monitoring.actionRecommendation}
              </Tag>
            </Checkbox>
          </Form.Item>
        </Space>

        <Divider />

        {/* Notification Settings */}
        <Text strong style={{ display: 'block', marginBottom: 12 }}>
          {t.monitoring.notificationSettings}
        </Text>

        <Space direction="vertical" style={{ width: '100%' }}>
          <Space>
            <Form.Item name="emailEnabled" valuePropName="checked" noStyle>
              <Checkbox>
                <MailOutlined /> {t.monitoring.emailChannelLabel}
              </Checkbox>
            </Form.Item>
            <Form.Item name="slackEnabled" valuePropName="checked" noStyle>
              <Checkbox>
                <SlackOutlined /> {t.monitoring.slackChannelLabel}
              </Checkbox>
            </Form.Item>
          </Space>

          <Form.Item
            noStyle
            shouldUpdate={(prev, curr) => prev.emailEnabled !== curr.emailEnabled}
          >
            {({ getFieldValue }) =>
              getFieldValue('emailEnabled') ? (
                <Form.Item
                  name="emailRecipients"
                  label={t.monitoring.emailRecipientsCommaSeparated}
                >
                  <Input placeholder="user1@example.com, user2@example.com" />
                </Form.Item>
              ) : null
            }
          </Form.Item>

          <Form.Item
            noStyle
            shouldUpdate={(prev, curr) => prev.slackEnabled !== curr.slackEnabled}
          >
            {({ getFieldValue }) =>
              getFieldValue('slackEnabled') ? (
                <Form.Item
                  name="slackChannels"
                  label={t.monitoring.slackChannelsCommaSeparated}
                >
                  <Input placeholder="#alerts, #ops-team" />
                </Form.Item>
              ) : null
            }
          </Form.Item>

          <Form.Item
            name="severityThreshold"
            label={t.monitoring.alertThresholdDesc}
          >
            <Select style={{ width: 200 }}>
              <Select.Option value="low">
                <Tag color="green">🟢</Tag> {t.monitoring.lowSeverityLabel}
              </Select.Option>
              <Select.Option value="medium">
                <Tag color="gold">🟡</Tag> {t.monitoring.mediumSeverityLabel}
              </Select.Option>
              <Select.Option value="high">
                <Tag color="orange">🟠</Tag> {t.monitoring.highSeverityLabel}
              </Select.Option>
              <Select.Option value="critical">
                <Tag color="red">🔴</Tag> {t.monitoring.criticalOnlyLabel}
              </Select.Option>
            </Select>
          </Form.Item>
        </Space>

        <Divider />

        {/* LLM Config */}
        <Form.Item name="useDefaultLlm" valuePropName="checked">
          <Checkbox>
            <RobotOutlined /> {t.monitoring.useSystemDefaultLlm}
          </Checkbox>
        </Form.Item>

        <Alert
          type="info"
          showIcon
          message={t.monitoring.monitorInfoAlert}
          style={{ marginTop: 8 }}
        />
      </Form>
    </Modal>
  );
}
