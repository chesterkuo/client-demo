/**
 * Tenant Portal - Knowledge Base
 *
 * Document list with upload functionality.
 */

import { useState, useEffect, useRef } from 'react';
import { Table, Typography, Button, Upload, App, Popconfirm, Tag, Space } from 'antd';
import type { TableProps } from 'antd';
import { UploadOutlined, DeleteOutlined, FileTextOutlined } from '@ant-design/icons';
import { useApp } from '@/contexts/AppContext';
import { tenantPortalApi } from '@/lib/api';

const { Title } = Typography;

interface Document {
  id: string;
  name: string;
  type: string;
  status: string;
  size: number;
  createdAt: string;
}

export default function TenantKnowledgeBasePage() {
  const { t } = useApp();
  const { message } = App.useApp();
  const [loading, setLoading] = useState(true);
  const [documents, setDocuments] = useState<Document[]>([]);
  const [uploading, setUploading] = useState(false);

  const fetchDocuments = async () => {
    setLoading(true);
    try {
      const response = await tenantPortalApi.getDocuments();
      const data = response.data?.data || response.data;
      setDocuments(Array.isArray(data) ? data : []);
    } catch {
      message.error(t.channelVex?.loadFailed || 'Failed to load data');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDocuments();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleUpload = async (file: File) => {
    setUploading(true);
    try {
      const formData = new FormData();
      formData.append('file', file);
      await tenantPortalApi.uploadDocument(formData);
      message.success(t.common.addedSuccessfully);
      fetchDocuments();
    } catch {
      message.error(t.common.error);
    } finally {
      setUploading(false);
    }
    return false; // prevent antd default upload
  };

  const handleDelete = async (docId: string) => {
    try {
      await tenantPortalApi.deleteDocument(docId);
      message.success(t.common.deletedSuccessfully);
      fetchDocuments();
    } catch {
      message.error(t.common.error);
    }
  };

  const statusColor: Record<string, string> = {
    completed: 'green',
    ready: 'green',
    processing: 'blue',
    embedding: 'blue',
    error: 'red',
    failed: 'red',
    pending: 'default',
    uploaded: 'default',
  };

  const columns: TableProps<Document>['columns'] = [
    {
      title: t.tenantPortal?.documentName || 'Name',
      dataIndex: 'title',
      render: (val: string) => (
        <Space>
          <FileTextOutlined />
          {val}
        </Space>
      ),
    },
    {
      title: t.tenantPortal?.documentType || 'Type',
      dataIndex: 'docType',
      width: 100,
    },
    {
      title: t.tenantPortal?.documentStatus || 'Status',
      dataIndex: 'processingStatus',
      width: 120,
      render: (val: string) => <Tag color={statusColor[val] || 'default'}>{val}</Tag>,
    },
    {
      title: t.common.createdAt,
      dataIndex: 'createdAt',
      width: 180,
      render: (val: string) => new Date(val).toLocaleString(),
    },
    {
      title: t.common.actions,
      width: 80,
      render: (_: any, record: Document) => (
        <Popconfirm
          title={t.tenantPortal?.deleteDocumentConfirm || 'Delete this document?'}
          onConfirm={() => handleDelete(record.id)}
        >
          <Button type="text" danger icon={<DeleteOutlined />} size="small" />
        </Popconfirm>
      ),
    },
  ];

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
        <Title level={3} style={{ margin: 0 }}>{t.tenantPortal?.knowledgeBase || 'Knowledge Base'}</Title>
        <Upload
          showUploadList={false}
          beforeUpload={handleUpload}
          accept=".pdf,.txt,.docx,.md,.csv"
        >
          <Button type="primary" icon={<UploadOutlined />} loading={uploading}>
            {t.tenantPortal?.uploadDocument || 'Upload Document'}
          </Button>
        </Upload>
      </div>

      <Table
        columns={columns}
        dataSource={documents}
        rowKey="id"
        loading={loading}
        locale={{ emptyText: t.tenantPortal?.noDocuments || 'No documents uploaded' }}
      />
    </div>
  );
}
