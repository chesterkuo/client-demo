/**
 * Tenant Portal - End User Detail
 *
 * End-user profile with identities, access rules editor, and conversation history.
 */

import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Card, Typography, Spin, Button, Empty, Tag, Space, Descriptions, Table, App, Modal, Select, Input, Popconfirm, List } from 'antd';
import type { TableProps } from 'antd';
import { ArrowLeftOutlined, LinkOutlined } from '@ant-design/icons';
import { useApp } from '@/contexts/AppContext';
import { tenantPortalApi } from '@/lib/api';

const { Text } = Typography;

/** Mask an internal CUID-style ID as eu_***{last4} so raw IDs are not displayed. */
function maskId(id: string): string {
  if (!id || id.length < 4) return 'eu_***';
  return `eu_***${id.slice(-4)}`;
}

function formatRelativeTime(d: Date, locale: string): string {
  const diffSec = (Date.now() - d.getTime()) / 1000;
  if (!Number.isFinite(diffSec)) return '—';
  const rtf = new Intl.RelativeTimeFormat(locale, { numeric: 'auto' });
  if (Math.abs(diffSec) < 60) return rtf.format(-Math.round(diffSec), 'second');
  if (Math.abs(diffSec) < 3600) return rtf.format(-Math.round(diffSec / 60), 'minute');
  if (Math.abs(diffSec) < 86400) return rtf.format(-Math.round(diffSec / 3600), 'hour');
  if (Math.abs(diffSec) < 2592000) return rtf.format(-Math.round(diffSec / 86400), 'day');
  if (Math.abs(diffSec) < 31536000) return rtf.format(-Math.round(diffSec / 2592000), 'month');
  return rtf.format(-Math.round(diffSec / 31536000), 'year');
}

interface Identity {
  id: string;
  channelType: string;
  channelUserId: string;
  isVerified?: boolean;
  boundAt?: string;
  lastSeenAt?: string | null;
}

interface VerifiedContact {
  id: string;
  type: string;
  valueMasked: string;
  verifiedAt: string;
  verifiedVia: string;
}

interface MergeAuditRow {
  id: string;
  fromEndUserId: string;
  toEndUserId: string;
  reason: string;
  verifiedContactType: string | null;
  verifiedContactValueMasked: string | null;
  createdAt: string;
}

interface AccessRule {
  id: string;
  storageSourceId: string;
  folderIds: string[];
  permission: string;
  storageSource?: { id: string; label: string; provider: string };
}

interface EndUserDetail {
  id: string;
  displayName: string | null;
  email: string | null;
  phone: string | null;
  companyName: string | null;
  lastSeenAt: string | null;
  identities: Identity[];
  accessRules: AccessRule[];
  conversations: Array<{
    id: string;
    channelType: string;
    mode: string;
    _count?: { messages: number };
    lastMessageAt: string;
  }>;
  createdAt: string;
}

