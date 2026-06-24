import { useState } from 'react';
import { Modal, Form, Input, Select, Upload, message } from 'antd';
import { InboxOutlined } from '@ant-design/icons';
import type { UploadFile } from 'antd';
import { useApp } from '@/contexts/AppContext';
import { kycApi } from '@/lib/api';

const { Dragger } = Upload;

interface CreateCaseModalProps {
  visible: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

const entityTypeOptions = [
  { value: '本國法人', label: '本國法人' },
  { value: '外國法人', label: '外國法人' },
  { value: '個人', label: '個人' },
  { value: '其他', label: '其他' },
];

export default function CreateCaseModal({ visible, onClose, onSuccess }: CreateCaseModalProps) {
  const { t } = useApp();
  const [form] = Form.useForm();
  const [loading, setLoading] = useState(false);
  const [fileList, setFileList] = useState<UploadFile[]>([]);

  const handleSubmit = async () => {
    try {
      const values = await form.validateFields();
      setLoading(true);

      const formData = new FormData();
      formData.append('caseName', values.caseName);
      formData.append('entityName', values.entityName);
      formData.append('entityType', values.entityType);

      // Append files
      fileList.forEach((file) => {
        if (file.originFileObj) {
          formData.append('files', file.originFileObj);
        }
      });

      await kycApi.create(formData);
      message.success(t.kyc.createSuccess);
      form.resetFields();
      setFileList([]);
      onSuccess();
    } catch (error: any) {
      if (error?.errorFields) {
        // Form validation error - don't show message
        return;
      }
      console.error('Failed to create KYC case:', error);
      message.error(error?.response?.data?.error || t.kyc.createFailed);
    } finally {
      setLoading(false);
    }
  };

  const handleCancel = () => {
    form.resetFields();
    setFileList([]);
    onClose();
  };

  return (
    <Modal
      title={t.kyc.createTitle}
      open={visible}
      onOk={handleSubmit}
      onCancel={handleCancel}
      okText={t.kyc.createCaseBtn}
      cancelText={t.common.cancel}
      confirmLoading={loading}
      width={600}
      destroyOnClose
      className="b2b-modal"
    >
      <Form
        form={form}
        layout="vertical"
        requiredMark="optional"
        style={{ marginTop: 16 }}
      >
        <Form.Item
          name="caseName"
          label={t.kyc.caseNameLabel}
          rules={[{ required: true, message: t.kyc.caseNameRequired }]}
        >
          <Input placeholder={t.kyc.caseNamePlaceholder} />
        </Form.Item>

        <Form.Item
          name="entityName"
          label={t.kyc.entityNameLabel}
          rules={[{ required: true, message: t.kyc.entityNameRequired }]}
        >
          <Input placeholder={t.kyc.entityNamePlaceholder} />
        </Form.Item>

        <Form.Item
          name="entityType"
          label={t.kyc.entityTypeLabel}
          rules={[{ required: true, message: t.kyc.entityTypeRequired }]}
        >
          <Select
            placeholder={t.kyc.entityTypePlaceholder}
            options={entityTypeOptions}
          />
        </Form.Item>

        <Form.Item label={t.kyc.documentsOptional}>
          <Dragger
            multiple
            fileList={fileList}
            beforeUpload={() => false}
            onChange={({ fileList: newFileList }) => setFileList(newFileList)}
            accept=".pdf,.docx,.txt,.md"
          >
            <p className="ant-upload-drag-icon">
              <InboxOutlined />
            </p>
            <p className="ant-upload-text">{t.kyc.dragFilesText}</p>
            <p className="ant-upload-hint">
              {t.kyc.dragFilesHint}
            </p>
          </Dragger>
        </Form.Item>
      </Form>
    </Modal>
  );
}
