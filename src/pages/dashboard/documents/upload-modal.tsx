import { useState, useMemo } from 'react';
import {
  Modal,
  Form,
  Input,
  Select,
  Upload,
  Button,
  Space,
  Tag,
  Progress,
  Tabs,
  message,
  Typography,
} from 'antd';
import {
  InboxOutlined,
  FileTextOutlined,
  CheckCircleOutlined,
  LoadingOutlined,
  LinkOutlined,
  CloudDownloadOutlined,
} from '@ant-design/icons';
import type { UploadFile } from 'antd';
import { documentIntelApi, type IntelDocType } from '@/lib/api';
import { useApp } from '@/contexts/AppContext';

const { Dragger } = Upload;
const { Text } = Typography;

interface UploadModalProps {
  visible: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

const departmentOptions = [
  'Risk Management',
  'Compliance',
  'Operations',
  'Legal',
  'IT',
  'Finance',
  'HR',
  'Marketing',
  'Sales',
  'Customer Service',
];

const regionOptions = [
  'Taiwan',
  'Hong Kong',
  'Singapore',
  'Japan',
  'USA',
  'UK',
  'EU',
  'APAC',
  'Global',
];

export default function UploadModal({ visible, onClose, onSuccess }: UploadModalProps) {
  const [form] = Form.useForm();
  const [googleForm] = Form.useForm();
  const { t } = useApp();

  const docTypeOptions = useMemo(() => [
    { value: 'contract' as IntelDocType, label: t.documentIntelligence.docTypeContract, color: 'blue' },
    { value: 'policy' as IntelDocType, label: t.documentIntelligence.docTypePolicy, color: 'green' },
    { value: 'manual' as IntelDocType, label: t.documentIntelligence.docTypeManual, color: 'purple' },
    { value: 'report' as IntelDocType, label: t.documentIntelligence.docTypeReport, color: 'orange' },
    { value: 'kyc' as IntelDocType, label: t.documentIntelligence.docTypeKyc, color: 'red' },
  ], [t]);

  const [activeTab, setActiveTab] = useState('upload');
  const [fileList, setFileList] = useState<UploadFile[]>([]);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [processingDocId, setProcessingDocId] = useState<string | null>(null);
  const [processingStatus, setProcessingStatus] = useState<string | null>(null);
  const [importing, setImporting] = useState(false);

  const handleUpload = async () => {
    try {
      const values = await form.validateFields();
      if (fileList.length === 0) {
        message.warning(t.documentIntelligence.selectFileWarning);
        return;
      }

      setUploading(true);
      setUploadProgress(0);

      const formData = new FormData();
      const file = fileList[0] as any;
      formData.append('file', file.originFileObj || file);
      formData.append('title', values.title);
      formData.append('docType', values.docType);
      if (values.departments?.length) {
        formData.append('departments', JSON.stringify(values.departments));
      }
      if (values.regions?.length) {
        formData.append('regions', JSON.stringify(values.regions));
      }

      // Upload the file
      setUploadProgress(30);
      const response = await documentIntelApi.upload(formData);
      setUploadProgress(60);

      if (response.data?.success && (response.data?.data?.id || response.data?.documentId)) {
        const docId = response.data.data?.id || response.data.documentId;
        setProcessingDocId(docId);
        setProcessingStatus('processing');

        // Poll for processing status
        await pollProcessingStatus(docId);
      } else {
        message.success(t.documentIntelligence.uploadSuccess);
        handleReset();
        onSuccess();
      }
    } catch (error: any) {
      console.error('Upload failed:', error);
      const rawErr = error.response?.data?.error;
      const errorMsg = (typeof rawErr === 'object' ? rawErr?.message : rawErr) || error.message || 'Upload failed';
      message.error(errorMsg);
      setUploading(false);
    }
  };

  const handleGoogleImport = async () => {
    try {
      const values = await googleForm.validateFields();
      setImporting(true);

      const response = await documentIntelApi.importFromUrl({
        url: values.url,
        title: values.title || undefined,
        docType: values.docType || undefined,
        departments: values.departments?.length ? values.departments : undefined,
      });

      if (response.data?.success) {
        const docId = response.data.data?.id;
        message.success(t.knowledge.importSuccess);
        if (docId) {
          setProcessingDocId(docId);
          setProcessingStatus('processing');
          await pollProcessingStatus(docId);
        } else {
          handleReset();
          onSuccess();
        }
      }
    } catch (error: any) {
      console.error('Google import failed:', error);
      const rawErr = error.response?.data?.error;
      const errorMsg = (typeof rawErr === 'object' ? rawErr?.message : rawErr) || error.message || t.knowledge.importFailed;
      message.error(errorMsg);
    } finally {
      setImporting(false);
    }
  };

  const pollProcessingStatus = async (docId: string) => {
    let attempts = 0;
    const maxAttempts = 60; // 5 minutes at 5-second intervals
    const pollInterval = 5000;

    const poll = async () => {
      try {
        const statusRes = await documentIntelApi.getStatus(docId);
        const status = statusRes.data?.data?.status;
        const progress = statusRes.data?.data?.progress;

        if (status === 'completed') {
          setUploadProgress(100);
          setProcessingStatus('completed');
          setUploading(false);
          message.success(t.documentIntelligence.processedSuccess);
          setTimeout(() => {
            handleReset();
            onSuccess();
          }, 1500);
          return;
        }

        if (status === 'failed') {
          setProcessingStatus('failed');
          setUploading(false);
          message.error(t.documentIntelligence.processingFailedMsg);
          return;
        }

        // Still processing
        if (progress) {
          setUploadProgress(60 + Math.floor(progress * 0.4));
        }

        attempts++;
        if (attempts < maxAttempts) {
          setTimeout(poll, pollInterval);
        } else {
          setProcessingStatus('timeout');
          setUploading(false);
          message.warning(t.documentIntelligence.processingTimeout);
          handleReset();
          onSuccess();
        }
      } catch (error) {
        console.error('Failed to poll status:', error);
        attempts++;
        if (attempts < maxAttempts) {
          setTimeout(poll, pollInterval);
        }
      }
    };

    poll();
  };

  const handleReset = () => {
    form.resetFields();
    googleForm.resetFields();
    setFileList([]);
    setUploadProgress(0);
    setProcessingDocId(null);
    setProcessingStatus(null);
    setUploading(false);
    setImporting(false);
    setActiveTab('upload');
  };

  const handleClose = () => {
    // Block close only during the initial HTTP upload
    if ((uploading || importing) && !processingDocId) return;

    // If still polling, let processing continue server-side
    if (processingDocId && processingStatus === 'processing') {
      message.info(t.documentIntelligence.processInBackground);
      onSuccess(); // Refresh table to show "processing" status
    }

    handleReset();
    onClose();
  };

  const renderFooter = () => {
    if (processingStatus === 'completed') {
      return (
        <Button type="primary" icon={<CheckCircleOutlined />} onClick={handleClose}>
          {t.documentIntelligence.doneBtn}
        </Button>
      );
    }
    if (processingStatus === 'failed') {
      return (
        <Button onClick={handleClose}>
          {t.common.close}
        </Button>
      );
    }
    if (processingDocId && processingStatus === 'processing') {
      return (
        <Button type="primary" onClick={handleClose}>
          {t.documentIntelligence.processInBackground}
        </Button>
      );
    }

    if (activeTab === 'google') {
      return (
        <Space>
          <Button onClick={handleClose} disabled={importing}>
            {t.common.cancel}
          </Button>
          <Button
            type="primary"
            icon={<CloudDownloadOutlined />}
            onClick={handleGoogleImport}
            loading={importing}
          >
            {t.knowledge.importDocument}
          </Button>
        </Space>
      );
    }

    return (
      <Space>
        <Button onClick={handleClose} disabled={uploading && !processingDocId}>
          {t.common.cancel}
        </Button>
        <Button
          type="primary"
          onClick={handleUpload}
          loading={uploading}
          disabled={uploading || fileList.length === 0}
        >
          {uploading ? t.documentIntelligence.uploadingBtn : t.documentIntelligence.uploadAndProcessBtn}
        </Button>
      </Space>
    );
  };

  return (
    <Modal
      title={
        <Space>
          <FileTextOutlined />
          <span>{t.documentIntelligence.uploadTitle}</span>
        </Space>
      }
      open={visible}
      onCancel={handleClose}
      width={600}
      className="b2b-modal"
      footer={renderFooter()}
    >
      {/* Progress Section */}
      {(uploading || importing || processingStatus) && (
        <div style={{ marginBottom: 24 }}>
          <Progress
            percent={uploadProgress}
            status={
              processingStatus === 'failed'
                ? 'exception'
                : processingStatus === 'completed'
                ? 'success'
                : 'active'
            }
            strokeColor={{
              '0%': '#108ee9',
              '100%': '#87d068',
            }}
          />
          <div style={{ textAlign: 'center', marginTop: 8 }}>
            {processingStatus === 'processing' && (
              <Space>
                <LoadingOutlined />
                <Text type="secondary">{t.documentIntelligence.processingDoc}</Text>
              </Space>
            )}
            {processingStatus === 'completed' && (
              <Space>
                <CheckCircleOutlined style={{ color: '#52c41a' }} />
                <Text type="success">{t.documentIntelligence.processedSuccess}</Text>
              </Space>
            )}
            {processingStatus === 'failed' && (
              <Text type="danger">{t.documentIntelligence.processingFailedMsg}</Text>
            )}
          </div>
        </div>
      )}

      <Tabs
        activeKey={activeTab}
        onChange={setActiveTab}
        items={[
          {
            key: 'upload',
            label: (
              <Space>
                <InboxOutlined />
                {t.knowledge.uploadFile}
              </Space>
            ),
            children: (
              <Form
                form={form}
                layout="vertical"
                disabled={uploading}
                initialValues={{ docType: 'report' }}
              >
                {/* File Upload */}
                <Form.Item label={t.documentIntelligence.fileLabel} required>
                  <Dragger
                    fileList={fileList}
                    onChange={({ fileList: newFileList }) => {
                      setFileList(newFileList.slice(-1));
                    }}
                    beforeUpload={() => false}
                    accept=".pdf,.docx,.txt,.md"
                    maxCount={1}
                    disabled={uploading}
                  >
                    <p className="ant-upload-drag-icon">
                      <InboxOutlined />
                    </p>
                    <p className="ant-upload-text">{t.documentIntelligence.dragText}</p>
                    <p className="ant-upload-hint">
                      {t.documentIntelligence.dragHint}
                    </p>
                  </Dragger>
                </Form.Item>

                {/* Title */}
                <Form.Item
                  name="title"
                  label={t.documentIntelligence.docTitleLabel}
                  rules={[{ required: true, message: t.documentIntelligence.docTitleRequired }]}
                >
                  <Input placeholder={t.documentIntelligence.docTitlePlaceholder} maxLength={200} showCount />
                </Form.Item>

                {/* Document Type */}
                <Form.Item
                  name="docType"
                  label={t.documentIntelligence.docTypeLabel}
                  rules={[{ required: true, message: t.documentIntelligence.docTypeRequired }]}
                >
                  <Select placeholder={t.documentIntelligence.docTypePlaceholder}>
                    {docTypeOptions.map((opt) => (
                      <Select.Option key={opt.value} value={opt.value}>
                        <Tag color={opt.color} style={{ marginRight: 8 }}>
                          {opt.label}
                        </Tag>
                      </Select.Option>
                    ))}
                  </Select>
                </Form.Item>

                {/* Departments */}
                <Form.Item name="departments" label={t.documentIntelligence.departmentsLabel}>
                  <Select
                    mode="multiple"
                    placeholder={t.documentIntelligence.departmentsPlaceholder}
                    allowClear
                    options={departmentOptions.map((d) => ({ value: d, label: d }))}
                  />
                </Form.Item>

                {/* Regions */}
                <Form.Item name="regions" label={t.documentIntelligence.regionsLabel}>
                  <Select
                    mode="multiple"
                    placeholder={t.documentIntelligence.regionsPlaceholder}
                    allowClear
                    options={regionOptions.map((r) => ({ value: r, label: r }))}
                  />
                </Form.Item>
              </Form>
            ),
          },
          {
            key: 'google',
            label: (
              <Space>
                <LinkOutlined />
                {t.knowledge.importFromUrl}
              </Space>
            ),
            children: (
              <Form
                form={googleForm}
                layout="vertical"
                disabled={importing}
                initialValues={{ docType: 'report' }}
              >
                {/* URL */}
                <Form.Item
                  name="url"
                  label={t.knowledge.googleImport}
                  rules={[
                    { required: true, message: t.knowledge.pleaseEnterUrl },
                  ]}
                >
                  <Input
                    placeholder="https://docs.google.com/document/d/... or https://docs.google.com/spreadsheets/d/..."
                    prefix={<LinkOutlined style={{ color: '#bfbfbf' }} />}
                  />
                </Form.Item>

                <Text type="secondary" style={{ display: 'block', marginTop: -16, marginBottom: 16, fontSize: 12 }}>
                  {t.knowledge.googleShareHint}
                </Text>

                {/* Title (optional) */}
                <Form.Item
                  name="title"
                  label={t.knowledge.titleOptional}
                >
                  <Input placeholder={t.documentIntelligence.docTitlePlaceholder} maxLength={200} showCount />
                </Form.Item>

                {/* Document Type */}
                <Form.Item
                  name="docType"
                  label={t.documentIntelligence.docTypeLabel}
                >
                  <Select placeholder={t.documentIntelligence.docTypePlaceholder}>
                    {docTypeOptions.map((opt) => (
                      <Select.Option key={opt.value} value={opt.value}>
                        <Tag color={opt.color} style={{ marginRight: 8 }}>
                          {opt.label}
                        </Tag>
                      </Select.Option>
                    ))}
                  </Select>
                </Form.Item>

                {/* Departments */}
                <Form.Item name="departments" label={t.documentIntelligence.departmentsLabel}>
                  <Select
                    mode="multiple"
                    placeholder={t.documentIntelligence.departmentsPlaceholder}
                    allowClear
                    options={departmentOptions.map((d) => ({ value: d, label: d }))}
                  />
                </Form.Item>
              </Form>
            ),
          },
        ]}
      />
    </Modal>
  );
}
