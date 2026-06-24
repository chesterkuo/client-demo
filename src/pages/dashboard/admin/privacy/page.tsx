/**
 * Privacy Audit Dashboard
 * Admin-only page for monitoring privacy settings and audit logs
 */

import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Card, Space, Typography, Button, Tabs, Alert, Spin, message } from 'antd';
import {
  SafetyOutlined,
  BarChartOutlined,
  FileTextOutlined,
  ReloadOutlined,
} from '@ant-design/icons';
import { useApp } from '@/contexts/AppContext';
import { userApi, workflowApi } from '@/lib/api';
import { PrivacyOverviewStats, AuditLogTable, AuditLogFilters, type AuditFilters } from './components';

const { Title, Text } = Typography;

export default function PrivacyAuditPage() {
  const navigate = useNavigate();
  const { t, canAccessFeature, isApexHost } = useApp();

  const [loading, setLoading] = useState(true);
  const [hasAccess, setHasAccess] = useState(false);
  const [activeTab, setActiveTab] = useState('overview');
  const [filters, setFilters] = useState<AuditFilters>({});
  const [users, setUsers] = useState<Array<{ id: string; name: string }>>([]);
  const [workflows, setWorkflows] = useState<Array<{ id: string; name: string }>>([]);
  const [refreshKey, setRefreshKey] = useState(0);

  // Check access client-side (avoids 403 in browser console)
  useEffect(() => {
    const token = localStorage.getItem('token');
    if (!token) {
      navigate('/login');
      return;
    }

    // Apex-only by design — server rejects non-apex audit-logs/stats requests
    // (see server/src/lib/auth/require-apex-host.ts).
    if (isApexHost && canAccessFeature('privacy_audit')) {
      setHasAccess(true);
    } else {
      navigate('/dashboard');
    }
    setLoading(false);
  }, [navigate, canAccessFeature, isApexHost]);

  // Fetch users and workflows for filters
  useEffect(() => {
    const fetchFilterData = async () => {
      try {
        const usersRes = await userApi.getAll();
        if (usersRes.data?.success) {
          setUsers(usersRes.data.data.map((u: any) => ({ id: u.id, name: u.name || u.email })));
        }
      } catch {
        // silently skip
      }
      try {
        if (canAccessFeature('ai_chat')) {
          const workflowsRes = await workflowApi.getAll();
          if (workflowsRes.data?.success) {
            setWorkflows(workflowsRes.data.data.map((w: any) => ({ id: w.id, name: w.name })));
          }
        }
      } catch {
        // silently skip
      }
    };

    if (hasAccess) {
      fetchFilterData();
    }
  }, [hasAccess, canAccessFeature]);

  const handleRefresh = () => {
    setRefreshKey((prev) => prev + 1);
    message.success(t.privacy?.dataRefreshed || 'Data refreshed');
  };

  if (loading) {
    return (
      <div style={{ textAlign: 'center', padding: 100 }}>
        <Spin size="large" />
      </div>
    );
  }

  if (!hasAccess) {
    return (
      <Alert
        type="error"
        message={t.privacy?.accessDenied || 'Access Denied'}
        description={t.privacy?.accessDeniedDesc || 'This page requires admin privileges or specific feature permission'}
        showIcon
      />
    );
  }

  const tabItems = [
    {
      key: 'overview',
      label: (
        <Space>
          <BarChartOutlined />
          {t.privacy?.overview || 'Overview'}
        </Space>
      ),
      children: (
        <PrivacyOverviewStats
          key={`stats-${refreshKey}`}
          dateFrom={filters.dateFrom}
          dateTo={filters.dateTo}
        />
      ),
    },
    {
      key: 'logs',
      label: (
        <Space>
          <FileTextOutlined />
          {t.privacy?.auditLogs || 'Audit Logs'}
        </Space>
      ),
      children: (
        <div>
          <AuditLogFilters
            onFilterChange={setFilters}
            users={users}
            workflows={workflows}
          />
          <AuditLogTable
            key={`logs-${refreshKey}`}
            filters={filters}
          />
        </div>
      ),
    },
  ];

  return (
    <div>
      {/* Page Header */}
      <div className="page-title-section" style={{ marginBottom: 24 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
          <div>
            <Space>
              <SafetyOutlined style={{ fontSize: 24, color: '#1890ff' }} />
              <div>
                <Title level={2} style={{ margin: 0 }}>
                  {t.privacy?.title || 'Privacy Audit Dashboard'}
                </Title>
                <Text type="secondary">
                  {t.privacy?.subtitle || 'Monitor AI data access and privacy compliance'}
                </Text>
              </div>
            </Space>
          </div>
          <Button
            icon={<ReloadOutlined />}
            onClick={handleRefresh}
          >
            {t.privacy?.refresh || 'Refresh'}
          </Button>
        </div>
      </div>

      {/* Main Content */}
      <Card variant="borderless">
        <Tabs
          activeKey={activeTab}
          onChange={setActiveTab}
          items={tabItems}
          size="large"
        />
      </Card>
    </div>
  );
}
