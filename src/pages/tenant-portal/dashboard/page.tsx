/**
 * Tenant Portal Dashboard
 *
 * Summary stats for conversations, end-users, and active channels.
 */

import { useState, useEffect } from 'react';
import { Card, Row, Col, Statistic, Spin, Typography } from 'antd';
import {
  MessageOutlined,
  TeamOutlined,
  ApiOutlined,
} from '@ant-design/icons';
import { useApp } from '@/contexts/AppContext';
import { tenantPortalApi } from '@/lib/api';

const { Title } = Typography;

export default function TenantDashboardPage() {
  const { t } = useApp();
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState({
    conversationsCount: 0,
    endUsersCount: 0,
    activeChannels: 0,
  });

  useEffect(() => {
    const fetchStats = async () => {
      try {
        const [convRes, usersRes, channelsRes] = await Promise.allSettled([
          tenantPortalApi.getConversations({ page: 1, pageSize: 1 }),
          tenantPortalApi.getEndUsers({ page: 1, pageSize: 1 }),
          tenantPortalApi.getChannels(),
        ]);

        const convData = convRes.status === 'fulfilled' ? (convRes.value.data?.data || convRes.value.data) : null;
        const usersData = usersRes.status === 'fulfilled' ? (usersRes.value.data?.data || usersRes.value.data) : null;
        const channelsData = channelsRes.status === 'fulfilled' ? (channelsRes.value.data?.data || channelsRes.value.data) : null;

        setStats({
          conversationsCount: convData?.total || convData?.length || 0,
          endUsersCount: usersData?.total || usersData?.length || 0,
          activeChannels: Array.isArray(channelsData) ? channelsData.filter((ch: any) => ch.isActive).length : 0,
        });
      } catch {
        // Keep defaults
      } finally {
        setLoading(false);
      }
    };
    fetchStats();
  }, []);

  if (loading) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', padding: 80 }}>
        <Spin size="large" />
      </div>
    );
  }

  return (
    <div>
      <Title level={3}>{t.tenantPortal?.dashboard || 'Dashboard'}</Title>

      <Row gutter={[24, 24]} style={{ marginTop: 24 }}>
        <Col xs={24} sm={8}>
          <Card>
            <Statistic
              title={t.tenantPortal?.conversations || 'Conversations'}
              value={stats.conversationsCount}
              prefix={<MessageOutlined />}
              valueStyle={{ color: '#1890ff' }}
            />
          </Card>
        </Col>
        <Col xs={24} sm={8}>
          <Card>
            <Statistic
              title={t.tenantPortal?.endUsers || 'End Users'}
              value={stats.endUsersCount}
              prefix={<TeamOutlined />}
              valueStyle={{ color: '#52c41a' }}
            />
          </Card>
        </Col>
        <Col xs={24} sm={8}>
          <Card>
            <Statistic
              title={t.tenantPortal?.activeChannels || 'Active Channels'}
              value={stats.activeChannels}
              prefix={<ApiOutlined />}
              valueStyle={{ color: '#faad14' }}
            />
          </Card>
        </Col>
      </Row>
    </div>
  );
}
