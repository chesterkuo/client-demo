/**
 * Tenant Portal - Storage Source Detail / Edit
 *
 * View and edit a single storage source: label, root folder, sync config.
 * Provides test connection, folder browser, and delete functionality.
 */

import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  Card,
  Form,
  Input,
  Switch,
  InputNumber,
  Button,
  Typography,
  App,
  Spin,
  Space,
  Tree,
  Popconfirm,
  Tag,
  Divider,
  Table,
  Modal,
  Select,
  Checkbox,
  Statistic,
} from 'antd';
import {
  ArrowLeftOutlined,
  SaveOutlined,
  DeleteOutlined,
  ApiOutlined,
  FolderOutlined,
  FileOutlined,
  CheckCircleOutlined,
  CloseCircleOutlined,
  PlusOutlined,
  EditOutlined,
  LinkOutlined,
  SyncOutlined,
  ReloadOutlined,
} from '@ant-design/icons';
import { useApp } from '@/contexts/AppContext';
import { tenantPortalApi } from '@/lib/api';

const { Title, Text } = Typography;

interface FolderNode {
  id: string;
  name: string;
  children?: FolderNode[];
}

interface FileItem {
  id: string;
  name: string;
  mimeType: string;
  size: number;
}

function foldersToTreeData(folders: FolderNode[], files?: FileItem[]): any[] {
  const tree = folders.map(f => ({
    key: f.id,
    title: f.name,
    icon: <FolderOutlined />,
    children: f.children ? foldersToTreeData(f.children) : undefined,
    selectable: true,
  }));
  // Append files as leaf nodes (not selectable for root folder)
  if (files) {
    for (const file of files) {
      tree.push({
        key: file.id,
        title: `${file.name} (${formatFileSize(file.size)})`,
        icon: <FileOutlined />,
        children: undefined,
        selectable: false,
      } as any);
    }
  }
  return tree;
}

/**
 * Sync Status Card — shows document scan/embedding status with action buttons
 */
