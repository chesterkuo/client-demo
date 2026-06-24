/**
 * Notification Dropdown Component
 * Dropdown showing recent notifications
 */

import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { Typography, Button, Spin, Empty, Divider, message } from 'antd';
import { CheckOutlined, RightOutlined } from '@ant-design/icons';
import { useApp } from '@/contexts/AppContext';
import { notificationsApi, type Notification } from '@/lib/api';
import NotificationItem from './NotificationItem';

const { Text } = Typography;

interface NotificationDropdownProps {
  onClose?: () => void;
  maxItems?: number;
}

export default function NotificationDropdown({
  onClose,
  maxItems = 5,
}: NotificationDropdownProps) {
  const navigate = useNavigate();
  const { isDark, t } = useApp();
  const [loading, setLoading] = useState(true);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [markingAllRead, setMarkingAllRead] = useState(false);

  const fetchNotifications = useCallback(async () => {
    try {
      const response = await notificationsApi.getUnread(maxItems);
      if (response.data.success) {
        // Defensive check: ensure data is an array
        const notificationsData = Array.isArray(response.data.data) ? response.data.data : [];
        setNotifications(notificationsData);
      }
    } catch (error) {
      console.error('Failed to fetch notifications:', error);
    } finally {
      setLoading(false);
    }
  }, [maxItems]);

  useEffect(() => {
    fetchNotifications();
  }, [fetchNotifications]);

  const handleMarkAllRead = async () => {
    setMarkingAllRead(true);
    try {
      await notificationsApi.markAllRead();
      setNotifications([]);
      message.success(t.common?.allNotificationsMarkedRead || 'All notifications marked as read');
    } catch (error) {
      message.error(t.common?.failedToMarkNotifications || 'Failed to mark notifications as read');
    } finally {
      setMarkingAllRead(false);
    }
  };

  const handleNotificationClick = async (notification: Notification) => {
    // Mark as read
    try {
      await notificationsApi.markRead(notification.id);
    } catch (error) {
      console.error('Failed to mark notification as read:', error);
    }

    // Navigate based on notification type
    if (notification.insightId) {
      // Navigate to chat with the insight investigation
      navigate(`/dashboard/chat?insight=${notification.insightId}`);
    } else if (notification.type.startsWith('insight_')) {
      // Navigate to insights page
      navigate('/dashboard/insights');
    }

    onClose?.();
  };

  const handleViewAll = () => {
    navigate('/dashboard/insights');
    onClose?.();
  };

  return (
    <div
      style={{
        width: 360,
        maxHeight: 480,
        overflow: 'hidden',
        display: 'flex',
        flexDirection: 'column',
      }}
    >
      {/* Header */}
      <div
        style={{
          padding: '12px 16px',
          borderBottom: `1px solid ${isDark ? '#303030' : '#f0f0f0'}`,
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
        }}
      >
        <Text strong style={{ fontSize: 14 }}>
          {t?.common?.notifications || 'Notifications'}
        </Text>
        {notifications.length > 0 && (
          <Button
            type="link"
            size="small"
            icon={<CheckOutlined />}
            onClick={handleMarkAllRead}
            loading={markingAllRead}
          >
            {t?.notifications?.markAllRead || 'Mark all read'}
          </Button>
        )}
      </div>

      {/* Content */}
      <div style={{ flex: 1, overflowY: 'auto' }}>
        {loading ? (
          <div style={{ display: 'flex', justifyContent: 'center', padding: 40 }}>
            <Spin />
          </div>
        ) : notifications.length === 0 ? (
          <Empty
            image={Empty.PRESENTED_IMAGE_SIMPLE}
            description={t?.common?.noNewNotifications || 'No new notifications'}
            style={{ padding: '40px 0' }}
          />
        ) : (
          <div>
            {notifications.map((notification, index) => (
              <div key={notification.id}>
                <NotificationItem
                  notification={notification}
                  onClick={() => handleNotificationClick(notification)}
                  compact
                />
                {index < notifications.length - 1 && (
                  <Divider style={{ margin: 0 }} />
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Footer */}
      <div
        style={{
          padding: '8px 16px',
          borderTop: `1px solid ${isDark ? '#303030' : '#f0f0f0'}`,
          textAlign: 'center',
        }}
      >
        <Button
          type="link"
          onClick={handleViewAll}
          icon={<RightOutlined />}
          iconPosition="end"
        >
          {t?.common?.viewAllInsightsLink || 'View all insights'}
        </Button>
      </div>
    </div>
  );
}
