/**
 * Tenant Portal - Storage Sources
 *
 * Connected cloud storage sources with sync and connect functionality.
 */

import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Card, Typography, Button, Space, Tag, App, Empty, Row, Col, Popconfirm, Alert } from 'antd';
import {
  GoogleOutlined,
  WindowsOutlined,
  SyncOutlined,
  DeleteOutlined,
  CloudOutlined,
  CheckCircleOutlined,
  CloseCircleOutlined,
} from '@ant-design/icons';
import { useApp } from '@/contexts/AppContext';
import { tenantPortalApi } from '@/lib/api';

const { Title, Text } = Typography;

interface StorageSource {
  id: string;
  provider: string;
  label: string;
  status: string;
  rootFolderId: string | null;
  lastSyncedAt: string | null;
  createdAt: string;
}

export default function TenantStorageSourcesPage() {
  const { t } = useApp();
  const { message } = App.useApp();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [sources, setSources] = useState<StorageSource[]>([]);
  const [syncing, setSyncing] = useState<string | null>(null);
  const [availableProviders, setAvailableProviders] = useState<string[]>([]);

  const fetchSources = async () => {
    setLoading(true);
    try {
      const response = await tenantPortalApi.getStorageSources();
      const data = response.data?.data || response.data;
      setSources(Array.isArray(data) ? data : []);
    } catch {
      message.error(t.channelVex?.loadFailed || 'Failed to load data');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSources();
    // Fetch available providers
    tenantPortalApi.getConfig().then(res => {
      const data = res.data?.data || res.data || {};
      setAvailableProviders(data.storageProviders || []);
    }).catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const openOAuthPopup = (url: string) => {
    const popup = window.open(url, 'oauth-popup', 'width=600,height=700');

    const handleMessage = (event: MessageEvent) => {
      if (event.data?.type === 'oauth-callback') {
        window.removeEventListener('message', handleMessage);
        if (event.data.success) {
          message.success(event.data.message || t.common.success);
          // Navigate to detail page to configure folder selection
          if (event.data.sourceId) {
            navigate(`/tenant-portal/storage-sources/${event.data.sourceId}`);
          } else {
            fetchSources();
          }
        } else {
          message.error(event.data.message || t.common.error);
        }
      }
    };
    window.addEventListener('message', handleMessage);

    // Clean up listener if popup is closed without completing OAuth
    const checkClosed = setInterval(() => {
      if (popup?.closed) {
        clearInterval(checkClosed);
        window.removeEventListener('message', handleMessage);
      }
    }, 1000);
  };

  const handleConnectGoogle = async () => {
    try {
      const response = await tenantPortalApi.getGoogleOAuthUrl();
      const data = response.data?.data || response.data;
      if (data?.url) openOAuthPopup(data.url);
    } catch {
      message.error(t.common.error);
    }
  };

  const handleConnectOneDrive = async () => {
    try {
      const response = await tenantPortalApi.getOneDriveOAuthUrl();
      const data = response.data?.data || response.data;
      if (data?.url) openOAuthPopup(data.url);
    } catch {
      message.error(t.common.error);
    }
  };

  const handleSync = async (id: string) => {
    setSyncing(id);
    try {
      await tenantPortalApi.syncStorageSource(id);
      message.success(t.common.success);
      fetchSources();
    } catch {
      message.error(t.common.error);
    } finally {
      setSyncing(null);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await tenantPortalApi.deleteStorageSource(id);
      message.success(t.common.deletedSuccessfully);
      fetchSources();
    } catch {
      message.error(t.common.error);
    }
  };

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 }}>
        <Title level={3} style={{ margin: 0 }}>{t.tenantPortal?.storageSources || 'Storage Sources'}</Title>
        <Space>
          {availableProviders.includes('google_drive') && (
            <Button icon={<GoogleOutlined />} onClick={handleConnectGoogle}>
              {t.tenantPortal?.connectGoogleDrive || 'Connect Google Drive'}
            </Button>
          )}
          {availableProviders.includes('onedrive') && (
            <Button icon={<WindowsOutlined />} onClick={handleConnectOneDrive}>
              {t.tenantPortal?.connectOneDrive || 'Connect OneDrive'}
            </Button>
          )}
        </Space>
      </div>

      {availableProviders.length === 0 && sources.length === 0 && !loading ? (
        <Empty
          image={<CloudOutlined style={{ fontSize: 48, color: '#bfbfbf' }} />}
          description={
            <Space direction="vertical" size={8} style={{ textAlign: 'center' }}>
              <Text>{t.tenantPortal?.noStorageSources || 'No storage sources configured'}</Text>
              <Text type="secondary">
                {t.tenantPortal?.configureStorageFirst || 'Configure Google Drive or OneDrive OAuth credentials in Settings > Storage tab first.'}
              </Text>
            </Space>
          }
        />
      ) : sources.length === 0 && !loading ? (
        <Empty
          image={<CloudOutlined style={{ fontSize: 48, color: '#bfbfbf' }} />}
          description={t.tenantPortal?.noStorageSources || 'No storage sources connected. Click "Connect" above to add one.'}
        />
      ) : (
        <Row gutter={[16, 16]}>
          {sources.map(source => (
            <Col xs={24} sm={12} md={8} key={source.id}>
              <Card
                loading={loading}
                actions={[
                  <Button
                    key="sync"
                    type="text"
                    icon={<SyncOutlined spin={syncing === source.id} />}
                    onClick={() => handleSync(source.id)}
                    disabled={syncing === source.id}
                  >
                    {t.tenantPortal?.syncNow || 'Sync'}
                  </Button>,
                  <Popconfirm key="delete" title={t.tenantPortal?.deleteDocumentConfirm || 'Delete this source?'} onConfirm={() => handleDelete(source.id)}>
                    <Button type="text" danger icon={<DeleteOutlined />} />
                  </Popconfirm>,
                ]}
              >
                <Card.Meta
                  avatar={
                    source.provider === 'google_drive'
                      ? <GoogleOutlined style={{ fontSize: 24 }} />
                      : <WindowsOutlined style={{ fontSize: 24 }} />
                  }
                  title={<a onClick={() => navigate(`/tenant-portal/storage-sources/${source.id}`)}>{source.label}</a>}
                  description={
                    <Space direction="vertical" size={4}>
                      <Tag
                        icon={source.status === 'active' ? <CheckCircleOutlined /> : <CloseCircleOutlined />}
                        color={source.status === 'active' ? 'success' : 'error'}
                      >
                        {source.status === 'active' ? (t.tenantPortal?.statusActive || 'Active')
                          : source.status === 'error' ? (t.tenantPortal?.statusError || 'Error')
                          : (t.tenantPortal?.statusDisconnected || 'Disconnected')}
                      </Tag>
                      {!source.rootFolderId && (
                        <Alert
                          type="warning"
                          showIcon
                          message={t.tenantPortal?.selectFolderPrompt || 'Select a folder to sync'}
                          style={{ padding: '4px 8px', fontSize: 12 }}
                          action={
                            <Button size="small" type="link" onClick={() => navigate(`/tenant-portal/storage-sources/${source.id}`)}>
                              {t.tenantPortal?.configure || 'Configure'}
                            </Button>
                          }
                        />
                      )}
                      {source.lastSyncedAt && (
                        <Text type="secondary" style={{ fontSize: 12 }}>
                          {t.tenantPortal?.lastSynced || 'Last synced'}: {new Date(source.lastSyncedAt).toLocaleString()}
                        </Text>
                      )}
                    </Space>
                  }
                />
              </Card>
            </Col>
          ))}
        </Row>
      )}
    </div>
  );
}