function SyncStatusCard({ sourceId, tp, t }: { sourceId: string; tp: any; t: any }) {
  const { message } = App.useApp();
  const [docs, setDocs] = useState<any[]>([]);
  const [stats, setStats] = useState<any>({});
  const [loading, setLoading] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [processing, setProcessing] = useState(false);

  const fetchDocs = async () => {
    setLoading(true);
    try {
      const res = await tenantPortalApi.getStorageDocuments(sourceId);
      const data = res.data?.data || res.data || {};
      setDocs(data.documents || []);
      setStats(data.stats || {});
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchDocs(); }, [sourceId]);

  const handleScan = async () => {
    setScanning(true);
    try {
      await tenantPortalApi.scanStorageSource(sourceId);
      message.success(tp?.scanStarted || 'Scan started — files will be discovered in the background');
      // Poll for results
      setTimeout(fetchDocs, 5000);
      setTimeout(fetchDocs, 15000);
      setTimeout(fetchDocs, 30000);
    } catch {
      message.error(t.common?.error || 'Error');
    } finally {
      setScanning(false);
    }
  };

  const handleProcess = async () => {
    setProcessing(true);
    try {
      await tenantPortalApi.processStorageSource(sourceId);
      message.success(tp?.processingStarted || 'Embedding started — documents will be processed in the background');
      setTimeout(fetchDocs, 10000);
      setTimeout(fetchDocs, 30000);
    } catch {
      message.error(t.common?.error || 'Error');
    } finally {
      setProcessing(false);
    }
  };

  const handleDeleteDoc = async (docId: string) => {
    try {
      await tenantPortalApi.deleteStorageDocument(sourceId, docId);
      message.success(tp?.documentRemoved || 'Document and embeddings removed');
      fetchDocs();
    } catch {
      message.error(t.common?.error || 'Error');
    }
  };

  const handleClearAll = async () => {
    try {
      await tenantPortalApi.clearStorageDocuments(sourceId);
      message.success(tp?.allDocumentsCleared || 'All documents and embeddings cleared');
      fetchDocs();
    } catch {
      message.error(t.common?.error || 'Error');
    }
  };

  const statusColor: Record<string, string> = {
    completed: 'green',
    processing: 'blue',
    pending: 'orange',
    failed: 'red',
  };

  return (
    <Card
      title={
        <Space>
          <SyncOutlined />
          <span>{tp?.syncStatus || 'Sync Status'}</span>
        </Space>
      }
      extra={
        <Space>
          <Button size="small" onClick={fetchDocs} loading={loading} icon={<ReloadOutlined />}>
            {tp?.refresh || t.common?.refresh || 'Refresh'}
          </Button>
          <Button size="small" onClick={handleScan} loading={scanning} type="primary">
            {tp?.scanFiles || 'Scan Files'}
          </Button>
          {stats.pending > 0 && (
            <Button size="small" onClick={handleProcess} loading={processing}>
              {tp?.processEmbeddings || 'Process Embeddings'}
            </Button>
          )}
          {stats.total > 0 && (
            <Popconfirm
              title={tp?.clearAllConfirm || 'Clear all documents and embeddings?'}
              description={tp?.clearAllDescription || 'This will remove all synced files and their vector data. You can re-scan later.'}
              onConfirm={handleClearAll}
            >
              <Button size="small" danger>
                {tp?.clearAll || 'Clear All'}
              </Button>
            </Popconfirm>
          )}
        </Space>
      }
      style={{ marginBottom: 24 }}
    >
      {/* Stats row */}
      <Space size={24} style={{ marginBottom: 16 }}>
        <Statistic title={tp?.totalFiles || 'Total Files'} value={stats.total || 0} />
        <Statistic title={tp?.embeddedFiles || 'Embedded'} value={stats.completed || 0} valueStyle={{ color: '#52c41a' }} />
        <Statistic title={tp?.pendingFiles || 'Pending'} value={stats.pending || 0} valueStyle={{ color: '#faad14' }} />
        {stats.processing > 0 && (
          <Statistic title={tp?.processingFiles || 'Processing'} value={stats.processing} valueStyle={{ color: '#1890ff' }} />
        )}
        {stats.failed > 0 && (
          <Statistic title={tp?.failedFiles || 'Failed'} value={stats.failed} valueStyle={{ color: '#ff4d4f' }} />
        )}
      </Space>

      {/* Document list */}
      {docs.length > 0 && (
        <Table
          dataSource={docs}
          rowKey="id"
          size="small"
          pagination={false}
          columns={[
            {
              title: tp?.fileName || 'File Name',
              dataIndex: 'fileName',
              ellipsis: true,
            },
            {
              title: t.common?.status || 'Status',
              dataIndex: 'embeddingStatus',
              width: 120,
              render: (val: string) => (
                <Tag color={statusColor[val] || 'default'}>
                  {val === 'completed' ? (tp?.embeddedFiles || 'Embedded')
                    : val === 'processing' ? (tp?.processingFiles || 'Processing')
                    : val === 'pending' ? (tp?.pendingFiles || 'Pending')
                    : val === 'failed' ? (tp?.failedFiles || 'Failed')
                    : val}
                </Tag>
              ),
            },
            {
              title: tp?.chunks || 'Chunks',
              dataIndex: 'chunkCount',
              width: 80,
              align: 'center' as const,
            },
            {
              title: tp?.lastSynced || 'Synced',
              dataIndex: 'lastSyncedAt',
              width: 160,
              render: (val: string) => val ? new Date(val).toLocaleString() : '—',
            },
            {
              title: '',
              width: 50,
              render: (_: any, record: any) => (
                <Popconfirm
                  title={tp?.deleteDocConfirm || 'Remove this document and its embeddings?'}
                  onConfirm={() => handleDeleteDoc(record.id)}
                >
                  <Button type="text" size="small" danger icon={<DeleteOutlined />} />
                </Popconfirm>
              ),
            },
          ]}
        />
      )}

      {docs.length === 0 && !loading && (
        <Text type="secondary">
          {tp?.noDocumentsScanned || 'No documents scanned yet. Click "Scan Files" to discover files from your cloud storage.'}
        </Text>
      )}
    </Card>
  );
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1048576) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1048576).toFixed(1)} MB`;
}

export default function TenantStorageSourceDetailPage() {
  const { sourceId } = useParams<{ sourceId: string }>();
  const navigate = useNavigate();
  const { t } = useApp();
  const { message } = App.useApp();
  const tp = t.tenantPortal;
  const [form] = Form.useForm();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<boolean | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [source, setSource] = useState<any>(null);

  // Folder browser
  const [folders, setFolders] = useState<any[]>([]);
  const [rawFolders, setRawFolders] = useState<Array<{ id: string; name: string }>>([]);
  const [foldersLoading, setFoldersLoading] = useState(false);

  // Folder access mapping
  const [mappings, setMappings] = useState<any[]>([]);
  const [mappingsLoading, setMappingsLoading] = useState(false);
  const [mappingModalOpen, setMappingModalOpen] = useState(false);
  const [editingMapping, setEditingMapping] = useState<any>(null);
  const [mappingSaving, setMappingSaving] = useState(false);
  const [mappingForm] = Form.useForm();
  const [isPublic, setIsPublic] = useState(false);

  useEffect(() => {
    const fetchSource = async () => {
      try {
        const response = await tenantPortalApi.getStorageSources();
        const data = response.data?.data || response.data || [];
        const found = Array.isArray(data)
          ? data.find((s: any) => s.id === sourceId)
          : null;

        if (!found) {
          message.error(tp?.storageSourceNotFound || 'Storage source not found');
          navigate('/tenant-portal/storage-sources');
          return;
        }

        setSource(found);
        const syncConfig = found.syncConfig
          ? typeof found.syncConfig === 'string'
            ? JSON.parse(found.syncConfig)
            : found.syncConfig
          : {};

        form.setFieldsValue({
          label: found.label || '',
          rootFolderId: found.rootFolderId || '',
          autoSync: syncConfig.autoSync ?? false,
          intervalMinutes: syncConfig.intervalMinutes ?? 60,
        });
      } catch {
        message.error(t.channelVex?.loadFailed || 'Failed to load data');
      } finally {
        setLoading(false);
      }
    };
    fetchSource();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sourceId]);

  const handleSave = async () => {
    setSaving(true);
    try {
      const values = await form.validateFields();
      const syncConfig = JSON.stringify({
        autoSync: values.autoSync ?? false,
        intervalMinutes: values.intervalMinutes ?? 60,
      });
      await tenantPortalApi.updateStorageSource(sourceId!, {
        label: values.label,
        rootFolderId: values.rootFolderId || null,
        syncConfig,
      });
      message.success(t.common.savedSuccessfully);
    } catch {
      message.error(t.common.error);
    } finally {
      setSaving(false);
    }
  };

  const handleTest = async () => {
    setTesting(true);
    setTestResult(null);
    try {
      const response = await tenantPortalApi.testStorageSource(sourceId!);
      const data = response.data?.data || response.data;
      setTestResult(!!data?.connected);
      if (data?.connected) {
        message.success(tp?.testConnectionOk || 'Connection successful');
      } else {
        message.warning(tp?.testConnectionFailed || 'Connection failed');
      }
    } catch {
      setTestResult(false);
      message.error(tp?.testConnectionError || 'Connection test failed');
    } finally {
      setTesting(false);
    }
  };

  const handleDelete = async () => {
    setDeleting(true);
    try {
      await tenantPortalApi.deleteStorageSource(sourceId!);
      message.success(t.common.deletedSuccessfully);
      navigate('/tenant-portal/storage-sources');
    } catch {
      message.error(t.common.error);
      setDeleting(false);
    }
  };

  const handleFetchFolders = async () => {
    setFoldersLoading(true);
    try {
      const response = await tenantPortalApi.getStorageFolders(sourceId!);
      const data = response.data?.data || response.data || {};
      const folderList = Array.isArray(data) ? data : (data.folders || []);
      const fileList = Array.isArray(data) ? [] : (data.files || []);
      setFolders(foldersToTreeData(folderList, fileList));
      // Store raw folders for the mapping selector
      setRawFolders(folderList.map((f: any) => ({ id: f.id, name: f.name })));
    } catch {
      message.error(t.channelVex?.loadFailed || 'Failed to load folders');
    } finally {
      setFoldersLoading(false);
    }
  };

  // Folder access mappings
  const fetchMappings = async () => {
    setMappingsLoading(true);
    try {
      const response = await tenantPortalApi.getFolderMappings(sourceId!);
      const data = response.data?.data || response.data || [];
      setMappings(Array.isArray(data) ? data : []);
    } catch {
      message.error(t.channelVex?.loadFailed || 'Failed to load mappings');
    } finally {
      setMappingsLoading(false);
    }
  };

  useEffect(() => {
    if (sourceId) fetchMappings();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sourceId]);

  const openMappingModal = (record?: any) => {
    setEditingMapping(record || null);
    const pub = record?.isPublic ?? false;
    setIsPublic(pub);
    mappingForm.setFieldsValue({
      folderName: record?.folderName || '',
      folderId: record?.folderId || '',
      matchType: record?.matchType || 'company_name',
      matchValue: record?.matchValue || '',
      isPublic: pub,
    });
    setMappingModalOpen(true);
  };

  const handleMappingSave = async () => {
    setMappingSaving(true);
    try {
      const values = await mappingForm.validateFields();
      const payload = {
        folderName: values.folderName,
        folderId: values.folderId,
        matchType: values.isPublic ? 'company_name' : values.matchType,
        matchValue: values.isPublic ? '' : values.matchValue,
        isPublic: values.isPublic ?? false,
      };
      if (editingMapping) {
        await tenantPortalApi.updateFolderMapping(sourceId!, editingMapping.id, payload);
      } else {
        await tenantPortalApi.createFolderMapping(sourceId!, payload);
      }
      message.success(t.common.savedSuccessfully);
      setMappingModalOpen(false);
      mappingForm.resetFields();
      fetchMappings();
    } catch {
      message.error(t.common.error);
    } finally {
      setMappingSaving(false);
    }
  };

  const handleDeleteMapping = async (mapId: string) => {
    try {
      await tenantPortalApi.deleteFolderMapping(sourceId!, mapId);
      message.success(t.common.deletedSuccessfully);
      fetchMappings();
    } catch {
      message.error(t.common.error);
    }
  };

  if (loading) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', padding: 80 }}>
        <Spin size="large" />
      </div>
    );
  }

  return (
    <div>
      <Space style={{ marginBottom: 24 }}>
        <Button
          icon={<ArrowLeftOutlined />}
          onClick={() => navigate('/tenant-portal/storage-sources')}
        >
          {t.common.back || 'Back'}
        </Button>
      </Space>

      <Title level={3}>
        {source?.label || t.tenantPortal?.storageSources || 'Storage Source'}
      </Title>

      {source && (
        <Space style={{ marginBottom: 16 }}>
          <Tag>{source.provider}</Tag>
          <Tag
            icon={source.status === 'active' ? <CheckCircleOutlined /> : <CloseCircleOutlined />}
            color={source.status === 'active' ? 'success' : 'error'}
          >
            {source.status}
          </Tag>
          {source.lastSyncedAt && (
            <Text type="secondary" style={{ fontSize: 12 }}>
              {tp?.lastSynced || 'Last synced'}: {new Date(source.lastSyncedAt).toLocaleString()}
            </Text>
          )}
        </Space>
      )}

      <Card style={{ marginBottom: 24 }}>
        <Form form={form} layout="vertical" style={{ maxWidth: 600 }}>
          <Form.Item
            label={t.common.name || 'Label'}
            name="label"
            rules={[{ required: true, message: tp?.labelRequired || 'Label is required' }]}
          >
            <Input />
          </Form.Item>
          <Form.Item
            label={tp?.rootFolderId || 'Root Folder ID'}
            name="rootFolderId"
            extra={tp?.rootFolderIdExtra || 'Optional: limit sync to a specific folder'}
          >
            <Input placeholder={tp?.rootFolderIdPlaceholder || 'Leave empty for root'} />
          </Form.Item>

          <Divider orientation="left">{tp?.syncConfiguration || 'Sync Configuration'}</Divider>

          <Form.Item label={tp?.autoSync || 'Auto Sync'} name="autoSync" valuePropName="checked">
            <Switch />
          </Form.Item>
          <Form.Item label={tp?.intervalMinutes || 'Interval (minutes)'} name="intervalMinutes">
            <InputNumber min={5} max={1440} style={{ width: '100%' }} />
          </Form.Item>

          <Space>
            <Button
              type="primary"
              icon={<SaveOutlined />}
              loading={saving}
              onClick={handleSave}
            >
              {t.common.save}
            </Button>
            <Button
              icon={<ApiOutlined />}
              loading={testing}
              onClick={handleTest}
            >
              {tp?.testConnectionBtn || 'Test Connection'}
              {testResult === true && ` - ${tp?.testConnectionOk || 'OK'}`}
              {testResult === false && ` - ${tp?.testConnectionFailed || 'Failed'}`}
            </Button>
            <Popconfirm
              title={tp?.deleteSourceConfirm || 'Delete this storage source?'}
              description={tp?.deleteSourceDescription || 'All synced documents from this source will also be removed.'}
              onConfirm={handleDelete}
            >
              <Button danger icon={<DeleteOutlined />} loading={deleting}>
                {t.common.delete || 'Delete'}
              </Button>
            </Popconfirm>
          </Space>
        </Form>
      </Card>

      {/* Sync Status */}
      <SyncStatusCard sourceId={sourceId!} tp={tp} t={t} />

      {/* Folder Browser */}
      <Card
        title={
          <Space>
            <FolderOutlined />
            <span>{tp?.folderBrowser || 'Folder Browser'}</span>
          </Space>
        }
        extra={
          <Button size="small" onClick={handleFetchFolders} loading={foldersLoading}>
            {tp?.loadFolders || 'Load Folders'}
          </Button>
        }
      >
        {folders.length > 0 ? (
          <Tree
            showIcon
            treeData={folders}
            defaultExpandedKeys={folders.slice(0, 3).map((f: any) => f.key)}
          />
        ) : (
          <Text type="secondary">
            {tp?.loadFoldersHint || 'Click "Load Folders" to browse the folder tree from this storage source.'}
          </Text>
        )}
      </Card>

      {/* Folder Access Mapping */}
      <Card
        title={
          <Space>
            <LinkOutlined />
            <span>{tp?.folderAccessMapping || 'Folder Access Mapping'}</span>
          </Space>
        }
        extra={
          <Button
            type="primary"
            size="small"
            icon={<PlusOutlined />}
            onClick={() => openMappingModal()}
          >
            {tp?.addMapping || 'Add Mapping'}
          </Button>
        }
        style={{ marginTop: 24 }}
      >
        <Table
          dataSource={mappings}
          rowKey="id"
          loading={mappingsLoading}
          size="small"
          pagination={false}
          columns={[
            {
              title: tp?.name || 'Folder Name',
              dataIndex: 'folderName',
              key: 'folderName',
            },
            {
              title: tp?.matchRule || 'Match Type',
              dataIndex: 'matchType',
              key: 'matchType',
              render: (val: string) => {
                if (val === 'company_name') return tp?.companyNameMatch || 'Company Name';
                if (val === 'email_domain') return tp?.emailDomainMatch || 'Email Domain';
                return tp?.manualMatch || 'Manual';
              },
            },
            {
              title: tp?.matchValueLabel || 'Match Value',
              dataIndex: 'matchValue',
              key: 'matchValue',
            },
            {
              title: tp?.publicFolder || 'Public',
              dataIndex: 'isPublic',
              key: 'isPublic',
              render: (val: boolean) =>
                val ? <Tag color="green">{tp?.publicFolder || 'Public'}</Tag> : '—',
            },
            {
              title: tp?.actions || 'Actions',
              key: 'actions',
              width: 120,
              render: (_: any, record: any) => (
                <Space>
                  <Button
                    size="small"
                    icon={<EditOutlined />}
                    onClick={() => openMappingModal(record)}
                  />
                  <Popconfirm
                    title={t.common.delete || 'Delete?'}
                    onConfirm={() => handleDeleteMapping(record.id)}
                  >
                    <Button size="small" danger icon={<DeleteOutlined />} />
                  </Popconfirm>
                </Space>
              ),
            },
          ]}
        />
      </Card>

      {/* Mapping Modal */}
      <Modal
        title={editingMapping ? (tp?.edit || 'Edit') : (tp?.addMapping || 'Add Mapping')}
        open={mappingModalOpen}
        onOk={handleMappingSave}
        onCancel={() => { setMappingModalOpen(false); mappingForm.resetFields(); }}
        confirmLoading={mappingSaving}
      >
        <Form form={mappingForm} layout="vertical">
          {rawFolders.length > 0 ? (
            <Form.Item
              label={tp?.name || 'Folder'}
              name="folderId"
              rules={[{ required: true, message: tp?.selectFolderPrompt || 'Please select a folder' }]}
            >
              <Select
                placeholder={tp?.selectFolderPrompt || 'Select a folder'}
                showSearch
                optionFilterProp="children"
                onChange={(value: string) => {
                  const folder = rawFolders.find(f => f.id === value);
                  if (folder) {
                    mappingForm.setFieldsValue({ folderName: folder.name });
                  }
                }}
              >
                {rawFolders.map(f => (
                  <Select.Option key={f.id} value={f.id}>{f.name}</Select.Option>
                ))}
              </Select>
            </Form.Item>
          ) : (
            <Form.Item
              label={tp?.name || 'Folder Name'}
              name="folderName"
              rules={[{ required: true }]}
              extra={tp?.loadFoldersHint || 'Load folders first using the Folder Browser above'}
            >
              <Input />
            </Form.Item>
          )}
          <Form.Item name="folderName" hidden><Input /></Form.Item>
          <Form.Item
            name="isPublic"
            valuePropName="checked"
          >
            <Checkbox
              onChange={(e) => setIsPublic(e.target.checked)}
            >
              {tp?.publicFolder || 'Public (all users)'}
            </Checkbox>
          </Form.Item>
          <Form.Item
            label={tp?.matchRule || 'Match Rule'}
            name="matchType"
          >
            <Select disabled={isPublic}>
              <Select.Option value="company_name">
                {tp?.companyNameMatch || 'Company Name'}
              </Select.Option>
              <Select.Option value="email_domain">
                {tp?.emailDomainMatch || 'Email Domain'}
              </Select.Option>
            </Select>
          </Form.Item>
          <Form.Item
            label={tp?.matchValueLabel || 'Match Value'}
            name="matchValue"
          >
            <Input disabled={isPublic} />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}
