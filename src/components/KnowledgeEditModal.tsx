import { useState, useEffect } from 'react';
import {
  Modal,
  Form,
  Input,
  Select,
  DatePicker,
  InputNumber,
  Button,
  message,
  Space,
} from 'antd';
import { SaveOutlined } from '@ant-design/icons';
import dayjs from 'dayjs';
import { useApp } from '@/contexts/AppContext';
import { knowledgeApi, KnowledgeDocumentDetail, DocType, DocTypeOption } from '@/lib/api';

const { TextArea } = Input;

interface KnowledgeEditModalProps {
  visible: boolean;
  document: KnowledgeDocumentDetail | null;
  onClose: () => void;
  onSuccess: () => void;
  docTypes: DocTypeOption[];
}

export default function KnowledgeEditModal({
  visible,
  document,
  onClose,
  onSuccess,
  docTypes,
}: KnowledgeEditModalProps) {
  const { locale, t } = useApp();
  const [form] = Form.useForm();
  const [saving, setSaving] = useState(false);

  // Populate form when document changes
  useEffect(() => {
    if (document && visible) {
      form.setFieldsValue({
        title: document.title,
        docType: document.docType,
        departments: document.departments || [],
        regions: document.regions || [],
        productLines: document.productLines || [],
        relatedMetrics: document.relatedMetrics || [],
        author: document.author || '',
        approver: document.approver || '',
        authorityLevel: document.authorityLevel || 3,
        effectiveDate: document.effectiveDate ? dayjs(document.effectiveDate) : null,
        expiryDate: document.expiryDate ? dayjs(document.expiryDate) : null,
        summary: document.summary || '',
      });
    }
  }, [document, visible, form]);

  // Handle save
  const handleSave = async () => {
    if (!document) return;

    try {
      const values = await form.validateFields();
      setSaving(true);

      const updateData: any = {
        title: values.title,
        docType: values.docType,
        departments: values.departments || [],
        regions: values.regions || [],
        productLines: values.productLines || [],
        relatedMetrics: values.relatedMetrics || [],
        author: values.author || null,
        approver: values.approver || null,
        authorityLevel: values.authorityLevel,
        effectiveDate: values.effectiveDate ? values.effectiveDate.toISOString() : null,
        expiryDate: values.expiryDate ? values.expiryDate.toISOString() : null,
        summary: values.summary || null,
      };

      await knowledgeApi.updateDocument(document.id, updateData);
      message.success(t.knowledge.updateSuccess);
      onSuccess();
      onClose();
    } catch (error: any) {
      console.error('Update failed:', error);
      message.error(
        error.response?.data?.error || t.knowledge.updateFailed
      );
    } finally {
      setSaving(false);
    }
  };

  // Handle close
  const handleClose = () => {
    form.resetFields();
    onClose();
  };

  return (
    <Modal
      title={t.knowledge.editMetadata}
      open={visible}
      onCancel={handleClose}
      width={700}
      footer={[
        <Button key="cancel" onClick={handleClose}>
          {t.common.cancel}
        </Button>,
        <Button
          key="save"
          type="primary"
          loading={saving}
          icon={<SaveOutlined />}
          onClick={handleSave}
        >
          {t.common.save}
        </Button>,
      ]}
    >
      <Form form={form} layout="vertical">
        {/* Title */}
        <Form.Item
          label={t.knowledge.docTitle}
          name="title"
          rules={[{ required: true, message: t.knowledge.pleaseEnterTitle }]}
        >
          <Input placeholder={t.knowledge.documentTitlePlaceholder} />
        </Form.Item>

        {/* Doc Type */}
        <Form.Item
          label={t.knowledge.docType}
          name="docType"
          rules={[{ required: true }]}
        >
          <Select
            placeholder={t.knowledge.selectDocTypePlaceholder}
            options={docTypes.map((dt) => ({
              value: dt.value,
              label: locale === 'en' ? dt.label : dt.labelZh,
            }))}
          />
        </Form.Item>

        {/* Two columns for metadata */}
        <Space style={{ display: 'flex', width: '100%' }} size="middle">
          <Form.Item
            label={t.knowledge.departments}
            name="departments"
            style={{ flex: 1 }}
          >
            <Select
              mode="tags"
              placeholder={t.knowledge.enterDepartments}
              tokenSeparators={[',']}
            />
          </Form.Item>

          <Form.Item
            label={t.knowledge.regions}
            name="regions"
            style={{ flex: 1 }}
          >
            <Select
              mode="tags"
              placeholder={t.knowledge.enterRegions}
              tokenSeparators={[',']}
            />
          </Form.Item>
        </Space>

        <Space style={{ display: 'flex', width: '100%' }} size="middle">
          <Form.Item
            label={t.knowledge.productLines}
            name="productLines"
            style={{ flex: 1 }}
          >
            <Select
              mode="tags"
              placeholder={t.knowledge.enterProductLines}
              tokenSeparators={[',']}
            />
          </Form.Item>

          <Form.Item
            label={t.knowledge.relatedMetrics}
            name="relatedMetrics"
            style={{ flex: 1 }}
          >
            <Select
              mode="tags"
              placeholder={t.knowledge.enterRelatedMetrics}
              tokenSeparators={[',']}
            />
          </Form.Item>
        </Space>

        <Space style={{ display: 'flex', width: '100%' }} size="middle">
          <Form.Item
            label={t.knowledge.author}
            name="author"
            style={{ flex: 1 }}
          >
            <Input placeholder={t.knowledge.authorNamePlaceholder} />
          </Form.Item>

          <Form.Item
            label={t.knowledge.approver}
            name="approver"
            style={{ flex: 1 }}
          >
            <Input placeholder={t.knowledge.approverNamePlaceholder} />
          </Form.Item>
        </Space>

        <Space style={{ display: 'flex', width: '100%' }} size="middle">
          <Form.Item
            label={t.knowledge.effectiveDate}
            name="effectiveDate"
            style={{ flex: 1 }}
          >
            <DatePicker style={{ width: '100%' }} />
          </Form.Item>

          <Form.Item
            label={t.knowledge.expiryDate}
            name="expiryDate"
            style={{ flex: 1 }}
          >
            <DatePicker style={{ width: '100%' }} />
          </Form.Item>
        </Space>

        <Form.Item
          label={t.knowledge.authorityLevel}
          name="authorityLevel"
          extra={t.knowledge.authorityLevelHint}
        >
          <InputNumber min={1} max={5} style={{ width: 120 }} />
        </Form.Item>

        <Form.Item
          label={t.knowledge.summary}
          name="summary"
        >
          <TextArea
            rows={4}
            placeholder={t.knowledge.documentSummaryPlaceholder}
          />
        </Form.Item>
      </Form>
    </Modal>
  );
}
