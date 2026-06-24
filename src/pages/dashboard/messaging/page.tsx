/**
 * Messaging Channels Page
 *
 * WhatsApp self-chat AI assistant management:
 *  - Link your WhatsApp via QR code (like WhatsApp Web)
 *  - View connection status
 *  - Disconnect / reconnect
 *  - Admin: view all linked accounts
 */

import { useState, useEffect, useCallback, useRef } from 'react';
import {
  Card,
  Table,
  Button,
  Tag,
  Space,
  Typography,
  Spin,
  App,
  Popconfirm,
  Modal,
  Row,
  Col,
  Alert,
  Descriptions,
  Empty,
  Result,
  Drawer,
  Pagination,
} from 'antd';
import {
  ApiOutlined,
  DeleteOutlined,
  CheckCircleOutlined,
  CloseCircleOutlined,
  LinkOutlined,
  DisconnectOutlined,
  ReloadOutlined,
  QrcodeOutlined,
  WarningOutlined,
  MessageOutlined,
} from '@ant-design/icons';
import { QRCodeSVG } from 'qrcode.react';
import { useApp } from '@/contexts/AppContext';
import { isPlatformOperator } from '@/lib/auth/role-helpers';
import { messagingApi } from '@/lib/api';
import { NoPermission } from '../components';
import dayjs from 'dayjs';

const { Title, Text, Paragraph } = Typography;

interface ConnectionStatus {
  linked: boolean;
  status: string;
  displayName: string | null;
  whatsappJid: string | null;
  linkedAt: string | null;
}

interface MessagingLink {
  id: string;
  channelType: string;
  channelUserId: string;
  whatsappJid: string | null;
  displayName: string | null;
  status: string;
  isActive: boolean;
  user: { id: string; name: string; email: string };
  linkedAt: string;
}

interface ChatMessage {
  id: string;
  direction: 'inbound' | 'outbound';
  content: string;
  mode: string | null;
  latencyMs: number | null;
  createdAt: string;
}