export default function TenantEndUserDetailPage() {
  const { userId } = useParams<{ userId: string }>();
  const { t, locale } = useApp();
  const { message } = App.useApp();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [user, setUser] = useState<EndUserDetail | null>(null);
  const [accessRules, setAccessRules] = useState<AccessRule[]>([]);
  const [saving, setSaving] = useState(false);
  const [bindModalOpen, setBindModalOpen] = useState(false);
  // Phase 2: verified contacts
  const [verifiedContacts, setVerifiedContacts] = useState<VerifiedContact[]>([]);
  const [verifiedContactsLoading, setVerifiedContactsLoading] = useState(false);
  const [revokingId, setRevokingId] = useState<string | null>(null);
  // Phase 2: merge history
  const [mergeHistory, setMergeHistory] = useState<MergeAuditRow[]>([]);
  const [mergeHistoryLoading, setMergeHistoryLoading] = useState(false);
  const [bindChannelType, setBindChannelType] = useState<string>('line');
  const [bindChannelUserId, setBindChannelUserId] = useState('');
  // Folder access modal
  const [folderModalOpen, setFolderModalOpen] = useState(false);
  const [storageSources, setStorageSources] = useState<Array<{ id: string; label: string; provider: string }>>([]);
  const [selectedSourceId, setSelectedSourceId] = useState<string>('');
  const [availableFolders, setAvailableFolders] = useState<Array<{ id: string; name: string }>>([]);
  const [selectedFolderIds, setSelectedFolderIds] = useState<string[]>([]);
  const [loadingFolders, setLoadingFolders] = useState(false);

  useEffect(() => {
    if (!userId) return;
    const fetchUser = async () => {
      try {
        const response = await tenantPortalApi.getEndUser(userId);
        const data = response.data?.data || response.data;
        setUser(data);
        setAccessRules(data?.accessRules || []);
      } catch {
        // handled below
      } finally {
        setLoading(false);
      }
    };
    fetchUser();
    fetchVerifiedContacts();
    fetchMergeHistory();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId]);

  const handleSaveRules = async () => {
    if (!userId) return;
    setSaving(true);
    try {
      await tenantPortalApi.updateAccessRules(userId, accessRules);
      message.success(t.common.savedSuccessfully);
    } catch {
      message.error(t.common.error);
    } finally {
      setSaving(false);
    }
  };

  const refreshUser = async () => {
    if (!userId) return;
    try {
      const response = await tenantPortalApi.getEndUser(userId);
      const data = response.data?.data || response.data;
      setUser(data);
      setAccessRules(data?.accessRules || []);
    } catch { /* ignore */ }
  };

  const fetchVerifiedContacts = async () => {
    if (!userId) return;
    setVerifiedContactsLoading(true);
    try {
      const res = await tenantPortalApi.getVerifiedContacts(userId);
      setVerifiedContacts(res.data?.data?.verifiedContacts || []);
    } catch { /* ignore */ }
    finally { setVerifiedContactsLoading(false); }
  };

  const fetchMergeHistory = async () => {
    if (!userId) return;
    setMergeHistoryLoading(true);
    try {
      const res = await tenantPortalApi.getMergeHistory(userId);
      setMergeHistory(res.data?.data?.mergeHistory || []);
    } catch { /* ignore */ }
    finally { setMergeHistoryLoading(false); }
  };

  const handleRevokeContact = async (contactId: string) => {
    setRevokingId(contactId);
    try {
      await tenantPortalApi.deleteVerifiedContact(contactId);
      message.success(t.tenantPortal?.endUser?.verifiedContacts?.revokeSuccess || 'Verified contact revoked');
      fetchVerifiedContacts();
      fetchMergeHistory();
    } catch {
      message.error(t.tenantPortal?.endUser?.verifiedContacts?.revokeFailed || 'Failed to revoke');
    } finally {
      setRevokingId(null);
    }
  };

  const handleBindChannel = async () => {
    if (!userId || !bindChannelUserId.trim()) return;
    try {
      await tenantPortalApi.bindChannelIdentity(userId, {
        channelType: bindChannelType,
        channelUserId: bindChannelUserId.trim(),
      });
      message.success(t.tenantPortal?.channelBound || 'Channel identity bound successfully');
      setBindModalOpen(false);
      setBindChannelUserId('');
      refreshUser();
    } catch {
      message.error(t.common.error);
    }
  };

  const openFolderAccessModal = async () => {
    try {
      const res = await tenantPortalApi.getStorageSources();
      const sources = res.data?.data || res.data || [];
      if (sources.length === 0) {
        message.info((t.tenantPortal as any)?.noStorageSources || 'No storage sources configured');
        return;
      }
      setStorageSources(sources);
      setSelectedSourceId(sources[0]?.id || '');
      setSelectedFolderIds([]);
      setAvailableFolders([]);
      setFolderModalOpen(true);
      // Load folders for the first source
      loadFoldersForSource(sources[0]?.id);
    } catch {
      message.error(t.common.error);
    }
  };

  const loadFoldersForSource = async (sourceId: string) => {
    if (!sourceId) return;
    setLoadingFolders(true);
    try {
      const res = await tenantPortalApi.getStorageFolders(sourceId);
      const data = res.data?.data || res.data || {};
      const folderList = Array.isArray(data) ? data : (data.folders || []);
      setAvailableFolders(folderList.map((f: any) => ({ id: f.id, name: f.name })));
    } catch {
      setAvailableFolders([]);
    } finally {
      setLoadingFolders(false);
    }
  };

  const handleSaveFolderAccess = async () => {
    if (!userId || !selectedSourceId || selectedFolderIds.length === 0) return;
    try {
      await tenantPortalApi.updateAccessRules(userId, [{
        storageSourceId: selectedSourceId,
        folderIds: selectedFolderIds,
        permission: 'read',
      }]);
      message.success(t.common.savedSuccessfully);
      setFolderModalOpen(false);
      refreshUser();
    } catch {
      message.error(t.common.error);
    }
  };

  if (loading) {
    return <div style={{ display: 'flex', justifyContent: 'center', padding: 80 }}><Spin size="large" /></div>;
  }

  if (!user) {
    return (
      <div>
        <Button icon={<ArrowLeftOutlined />} onClick={() => navigate('/tenant-portal/end-users')} style={{ marginBottom: 16 }}>
          {t.common.back}
        </Button>
        <Empty description={t.tenantPortal?.backToEndUsers || 'End user not found'} />
      </div>
    );
  }

  const identityColumns: TableProps<Identity>['columns'] = [
    {
      title: t.tenantPortal?.endUser?.identityChannelType || 'Channel',
      dataIndex: 'channelType',
      render: (v: string) => <Tag color="blue">{v}</Tag>,
    },
    {
      title: t.tenantPortal?.endUser?.identityChannelUserId || 'Channel User ID',
      dataIndex: 'channelUserId',
      render: (v: string) => <Text copyable>{v}</Text>,
    },
    {
      title: t.tenantPortal?.endUser?.identityVerified || 'Verified',
      dataIndex: 'isVerified',
      render: (v: boolean | undefined) =>
        v
          ? <Tag color="green">{t.tenantPortal?.endUser?.identityVerified || 'Verified'}</Tag>
          : <Tag>{t.tenantPortal?.endUser?.identityUnverified || 'Unverified'}</Tag>,
    },
    {
      title: t.tenantPortal?.endUser?.identityBoundAt || 'Bound At',
      dataIndex: 'boundAt',
      render: (v: string | null) => v ? new Date(v).toLocaleString() : '-',
    },
    {
      title: t.tenantPortal?.endUser?.identityLastSeen || 'Last Seen',
      dataIndex: 'lastSeenAt',
      render: (v: string | null) =>
        v
          ? formatRelativeTime(new Date(v), locale)
          : (t.tenantPortal?.endUser?.lastSeenNever || 'Never Active'),
    },
  ];

  const convColumns: TableProps<EndUserDetail['conversations'][0]>['columns'] = [
    { title: t.tenantPortal?.channel || 'Channel', dataIndex: 'channelType', render: (v: string) => <Tag>{v}</Tag> },
    { title: t.tenantPortal?.status || 'Mode', dataIndex: 'mode', render: (v: string) => <Tag>{v}</Tag> },
    { title: t.channelVex?.messageCount || 'Messages', dataIndex: 'messageCount', align: 'right' as const },
    { title: t.channelVex?.lastMessage || 'Last Message', dataIndex: 'lastMessageAt', render: (v: string) => v ? new Date(v).toLocaleString() : '-' },
  ];

  return (
    <div>
      <Button icon={<ArrowLeftOutlined />} onClick={() => navigate('/tenant-portal/end-users')} style={{ marginBottom: 16 }}>
        {t.common.back}
      </Button>

      <Card style={{ marginBottom: 16 }}>
        <Descriptions title={user.displayName || (t.tenantPortal?.userProfile || 'End User')} column={2}>
          <Descriptions.Item label={t.tenantPortal?.email || 'Email'}>{user.email || '-'}</Descriptions.Item>
          <Descriptions.Item label={t.tenantPortal?.phone || 'Phone'}>{user.phone || '-'}</Descriptions.Item>
          {user.companyName && (
            <Descriptions.Item label={(t.tenantPortal as any)?.companyName || 'Company'}>{user.companyName}</Descriptions.Item>
          )}
          <Descriptions.Item label={t.common.createdAt}>{new Date(user.createdAt).toLocaleString()}</Descriptions.Item>
          <Descriptions.Item label={t.tenantPortal?.endUser?.lastSeenAt || 'Last Active'}>
            {user.lastSeenAt
              ? formatRelativeTime(new Date(user.lastSeenAt), locale)
              : (t.tenantPortal?.endUser?.lastSeenNever || 'Never Active')}
          </Descriptions.Item>
        </Descriptions>
      </Card>

      {/* Identities */}
      <Card
        title={t.tenantPortal?.channelIdentities || 'Channel Identities'}
        style={{ marginBottom: 16 }}
        extra={
          <Button type="primary" size="small" icon={<LinkOutlined />} onClick={() => setBindModalOpen(true)}>
            {t.tenantPortal?.bindChannel || 'Bind Channel'}
          </Button>
        }
      >
        {user.identities.length === 0 ? (
          <Empty description={t.tenantPortal?.linkedIdentities || 'No identities'} />
        ) : (
          <Table
            columns={identityColumns}
            dataSource={user.identities}
            rowKey="id"
            size="small"
            pagination={false}
          />
        )}
      </Card>

      {/* Access Rules — folder access per storage source */}
      <Card
        title={t.tenantPortal?.accessRules || 'Folder Access Rules'}
        style={{ marginBottom: 16 }}
        extra={
          <Button
            type="primary"
            size="small"
            icon={<LinkOutlined />}
            onClick={openFolderAccessModal}
          >
            {t.tenantPortal?.addFolderAccess || 'Add Folder Access'}
          </Button>
        }
      >
        {accessRules.length === 0 ? (
          <Text type="secondary">{t.tenantPortal?.noFoldersAssigned || 'No folders assigned. Folders are auto-assigned when the user provides their company name, or you can manually assign them.'}</Text>
        ) : (
          <Space direction="vertical" style={{ width: '100%' }} size={8}>
            {accessRules.map((rule) => (
              <Card size="small" key={rule.id}>
                <Space direction="vertical" size={4}>
                  <Space>
                    <Tag color="blue">{rule.storageSource?.provider || 'storage'}</Tag>
                    <Text strong>{rule.storageSource?.label || rule.storageSourceId}</Text>
                  </Space>
                  <Text type="secondary">
                    {t.tenantPortal?.allowedFolders || 'Folders'}: {rule.folderIds?.join(', ') || '-'}
                  </Text>
                </Space>
              </Card>
            ))}
          </Space>
        )}
      </Card>

      {/* Verified Contacts */}
      <Card
        title={t.tenantPortal?.endUser?.verifiedContacts?.title || 'Verified Contacts'}
        style={{ marginBottom: 16 }}
        loading={verifiedContactsLoading}
      >
        {verifiedContacts.length === 0 ? (
          <Empty description={t.tenantPortal?.endUser?.verifiedContacts?.empty || 'No verified contacts'} />
        ) : (
          <Table<VerifiedContact>
            columns={[
              {
                title: t.tenantPortal?.endUser?.verifiedContacts?.typeColumn || 'Type',
                dataIndex: 'type',
                render: (v: string) => <Tag color="blue">{v}</Tag>,
              },
              {
                title: t.tenantPortal?.endUser?.verifiedContacts?.valueColumn || 'Value',
                dataIndex: 'valueMasked',
                render: (v: string) => <Text copyable>{v}</Text>,
              },
              {
                title: t.tenantPortal?.endUser?.verifiedContacts?.verifiedAtColumn || 'Verified At',
                dataIndex: 'verifiedAt',
                render: (v: string) => new Date(v).toLocaleString(),
              },
              {
                title: t.tenantPortal?.endUser?.verifiedContacts?.verifiedViaColumn || 'Verified Via',
                dataIndex: 'verifiedVia',
                render: (v: string) => <Tag>{v}</Tag>,
              },
              {
                title: t.tenantPortal?.endUser?.verifiedContacts?.actionColumn || 'Action',
                key: 'action',
                render: (_: unknown, record: VerifiedContact) => (
                  <Popconfirm
                    title={t.tenantPortal?.endUser?.verifiedContacts?.revokeConfirm || 'Revoke this verified contact?'}
                    onConfirm={() => handleRevokeContact(record.id)}
                    okType="danger"
                  >
                    <Button
                      size="small"
                      danger
                      loading={revokingId === record.id}
                    >
                      {t.tenantPortal?.endUser?.verifiedContacts?.revokeButton || 'Revoke'}
                    </Button>
                  </Popconfirm>
                ),
              },
            ]}
            dataSource={verifiedContacts}
            rowKey="id"
            size="small"
            pagination={false}
          />
        )}
      </Card>

      {/* Merge History */}
      <Card
        title={t.tenantPortal?.endUser?.mergeHistory?.title || 'Merge History'}
        style={{ marginBottom: 16 }}
        loading={mergeHistoryLoading}
      >
        {mergeHistory.length === 0 ? (
          <Empty description={t.tenantPortal?.endUser?.mergeHistory?.empty || 'No merge history'} />
        ) : (
          <List<MergeAuditRow>
            dataSource={mergeHistory}
            rowKey="id"
            size="small"
            renderItem={(row) => {
              const isAdminRevoke = row.fromEndUserId === row.toEndUserId;
              const dateStr = new Date(row.createdAt).toLocaleString();
              let reasonLabel: string;
              if (isAdminRevoke) {
                reasonLabel = t.tenantPortal?.endUser?.mergeHistory?.reasonAdminRevoke || 'Admin revoked verified contact';
              } else if (row.reason === 'binding_code_consumed') {
                reasonLabel = t.tenantPortal?.endUser?.mergeHistory?.reasonBindingCode || 'Merged via pairing code';
              } else {
                reasonLabel = t.tenantPortal?.endUser?.mergeHistory?.reasonVerifiedMerge || 'Merged via verified email';
              }
              const detail = isAdminRevoke
                ? row.verifiedContactValueMasked || ''
                : (t.tenantPortal?.endUser?.mergeHistory?.mergedFromTo || 'Merged {fromMasked} into {toMasked}')
                    .replace('{fromMasked}', maskId(row.fromEndUserId))
                    .replace('{toMasked}', maskId(row.toEndUserId));
              return (
                <List.Item>
                  <Space>
                    <Text type="secondary">{dateStr}</Text>
                    <Text>—</Text>
                    <Text strong>{reasonLabel}</Text>
                    {detail && (
                      <>
                        <Text>—</Text>
                        <Text type="secondary">{detail}</Text>
                      </>
                    )}
                  </Space>
                </List.Item>
              );
            }}
          />
        )}
      </Card>

      {/* Conversation History */}
      <Card title={t.tenantPortal?.conversations || 'Conversations'}>
        <Table
          columns={convColumns}
          dataSource={user.conversations || []}
          rowKey="id"
          size="small"
          pagination={{ pageSize: 10 }}
          onRow={(record) => ({
            onClick: () => navigate(`/tenant-portal/conversations/${record.id}`),
            style: { cursor: 'pointer' },
          })}
        />
      </Card>

      {/* Bind Channel Modal */}
      <Modal
        title={t.tenantPortal?.bindChannel || 'Bind Channel'}
        open={bindModalOpen}
        onOk={handleBindChannel}
        onCancel={() => { setBindModalOpen(false); setBindChannelUserId(''); }}
        okButtonProps={{ disabled: !bindChannelUserId.trim() }}
      >
        <Space direction="vertical" style={{ width: '100%' }}>
          <div>
            <Text strong>{t.tenantPortal?.channel || 'Channel Type'}</Text>
            <Select
              value={bindChannelType}
              onChange={setBindChannelType}
              style={{ width: '100%', marginTop: 4 }}
              options={[
                { value: 'line', label: 'LINE' },
                { value: 'whatsapp_cloud', label: 'WhatsApp' },
                { value: 'telegram', label: 'Telegram' },
                { value: 'webchat', label: 'WebChat' },
              ]}
            />
          </div>
          <div>
            <Text strong>{t.tenantPortal?.channelUserIdLabel || 'Channel User ID'}</Text>
            <Input
              value={bindChannelUserId}
              onChange={e => setBindChannelUserId(e.target.value)}
              placeholder="e.g. U1234abcd..."
              style={{ marginTop: 4 }}
            />
          </div>
        </Space>
      </Modal>

      {/* Folder Access Modal */}
      <Modal
        title={t.tenantPortal?.addFolderAccess || 'Add Folder Access'}
        open={folderModalOpen}
        onOk={handleSaveFolderAccess}
        onCancel={() => setFolderModalOpen(false)}
        okButtonProps={{ disabled: selectedFolderIds.length === 0 }}
      >
        <Space direction="vertical" style={{ width: '100%' }} size={12}>
          {storageSources.length > 1 && (
            <div>
              <Text strong>{(t.tenantPortal as any)?.storageSource || 'Storage Source'}</Text>
              <Select
                value={selectedSourceId}
                onChange={(val: string) => {
                  setSelectedSourceId(val);
                  setSelectedFolderIds([]);
                  loadFoldersForSource(val);
                }}
                style={{ width: '100%', marginTop: 4 }}
              >
                {storageSources.map(s => (
                  <Select.Option key={s.id} value={s.id}>{s.label} ({s.provider})</Select.Option>
                ))}
              </Select>
            </div>
          )}
          <div>
            <Text strong>{t.tenantPortal?.allowedFolders || 'Select Folders'}</Text>
            <Select
              mode="multiple"
              value={selectedFolderIds}
              onChange={setSelectedFolderIds}
              style={{ width: '100%', marginTop: 4 }}
              placeholder={(t.tenantPortal as any)?.selectFolderPrompt || 'Select folders to grant access'}
              loading={loadingFolders}
              showSearch
              optionFilterProp="children"
            >
              {availableFolders.map(f => (
                <Select.Option key={f.id} value={f.id}>{f.name}</Select.Option>
              ))}
            </Select>
            {availableFolders.length === 0 && !loadingFolders && (
              <Text type="secondary" style={{ display: 'block', marginTop: 4 }}>
                {(t.tenantPortal as any)?.loadFoldersHint || 'No folders found. Make sure the storage source has files.'}
              </Text>
            )}
          </div>
        </Space>
      </Modal>
    </div>
  );
}
