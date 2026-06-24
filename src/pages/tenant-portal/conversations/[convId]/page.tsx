/**
 * Tenant Portal - Conversation Detail
 *
 * Displays chat timeline with messages styled by role.
 */

import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Card, Typography, Spin, Button, Empty, Tag, Space } from 'antd';
import { ArrowLeftOutlined, UserOutlined, RobotOutlined, CustomerServiceOutlined, SettingOutlined } from '@ant-design/icons';
import { useApp } from '@/contexts/AppContext';
import { tenantPortalApi } from '@/lib/api';

const { Title, Text, Paragraph } = Typography;

interface Message {
  id: string;
  direction: 'inbound' | 'outbound' | 'system';
  source: 'user' | 'ai' | 'human_agent' | 'system';
  content: string;
  createdAt: string;
  metadata?: any;
}

interface ConversationDetail {
  id: string;
  channelUserId: string;
  displayName: string | null;
  channelType: string;
  mode: string;
  messages: Message[];
  createdAt: string;
  endUser?: { displayName: string | null };
}

// Labels are resolved at render time from i18n; these are fallback-only
const sourceConfig: Record<string, { color: string; icon: React.ReactNode; label: string }> = {
  user: { color: '#e6f7ff', icon: <UserOutlined />, label: 'User' },
  ai: { color: '#f6ffed', icon: <RobotOutlined />, label: 'AI' },
  human_agent: { color: '#fff7e6', icon: <CustomerServiceOutlined />, label: 'Agent' },
  system: { color: '#f0f0f0', icon: <SettingOutlined />, label: 'System' },
};

export default function TenantConversationDetailPage() {
  const { convId } = useParams<{ convId: string }>();
  const { t } = useApp();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [conversation, setConversation] = useState<ConversationDetail | null>(null);

  useEffect(() => {
    if (!convId) return;
    const fetch = async () => {
      try {
        const response = await tenantPortalApi.getConversation(convId);
        const data = response.data?.data || response.data;
        setConversation(data);
      } catch {
        // handled below
      } finally {
        setLoading(false);
      }
    };
    fetch();
  }, [convId]);

  if (loading) {
    return <div style={{ display: 'flex', justifyContent: 'center', padding: 80 }}><Spin size="large" /></div>;
  }

  if (!conversation) {
    return (
      <div>
        <Button icon={<ArrowLeftOutlined />} onClick={() => navigate('/tenant-portal/conversations')} style={{ marginBottom: 16 }}>
          {t.common.back}
        </Button>
        <Empty description={t.tenantPortal?.noConversations || 'Conversation not found'} />
      </div>
    );
  }

  return (
    <div>
      <Button icon={<ArrowLeftOutlined />} onClick={() => navigate('/tenant-portal/conversations')} style={{ marginBottom: 16 }}>
        {t.common.back}
      </Button>

      <Card style={{ marginBottom: 16 }}>
        <Space>
          <Text strong>{t.tenantPortal?.conversationDetail || 'Conversation Detail'}</Text>
          {conversation.channelType && <Tag>{conversation.channelType}</Tag>}
          {conversation.mode && (
            <Tag color={conversation.mode === 'ai' ? 'blue' : conversation.mode === 'human' ? 'orange' : 'default'}>
              {conversation.mode}
            </Tag>
          )}
          <Text type="secondary">{conversation.displayName || conversation.endUser?.displayName || conversation.channelUserId || ''}</Text>
        </Space>
      </Card>

      <Title level={4}>{t.tenantPortal?.chatTimeline || 'Chat Timeline'}</Title>

      {(!conversation.messages || conversation.messages.length === 0) ? (
        <Empty description={t.channelVex?.noMessages || 'No messages'} />
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {conversation.messages.map((msg) => {
            const config = sourceConfig[msg.source] || sourceConfig.system;
            const isUser = msg.source === 'user' || msg.direction === 'inbound';
            return (
              <div
                key={msg.id}
                style={{
                  display: 'flex',
                  justifyContent: isUser ? 'flex-end' : 'flex-start',
                }}
              >
                <Card
                  size="small"
                  style={{
                    maxWidth: '70%',
                    background: config.color,
                    color: '#1a1a1a',
                  }}
                >
                  <Space size={4} style={{ marginBottom: 4 }}>
                    <span style={{ color: '#1a1a1a' }}>{config.icon}</span>
                    <Text strong style={{ fontSize: 12, color: '#1a1a1a' }}>
                      {config.label}
                    </Text>
                    <Text style={{ fontSize: 11, color: '#666' }}>
                      {new Date(msg.createdAt).toLocaleTimeString()}
                    </Text>
                  </Space>
                  <Paragraph style={{ margin: 0, whiteSpace: 'pre-wrap', color: '#1a1a1a' }}>{msg.content}</Paragraph>
                </Card>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
