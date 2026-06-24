/**
 * ChannelVex Conversation Detail Page
 *
 * Shows chat timeline with message bubbles, metadata badges.
 */

import { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  Button,
  Tag,
  Space,
  Typography,
  Spin,
  App,
  Empty,
  Card,
  Descriptions,
  Tooltip,
} from 'antd';
import {
  ArrowLeftOutlined,
  CustomerServiceOutlined,
  UserOutlined,
  RobotOutlined,
  TeamOutlined,
  InfoCircleOutlined,
} from '@ant-design/icons';
import { useApp } from '@/contexts/AppContext';
import { channelVexApi } from '@/lib/api';

const { Title, Text } = Typography;

interface Message {
  id: string;
  source: string; // user | ai | human_agent | system
  direction: string; // inbound | outbound
  content: string;
  createdAt: string;
  metadata?: any;
  sentimentScore?: number;
  deliveryStatus?: string;
  channelType?: string;
  tokenCount?: number;
}

interface ConversationDetail {
  id: string;
  tenantId: string;
  channelUserId: string;
  channelType: string;
  mode: string;
  _count?: { messages: number };
  lastMessageAt: string | null;
  createdAt: string;
  updatedAt: string;
  messages: Message[];
  tenant?: { id: string; name: string };
  identityCollected?: boolean;
  userEmail?: string;
  userPhone?: string;
  userCustomerId?: string;
}

