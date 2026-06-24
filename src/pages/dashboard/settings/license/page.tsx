/**
 * License Settings Page
 * Manage enterprise license activation, status, and features
 */

import { useState, useEffect, useCallback } from 'react';
import {
  Card,
  Input,
  Button,
  Tag,
  Space,
  Alert,
  Descriptions,
  Popconfirm,
  Typography,
  Spin,
  Divider,
  App,
  Row,
  Col,
  Tooltip,
} from 'antd';
import {
  SafetyCertificateOutlined,
  CheckCircleOutlined,
  CloseCircleOutlined,
  ReloadOutlined,
  KeyOutlined,
  CalendarOutlined,
  CrownOutlined,
  DeleteOutlined,
  QuestionCircleOutlined,
} from '@ant-design/icons';
import { useApp } from '@/contexts/AppContext';
import { isPlatformOperatorFromStorage } from '@/lib/auth/role-helpers';
import { licenseApi } from '@/lib/api';

const { Title, Text } = Typography;

interface LicenseStatus {
  isActive: boolean;
  plan?: string;
  features?: Record<string, boolean>;
  expiresAt?: string;
  lastValidated?: string;
  licensee?: string;
  maxUsers?: number;
}

export default function LicenseSettingsPage() {
  const { t, refreshLicense } = useApp();
  const { message: messageApi } = App.useApp();

  const [loading, setLoading] = useState(true);
  const [activating, setActivating] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [deactivating, setDeactivating] = useState(false);
  const [licenseKey, setLicenseKey] = useState('');
  const [status, setStatus] = useState<LicenseStatus | null>(null);

  // Get current user role
  const getCurrentUserRole = (): string => {
    try {
      const userStr = localStorage.getItem('user');
      if (userStr) {
        const user = JSON.parse(userStr);
        return user.role || user.roles?.[0]?.name || '';
      }
    } catch {
      // ignore
    }
    return '';
  };

  const userRole = getCurrentUserRole();
  const isSupervisor = userRole === 'supervisor';
  // PR9.4c — recognise platform_admin alongside legacy admin/supervisor.
  const isAdminOrAbove = isPlatformOperatorFromStorage();

  const fetchStatus = useCallback(async () => {
    try {
      setLoading(true);
      const response = await licenseApi.getStatus();
      const data = response.data?.data || response.data;
      setStatus(data);
    } catch (error: any) {
      const errMsg = error.response?.data?.error || error.message || 'Failed to fetch license status';
      console.error('License status error:', errMsg);
      // Set inactive status on error
      setStatus({ isActive: false });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchStatus();
  }, [fetchStatus]);

  const handleActivate = async () => {
    if (!licenseKey.trim()) {
      messageApi.warning(t.license.enterKeyWarning);
      return;
    }

    try {
      setActivating(true);
      const response = await licenseApi.activate(licenseKey.trim());
      const data = response.data?.data || response.data;
      setStatus(data);
      setLicenseKey('');
      messageApi.success(t.license.activateSuccess);
      // Refresh global license state
      await refreshLicense();
    } catch (error: any) {
      const rawErr = error.response?.data?.error;
      const errMsg = (typeof rawErr === 'object' ? rawErr?.message : rawErr) || error.message || t.license.activateError;
      messageApi.error(errMsg);
    } finally {
      setActivating(false);
    }
  };

  const handleRefresh = async () => {
    try {
      setRefreshing(true);
      const response = await licenseApi.refresh();
      const data = response.data?.data || response.data;
      setStatus(data);
      messageApi.success(t.license.refreshSuccess);
      // Refresh global license state
      await refreshLicense();
    } catch (error: any) {
      const rawErr = error.response?.data?.error;
      const errMsg = (typeof rawErr === 'object' ? rawErr?.message : rawErr) || error.message || t.license.refreshError;
      messageApi.error(errMsg);
    } finally {
      setRefreshing(false);
    }
  };

  const handleDeactivate = async () => {
    try {
      setDeactivating(true);
      await licenseApi.deactivate();
      setStatus({ isActive: false });
      messageApi.success(t.license.deactivateSuccess);
      // Refresh global license state
      await refreshLicense();
    } catch (error: any) {
      const rawErr = error.response?.data?.error;
      const errMsg = (typeof rawErr === 'object' ? rawErr?.message : rawErr) || error.message || t.license.deactivateError;
      messageApi.error(errMsg);
    } finally {
      setDeactivating(false);
    }
  };

  if (loading) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: 400 }}>
        <Spin size="large" />
      </div>
    );
  }

  const features = status?.features ? Object.entries(status.features) : [];

  // Display names for feature keys and plan names
  const featureDisplayNames: Record<string, string> = {
    listenme: t.license.featureListenme,
    channelvex: t.license.featureChannelvex,
    docreview: t.license.featureDocreview,
  };
  const planDisplayNames: Record<string, string> = {
    enterprise: t.license.planEnterprise,
    professional: t.license.planProfessional,
    free: t.license.planFree,
  };

  return (
    <div style={{ maxWidth: 800, margin: '0 auto' }}>
      {/* Page Title */}
      <div className="page-title-section" style={{ marginBottom: 24 }}>
        <Space align="center" size={12}>
          <SafetyCertificateOutlined style={{ fontSize: 28, color: '#1890ff' }} />
          <div>
            <Title level={3} style={{ margin: 0 }}>
              {t.license.title}
              <Tooltip title={t.pageTips.license}>
                <QuestionCircleOutlined style={{ marginLeft: 8, fontSize: 16, color: '#999', cursor: 'help' }} />
              </Tooltip>
            </Title>
            <Text type="secondary">
              {t.license.subtitle}
            </Text>
          </div>
        </Space>
      </div>

      {/* License Status Card */}
      <Card
        title={
          <Space>
            <CrownOutlined />
            <span>{t.license.status}</span>
          </Space>
        }
        extra={
          <Tag
            icon={status?.isActive ? <CheckCircleOutlined /> : <CloseCircleOutlined />}
            color={status?.isActive ? 'success' : 'default'}
          >
            {status?.isActive ? t.license.active : t.license.inactive}
          </Tag>
        }
        style={{ marginBottom: 24 }}
      >
        {status?.isActive ? (
          <>
            <Descriptions column={1} bordered size="small">
              {status.plan && (
                <Descriptions.Item label={t.license.plan}>
                  <Tag color="blue">{planDisplayNames[status.plan] || status.plan}</Tag>
                </Descriptions.Item>
              )}
              {status.licensee && (
                <Descriptions.Item label={t.license.licensee}>
                  {status.licensee}
                </Descriptions.Item>
              )}
              {status.maxUsers !== undefined && (
                <Descriptions.Item label={t.license.maxUsers}>
                  {status.maxUsers === -1 ? t.license.unlimited : status.maxUsers}
                </Descriptions.Item>
              )}
              {status.expiresAt && (
                <Descriptions.Item label={t.license.expiresAt}>
                  <Space>
                    <CalendarOutlined />
                    <span>{new Date(status.expiresAt).toLocaleDateString()}</span>
                    {new Date(status.expiresAt) < new Date() && (
                      <Tag color="error">{t.license.expired}</Tag>
                    )}
                    {new Date(status.expiresAt) > new Date() &&
                      new Date(status.expiresAt).getTime() - Date.now() < 30 * 24 * 60 * 60 * 1000 && (
                      <Tag color="warning">{t.license.expiringSoon}</Tag>
                    )}
                  </Space>
                </Descriptions.Item>
              )}
              {status.lastValidated && (
                <Descriptions.Item label={t.license.lastValidated}>
                  {new Date(status.lastValidated).toLocaleString()}
                </Descriptions.Item>
              )}
            </Descriptions>

            {/* Features List */}
            {features.length > 0 && (
              <>
                <Divider orientation="left" style={{ marginTop: 24 }}>
                  {t.license.features}
                </Divider>
                <Row gutter={[12, 12]}>
                  {features.map(([feature, enabled]) => (
                    <Col key={feature} xs={24} sm={12}>
                      <Space>
                        {enabled ? (
                          <CheckCircleOutlined style={{ color: '#52c41a' }} />
                        ) : (
                          <CloseCircleOutlined style={{ color: '#d9d9d9' }} />
                        )}
                        <Text style={{ opacity: enabled ? 1 : 0.5 }}>
                          {featureDisplayNames[feature] || feature}
                        </Text>
                      </Space>
                    </Col>
                  ))}
                </Row>
              </>
            )}
          </>
        ) : (
          <Alert
            message={t.license.noLicense}
            description={t.license.noLicenseDesc}
            type="info"
            showIcon
          />
        )}
      </Card>

      {/* Activate / Change License Card */}
      {isAdminOrAbove && (
        <Card
          title={
            <Space>
              <KeyOutlined />
              <span>{status?.isActive
                ? t.license.changeLicense
                : t.license.activateLicense
              }</span>
            </Space>
          }
          style={{ marginBottom: 24 }}
        >
          <Space.Compact style={{ width: '100%' }}>
            <Input
              placeholder={t.license.enterKey}
              value={licenseKey}
              onChange={(e) => setLicenseKey(e.target.value)}
              onPressEnter={handleActivate}
              size="large"
              prefix={<KeyOutlined />}
              allowClear
            />
            <Button
              type="primary"
              size="large"
              onClick={handleActivate}
              loading={activating}
              icon={<SafetyCertificateOutlined />}
            >
              {t.license.activate}
            </Button>
          </Space.Compact>
        </Card>
      )}

      {/* Actions Card */}
      {isAdminOrAbove && status?.isActive && (
        <Card
          title={
            <Space>
              <ReloadOutlined />
              <span>{t.license.actions}</span>
            </Space>
          }
        >
          <Space wrap>
            <Button
              icon={<ReloadOutlined />}
              onClick={handleRefresh}
              loading={refreshing}
            >
              {t.license.refresh}
            </Button>

            {isSupervisor && (
              <Popconfirm
                title={t.license.deactivateConfirmTitle}
                description={t.license.deactivateConfirmDesc}
                onConfirm={handleDeactivate}
                okText={t.common.confirm}
                cancelText={t.common.cancel}
                okButtonProps={{ danger: true, loading: deactivating }}
              >
                <Button
                  danger
                  icon={<DeleteOutlined />}
                >
                  {t.license.deactivate}
                </Button>
              </Popconfirm>
            )}
          </Space>
        </Card>
      )}
    </div>
  );
}
