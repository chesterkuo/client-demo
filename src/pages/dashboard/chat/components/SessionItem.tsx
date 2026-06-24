/**
 * SessionItem Component
 * Individual session card with title, date, and preview
 */

import { Avatar, Typography, Button, Tooltip, Dropdown, Space } from 'antd';
import type { MenuProps } from 'antd';
import {
  MessageOutlined,
  DeleteOutlined,
  MoreOutlined,
  EditOutlined,
  PushpinOutlined,
} from '@ant-design/icons';
import { useApp } from '@/contexts/AppContext';
import type { ChatSession } from '@/lib/api';
import dayjs from 'dayjs';
import relativeTime from 'dayjs/plugin/relativeTime';

dayjs.extend(relativeTime);

const { Text } = Typography;

interface SessionItemProps {
  session: ChatSession;
  isActive?: boolean;
  onClick?: () => void;
  onDelete?: () => void;
  onRename?: () => void;
  onPin?: () => void;
  showActions?: boolean;
}

export function SessionItem({
  session,
  isActive = false,
  onClick,
  onDelete,
  onRename,
  onPin,
  showActions = true,
}: SessionItemProps) {
  const { isDark } = useApp();

  // Get preview text from last message or title
  const previewText = session.conversationHistory?.[session.conversationHistory.length - 1]?.content
    || session.title
    || 'New conversation';

  // Truncate preview
  const truncatedPreview = previewText.length > 50
    ? previewText.substring(0, 50) + '...'
    : previewText;

  // Dropdown menu items
  const menuItems: MenuProps['items'] = [
    ...(onRename ? [{
      key: 'rename',
      icon: <EditOutlined />,
      label: 'Rename',
      onClick: (e: any) => {
        e.domEvent.stopPropagation();
        onRename();
      },
    }] : []),
    ...(onPin ? [{
      key: 'pin',
      icon: <PushpinOutlined />,
      label: 'Pin',
      onClick: (e: any) => {
        e.domEvent.stopPropagation();
        onPin();
      },
    }] : []),
    ...(onDelete ? [{
      key: 'delete',
      icon: <DeleteOutlined />,
      label: 'Delete',
      danger: true,
      onClick: (e: any) => {
        e.domEvent.stopPropagation();
        onDelete();
      },
    }] : []),
  ];

  return (
    <div
      onClick={onClick}
      style={{
        padding: '12px 16px',
        cursor: 'pointer',
        backgroundColor: isActive
          ? isDark
            ? 'rgba(24, 144, 255, 0.2)'
            : 'rgba(24, 144, 255, 0.1)'
          : 'transparent',
        borderLeft: isActive ? '3px solid #1890ff' : '3px solid transparent',
        transition: 'all 0.2s',
        display: 'flex',
        alignItems: 'flex-start',
        gap: 12,
      }}
      onMouseEnter={(e) => {
        if (!isActive) {
          e.currentTarget.style.backgroundColor = isDark
            ? 'rgba(255,255,255,0.04)'
            : 'rgba(0,0,0,0.02)';
        }
      }}
      onMouseLeave={(e) => {
        if (!isActive) {
          e.currentTarget.style.backgroundColor = 'transparent';
        }
      }}
    >
      <Avatar
        size="small"
        icon={<MessageOutlined />}
        style={{ backgroundColor: '#1890ff', flexShrink: 0 }}
      />
      <div style={{ flex: 1, minWidth: 0 }}>
        <Text
          ellipsis
          style={{
            display: 'block',
            fontWeight: isActive ? 600 : 400,
            marginBottom: 2,
          }}
        >
          {session.title || 'New Conversation'}
        </Text>
        <Text
          type="secondary"
          ellipsis
          style={{
            display: 'block',
            fontSize: 12,
            marginBottom: 2,
          }}
        >
          {truncatedPreview}
        </Text>
        <Text
          type="secondary"
          style={{
            fontSize: 11,
            opacity: 0.7,
          }}
        >
          {dayjs(session.lastActiveAt || session.createdAt).fromNow()}
        </Text>
      </div>
      {showActions && menuItems.length > 0 && (
        <Dropdown
          menu={{ items: menuItems }}
          trigger={['click']}
          placement="bottomRight"
        >
          <Button
            type="text"
            size="small"
            icon={<MoreOutlined />}
            onClick={(e) => e.stopPropagation()}
            style={{
              opacity: 0.6,
              flexShrink: 0,
            }}
          />
        </Dropdown>
      )}
    </div>
  );
}

export default SessionItem;
