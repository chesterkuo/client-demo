import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import {
  Card,
  Form,
  Input,
  Switch,
  Button,
  Space,
  Typography,
  message,
  Divider,
  Radio,
  Select,
} from 'antd';
import {
  ArrowLeftOutlined,
  RocketOutlined,
  ToolOutlined,
  FileTextOutlined,
} from '@ant-design/icons';
import { useApp } from '@/contexts/AppContext';

const { Title, Text } = Typography;
const { TextArea } = Input;

export default function CreateWorkflowPage() {
  const navigate = useNavigate();
  const { locale, t } = useApp();
  const [form] = Form.useForm();
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (values: any) => {
    try {
      setSaving(true);
      const token = localStorage.getItem('token');

      const runtimeMode: 'flowise' | 'native' = values.runtimeMode === 'native' ? 'native' : 'flowise';
      const payload: Record<string, unknown> = {
        runtimeMode,
        name: values.name,
        description: values.description || null,
        category: values.category || null,
        department: values.department || null,
        isActive: values.isActive !== undefined ? values.isActive : true,
        engineerModeFlowId: values.engineerModeFlowId || null,
        engineerModeEnabled: values.engineerModeEnabled || false,
        acceptsPdfUpload: values.acceptsPdfUpload || false,
      };
      if (runtimeMode === 'flowise') {
        payload.id = values.flowiseId;
      } else {
        payload.nativePipeline = values.nativePipeline || 'user-mode';
      }

      const response = await fetch('/api/workflows', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error?.message || t.workflows.createFailed);
      }

      message.success(t.workflows.workflowCreated);
      navigate('/dashboard/workflows');
    } catch (err) {
      console.error('Create workflow error:', err);
      message.error(err instanceof Error ? err.message : t.workflows.createFailed);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Space direction="vertical" size="large" style={{ width: '100%' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <Link to="/dashboard/workflows">
          <Button icon={<ArrowLeftOutlined />}>
            {t.workflows.backToWorkflowList}
          </Button>
        </Link>
        <div style={{ flex: 1, textAlign: 'center' }}>
          <Title level={2} style={{ margin: 0 }}>
            {t.workflows.addNewWorkflow}
          </Title>
          <Text type="secondary">
            {t.workflows.addNewWorkflowSubtitle}
          </Text>
        </div>
        <div style={{ width: '120px' }}></div>
      </div>

      {/* Form */}
      <Card title={t.workflows.workflowDetailsTitle}>
        <Form
          form={form}
          layout="vertical"
          onFinish={handleSubmit}
          autoComplete="off"
          initialValues={{
            isActive: true,
            engineerModeEnabled: false,
            acceptsPdfUpload: false,
            runtimeMode: 'flowise',
            nativePipeline: 'user-mode',
          }}
        >
          <Form.Item
            label={t.workflows.runtimeModeLabel}
            name="runtimeMode"
            extra={
              <Text type="secondary">
                {t.workflows.runtimeModeHint}
              </Text>
            }
          >
            <Radio.Group>
              <Radio.Button value="flowise">{t.workflows.runtimeModeFlowise}</Radio.Button>
              <Radio.Button value="native">{t.workflows.runtimeModeNative}</Radio.Button>
            </Radio.Group>
          </Form.Item>

          <Form.Item
            noStyle
            shouldUpdate={(prev, curr) => prev.runtimeMode !== curr.runtimeMode}
          >
            {({ getFieldValue }) => {
              const isNative = getFieldValue('runtimeMode') === 'native';
              if (isNative) {
                return (
                  <Form.Item
                    label={t.workflows.nativePipelineLabel}
                    name="nativePipeline"
                    rules={[{ required: true }]}
                  >
                    <Select
                      size="large"
                      options={[
                        { value: 'user-mode', label: t.workflows.nativePipelineUserMode },
                        { value: 'engineer-mode', label: t.workflows.nativePipelineEngineerMode },
                      ]}
                    />
                  </Form.Item>
                );
              }
              return (
                <Form.Item
                  label={t.workflows.workflowIdLabel}
                  name="flowiseId"
                  rules={[
                    { required: true, message: t.workflows.workflowIdRequired },
                    {
                      pattern: /^[a-zA-Z0-9-_]+$/,
                      message: t.workflows.workflowIdInvalidFormat,
                    },
                  ]}
                  extra={
                    <Text type="secondary">
                      {t.workflows.workflowIdHint}
                    </Text>
                  }
                >
                  <Input
                    size="large"
                    placeholder="a1b2c3d4-e5f6-7g8h-9i0j-k1l2m3n4o5p6"
                  />
                </Form.Item>
              );
            }}
          </Form.Item>

          <Form.Item
            label={t.workflows.workflowName}
            name="name"
            rules={[
              { required: true, message: t.workflows.workflowNameRequired },
            ]}
          >
            <Input size="large" placeholder={t.workflows.workflowNamePlaceholder} />
          </Form.Item>

          <Form.Item
            label={t.workflows.descriptionLabel}
            name="description"
          >
            <TextArea
              rows={4}
              placeholder={t.workflows.descriptionPlaceholder}
            />
          </Form.Item>

          <Form.Item
            label={t.workflows.categoryLabel}
            name="category"
          >
            <Input placeholder={t.workflows.categoryPlaceholderExamples} />
          </Form.Item>

          <Form.Item
            label={t.workflows.departmentLabel}
            name="department"
          >
            <Input placeholder={t.workflows.departmentPlaceholderExamples} />
          </Form.Item>

          <Form.Item
            label={t.workflows.activeStatusLabel}
            name="isActive"
            valuePropName="checked"
            extra={
              <Text type="secondary">
                {t.workflows.activeStatusHint}
              </Text>
            }
          >
            <Switch
              checkedChildren={t.workflows.activeLabel}
              unCheckedChildren={t.workflows.inactiveLabel}
            />
          </Form.Item>

          {/* Training mode section is Flowise-specific (separate chatflow id).
              For native engine, the `nativePipeline` picker above already covers
              user-mode vs engineer-mode, so this section is hidden. */}
          <Form.Item
            noStyle
            shouldUpdate={(prev, curr) => prev.runtimeMode !== curr.runtimeMode}
          >
            {({ getFieldValue }) => getFieldValue('runtimeMode') === 'flowise' && (
              <>
                <Divider>
                  <Space>
                    <ToolOutlined />
                    {t.workflows.trainingModeOptional}
                  </Space>
                </Divider>

                <Form.Item
                  label={t.workflows.enableTrainingModeLabel}
                  name="engineerModeEnabled"
                  valuePropName="checked"
                  extra={
                    <Text type="secondary">
                      {t.workflows.trainingModeHint}
                    </Text>
                  }
                >
                  <Switch
                    checkedChildren={t.workflows.enabledLabel}
                    unCheckedChildren={t.workflows.disabledLabel}
                  />
                </Form.Item>
              </>
            )}
          </Form.Item>

          <Form.Item
            noStyle
            shouldUpdate={(prevValues, currentValues) =>
              prevValues.engineerModeEnabled !== currentValues.engineerModeEnabled ||
              prevValues.runtimeMode !== currentValues.runtimeMode
            }
          >
            {({ getFieldValue }) => {
              const isFlowise = getFieldValue('runtimeMode') === 'flowise';
              const showField = isFlowise && getFieldValue('engineerModeEnabled');
              return (
              <Form.Item
                label={t.workflows.trainingModeFlowIdLabel}
                name="engineerModeFlowId"
                rules={
                  showField
                    ? [
                        {
                          required: true,
                          message: t.workflows.trainingModeFlowIdRequired,
                        },
                        {
                          pattern: /^[a-zA-Z0-9-_]+$/,
                          message: t.workflows.trainingModeFlowIdInvalid
                        },
                      ]
                    : []
                }
                extra={
                  <Text type="secondary">
                    {t.workflows.trainingModeFlowIdHint}
                  </Text>
                }
                style={{ display: showField ? 'block' : 'none' }}
              >
                <Input
                  placeholder="e.g., b1c2d3e4-f5g6-7h8i-9j0k-l1m2n3o4p5q6"
                  disabled={!showField}
                />
              </Form.Item>
              );
            }}
          </Form.Item>

          <Divider>
            <Space>
              <FileTextOutlined />
              {t.workflows.pdfUploadOptional}
            </Space>
          </Divider>

          <Form.Item
            label={t.workflows.acceptPdfUploadLabel}
            name="acceptsPdfUpload"
            valuePropName="checked"
            extra={
              <Text type="secondary">
                {t.workflows.acceptPdfUploadHint}
              </Text>
            }
          >
            <Switch
              checkedChildren={t.workflows.enabledLabel}
              unCheckedChildren={t.workflows.disabledLabel}
            />
          </Form.Item>

          <Divider />

          <Form.Item>
            <Space>
              <Button
                type="primary"
                htmlType="submit"
                icon={<RocketOutlined />}
                loading={saving}
                size="large"
              >
                {t.workflows.addWorkflowButton}
              </Button>
              <Link to="/dashboard/workflows">
                <Button size="large">
                  {t.common.cancel}
                </Button>
              </Link>
            </Space>
          </Form.Item>
        </Form>
      </Card>
    </Space>
  );
}
