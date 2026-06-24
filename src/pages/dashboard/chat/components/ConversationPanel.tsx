/**
 * ConversationPanel Component
 * Main conversation container combining MessageList and ChatInput
 */

import { Card, Space, Tag, Empty, Button, Typography } from 'antd';
import { RobotOutlined, PlusOutlined } from '@ant-design/icons';
import { useApp } from '@/contexts/AppContext';
import { MessageList } from './MessageList';
import { ChatInput } from './ChatInput';
import type { ChatSession, ChatMessage } from '@/lib/api';

const { Title, Text } = Typography;

interface ConversationPanelProps {
  session: ChatSession | null;
  messages: ChatMessage[];
  loading?: boolean;
  sending?: boolean;
  streamingContent?: string;
  streamingStep?: string;
  onSendMessage: (message: string) => void;
  onCancelSend?: () => void;
  onCreateSession?: () => void;
  welcomeTitle?: string;
  welcomeDescription?: string;
}

export function ConversationPanel({
  session,
  messages,
  loading = false,
  sending = false,
  streamingContent = '',
  streamingStep = '',
  onSendMessage,
  onCancelSend,
  onCreateSession,
  welcomeTitle = 'Welcome to InsightVex AI',
  welcomeDescription = 'Ask questions about your data in natural language',
}: ConversationPanelProps) {
  const { isDark } = useApp();

  // No session selected - show welcome screen
  if (!session) {
    return (
      <Card
        style={{
          flex: 1,
          display: 'flex',
          flexDirection: 'column',
          height: '100%',
        }}
        bodyStyle={{
          flex: 1,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          padding: 48,
        }}
      >
        <RobotOutlined
          style={{
            fontSize: 64,
            color: '#1890ff',
            marginBottom: 24,
          }}
        />
        <Title level={3} style={{ marginBottom: 8 }}>
          {welcomeTitle}
        </Title>
        <Text
          type="secondary"
          style={{
            fontSize: 16,
            marginBottom: 24,
            textAlign: 'center',
          }}
        >
          {welcomeDescription}
        </Text>
        {onCreateSession && (
          <Button
            type="primary"
            icon={<PlusOutlined />}
            size="large"
            onClick={onCreateSession}
          >
            Start a conversation
          </Button>
        )}
      </Card>
    );
  }

  return (
    <Card
      style={{
        flex: 1,
        display: 'flex',
        flexDirection: 'column',
        height: '100%',
      }}
      bodyStyle={{
        flex: 1,
        padding: 0,
        display: 'flex',
        flexDirection: 'column',
        overflow: 'hidden',
      }}
      title={
        <Space>
          <RobotOutlined />
          <span>{session.title || 'New Conversation'}</span>
          {session.workflow && (
            <Tag color="blue">{session.workflow.name}</Tag>
          )}
        </Space>
      }
    >
      {/* Message List */}
      <MessageList
        messages={messages}
        loading={loading}
        streamingContent={streamingContent}
        streamingStep={streamingStep}
        emptyText="No messages yet"
        emptyDescription="Start typing to begin the conversation"
      />

      {/* Chat Input */}
      <ChatInput
        onSend={onSendMessage}
        onCancel={onCancelSend}
        disabled={loading && !sending}
        loading={sending}
        placeholder="Type your question..."
      />
    </Card>
  );
}

export default ConversationPanel;
