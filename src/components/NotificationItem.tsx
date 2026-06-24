/**
 * Notification Item Component
 * Individual notification display
 */

import { Typography, Space } from 'antd';
import {
  ExclamationCircleOutlined,
  WarningOutlined,
  InfoCircleOutlined,
  BellOutlined,
} from '@ant-design/icons';
import { useApp } from '@/contexts/AppContext';
import type { Notification, NotificationType } from '@/lib/api';
import { formatRelativeTime } from '@/lib/i18n/utils';

const { Text, Paragraph } = Typography;

interface NotificationItemProps {
  notification: Notification;
  onClick?: () => void;
  compact?: boolean;
}

const typeConfig: Record<NotificationType, { color: string; icon: React.ReactNode }> = {
  insight_critical: {
    color: '#ff4d4f',
    icon: <ExclamationCircleOutlined style={{ color: '#ff4d4f' }} />,
  },
  insight_high: {
    color: '#fa8c16',
    icon: <WarningOutlined style={{ color: '#fa8c16' }} />,
  },
  insight_medium: {
    color: '#faad14',
    icon: <InfoCircleOutlined style={{ color: '#faad14' }} />,
  },
  insight_low: {
    color: '#52c41a',
    icon: <InfoCircleOutlined style={{ color: '#52c41a' }} />,
  },
  insight_batch: {
    color: '#1890ff',
    icon: <BellOutlined style={{ color: '#1890ff' }} />,
  },
  system: {
    color: '#8c8c8c',
    icon: <BellOutlined style={{ color: '#8c8c8c' }} />,
  },
};

export default function NotificationItem({
  notification,
  onClick,
  compact = false,
}: NotificationItemProps) {
  const { locale, isDark } = useApp();
  const config = typeConfig[notification.type] || typeConfig.system;

  return (
    <div
      onClick={onClick}
      style={{
        padding: compact ? '8px 12px' : '12px 16px',
        borderLeft: `3px solid ${config.color}`,
        backgroundColor: notification.isRead
          ? 'transparent'
          : isDark
          ? 'rgba(24, 144, 255, 0.1)'
          : 'rgba(24, 144, 255, 0.05)',
        cursor: onClick ? 'pointer' : 'default',
        transition: 'background-color 0.2s',
      }}
      className={onClick ? 'notification-item-hover' : ''}
    >
      <Space align="start" size={12}>
        <div style={{ paddingTop: 2 }}>{config.icon}</div>
        <div style={{ flex: 1, minWidth: 0 }}>
          <Text
            strong={!notification.isRead}
            style={{
              display: 'block',
              fontSize: compact ? 13 : 14,
              marginBottom: 2,
            }}
            ellipsis={{ tooltip: notification.title }}
          >
            {notification.title}
          </Text>

          {!compact && (
            <Paragraph
              type="secondary"
              style={{
                fontSize: 12,
                marginBottom: 4,
                lineHeight: 1.4,
              }}
              ellipsis={{ rows: 2 }}
            >
              {notification.content}
            </Paragraph>
          )}

          <Text type="secondary" style={{ fontSize: 11 }}>
            {formatRelativeTime(notification.createdAt, locale)}
          </Text>
        </div>
      </Space>
    </div>
  );
}
