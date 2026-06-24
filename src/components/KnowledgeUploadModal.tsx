import { useState } from 'react';
import {
  Modal,
  Form,
  Input,
  Select,
  DatePicker,
  InputNumber,
  Upload,
  Button,
  message,
  Space,
  Typography,
  Alert,
  Divider,
  Row,
  Col,
  Tabs,
} from 'antd';
import {
  UploadOutlined,
  InboxOutlined,
  FileTextOutlined,
  TagsOutlined,
  UserOutlined,
  CheckCircleOutlined,
  LinkOutlined,
  GoogleOutlined,
} from '@ant-design/icons';
import type { UploadFile } from 'antd';
import { useApp } from '@/contexts/AppContext';
import { knowledgeApi, DocTypeOption } from '@/lib/api';

const { Dragger } = Upload;
const { Text } = Typography;

interface KnowledgeUploadModalProps {
  visible: boolean;
  onClose: () => void;
  onSuccess: () => void;
  docTypes: DocTypeOption[];
}

// Max file size: 50MB
const MAX_FILE_SIZE = 50 * 1024 * 1024;
const ALLOWED_TYPES = ['.pdf', '.docx', '.txt', '.md'];
const ALLOWED_MIME_TYPES = [
  'application/pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'text/plain',
  'text/markdown',
];

// Google Docs/Sheets URL patterns
const GOOGLE_DOCS_PATTERN = /docs\.google\.com\/document\/d\/[a-zA-Z0-9_-]+/;
const GOOGLE_SHEETS_PATTERN = /docs\.google\.com\/spreadsheets\/d\/[a-zA-Z0-9_-]+/;

