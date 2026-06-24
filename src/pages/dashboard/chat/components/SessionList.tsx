/**
 * SessionList Component
 * List of recent sessions with preview and filtering
 */

import { Input, Empty, Spin, Button, List, Typography } from 'antd';
import { SearchOutlined, PlusOutlined } from '@ant-design/icons';
import { useState, useMemo } from 'react';
import { useApp } from '@/contexts/AppContext';
import { SessionItem } from './SessionItem';
import type { ChatSession } from '@/lib/api';

const { Text } = Typography;

interface SessionListProps {
  sessions: ChatSession[];
  currentSessionId?: string;
  loading?: boolean;
  onSelectSession: (session: ChatSession) => void;
  onDeleteSession?: (session: ChatSession) => void;
  onRenameSession?: (session: ChatSession) => void;
  onCreateSession?: () => void;
  searchable?: boolean;
  emptyText?: string;
}

export function SessionList({
  sessions,
  currentSessionId,
  loading = false,
  onSelectSession,
  onDeleteSession,
  onRenameSession,
  onCreateSession,
  searchable = true,
  emptyText = 'No conversations yet',
}: SessionListProps) {
  const { isDark } = useApp();
  const [searchValue, setSearchValue] = useState('');

  // Filter sessions based on search
  const filteredSessions = useMemo(() => {
    if (!searchValue.trim()) {
      return sessions;
    }
    const searchLower = searchValue.toLowerCase();
    return sessions.filter((session) => {
      // Search in title
      if (session.title?.toLowerCase().includes(searchLower)) {
        return true;
      }
      // Search in conversation history
      if (session.conversationHistory?.some(msg =>
        msg.content?.toLowerCase().includes(searchLower)
      )) {
        return true;
      }
      return false;
    });
  }, [sessions, searchValue]);

  // Loading state
  if (loading && sessions.length === 0) {
    return (
      <div
        style={{
          padding: 24,
          display: 'flex',
          justifyContent: 'center',
          alignItems: 'center',
        }}
      >
        <Spin />
      </div>
    );
  }

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        height: '100%',
        overflow: 'hidden',
      }}
    >
      {/* Search Bar */}
      {searchable && sessions.length > 0 && (
        <div style={{ padding: '8px 12px', borderBottom: `1px solid ${isDark ? '#303030' : '#f0f0f0'}` }}>
          <Input
            placeholder="Search conversations..."
            prefix={<SearchOutlined style={{ color: isDark ? 'rgba(255,255,255,0.45)' : 'rgba(0,0,0,0.45)' }} />}
            value={searchValue}
            onChange={(e) => setSearchValue(e.target.value)}
            allowClear
            size="small"
          />
        </div>
      )}

      {/* Session List */}
      <div
        style={{
          flex: 1,
          overflow: 'auto',
        }}
      >
        {filteredSessions.length === 0 ? (
          <Empty
            image={Empty.PRESENTED_IMAGE_SIMPLE}
            description={
              searchValue ? (
                <span>No conversations matching "{searchValue}"</span>
              ) : (
                <span>{emptyText}</span>
              )
            }
            style={{ padding: 24 }}
          >
            {!searchValue && onCreateSession && (
              <Button
                type="primary"
                icon={<PlusOutlined />}
                onClick={onCreateSession}
              >
                Start a conversation
              </Button>
            )}
          </Empty>
        ) : (
          <div>
            {filteredSessions.map((session) => (
              <SessionItem
                key={session.id}
                session={session}
                isActive={session.id === currentSessionId}
                onClick={() => onSelectSession(session)}
                onDelete={onDeleteSession ? () => onDeleteSession(session) : undefined}
                onRename={onRenameSession ? () => onRenameSession(session) : undefined}
              />
            ))}
          </div>
        )}
      </div>

      {/* Results count when filtering */}
      {searchValue && filteredSessions.length > 0 && (
        <div
          style={{
            padding: '8px 12px',
            borderTop: `1px solid ${isDark ? '#303030' : '#f0f0f0'}`,
            fontSize: 12,
            color: isDark ? 'rgba(255,255,255,0.45)' : 'rgba(0,0,0,0.45)',
          }}
        >
          {filteredSessions.length} of {sessions.length} conversations
        </div>
      )}
    </div>
  );
}

export default SessionList;
