/**
 * Notification Bell Component
 * Header notification icon with unread count and dropdown
 */

import { useState, useEffect, useCallback } from 'react';
import { Badge, Popover, Button } from 'antd';
import { BellOutlined } from '@ant-design/icons';
import { notificationsApi } from '@/lib/api';
import NotificationDropdown from './NotificationDropdown';

// Polling interval: 1 minute
const POLLING_INTERVAL = 60 * 1000;

interface NotificationBellProps {
  style?: React.CSSProperties;
}

export default function NotificationBell({ style }: NotificationBellProps) {
  const [unreadCount, setUnreadCount] = useState(0);
  const [open, setOpen] = useState(false);

  const fetchUnreadCount = useCallback(async () => {
    try {
      const response = await notificationsApi.getUnreadCount();
      if (response.data.success) {
        setUnreadCount(response.data.data.count);
      }
    } catch (error) {
      console.error('Failed to fetch notification count:', error);
    }
  }, []);

  useEffect(() => {
    // Fetch immediately
    fetchUnreadCount();

    // Set up polling
    const interval = setInterval(fetchUnreadCount, POLLING_INTERVAL);

    return () => clearInterval(interval);
  }, [fetchUnreadCount]);

  const handleOpenChange = (newOpen: boolean) => {
    setOpen(newOpen);
    if (!newOpen) {
      // Refresh count when closing dropdown
      fetchUnreadCount();
    }
  };

  const handleClose = () => {
    setOpen(false);
    fetchUnreadCount();
  };

  return (
    <Popover
      content={<NotificationDropdown onClose={handleClose} />}
      trigger="click"
      open={open}
      onOpenChange={handleOpenChange}
      placement="bottomRight"
      arrow={false}
      styles={{ body: { padding: 0 } }}
    >
      <Badge count={unreadCount} size="small" offset={[-2, 2]}>
        <Button
          type="text"
          icon={<BellOutlined style={{ fontSize: 18 }} />}
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            width: 40,
            height: 40,
            ...style,
          }}
        />
      </Badge>
    </Popover>
  );
}
