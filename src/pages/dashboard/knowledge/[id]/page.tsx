import { useState, useEffect } from 'react';
import {
  Typography,
  Card,
  Descriptions,
  Tag,
  Button,
  Space,
  Collapse,
  message,
  Spin,
  Tabs,
  Empty,
  Tooltip,
  Popconfirm,
  Modal,
  Upload,
} from 'antd';
import {
  ArrowLeftOutlined,
  EditOutlined,
  ReloadOutlined,
  DeleteOutlined,
  FileTextOutlined,
  SyncOutlined,
  CheckCircleOutlined,
  CloseCircleOutlined,
  ClockCircleOutlined,
  UploadOutlined,
} from '@ant-design/icons';
import { useParams, useNavigate } from 'react-router-dom';
import { useApp } from '@/contexts/AppContext';
import { formatDate as formatDateUtil } from '@/lib/i18n/utils';
import {
  knowledgeApi,
  KnowledgeDocumentDetail,
  DocType,
  ProcessingStatus,
  DocTypeOption,
} from '@/lib/api';
import KnowledgeEditModal from '@/components/KnowledgeEditModal';

const { Title, Text, Paragraph } = Typography;

// Status tag colors
const statusColors: Record<ProcessingStatus, string> = {
  pending: 'default',
  processing: 'processing',
  completed: 'success',
  failed: 'error',
};

// Doc type tag colors
const docTypeColors: Record<DocType, string> = {
  POLICY: 'blue',
  SOP: 'green',
  INCIDENT_REPORT: 'red',
  MANUAL: 'purple',
  FAQ: 'orange',
};

// Status icons
const statusIcons: Record<ProcessingStatus, React.ReactNode> = {
  pending: <ClockCircleOutlined />,
  processing: <SyncOutlined spin />,
  completed: <CheckCircleOutlined />,
  failed: <CloseCircleOutlined />,
};