export default function MessagingPage() {
  const { t, canAccessFeature } = useApp();
  const { message } = App.useApp();

  // Get current user from localStorage
  const currentUser = (() => {
    try {
      const userStr = localStorage.getItem('user');
      if (userStr) return JSON.parse(userStr);
    } catch { /* ignore */ }
    return null;
  })();
  const isAdmin = isPlatformOperator(currentUser);

  // Connection status
  const [status, setStatus] = useState<ConnectionStatus | null>(null);
  const [statusLoading, setStatusLoading] = useState(true);

  // Admin: all links
  const [links, setLinks] = useState<MessagingLink[]>([]);
  const [linksLoading, setLinksLoading] = useState(false);

  // QR code modal
  const [qrModal, setQrModal] = useState(false);
  const [qrCode, setQrCode] = useState<string | null>(null);
  const [qrStatus, setQrStatus] = useState<'waiting' | 'scanning' | 'connected' | 'error' | 'timeout'>('waiting');
  const [qrError, setQrError] = useState<string | null>(null);
  const eventSourceRef = useRef<EventSource | null>(null);

  // Chat history drawer
  const [chatDrawer, setChatDrawer] = useState(false);
  const [chatUser, setChatUser] = useState<{ id: string; name: string; email: string } | null>(null);
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [chatLoading, setChatLoading] = useState(false);
  const [chatPage, setChatPage] = useState(1);
  const [chatTotal, setChatTotal] = useState(0);
  const chatPageSize = 50;

  const fetchStatus = useCallback(async () => {
    try {
      setStatusLoading(true);
      const res = await messagingApi.getStatus();
      setStatus(res.data.data || null);
    } catch {
      // Non-critical
    } finally {
      setStatusLoading(false);
    }
  }, []);

  const fetchLinks = useCallback(async () => {
    if (!isAdmin) return;
    try {
      setLinksLoading(true);
      const res = await messagingApi.getLinks();
      setLinks(res.data.data || []);
    } catch {
      // Non-critical
    } finally {
      setLinksLoading(false);
    }
  }, [isAdmin]);

  useEffect(() => {
    if (canAccessFeature('messaging')) {
      fetchStatus();
      fetchLinks();
    }
  }, [canAccessFeature, fetchStatus, fetchLinks]);

  // ── QR Code SSE Flow ──────────────────────────────────────────

  const startQrStream = useCallback(() => {
    // Close existing connection
    if (eventSourceRef.current) {
      eventSourceRef.current.close();
    }

    setQrCode(null);
    setQrStatus('waiting');
    setQrError(null);
    setQrModal(true);

    const token = localStorage.getItem('token');
    if (!token) {
      setQrStatus('error');
      setQrError('Not authenticated');
      return;
    }

    const baseUrl = import.meta.env.VITE_API_URL || 'http://localhost:3000/api';
    const url = `${baseUrl}/v1/messaging/qr-stream?token=${encodeURIComponent(token)}`;

    const es = new EventSource(url);
    eventSourceRef.current = es;

    es.addEventListener('qr', (event) => {
      try {
        const data = JSON.parse(event.data);
        setQrCode(data.qr);
        setQrStatus('scanning');
      } catch {
        // Ignore parse errors
      }
    });

    es.addEventListener('connected', () => {
      setQrStatus('connected');
      message.success(t.messaging.linkSuccess);
      es.close();
      eventSourceRef.current = null;
      // Refresh status after a brief delay
      setTimeout(() => {
        fetchStatus();
        fetchLinks();
      }, 1000);
    });

    es.addEventListener('timeout', () => {
      setQrStatus('timeout');
      es.close();
      eventSourceRef.current = null;
    });

    // Handle both server-sent error events and connection errors in one handler
    es.onerror = (event: any) => {
      if (es.readyState === EventSource.CLOSED) {
        return; // Already closed by another handler (connected/timeout)
      }

      // Try to parse server-sent error data
      try {
        if (event?.data) {
          const data = JSON.parse(event.data);
          setQrError(data.message || 'Connection error');
        } else {
          setQrError('Connection lost');
        }
      } catch {
        setQrError('Connection lost');
      }

      setQrStatus('error');
      es.close();
      eventSourceRef.current = null;
    };
  }, [message, t, fetchStatus, fetchLinks]);

  const closeQrModal = useCallback(() => {
    if (eventSourceRef.current) {
      eventSourceRef.current.close();
      eventSourceRef.current = null;
    }
    setQrModal(false);
    setQrCode(null);
    setQrStatus('waiting');
    setQrError(null);
  }, []);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (eventSourceRef.current) {
        eventSourceRef.current.close();
      }
    };
  }, []);

  // ── Chat History ────────────────────────────────────────────

  const fetchChatHistory = useCallback(async (userId: string, page: number) => {
    try {
      setChatLoading(true);
      const res = await messagingApi.getChatHistory(userId, page, chatPageSize);
      const data = res.data.data;
      setChatMessages(data.messages || []);
      setChatTotal(data.total || 0);
      setChatPage(data.page || 1);
      if (data.user) setChatUser(data.user);
    } catch {
      message.error('Failed to load chat history');
    } finally {
      setChatLoading(false);
    }
  }, [message]);

  const openChatHistory = useCallback((user: { id: string; name: string; email: string }) => {
    setChatUser(user);
    setChatDrawer(true);
    fetchChatHistory(user.id, 1);
  }, [fetchChatHistory]);

  const closeChatHistory = useCallback(() => {
    setChatDrawer(false);
    setChatMessages([]);
    setChatUser(null);
    setChatPage(1);
    setChatTotal(0);
  }, []);

  // ── Disconnect ────────────────────────────────────────────────

  const handleDisconnect = async () => {
    try {
      await messagingApi.disconnect();
      message.success(t.messaging.disconnect);
      fetchStatus();
      fetchLinks();
    } catch {
      message.error(t.messaging.linkFailed);
    }
  };

  // ── Admin: Unlink ─────────────────────────────────────────────

  const handleUnlink = async (id: string) => {
    try {
      await messagingApi.deleteLink(id);
      message.success(t.messaging.disconnect);
      fetchLinks();
      fetchStatus();
    } catch {
      message.error(t.messaging.linkFailed);
    }
  };

  // ── Permission Gate ───────────────────────────────────────────

  if (!canAccessFeature('messaging')) {
    return <NoPermission title={t.messaging.title} />;
  }

  // ── Status Badge ──────────────────────────────────────────────

  const getStatusTag = (s: string) => {
    switch (s) {
      case 'connected':
        return <Tag icon={<CheckCircleOutlined />} color="success">{t.messaging.connected}</Tag>;
      case 'disconnected':
        return <Tag icon={<CloseCircleOutlined />} color="warning">{t.messaging.disconnected}</Tag>;
      case 'qr_pending':
        return <Tag icon={<QrcodeOutlined />} color="processing">{t.messaging.connecting}</Tag>;
      case 'logged_out':
        return <Tag icon={<DisconnectOutlined />} color="error">{t.messaging.loggedOut}</Tag>;
      case 'banned':
        return <Tag icon={<WarningOutlined />} color="error">Restricted</Tag>;
      default:
        return <Tag color="default">{t.messaging.notLinked}</Tag>;
    }
  };

  // ── Admin Table Columns ───────────────────────────────────────

  const columns = [
    {
      title: t.messaging.displayName,
      dataIndex: 'displayName',
      key: 'displayName',
      render: (name: string | null) => name || '-',
    },
    {
      title: t.messaging.whatsappJid,
      dataIndex: 'whatsappJid',
      key: 'whatsappJid',
      render: (jid: string | null) => jid ? <Text code>{jid}</Text> : '-',
    },
    {
      title: 'Status',
      dataIndex: 'status',
      key: 'status',
      render: (s: string) => getStatusTag(s),
    },
    {
      title: 'User',
      key: 'user',
      render: (_: any, record: MessagingLink) =>
        `${record.user.name} (${record.user.email})`,
    },
    {
      title: t.messaging.linkedAt,
      dataIndex: 'linkedAt',
      key: 'linkedAt',
      render: (date: string) => dayjs(date).format('YYYY-MM-DD HH:mm'),
    },
    {
      title: 'Actions',
      key: 'actions',
      render: (_: any, record: MessagingLink) => (
        <Space size={4}>
          <Button
            type="text"
            icon={<MessageOutlined />}
            size="small"
            onClick={() => openChatHistory(record.user)}
            title={t.messaging.viewChat}
          />
          <Popconfirm
            title={t.messaging.unlinkConfirm}
            onConfirm={() => handleUnlink(record.id)}
          >
            <Button type="text" danger icon={<DeleteOutlined />} size="small" />
          </Popconfirm>
        </Space>
      ),
    },
  ];

  // ── Render ────────────────────────────────────────────────────

  return (
    <div style={{ padding: '0 8px' }}>
      <div className="page-title-section">
        <Title level={4}>
          <ApiOutlined /> {t.messaging.title}
        </Title>
        <Text type="secondary">{t.messaging.subtitle}</Text>
      </div>

      {/* Ban Warning */}
      <Alert
        message={t.messaging.banWarning}
        description={t.messaging.banWarningDesc}
        type="warning"
        showIcon
        icon={<WarningOutlined />}
        style={{ marginBottom: 16 }}
        closable
      />

      {/* Connection Status Card */}
      <Card
        title={t.messaging.connectionStatus}
        extra={
          <Button icon={<ReloadOutlined />} onClick={fetchStatus} size="small">
            {t.common?.refresh || 'Refresh'}
          </Button>
        }
        style={{ marginBottom: 16 }}
      >
        {statusLoading ? (
          <div style={{ textAlign: 'center', padding: 24 }}>
            <Spin />
          </div>
        ) : !status?.linked ? (
          // Not linked — show link button
          <Result
            icon={<QrcodeOutlined style={{ color: '#8c8c8c' }} />}
            title={t.messaging.notLinked}
            subTitle={t.messaging.notLinkedDesc}
            extra={
              <Button
                type="primary"
                icon={<LinkOutlined />}
                onClick={startQrStream}
                size="large"
              >
                {t.messaging.linkWhatsApp}
              </Button>
            }
          />
        ) : (
          // Linked — show status
          <Row gutter={[16, 16]}>
            <Col span={24}>
              <Descriptions bordered column={{ xs: 1, sm: 2 }} size="small">
                <Descriptions.Item label="Status">
                  {getStatusTag(status.status)}
                </Descriptions.Item>
                <Descriptions.Item label={t.messaging.displayName}>
                  {status.displayName || '-'}
                </Descriptions.Item>
                <Descriptions.Item label={t.messaging.whatsappJid}>
                  {status.whatsappJid ? <Text code>{status.whatsappJid}</Text> : '-'}
                </Descriptions.Item>
                <Descriptions.Item label={t.messaging.linkedAt}>
                  {status.linkedAt ? dayjs(status.linkedAt).format('YYYY-MM-DD HH:mm') : '-'}
                </Descriptions.Item>
              </Descriptions>
            </Col>
            <Col span={24}>
              <Space>
                {status.status !== 'connected' && (
                  <Button
                    type="primary"
                    icon={<LinkOutlined />}
                    onClick={startQrStream}
                  >
                    {t.messaging.reconnect}
                  </Button>
                )}
                <Popconfirm
                  title={t.messaging.disconnectConfirm}
                  onConfirm={handleDisconnect}
                >
                  <Button danger icon={<DisconnectOutlined />}>
                    {t.messaging.disconnect}
                  </Button>
                </Popconfirm>
              </Space>
            </Col>
          </Row>
        )}
      </Card>

      {/* Admin: All Linked Accounts */}
      {isAdmin && (
        <Card
          title={t.messaging.linkedAccounts}
          extra={
            <Button icon={<ReloadOutlined />} onClick={fetchLinks} size="small">
              {t.common?.refresh || 'Refresh'}
            </Button>
          }
        >
          <Table
            columns={columns}
            dataSource={links}
            rowKey="id"
            loading={linksLoading}
            locale={{ emptyText: <Empty description={t.messaging.noLinkedAccounts} /> }}
            pagination={{ pageSize: 20 }}
          />
        </Card>
      )}

      {/* QR Code Modal */}
      <Modal
        title={t.messaging.scanQrTitle}
        open={qrModal}
        onCancel={closeQrModal}
        footer={
          qrStatus === 'timeout' || qrStatus === 'error' ? [
            <Button key="retry" type="primary" onClick={startQrStream}>
              {t.messaging.qrRetry}
            </Button>,
            <Button key="close" onClick={closeQrModal}>
              {t.common?.close || 'Close'}
            </Button>,
          ] : [
            <Button key="close" onClick={closeQrModal}>
              {t.common?.close || 'Close'}
            </Button>,
          ]
        }
        width={440}
        centered
      >
        <div style={{ textAlign: 'center', padding: '16px 0' }}>
          {/* QR Code Display */}
          {qrStatus === 'waiting' && (
            <div style={{ padding: 40 }}>
              <Spin size="large" />
              <Paragraph style={{ marginTop: 16 }} type="secondary">
                {t.messaging.connecting}
              </Paragraph>
            </div>
          )}

          {(qrStatus === 'scanning' && qrCode) && (
            <>
              <div style={{
                display: 'inline-block',
                padding: 16,
                background: '#fff',
                borderRadius: 8,
                border: '1px solid #f0f0f0',
              }}>
                <QRCodeSVG
                  value={qrCode}
                  size={256}
                  level="M"
                  includeMargin={false}
                />
              </div>
              <div style={{ marginTop: 20 }}>
                <Paragraph type="secondary">{t.messaging.scanQrInstructions}</Paragraph>
                <Paragraph type="secondary" style={{ fontSize: 13, marginBottom: 4 }}>
                  {t.messaging.scanQrStep1}
                </Paragraph>
                <Paragraph type="secondary" style={{ fontSize: 13, marginBottom: 4 }}>
                  {t.messaging.scanQrStep2}
                </Paragraph>
                <Paragraph type="secondary" style={{ fontSize: 13 }}>
                  {t.messaging.scanQrStep3}
                </Paragraph>
              </div>
            </>
          )}

          {qrStatus === 'connected' && (
            <Result
              status="success"
              title={t.messaging.linkSuccess}
            />
          )}

          {qrStatus === 'timeout' && (
            <Result
              status="warning"
              title={t.messaging.qrExpired}
            />
          )}

          {qrStatus === 'error' && (
            <Result
              status="error"
              title={t.messaging.linkFailed}
              subTitle={qrError}
            />
          )}
        </div>
      </Modal>

      {/* Chat History Drawer */}
      <Drawer
        title={`${t.messaging.chatHistoryTitle} — ${chatUser?.name || ''}`}
        open={chatDrawer}
        onClose={closeChatHistory}
        width={560}
        footer={
          chatTotal > chatPageSize && (
            <div style={{ textAlign: 'center' }}>
              <Pagination
                current={chatPage}
                total={chatTotal}
                pageSize={chatPageSize}
                onChange={(page) => chatUser && fetchChatHistory(chatUser.id, page)}
                size="small"
                showTotal={(total) => `${total} messages`}
              />
            </div>
          )
        }
      >
        {chatLoading ? (
          <div style={{ textAlign: 'center', padding: 40 }}>
            <Spin />
          </div>
        ) : chatMessages.length === 0 ? (
          <Empty description={t.messaging.noChatHistory} />
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {chatMessages.map((msg) => {
              const isUser = msg.direction === 'inbound';
              return (
                <div
                  key={msg.id}
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: isUser ? 'flex-end' : 'flex-start',
                  }}
                >
                  <div
                    style={{
                      maxWidth: '85%',
                      padding: '8px 12px',
                      borderRadius: 12,
                      background: isUser ? '#e6f4ff' : '#f5f5f5',
                      border: `1px solid ${isUser ? '#91caff' : '#d9d9d9'}`,
                      wordBreak: 'break-word',
                      whiteSpace: 'pre-wrap',
                      fontSize: 13,
                    }}
                  >
                    <div style={{ marginBottom: 4 }}>
                      <Text strong style={{ fontSize: 11, color: isUser ? '#1677ff' : '#52c41a' }}>
                        {isUser ? t.messaging.inbound : t.messaging.outbound}
                      </Text>
                      {msg.mode && (
                        <Tag style={{ marginLeft: 6, fontSize: 10 }} bordered={false}>
                          {msg.mode}
                        </Tag>
                      )}
                    </div>
                    {msg.content}
                  </div>
                  <Text type="secondary" style={{ fontSize: 11, marginTop: 2, padding: '0 4px' }}>
                    {dayjs(msg.createdAt).format('MM-DD HH:mm:ss')}
                    {msg.latencyMs != null && msg.direction === 'outbound' && (
                      <> &middot; {msg.latencyMs}ms</>
                    )}
                  </Text>
                </div>
              );
            })}
          </div>
        )}
      </Drawer>
    </div>
  );
}
