/**
 * SessionSidebar Component
 * Collapsible sidebar for session management
 */

import { Card, Button, Space, Tooltip } from 'antd';
import {
  MessageOutlined,
  PlusOutlined,
  MenuFoldOutlined,
  MenuUnfoldOutlined,
} from '@ant-design/icons';
import { useApp } from '@/contexts/AppContext';
import { SessionList } from './SessionList';
import type { ChatSession } from '@/lib/api';

interface SessionSidebarProps {
  sessions: ChatSession[];
  currentSessionId?: string;
  loading?: boolean;
  collapsed?: boolean;
  width?: number;
  onSelectSession: (session: ChatSession) => void;
  onDeleteSession?: (session: ChatSession) => void;
  onRenameSession?: (session: ChatSession) => void;
  onCreateSession: () => void;
  onToggleCollapse?: () => void;
}

export function SessionSidebar({
  sessions,
  currentSessionId,
  loading = false,
  collapsed = false,
  width = 280,
  onSelectSession,
  onDeleteSession,
  onRenameSession,
  onCreateSession,
  onToggleCollapse,
}: SessionSidebarProps) {
  const { isDark } = useApp();

  // Collapsed state - show only icons
  if (collapsed) {
    return (
      <div
        style={{
          width: 48,
          display: 'flex',
          flexDirection: 'column',
          borderRight: `1px solid ${isDark ? '#303030' : '#f0f0f0'}`,
          backgroundColor: isDark ? '#1f1f1f' : '#fff',
        }}
      >
        <div style={{ padding: 8 }}>
          {onToggleCollapse && (
            <Tooltip title="Expand" placement="right">
              <Button
                type="text"
                icon={<MenuUnfoldOutlined />}
                onClick={onToggleCollapse}
              />
            </Tooltip>
          )}
        </div>
        <div style={{ padding: 8 }}>
          <Tooltip title="New Chat" placement="right">
            <Button
              type="primary"
              icon={<PlusOutlined />}
              onClick={onCreateSession}
            />
          </Tooltip>
        </div>
        <div style={{ flex: 1, overflow: 'auto', padding: 8 }}>
          {sessions.slice(0, 10).map((session) => (
            <Tooltip key={session.id} title={session.title || 'New Conversation'} placement="right">
              <Button
                type={session.id === currentSessionId ? 'primary' : 'text'}
                icon={<MessageOutlined />}
                style={{ marginBottom: 4, width: '100%' }}
                onClick={() => onSelectSession(session)}
              />
            </Tooltip>
          ))}
        </div>
      </div>
    );
  }

  return (
    <Card
      style={{
        width,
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
          <MessageOutlined />
          <span>Conversations</span>
        </Space>
      }
      extra={
        <Space size={4}>
          <Button
            type="primary"
            icon={<PlusOutlined />}
            size="small"
            onClick={onCreateSession}
            loading={loading}
          >
            New
          </Button>
          {onToggleCollapse && (
            <Tooltip title="Collapse">
              <Button
                type="text"
                size="small"
                icon={<MenuFoldOutlined />}
                onClick={onToggleCollapse}
              />
            </Tooltip>
          )}
        </Space>
      }
    >
      <SessionList
        sessions={sessions}
        currentSessionId={currentSessionId}
        loading={loading}
        onSelectSession={onSelectSession}
        onDeleteSession={onDeleteSession}
        onRenameSession={onRenameSession}
        onCreateSession={onCreateSession}
        searchable={sessions.length > 5}
      />
    </Card>
  );
}

export default SessionSidebar;