export default function ChannelVexConversationPage() {
  const { id, convId } = useParams<{ id: string; convId: string }>();
  const navigate = useNavigate();
  const { t } = useApp();
  const { message: msgApi } = App.useApp();

  const cv = t.channelVex || {} as any;

  const [conversation, setConversation] = useState<ConversationDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (convId) {
      fetchConversation();
    }
  }, [convId]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [conversation?.messages]);

  const fetchConversation = async () => {
    try {
      setLoading(true);
      const res = await channelVexApi.getConversation(convId!);
      setConversation(res.data?.data || null);
    } catch (err) {
      console.error('Failed to load conversation:', err);
      msgApi.error(cv.loadFailed || 'Failed to load conversation');
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div style={{ textAlign: 'center', padding: 80 }}>
        <Spin size="large" />
      </div>
    );
  }

  if (!conversation) {
    return <Empty description={cv.conversationNotFound || 'Conversation not found'} />;
  }

  const modeColors: Record<string, string> = { ai: 'green', human: 'orange', idle: 'default' };
  const channelColors: Record<string, string> = { LINE: 'green', WHATSAPP: 'blue', telegram: 'cyan' };

  const getMessageStyle = (role: string): React.CSSProperties => {
    switch (role) {
      case 'user':
        return {
          alignSelf: 'flex-start',
          background: '#e8e8e8',
          color: '#1a1a1a',
          borderRadius: '4px 16px 16px 16px',
          maxWidth: '70%',
        };
      case 'ai':
        return {
          alignSelf: 'flex-end',
          background: '#1890ff',
          color: '#fff',
          borderRadius: '16px 4px 16px 16px',
          maxWidth: '70%',
        };
      case 'human_agent':
        return {
          alignSelf: 'flex-end',
          background: '#52c41a',
          color: '#fff',
          borderRadius: '16px 4px 16px 16px',
          maxWidth: '70%',
        };
      case 'system':
        return {
          alignSelf: 'center',
          background: 'transparent',
          color: '#999',
          fontStyle: 'italic',
          textAlign: 'center',
          maxWidth: '80%',
        };
      default:
        return {
          alignSelf: 'flex-start',
          background: '#e8e8e8',
          color: '#1a1a1a',
          borderRadius: '4px 16px 16px 16px',
          maxWidth: '70%',
        };
    }
  };

  const getRoleIcon = (role: string) => {
    switch (role) {
      case 'user': return <UserOutlined />;
      case 'ai': return <RobotOutlined />;
      case 'human_agent': return <TeamOutlined />;
      case 'system': return <InfoCircleOutlined />;
      default: return <UserOutlined />;
    }
  };

  const getRoleLabel = (role: string) => {
    switch (role) {
      case 'user': return cv.roleUser || 'User';
      case 'ai': return cv.roleAi || 'AI';
      case 'human_agent': return cv.roleAgent || 'Agent';
      case 'system': return cv.roleSystem || 'System';
      default: return role;
    }
  };

  return (
    <Space direction="vertical" size="large" style={{ width: '100%' }}>
      {/* Page Header */}
      <div className="page-title-section" style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
        <Button icon={<ArrowLeftOutlined />} onClick={() => navigate(`/dashboard/channelvex/${id}`)} />
        <div>
          <Title level={2} style={{ margin: 0 }}>
            {cv.conversationDetail || 'Conversation Detail'}
          </Title>
          <Text type="secondary">{conversation.channelType === 'line' ? 'LINE' : conversation.channelType === 'whatsapp_cloud' ? 'WhatsApp' : conversation.channelType === 'telegram' ? 'Telegram' : conversation.channelType} &middot; {conversation.channelUserId}</Text>
        </div>
      </div>

      {/* Metadata */}
      <Card size="small" style={{ marginBottom: 16 }}>
        <Descriptions size="small" column={{ xs: 1, sm: 2, md: 4 }}>
          <Descriptions.Item label={cv.externalUser || 'User'}>
            <Text copyable>{conversation.channelUserId}</Text>
          </Descriptions.Item>
          <Descriptions.Item label={cv.channelType || 'Channel'}>
            <Tag color={channelColors[conversation.channelType] || 'default'}>
              {conversation.channelType}
            </Tag>
          </Descriptions.Item>
          <Descriptions.Item label={cv.mode || 'Mode'}>
            <Tag color={modeColors[conversation.mode] || 'default'}>
              {conversation.mode}
            </Tag>
          </Descriptions.Item>
          <Descriptions.Item label={cv.messageCount || 'Messages'}>
            {conversation._count?.messages ?? conversation.messages?.length ?? 0}
          </Descriptions.Item>
          <Descriptions.Item label={t.common.createdAt}>
            {new Date(conversation.createdAt).toLocaleString()}
          </Descriptions.Item>
          {conversation.lastMessageAt && (
            <Descriptions.Item label={cv.lastMessage || 'Last Message'}>
              {new Date(conversation.lastMessageAt).toLocaleString()}
            </Descriptions.Item>
          )}
          {conversation.identityCollected && (
            <>
              {conversation.userEmail && (
                <Descriptions.Item label={cv.userEmail || 'Email'}>
                  <Text copyable>{conversation.userEmail}</Text>
                </Descriptions.Item>
              )}
              {conversation.userPhone && (
                <Descriptions.Item label={cv.userPhone || 'Phone'}>
                  <Text copyable>{conversation.userPhone}</Text>
                </Descriptions.Item>
              )}
              {conversation.userCustomerId && (
                <Descriptions.Item label={cv.userCustomerId || 'Customer ID'}>
                  <Text copyable>{conversation.userCustomerId}</Text>
                </Descriptions.Item>
              )}
            </>
          )}
        </Descriptions>
      </Card>

      {/* Chat Timeline */}
      <Card
        title={cv.chatTimeline || 'Chat Timeline'}
        style={{ minHeight: 400 }}
        bodyStyle={{ maxHeight: 600, overflowY: 'auto', padding: '16px' }}
      >
        {conversation.messages.length === 0 ? (
          <Empty description={cv.noMessages || 'No messages'} />
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {conversation.messages.map((msg) => (
              <div
                key={msg.id}
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  ...getMessageStyle(msg.source),
                  padding: msg.source === 'system' ? '8px 0' : '10px 16px',
                }}
              >
                {msg.source !== 'system' && (
                  <div style={{
                    fontSize: 11,
                    opacity: 0.7,
                    marginBottom: 4,
                    display: 'flex',
                    alignItems: 'center',
                    gap: 4,
                    color: msg.source === 'user' ? '#666' : (msg.source === 'ai' || msg.source === 'human_agent') ? 'rgba(255,255,255,0.7)' : '#666',
                  }}>
                    {getRoleIcon(msg.source)}
                    <span>{getRoleLabel(msg.source)}</span>
                    {msg.sentimentScore !== undefined && msg.sentimentScore !== null && (
                      <Tooltip title={`${cv.sentimentScore || 'Sentiment'}: ${msg.sentimentScore.toFixed(2)}`}>
                        <span style={{
                          display: 'inline-block',
                          width: 8,
                          height: 8,
                          borderRadius: '50%',
                          backgroundColor: msg.sentimentScore > 0.3 ? '#52c41a' : msg.sentimentScore < -0.3 ? '#ff4d4f' : '#faad14',
                          marginLeft: 4,
                        }} />
                      </Tooltip>
                    )}
                    <span style={{ marginLeft: 8 }}>{new Date(msg.createdAt).toLocaleTimeString()}</span>
                    {msg.deliveryStatus && msg.deliveryStatus !== 'sent' && (
                      <Tag
                        color={msg.deliveryStatus === 'read' ? 'blue' : msg.deliveryStatus === 'delivered' ? 'default' : 'red'}
                        style={{ fontSize: 10, padding: '0 4px', lineHeight: '16px', marginLeft: 4 }}
                      >
                        {msg.deliveryStatus === 'delivered' ? (cv.statusDelivered || 'Delivered') :
                         msg.deliveryStatus === 'read' ? (cv.statusRead || 'Read') :
                         msg.deliveryStatus === 'failed' ? (cv.statusFailed || 'Failed') :
                         msg.deliveryStatus}
                      </Tag>
                    )}
                  </div>
                )}
                <div style={{ whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>
                  {msg.content}
                </div>
                {msg.source === 'system' && (
                  <div style={{ fontSize: 11, opacity: 0.5, marginTop: 2 }}>
                    {new Date(msg.createdAt).toLocaleTimeString()}
                  </div>
                )}
              </div>
            ))}
            <div ref={messagesEndRef} />
          </div>
        )}
      </Card>
    </Space>
  );
}
