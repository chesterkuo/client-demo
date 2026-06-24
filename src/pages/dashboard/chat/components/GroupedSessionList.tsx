/**
 * GroupedSessionList Component
 * Session list grouped by date (Today, Yesterday, Last 7 days, Older)
 */

import { List, Avatar, Typography, Button, Tooltip, Empty, Spin } from 'antd';
import { DeleteOutlined, MessageOutlined } from '@ant-design/icons';
import { useApp } from '@/contexts/AppContext';
import type { ChatSession } from '@/lib/api';
import dayjs from 'dayjs';
import isToday from 'dayjs/plugin/isToday';
import isYesterday from 'dayjs/plugin/isYesterday';

dayjs.extend(isToday);
dayjs.extend(isYesterday);

const { Text } = Typography;

interface GroupedSessionListProps {
  sessions: ChatSession[];
  currentSessionId?: string;
  loading?: boolean;
  onSelect: (session: ChatSession) => void;
  onDelete: (session: ChatSession) => void;
  onCreateNew?: () => void;
}

interface SessionGroup {
  label: string;
  sessions: ChatSession[];
}

function groupSessionsByDate(sessions: ChatSession[], t: any): SessionGroup[] {
  const today: ChatSession[] = [];
  const yesterday: ChatSession[] = [];
  const lastWeek: ChatSession[] = [];
  const older: ChatSession[] = [];

  const now = dayjs();
  const weekAgo = now.subtract(7, 'day');

  sessions.forEach((session) => {
    const sessionDate = dayjs(session.lastActiveAt || session.createdAt);

    if (sessionDate.isToday()) {
      today.push(session);
    } else if (sessionDate.isYesterday()) {
      yesterday.push(session);
    } else if (sessionDate.isAfter(weekAgo)) {
      lastWeek.push(session);
    } else {
      older.push(session);
    }
  });

  const groups: SessionGroup[] = [];

  if (today.length > 0) {
    groups.push({ label: t?.aiDashboard?.today || 'Today', sessions: today });
  }
  if (yesterday.length > 0) {
    groups.push({ label: t?.aiDashboard?.yesterday || 'Yesterday', sessions: yesterday });
  }
  if (lastWeek.length > 0) {
    groups.push({ label: t?.aiDashboard?.last7Days || 'Last 7 days', sessions: lastWeek });
  }
  if (older.length > 0) {
    groups.push({ label: t?.aiDashboard?.older || 'Older', sessions: older });
  }

  return groups;
}

export function GroupedSessionList({
  sessions,
  currentSessionId,
  loading = false,
  onSelect,
  onDelete,
  onCreateNew,
}: GroupedSessionListProps) {
  const { isDark, t } = useApp();

  if (loading) {
    return (
      <div style={{ textAlign: 'center', padding: 40 }}>
        <Spin />
      </div>
    );
  }

  if (sessions.length === 0) {
    return (
      <Empty
        image={Empty.PRESENTED_IMAGE_SIMPLE}
        description={t?.aiDashboard?.noConversationsYet || 'No conversations yet'}
        style={{ padding: 32 }}
      >
        {onCreateNew && (
          <Button type="primary" onClick={onCreateNew}>
            {t?.aiDashboard?.startConversation || 'Start a conversation'}
          </Button>
        )}
      </Empty>
    );
  }

  const groups = groupSessionsByDate(sessions, t);

  return (
    <div style={{ flex: 1, overflow: 'auto' }}>
      {groups.map((group) => (
        <div key={group.label}>
          {/* Group header */}
          <div
            style={{
              padding: '8px 16px',
              backgroundColor: isDark ? '#1a1a1a' : '#fafafa',
              borderBottom: `1px solid ${isDark ? '#303030' : '#f0f0f0'}`,
              position: 'sticky',
              top: 0,
              zIndex: 1,
            }}
          >
            <Text
              type="secondary"
              style={{
                fontSize: 11,
                fontWeight: 600,
                textTransform: 'uppercase',
                letterSpacing: 0.5,
              }}
            >
              {group.label}
            </Text>
          </div>

          {/* Sessions in group */}
          {group.sessions.map((session) => {
            const isActive = currentSessionId === session.id;

            return (
              <div
                key={session.id}
                onClick={() => onSelect(session)}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 12,
                  padding: '12px 16px',
                  cursor: 'pointer',
                  backgroundColor: isActive
                    ? isDark
                      ? 'rgba(24, 144, 255, 0.15)'
                      : 'rgba(24, 144, 255, 0.08)'
                    : 'transparent',
                  borderLeft: isActive
                    ? '3px solid #1890ff'
                    : '3px solid transparent',
                  transition: 'all 0.2s ease',
                  borderBottom: `1px solid ${isDark ? '#252525' : '#f5f5f5'}`,
                }}
                onMouseEnter={(e) => {
                  if (!isActive) {
                    e.currentTarget.style.backgroundColor = isDark
                      ? '#252525'
                      : '#fafafa';
                  }
                }}
                onMouseLeave={(e) => {
                  if (!isActive) {
                    e.currentTarget.style.backgroundColor = 'transparent';
                  }
                }}
              >
                {/* Icon */}
                <Avatar
                  size={32}
                  icon={<MessageOutlined />}
                  style={{
                    backgroundColor: isActive ? '#1890ff' : isDark ? '#303030' : '#e8e8e8',
                    color: isActive ? '#fff' : isDark ? '#888' : '#666',
                    flexShrink: 0,
                  }}
                />

                {/* Content */}
                <div style={{ flex: 1, minWidth: 0 }}>
                  <Text
                    ellipsis
                    style={{
                      display: 'block',
                      fontWeight: isActive ? 600 : 400,
                      fontSize: 13,
                      color: isDark ? '#e8e8e8' : '#1f1f1f',
                    }}
                  >
                    {session.title || 'New Conversation'}
                  </Text>
                  <Text
                    type="secondary"
                    style={{
                      fontSize: 11,
                      display: 'block',
                    }}
                  >
                    {dayjs(session.lastActiveAt || session.createdAt).format('HH:mm')}
                    {session.workflow && (
                      <span style={{ marginLeft: 8, color: '#1890ff' }}>
                        • {session.workflow.name}
                      </span>
                    )}
                  </Text>
                </div>

                {/* Delete button */}
                <Tooltip title={t?.common?.delete || 'Delete'}>
                  <Button
                    type="text"
                    size="small"
                    danger
                    icon={<DeleteOutlined />}
                    onClick={(e) => {
                      e.stopPropagation();
                      onDelete(session);
                    }}
                    style={{
                      opacity: 0.6,
                      transition: 'opacity 0.2s',
                    }}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.opacity = '1';
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.opacity = '0.6';
                    }}
                  />
                </Tooltip>
              </div>
            );
          })}
        </div>
      ))}
    </div>
  );
}

export default GroupedSessionList;