export default function KnowledgeDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { locale, t, isDark } = useApp();

  // State
  const [loading, setLoading] = useState(true);
  const [document, setDocument] = useState<KnowledgeDocumentDetail | null>(null);
  const [docTypes, setDocTypes] = useState<DocTypeOption[]>([]);
  const [actionLoading, setActionLoading] = useState(false);
  const [editModalVisible, setEditModalVisible] = useState(false);
  const [replaceModalVisible, setReplaceModalVisible] = useState(false);
  const [replaceFile, setReplaceFile] = useState<File | null>(null);
  const [replacing, setReplacing] = useState(false);
  const [summaryLoading, setSummaryLoading] = useState(false);

  // Fetch document
  const fetchDocument = async () => {
    if (!id) return;
    setLoading(true);
    try {
      const response = await knowledgeApi.getDocumentById(id);
      setDocument(response.data);
    } catch (error) {
      console.error('Failed to fetch document:', error);
      message.error(t.knowledge.loadFailed);
      navigate('/dashboard/knowledge');
    } finally {
      setLoading(false);
    }
  };

  // Fetch doc types
  const fetchDocTypes = async () => {
    try {
      const response = await knowledgeApi.getDocTypes();
      setDocTypes(response.data);
    } catch (error) {
      console.error('Failed to fetch doc types:', error);
    }
  };

  useEffect(() => {
    fetchDocTypes();
    fetchDocument();
  }, [id]);

  // Auto-poll while a summary generation is in flight. Stops as soon as
  // the backend transitions out of 'generating' (to completed/failed/skipped).
  useEffect(() => {
    if (document?.summaryStatus !== 'generating') return;
    const handle = setInterval(() => {
      fetchDocument();
    }, 2500);
    return () => clearInterval(handle);
  }, [document?.summaryStatus]);

  // Handle reprocess
  const handleReprocess = async () => {
    if (!id) return;
    setActionLoading(true);
    try {
      await knowledgeApi.reprocessDocument(id);
      message.success(t.knowledge.reprocessSuccess);
      fetchDocument();
    } catch (error) {
      console.error('Failed to reprocess document:', error);
      message.error(t.knowledge.reprocessFailed);
    } finally {
      setActionLoading(false);
    }
  };

  // Handle delete
  const handleDelete = async () => {
    if (!id) return;
    setActionLoading(true);
    try {
      await knowledgeApi.deleteDocument(id);
      message.success(t.knowledge.deleteSuccess);
      navigate('/dashboard/knowledge');
    } catch (error) {
      console.error('Failed to delete document:', error);
      message.error(t.knowledge.deleteFailed);
    } finally {
      setActionLoading(false);
    }
  };

  // Handle replace
  const handleReplace = async () => {
    if (!id || !replaceFile) return;
    setReplacing(true);
    try {
      const formData = new FormData();
      formData.append('file', replaceFile);
      await knowledgeApi.replaceDocument(id, formData);
      message.success(t.knowledge.replaceSuccess || 'Document replaced successfully');
      setReplaceModalVisible(false);
      setReplaceFile(null);
      fetchDocument();
    } catch (error) {
      console.error('Failed to replace document:', error);
      message.error(t.knowledge.replaceFailed || 'Failed to replace document');
    } finally {
      setReplacing(false);
    }
  };

  // Handle generate summary
  const handleGenerateSummary = async () => {
    setSummaryLoading(true);
    try {
      await knowledgeApi.generateSummary(id!);
      message.success(t.knowledgeSettings?.generateSummarySuccess || 'Summary generation started');
      // Refresh document data after a short delay
      setTimeout(() => fetchDocument(), 3000);
    } catch (err: any) {
      const msg = err?.response?.data?.error || 'Failed to generate summary';
      message.error(msg);
    } finally {
      setSummaryLoading(false);
    }
  };

  // Get status label
  const getStatusLabel = (status: ProcessingStatus) => {
    const labels: Record<ProcessingStatus, string> = {
      pending: t.knowledge.statusPending,
      processing: t.knowledge.statusProcessing,
      completed: t.knowledge.statusCompleted,
      failed: t.knowledge.statusFailed,
    };
    return labels[status] || status;
  };

  // Get doc type label
  const getDocTypeLabel = (docType: DocType) => {
    const option = docTypes.find((dt) => dt.value === docType);
    if (option) {
      return locale === 'en' ? option.label : option.labelZh;
    }
    return docType;
  };

  // Format date
  const formatDate = (date: string | undefined) => {
    if (!date) return '-';
    return formatDateUtil(date, locale, {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  if (loading) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: 400 }}>
        <Spin size="large" />
      </div>
    );
  }

  if (!document) {
    return (
      <Empty
        description={t.knowledge.documentNotFound}
        style={{ marginTop: 100 }}
      >
        <Button type="primary" onClick={() => navigate('/dashboard/knowledge')}>
          {t.knowledge.backToList}
        </Button>
      </Empty>
    );
  }

  return (
    <div>
      {/* Header */}
      <div style={{ marginBottom: 24 }}>
        <Button
          icon={<ArrowLeftOutlined />}
          onClick={() => navigate('/dashboard/knowledge')}
          style={{ marginBottom: 16 }}
        >
          {t.knowledge.backToList}
        </Button>

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
          <div>
            <Space align="center" style={{ marginBottom: 8 }}>
              <FileTextOutlined style={{ fontSize: 24 }} />
              <Title level={2} style={{ margin: 0 }}>
                {document.title}
              </Title>
              <Tag
                color={statusColors[document.processingStatus]}
                icon={statusIcons[document.processingStatus]}
              >
                {getStatusLabel(document.processingStatus)}
              </Tag>
            </Space>
            <Text type="secondary">
              {t.knowledge.createdBy}: {document.createdBy?.name || document.createdBy?.email || '-'}
            </Text>
          </div>
          <Space>
            <Button
              icon={<EditOutlined />}
              onClick={() => setEditModalVisible(true)}
            >
              {t.knowledge.editMetadata}
            </Button>
            <Tooltip title={t.knowledge.replaceTooltip || 'Replace document file with a new one (keeps metadata)'}>
              <Button
                icon={<UploadOutlined />}
                onClick={() => setReplaceModalVisible(true)}
                disabled={document.processingStatus === 'processing'}
              >
                {t.knowledge.replace || 'Replace'}
              </Button>
            </Tooltip>
            <Button
              icon={<ReloadOutlined />}
              loading={actionLoading}
              disabled={document.processingStatus === 'processing'}
              onClick={handleReprocess}
            >
              {t.knowledge.reprocess}
            </Button>
            <Popconfirm
              title={t.knowledge.deleteConfirm}
              onConfirm={handleDelete}
              okText={t.common.confirm}
              cancelText={t.common.cancel}
            >
              <Button danger icon={<DeleteOutlined />} loading={actionLoading}>
                {t.common.delete}
              </Button>
            </Popconfirm>
          </Space>
        </div>
      </div>

      {/* Content Tabs */}
      <Tabs
        defaultActiveKey="overview"
        items={[
          {
            key: 'overview',
            label: t.knowledge.overviewTab,
            children: (
              <Card>
                <Descriptions
                  bordered
                  column={{ xs: 1, sm: 2, md: 2 }}
                  size="middle"
                >
                  <Descriptions.Item label={t.knowledge.docType}>
                    <Tag color={docTypeColors[document.docType]}>
                      {getDocTypeLabel(document.docType)}
                    </Tag>
                  </Descriptions.Item>
                  <Descriptions.Item label={t.knowledge.authorityLevel}>
                    <Tag color={document.authorityLevel >= 4 ? 'gold' : document.authorityLevel >= 3 ? 'blue' : 'default'}>
                      {t.knowledge.levelLabel.replace('{level}', String(document.authorityLevel))}
                    </Tag>
                  </Descriptions.Item>
                  <Descriptions.Item label={t.knowledge.departments}>
                    {document.departments && document.departments.length > 0 ? (
                      <Space size={[0, 4]} wrap>
                        {document.departments.map((dept) => (
                          <Tag key={dept} color="cyan">
                            {dept}
                          </Tag>
                        ))}
                      </Space>
                    ) : (
                      '-'
                    )}
                  </Descriptions.Item>
                  <Descriptions.Item label={t.knowledge.regions}>
                    {document.regions && document.regions.length > 0 ? (
                      <Space size={[0, 4]} wrap>
                        {document.regions.map((region) => (
                          <Tag key={region} color="geekblue">
                            {region}
                          </Tag>
                        ))}
                      </Space>
                    ) : (
                      '-'
                    )}
                  </Descriptions.Item>
                  <Descriptions.Item label={t.knowledge.productLines}>
                    {document.productLines && document.productLines.length > 0 ? (
                      <Space size={[0, 4]} wrap>
                        {document.productLines.map((pl) => (
                          <Tag key={pl} color="purple">
                            {pl}
                          </Tag>
                        ))}
                      </Space>
                    ) : (
                      '-'
                    )}
                  </Descriptions.Item>
                  <Descriptions.Item label={t.knowledge.relatedMetrics}>
                    {document.relatedMetrics && document.relatedMetrics.length > 0 ? (
                      <Space size={[0, 4]} wrap>
                        {document.relatedMetrics.map((metric) => (
                          <Tag key={metric} color="orange">
                            {metric}
                          </Tag>
                        ))}
                      </Space>
                    ) : (
                      '-'
                    )}
                  </Descriptions.Item>
                  <Descriptions.Item label={t.knowledge.author}>
                    {document.author || '-'}
                  </Descriptions.Item>
                  <Descriptions.Item label={t.knowledge.approver}>
                    {document.approver || '-'}
                  </Descriptions.Item>
                  <Descriptions.Item label={t.knowledge.effectiveDate}>
                    {document.effectiveDate ? formatDate(document.effectiveDate).split(',')[0] : '-'}
                  </Descriptions.Item>
                  <Descriptions.Item label={t.knowledge.expiryDate}>
                    {document.expiryDate ? formatDate(document.expiryDate).split(',')[0] : '-'}
                  </Descriptions.Item>
                  <Descriptions.Item label={t.common.createdAt}>
                    {formatDate(document.createdAt)}
                  </Descriptions.Item>
                  <Descriptions.Item label={t.common.updatedAt}>
                    {formatDate(document.updatedAt)}
                  </Descriptions.Item>
                  <Descriptions.Item label={t.knowledge.chunks} span={2}>
                    <Tag color="blue">{document.chunkCount || document.chunks?.length || 0}</Tag>
                  </Descriptions.Item>
                  {document.summary && (
                    <Descriptions.Item label={t.knowledge.summary} span={2}>
                      <Paragraph ellipsis={{ rows: 3, expandable: true }}>
                        {document.summary}
                      </Paragraph>
                    </Descriptions.Item>
                  )}
                </Descriptions>
              </Card>
            ),
          },
          {
            key: 'chunks',
            label: `${t.knowledge.chunks} (${document.chunks?.length || 0})`,
            children: (
              <Card>
                {document.chunks && document.chunks.length > 0 ? (
                  <Collapse accordion>
                    {document.chunks.map((chunk, index) => (
                      <Collapse.Panel
                        key={chunk.id}
                        header={
                          <Space>
                            <Tag color="blue">
                              {t.knowledge.chunkLabel.replace('{index}', String(index + 1))}
                            </Tag>
                            <Text type="secondary">
                              {chunk.tokenCount || 0} tokens
                            </Text>
                          </Space>
                        }
                      >
                        <pre
                          style={{
                            whiteSpace: 'pre-wrap',
                            wordBreak: 'break-word',
                            background: isDark ? '#1f1f1f' : '#f5f5f5',
                            color: isDark ? 'rgba(255, 255, 255, 0.85)' : 'inherit',
                            padding: 16,
                            borderRadius: 8,
                            maxHeight: 400,
                            overflow: 'auto',
                            fontSize: 13,
                            lineHeight: 1.6,
                          }}
                        >
                          {chunk.content}
                        </pre>
                      </Collapse.Panel>
                    ))}
                  </Collapse>
                ) : (
                  <Empty
                    description={
                      document.processingStatus === 'processing'
                        ? t.knowledge.statusProcessing
                        : t.knowledge.noChunks
                    }
                  />
                )}
              </Card>
            ),
          },
        ]}
      />

      {/* Smart Summary Section */}
      <Card
        title={t.knowledge.summary}
        style={{ marginTop: 16 }}
        extra={
          <Button
            icon={<ReloadOutlined />}
            size="small"
            loading={summaryLoading || document.summaryStatus === 'generating'}
            onClick={handleGenerateSummary}
            disabled={
              document.processingStatus !== 'completed' ||
              document.summaryStatus === 'generating'
            }
          >
            {document.summaryStatus === 'generating'
              ? (t.knowledgeSettings?.generatingSummary || 'Generating…')
              : (t.knowledgeSettings?.generateSummary || 'Generate Summary')}
          </Button>
        }
      >
        {document.summaryStatus === 'completed' && document.summary ? (
          <div>
            <Paragraph>{document.summary}</Paragraph>

            {document.keyConcepts && (() => {
              try {
                const concepts = JSON.parse(document.keyConcepts);
                if (Array.isArray(concepts) && concepts.length > 0) {
                  return (
                    <div style={{ marginTop: 12 }}>
                      <Text strong>{t.knowledgeSettings?.keyConcepts || 'Key Concepts'}: </Text>
                      <Space wrap size={4} style={{ marginTop: 4 }}>
                        {concepts.map((c: string) => <Tag key={c} color="blue">{c}</Tag>)}
                      </Space>
                    </div>
                  );
                }
              } catch { /* ignore */ }
              return null;
            })()}

            {document.keyFindings && (() => {
              try {
                const findings = JSON.parse(document.keyFindings);
                if (Array.isArray(findings) && findings.length > 0) {
                  return (
                    <div style={{ marginTop: 12 }}>
                      <Text strong>{t.knowledgeSettings?.keyFindings || 'Key Findings'}: </Text>
                      <ul style={{ marginTop: 4 }}>
                        {findings.map((f: string, i: number) => <li key={i}>{f}</li>)}
                      </ul>
                    </div>
                  );
                }
              } catch { /* ignore */ }
              return null;
            })()}
          </div>
        ) : document.summaryStatus === 'generating' ? (
          <div style={{ textAlign: 'center', padding: 20 }}>
            <Spin /> <Text type="secondary" style={{ marginLeft: 8 }}>{t.knowledgeSettings?.summaryGenerating || 'Generating summary...'}</Text>
          </div>
        ) : (
          <Empty
            image={Empty.PRESENTED_IMAGE_SIMPLE}
            description={t.knowledgeSettings?.summaryPending || 'No summary generated yet'}
          />
        )}
      </Card>

      {/* Edit Modal */}
      <KnowledgeEditModal
        visible={editModalVisible}
        document={document}
        onClose={() => setEditModalVisible(false)}
        onSuccess={() => {
          fetchDocument();
        }}
        docTypes={docTypes}
      />

      {/* Replace Modal */}
      <Modal
        title={t.knowledge.replaceTitle || 'Replace Document File'}
        open={replaceModalVisible}
        onCancel={() => {
          setReplaceModalVisible(false);
          setReplaceFile(null);
        }}
        onOk={handleReplace}
        okText={t.knowledge.replaceConfirm || 'Replace'}
        cancelText={t.common.cancel}
        confirmLoading={replacing}
        okButtonProps={{ disabled: !replaceFile }}
      >
        <div style={{ marginBottom: 16 }}>
          <Text type="secondary">
            {t.knowledge.replaceDescription || 'Upload a new file to replace the current document content. The metadata will be preserved.'}
          </Text>
        </div>
        <Upload.Dragger
          accept=".pdf,.docx,.txt,.md"
          maxCount={1}
          beforeUpload={(file) => {
            const allowedTypes = ['.pdf', '.docx', '.txt', '.md'];
            const ext = file.name.substring(file.name.lastIndexOf('.')).toLowerCase();
            if (!allowedTypes.includes(ext)) {
              message.error(t.knowledge.fileTypeNotAllowed?.replace('{types}', 'PDF, DOCX, TXT, MD') || 'Invalid file type');
              return Upload.LIST_IGNORE;
            }
            if (file.size > 50 * 1024 * 1024) {
              message.error(t.knowledge.fileSizeTooLarge || 'File size must be less than 50MB');
              return Upload.LIST_IGNORE;
            }
            setReplaceFile(file);
            return false; // Prevent auto upload
          }}
          onRemove={() => {
            setReplaceFile(null);
          }}
          fileList={replaceFile ? [{ uid: '-1', name: replaceFile.name, status: 'done' }] : []}
        >
          <p className="ant-upload-drag-icon">
            <UploadOutlined style={{ fontSize: 48, color: '#1890ff' }} />
          </p>
          <p className="ant-upload-text">
            {t.knowledge.uploadDragText}
          </p>
          <p className="ant-upload-hint">
            {t.knowledge.uploadHint}
          </p>
        </Upload.Dragger>
        {replaceFile && (
          <div style={{ marginTop: 16, padding: 12, background: isDark ? '#1f1f1f' : '#f5f5f5', borderRadius: 8 }}>
            <Text strong>{t.knowledge.selectFile}: </Text>
            <Text>{replaceFile.name}</Text>
            <Text type="secondary"> ({(replaceFile.size / 1024).toFixed(1)} KB)</Text>
          </div>
        )}
      </Modal>
    </div>
  );
}