export default function KnowledgeUploadModal({
  visible,
  onClose,
  onSuccess,
  docTypes,
}: KnowledgeUploadModalProps) {
  const { locale, t } = useApp();
  const [form] = Form.useForm();
  const [uploading, setUploading] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [fileList, setFileList] = useState<UploadFile[]>([]);
  const [activeTab, setActiveTab] = useState<'file' | 'url'>('file');
  const [urlValidating, setUrlValidating] = useState(false);

  // Handle file selection
  const handleBeforeUpload = (file: File) => {
    // Validate file type
    const isAllowedType =
      ALLOWED_MIME_TYPES.includes(file.type) ||
      ALLOWED_TYPES.some((ext) => file.name.toLowerCase().endsWith(ext));
    if (!isAllowedType) {
      message.error(
        t.knowledge.fileTypeNotAllowed.replace('{types}', ALLOWED_TYPES.join(', '))
      );
      return Upload.LIST_IGNORE;
    }

    // Validate file size
    if (file.size > MAX_FILE_SIZE) {
      message.error(t.knowledge.fileSizeTooLarge);
      return Upload.LIST_IGNORE;
    }

    setSelectedFile(file);
    // Auto-fill title from filename
    const fileName = file.name.replace(/\.[^/.]+$/, '');
    form.setFieldValue('title', fileName);

    return false; // Prevent auto upload
  };

  // Handle file removal
  const handleRemove = () => {
    setSelectedFile(null);
    setFileList([]);
    form.setFieldValue('title', '');
  };

  // Validate Google Docs/Sheets URL
  const validateGoogleUrl = (url: string): boolean => {
    if (!url) return false;
    try {
      const parsed = new URL(url);
      if (!['docs.google.com', 'drive.google.com'].includes(parsed.hostname)) {
        return false;
      }
      return GOOGLE_DOCS_PATTERN.test(url) || GOOGLE_SHEETS_PATTERN.test(url);
    } catch {
      return false;
    }
  };

  // Handle URL change - auto-fetch title
  const handleUrlChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const url = e.target.value;
    if (validateGoogleUrl(url)) {
      // Clear any previous title if it was auto-filled
      if (!form.getFieldValue('title')) {
        setUrlValidating(true);
        // Title will be fetched from backend during import
        setUrlValidating(false);
      }
    }
  };

  // Handle upload (file)
  const handleFileUpload = async () => {
    if (!selectedFile) {
      message.warning(t.knowledge.pleaseSelectFile);
      return;
    }

    try {
      const values = await form.validateFields();
      setUploading(true);

      const formData = new FormData();
      formData.append('file', selectedFile);
      formData.append('title', values.title);
      formData.append('docType', values.docType || 'MANUAL');

      if (values.departments && values.departments.length > 0) {
        formData.append('departments', JSON.stringify(values.departments));
      }
      if (values.regions && values.regions.length > 0) {
        formData.append('regions', JSON.stringify(values.regions));
      }
      if (values.productLines && values.productLines.length > 0) {
        formData.append('productLines', JSON.stringify(values.productLines));
      }
      if (values.relatedMetrics && values.relatedMetrics.length > 0) {
        formData.append('relatedMetrics', JSON.stringify(values.relatedMetrics));
      }
      if (values.effectiveDate) {
        formData.append('effectiveDate', values.effectiveDate.toISOString());
      }
      if (values.expiryDate) {
        formData.append('expiryDate', values.expiryDate.toISOString());
      }
      if (values.author) {
        formData.append('author', values.author);
      }
      if (values.approver) {
        formData.append('approver', values.approver);
      }
      if (values.authorityLevel) {
        formData.append('authorityLevel', String(values.authorityLevel));
      }

      await knowledgeApi.uploadDocument(formData);
      message.success(t.knowledge.uploadSuccess);
      handleClose();
      onSuccess();
    } catch (error: any) {
      console.error('Upload failed:', error);
      message.error(
        error.response?.data?.error || t.knowledge.uploadFailed
      );
    } finally {
      setUploading(false);
    }
  };

  // Handle URL import
  const handleUrlImport = async () => {
    try {
      const values = await form.validateFields();
      const url = values.url;

      if (!url || !validateGoogleUrl(url)) {
        message.error(t.knowledge?.invalidGoogleDocsUrl || 'Please enter a valid Google Docs URL');
        return;
      }

      setUploading(true);

      const data: any = {
        url,
        docType: values.docType || 'MANUAL',
      };

      if (values.title) data.title = values.title;
      if (values.departments?.length > 0) data.departments = values.departments;
      if (values.regions?.length > 0) data.regions = values.regions;
      if (values.productLines?.length > 0) data.productLines = values.productLines;
      if (values.relatedMetrics?.length > 0) data.relatedMetrics = values.relatedMetrics;
      if (values.effectiveDate) data.effectiveDate = values.effectiveDate.toISOString();
      if (values.expiryDate) data.expiryDate = values.expiryDate.toISOString();
      if (values.author) data.author = values.author;
      if (values.approver) data.approver = values.approver;
      if (values.authorityLevel) data.authorityLevel = values.authorityLevel;

      const result = await knowledgeApi.importFromUrl(data);
      message.success(
        (t.knowledge?.importSuccess || 'Document imported successfully') +
        ` (${result.data.chunkCount} chunks)`
      );
      handleClose();
      onSuccess();
    } catch (error: any) {
      console.error('Import failed:', error);
      const errorMessage = error.response?.data?.message || error.response?.data?.error || t.knowledge?.importFailed || 'Failed to import document';
      message.error(errorMessage);
    } finally {
      setUploading(false);
    }
  };

  // Handle submit based on active tab
  const handleSubmit = () => {
    if (activeTab === 'file') {
      handleFileUpload();
    } else {
      handleUrlImport();
    }
  };

  // Handle close
  const handleClose = () => {
    form.resetFields();
    setSelectedFile(null);
    setFileList([]);
    setActiveTab('file');
    onClose();
  };

  // Check if submit is disabled
  const isSubmitDisabled = activeTab === 'file' ? !selectedFile : false;

  return (
    <Modal
      title={
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <div style={{
            width: 40,
            height: 40,
            borderRadius: 10,
            background: 'linear-gradient(135deg, #1890ff, #69c0ff)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}>
            <UploadOutlined style={{ color: '#fff', fontSize: 18 }} />
          </div>
          <div>
            <div style={{ fontSize: 16, fontWeight: 600 }}>{t.knowledge.uploadTitle}</div>
            <Text type="secondary" style={{ fontSize: 12 }}>
              {t.knowledge.uploadHint}
            </Text>
          </div>
        </div>
      }
      open={visible}
      onCancel={handleClose}
      width={800}
      className="b2b-modal"
      footer={
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <Text type="secondary" style={{ fontSize: 12 }}>
            {activeTab === 'file'
              ? (selectedFile ? `📄 ${selectedFile.name}` : t.knowledge.selectFile)
              : (t.knowledge?.importFromUrl || 'Import from URL')}
          </Text>
          <Space>
            <Button onClick={handleClose}>
              {t.common.cancel}
            </Button>
            <Button
              type="primary"
              loading={uploading}
              icon={activeTab === 'file' ? <UploadOutlined /> : <LinkOutlined />}
              onClick={handleSubmit}
              disabled={isSubmitDisabled}
            >
              {activeTab === 'file' ? t.knowledge.uploadDocument : (t.knowledge?.importDocument || 'Import Document')}
            </Button>
          </Space>
        </div>
      }
    >
      <Form form={form} layout="vertical" initialValues={{ docType: 'MANUAL', authorityLevel: 3 }}>
        {/* Source Selection Tabs */}
        <Tabs
          activeKey={activeTab}
          onChange={(key) => setActiveTab(key as 'file' | 'url')}
          items={[
            {
              key: 'file',
              label: (
                <span>
                  <UploadOutlined /> {t.knowledge?.uploadFile || 'Upload File'}
                </span>
              ),
              children: (
                <div className="modal-section">
                  <div className="modal-section-header">
                    <FileTextOutlined style={{ color: '#1890ff' }} />
                    <span>{t.knowledge.selectFile}</span>
                  </div>
                  <Dragger
                    name="file"
                    fileList={fileList}
                    beforeUpload={handleBeforeUpload}
                    onRemove={handleRemove}
                    maxCount={1}
                    accept={ALLOWED_TYPES.join(',')}
                    onChange={({ fileList }) => setFileList(fileList)}
                    style={{ borderRadius: 12 }}
                  >
                    <p className="ant-upload-drag-icon">
                      <InboxOutlined style={{ color: '#1890ff', fontSize: 48 }} />
                    </p>
                    <p className="ant-upload-text" style={{ fontWeight: 500 }}>{t.knowledge.uploadDragText}</p>
                    <p className="ant-upload-hint" style={{ color: '#8c8c8c' }}>
                      {ALLOWED_TYPES.join(', ')} | {t.knowledge.uploadSizeLimit}
                    </p>
                  </Dragger>
                </div>
              ),
            },
            {
              key: 'url',
              label: (
                <span>
                  <LinkOutlined /> {t.knowledge?.importFromUrl || 'Import from URL'}
                </span>
              ),
              children: (
                <div className="modal-section">
                  <div className="modal-section-header">
                    <GoogleOutlined style={{ color: '#4285f4' }} />
                    <span>{t.knowledge?.googleImport || 'Google Docs / Sheets Import'}</span>
                  </div>
                  <Form.Item
                    name="url"
                    rules={[
                      { required: activeTab === 'url', message: t.knowledge?.pleaseEnterUrl || 'Please enter a URL' },
                      {
                        validator: (_, value) => {
                          if (activeTab === 'url' && value && !validateGoogleUrl(value)) {
                            return Promise.reject(t.knowledge?.invalidGoogleUrl || 'Please enter a valid Google Docs or Sheets URL');
                          }
                          return Promise.resolve();
                        },
                      },
                    ]}
                  >
                    <Input
                      placeholder="https://docs.google.com/document/d/... or /spreadsheets/d/..."
                      prefix={<LinkOutlined style={{ color: '#bfbfbf' }} />}
                      size="large"
                      style={{ borderRadius: 8 }}
                      onChange={handleUrlChange}
                    />
                  </Form.Item>
                  <Alert
                    type="info"
                    message={t.knowledge?.googleShareHint || 'Document/Spreadsheet must be shared with "Anyone with the link can view"'}
                    style={{ marginTop: 12, borderRadius: 8 }}
                    showIcon
                  />
                </div>
              ),
            },
          ]}
        />

        <Divider style={{ margin: '20px 0' }} />

        {/* Section 2: Document Information */}
        <div className="modal-section">
          <div className="modal-section-header">
            <TagsOutlined style={{ color: '#52c41a' }} />
            <span>{t.knowledge.docTitle}</span>
          </div>
          <Row gutter={16}>
            <Col span={16}>
              <Form.Item
                name="title"
                label={activeTab === 'url' ? <Text type="secondary">{t.knowledge?.titleOptional || 'Title (optional, auto-detected)'}</Text> : undefined}
                rules={activeTab === 'file' ? [{ required: true, message: t.knowledge.pleaseEnterTitle }] : []}
                style={{ marginBottom: 16 }}
              >
                <Input
                  placeholder={t.knowledge.documentTitlePlaceholder}
                  size="large"
                  style={{ borderRadius: 8 }}
                />
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item
                name="docType"
                rules={[{ required: true }]}
                style={{ marginBottom: 16 }}
              >
                <Select
                  placeholder={t.knowledge.selectDocTypePlaceholder}
                  size="large"
                  style={{ borderRadius: 8 }}
                  options={docTypes.map((dt) => ({
                    value: dt.value,
                    label: locale === 'en' ? dt.label : dt.labelZh,
                  }))}
                />
              </Form.Item>
            </Col>
          </Row>

          {/* Metadata Tags */}
          <Row gutter={16}>
            <Col span={12}>
              <Form.Item
                label={t?.documentScope?.scopeTags || 'Scope Tags'}
                name="departments"
                extra={t?.documentScope?.scopeHelp || 'Documents without tags are visible to all agents'}
                style={{ marginBottom: 12 }}
              >
                <Select
                  mode="tags"
                  placeholder={t?.documentScope?.scopePlaceholder || 'e.g., 信義店, 大安店'}
                  tokenSeparators={[',']}
                  style={{ borderRadius: 8 }}
                />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item
                label={<Text type="secondary">{t.knowledge.regions}</Text>}
                name="regions"
                style={{ marginBottom: 12 }}
              >
                <Select
                  mode="tags"
                  placeholder={t.knowledge.enterRegions}
                  tokenSeparators={[',']}
                  style={{ borderRadius: 8 }}
                />
              </Form.Item>
            </Col>
          </Row>

          <Row gutter={16}>
            <Col span={12}>
              <Form.Item
                label={<Text type="secondary">{t.knowledge.productLines}</Text>}
                name="productLines"
                style={{ marginBottom: 12 }}
              >
                <Select
                  mode="tags"
                  placeholder={t.knowledge.enterProductLines}
                  tokenSeparators={[',']}
                  style={{ borderRadius: 8 }}
                />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item
                label={<Text type="secondary">{t.knowledge.relatedMetrics}</Text>}
                name="relatedMetrics"
                style={{ marginBottom: 12 }}
              >
                <Select
                  mode="tags"
                  placeholder={t.knowledge.enterRelatedMetrics}
                  tokenSeparators={[',']}
                  style={{ borderRadius: 8 }}
                />
              </Form.Item>
            </Col>
          </Row>
        </div>

        <Divider style={{ margin: '20px 0' }} />

        {/* Section 3: Author & Dates */}
        <div className="modal-section">
          <div className="modal-section-header">
            <UserOutlined style={{ color: '#722ed1' }} />
            <span>{t.knowledge.author} & {t.knowledge.approver}</span>
          </div>
          <Row gutter={16}>
            <Col span={12}>
              <Form.Item
                label={<Text type="secondary">{t.knowledge.author}</Text>}
                name="author"
                style={{ marginBottom: 12 }}
              >
                <Input placeholder={t.knowledge.authorNamePlaceholder} style={{ borderRadius: 8 }} />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item
                label={<Text type="secondary">{t.knowledge.approver}</Text>}
                name="approver"
                style={{ marginBottom: 12 }}
              >
                <Input placeholder={t.knowledge.approverNamePlaceholder} style={{ borderRadius: 8 }} />
              </Form.Item>
            </Col>
          </Row>

          <Row gutter={16}>
            <Col span={8}>
              <Form.Item
                label={<Text type="secondary">{t.knowledge.effectiveDate}</Text>}
                name="effectiveDate"
                style={{ marginBottom: 12 }}
              >
                <DatePicker style={{ width: '100%', borderRadius: 8 }} />
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item
                label={<Text type="secondary">{t.knowledge.expiryDate}</Text>}
                name="expiryDate"
                style={{ marginBottom: 12 }}
              >
                <DatePicker style={{ width: '100%', borderRadius: 8 }} />
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item
                label={<Text type="secondary">{t.knowledge.authorityLevel}</Text>}
                name="authorityLevel"
                extra={<Text type="secondary" style={{ fontSize: 11 }}>{t.knowledge.authorityLevelHint}</Text>}
                style={{ marginBottom: 12 }}
              >
                <InputNumber min={1} max={5} style={{ width: '100%', borderRadius: 8 }} />
              </Form.Item>
            </Col>
          </Row>
        </div>

        <Alert
          type="info"
          icon={<CheckCircleOutlined />}
          message={t.knowledge.documentProcessingInfo}
          style={{ marginTop: 16, borderRadius: 8 }}
        />
      </Form>
    </Modal>
  );
}
