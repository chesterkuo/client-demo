/**
 * MessageList Component
 * Scrollable message history display with auto-scroll
 */

import { useRef, useEffect } from 'react';
import { Empty, Spin, Typography, Avatar } from 'antd';
import { MessageOutlined, RobotOutlined, LoadingOutlined } from '@ant-design/icons';
import { useApp } from '@/contexts/AppContext';
import { MessageBubble } from './MessageBubble';
import { StreamingIndicator } from './StreamingIndicator';
import type { ChatMessage } from '@/lib/api';

const { Text, Paragraph } = Typography;

interface MessageListProps {
  messages: ChatMessage[];
  loading?: boolean;
  streamingContent?: string;
  streamingStep?: string;
  emptyText?: string;
  emptyDescription?: string;
}

export function MessageList({
  messages,
  loading = false,
  streamingContent = '',
  streamingStep = '',
  emptyText = 'No messages yet',
  emptyDescription = 'Start typing to begin the conversation',
}: MessageListProps) {
  const { isDark } = useApp();
  const bottomRef = useRef<HTMLDivElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  // Auto-scroll to bottom when messages change
  useEffect(() => {
    if (bottomRef.current) {
      bottomRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, streamingContent]);

  // Loading state
  if (loading && messages.length === 0) {
    return (
      <div
        style={{
          height: '100%',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Spin size="large" />
      </div>
    );
  }

  // Empty state
  if (messages.length === 0 && !streamingContent) {
    return (
      <div
        style={{
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          padding: 24,
        }}
      >
        <MessageOutlined
          style={{
            fontSize: 48,
            color: isDark ? 'rgba(255,255,255,0.25)' : 'rgba(0,0,0,0.25)',
            marginBottom: 16,
          }}
        />
        <Text
          type="secondary"
          style={{
            fontSize: 16,
            marginBottom: 8,
          }}
        >
          {emptyText}
        </Text>
        <Text type="secondary">{emptyDescription}</Text>
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      style={{
        flex: 1,
        overflow: 'auto',
        padding: 24,
        backgroundColor: isDark ? '#141414' : '#fafafa',
      }}
    >
      {/* Existing messages */}
      {messages.map((message, index) => (
        <MessageBubble key={index} message={message} />
      ))}

      {/* Streaming message (AI response being generated) */}
      {streamingContent && (
        <div
          style={{
            display: 'flex',
            alignItems: 'flex-start',
            marginBottom: 16,
          }}
        >
          <Avatar
            icon={<RobotOutlined />}
            style={{
              backgroundColor: '#52c41a',
              marginRight: 12,
              flexShrink: 0,
            }}
          />
          <div style={{ flex: 1 }}>
            {streamingStep && (
              <StreamingIndicator currentStep={streamingStep} compact />
            )}
            <div
              style={{
                padding: '12px 16px',
                borderRadius: 12,
                backgroundColor: isDark ? '#262626' : '#f5f5f5',
                marginTop: streamingStep ? 8 : 0,
              }}
            >
              <Paragraph
                style={{
                  margin: 0,
                  whiteSpace: 'pre-wrap',
                  wordBreak: 'break-word',
                }}
              >
                {streamingContent}
                <span
                  className="typing-cursor"
                  style={{
                    display: 'inline-block',
                    width: 2,
                    height: '1em',
                    backgroundColor: '#1890ff',
                    marginLeft: 2,
                    animation: 'blink 1s infinite',
                  }}
                />
              </Paragraph>
            </div>
          </div>
        </div>
      )}

      {/* Loading indicator when waiting for response */}
      {loading && !streamingContent && (
        <div
          style={{
            display: 'flex',
            alignItems: 'flex-start',
            marginBottom: 16,
          }}
        >
          <Avatar
            icon={<RobotOutlined />}
            style={{
              backgroundColor: '#52c41a',
              marginRight: 12,
              flexShrink: 0,
            }}
          />
          <div
            style={{
              padding: '12px 16px',
              borderRadius: 12,
              backgroundColor: isDark ? '#262626' : '#f5f5f5',
            }}
          >
            <LoadingOutlined style={{ marginRight: 8 }} />
            <span>Thinking...</span>
          </div>
        </div>
      )}

      {/* Scroll anchor */}
      <div ref={bottomRef} />

      {/* CSS for blinking cursor */}
      <style>{`
        @keyframes blink {
          0%, 50% { opacity: 1; }
          51%, 100% { opacity: 0; }
        }
      `}</style>
    </div>
  );
}

export default MessageList;
