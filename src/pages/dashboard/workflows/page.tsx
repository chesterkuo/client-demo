

import { useEffect, useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import {
  Card,
  Row,
  Col,
  Tag,
  Typography,
  Space,
  Button,
  Empty,
  Alert,
  Spin,
  Divider,
  App,
  Tooltip,
} from 'antd';
import {
  RocketOutlined,
  PlayCircleOutlined,
  EditOutlined,
  DeleteOutlined,
  CheckCircleOutlined,
  CloseCircleOutlined,
  ClockCircleOutlined,
  PlusOutlined,
  ToolOutlined,
  QuestionCircleOutlined,
} from '@ant-design/icons';
import { useApp } from '@/contexts/AppContext';
import { isPlatformOperator } from '@/lib/auth/role-helpers';
import { formatDate } from '@/lib/i18n/utils';
import { NoPermission } from '../components';
import { PrivacyBadge } from './components';

const { Title, Text, Paragraph } = Typography;

interface Workflow {
  id: string;
  name: string;
  description: string | null;
  category: string | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
  engineerModeFlowId: string | null;
  engineerModeEnabled: boolean;
  runtimeMode?: string | null;
  nativePipeline?: string | null;
  privacyMode?: string | null;
  dataSensitivity?: string | null;
  permissions: {
    canView: boolean;
    canExecute: boolean;
    canEdit: boolean;
    canEngineer: boolean;
  };
}

export default function WorkflowsPage() {
  const navigate = useNavigate();
  const { locale, t, canAccessFeature, tenantRole } = useApp();
  const { modal, message } = App.useApp();
  const [workflows, setWorkflows] = useState<Workflow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [noPermission, setNoPermission] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);

  useEffect(() => {
    checkAdminStatus();
    fetchWorkflows();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tenantRole]);

  const checkAdminStatus = () => {
    try {
      const userStr = localStorage.getItem('user');
      if (userStr) {
        const user = JSON.parse(userStr);
        // Mirror the server gate (requireTenantAdminOrPlatform): platform admins
        // OR tenant_admin on a tenant subdomain can manage workflows. See plan
        // docs/plans/2026-05-10-workflow-database-tenant-scoping.md (T5.1).
        const hasAdminRole = isPlatformOperator(user) || tenantRole === 'tenant_admin';
        setIsAdmin(hasAdminRole);
      }
    } catch (e) {
      console.error('Failed to parse user data:', e);
    }
  };

  const fetchWorkflows = async () => {
    try {
      // Check permission client-side first (avoids 403 in console)
      if (!canAccessFeature('ai_chat')) {
        setNoPermission(true);
        setLoading(false);
        return;
      }

      const token = localStorage.getItem('token');
      if (!token) {
        navigate('/login');
        return;
      }

      const response = await fetch('/api/workflows', {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (response.status === 403) {
        setNoPermission(true);
        setLoading(false);
        return;
      }

      const data = await response.json();

      if (data.success) {
        setWorkflows(data.data);
        if (data.meta && data.meta.message) {
          setInfo(data.meta.message);
        }
      } else {
        setError(data.error?.message || t.workflows.fetchFailed);
      }
    } catch {
      setError(t.workflows.networkError);
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (workflowId: string, workflowName: string) => {
    modal.confirm({
      title: t.workflows.deleteTitle,
      content: (
        <div>
          {t.workflows.deleteConfirm} <strong>{workflowName}</strong>?
          <br />
          {t.workflows.deleteCannotUndo}
        </div>
      ),
      okText: t.common.delete,
      okType: 'danger',
      cancelText: t.common.cancel,
      onOk: async () => {
        try {
          const token = localStorage.getItem('token');
          const response = await fetch(`/api/workflows/${workflowId}`, {
            method: 'DELETE',
            headers: {
              Authorization: `Bearer ${token}`,
            },
          });

          const result = await response.json();

          if (!response.ok) {
            throw new Error(result.error?.message || t.workflows.deleteFailed);
          }

          message.success(t.workflows.deleteSuccess);
          fetchWorkflows();
        } catch (err) {
          console.error('Delete workflow error:', err);
          message.error(err instanceof Error ? err.message : t.workflows.deleteFailed);
        }
      },
    });
  };

  if (loading) {
    return (
      <div style={{ textAlign: 'center', padding: '100px 0' }}>
        <Spin size="large" tip={t.common.loading}>
          <div style={{ padding: 50 }} />
        </Spin>
      </div>
    );
  }

  if (noPermission) {
    return <NoPermission />;
  }

  return (
    <Space direction="vertical" size="large" style={{ width: '100%' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div>
          <Title level={2}>
            {t.nav.workflows}
            <Tooltip title={t.pageTips.workflows}>
              <QuestionCircleOutlined style={{ marginLeft: 8, fontSize: 16, color: '#999', cursor: 'help' }} />
            </Tooltip>
          </Title>
          <Text type="secondary">
            {t.workflows.subtitle}
          </Text>
        </div>
        {isAdmin && (
          <Link to="/dashboard/workflows/create">
            <Button
              type="primary"
              icon={<PlusOutlined />}
            >
              {t.workflows.addWorkflow}
            </Button>
          </Link>
        )}
      </div>

      {error && (
        <Alert
          message={t.common.error}
          description={error}
          type="error"
          showIcon
          closable
          onClose={() => setError('')}
        />
      )}

      {info && (
        <Alert
          message={t.workflows.notice}
          description={info}
          type="warning"
          showIcon
          closable
          onClose={() => setInfo('')}
        />
      )}

      {workflows.length === 0 ? (
        <Card>
          <Empty
            image={Empty.PRESENTED_IMAGE_SIMPLE}
            description={
              <Space direction="vertical" size="small">
                <Text strong>
                  {t.workflows.noWorkflows}
                </Text>
                <Text type="secondary">
                  {t.workflows.noWorkflowsDesc}
                </Text>
              </Space>
            }
          />
        </Card>
      ) : (
        <Row gutter={[16, 16]}>
          {workflows.map((workflow) => (
            <Col xs={24} sm={24} lg={12} xl={8} key={workflow.id}>
              <Card
                className="workflow-card"
                hoverable
                style={{ height: '100%', display: 'flex', flexDirection: 'column' }}
                styles={{ body: { flex: 1, display: 'flex', flexDirection: 'column' } }}
                actions={[
                  workflow.permissions.canEdit ? (
                    <Link key="edit" to={`/dashboard/workflows/${workflow.id}`}>
                      <Button type="link" icon={<EditOutlined />} size="small">
                        {t.common.edit}
                      </Button>
                    </Link>
                  ) : (
                    <Button key="edit" type="link" icon={<EditOutlined />} size="small" disabled>
                      {t.common.edit}
                    </Button>
                  ),
                  workflow.permissions.canExecute && workflow.isActive ? (
                    <Link key="execute" to={`/dashboard/workflows/${workflow.id}/execute`}>
                      <Button type="link" icon={<PlayCircleOutlined />} size="small" style={{ color: '#52c41a' }}>
                        {t.common.execute}
                      </Button>
                    </Link>
                  ) : (
                    <Button key="execute" type="link" icon={<PlayCircleOutlined />} size="small" disabled>
                      {t.common.execute}
                    </Button>
                  ),
                  // Training Mode button — show when either:
                  // (a) Flowise runtime + engineerModeEnabled + flowId set
                  //     (engineer mode points at a separate Flowise chatflow), OR
                  // (b) Native runtime (any pipeline) — the native engine
                  //     supports both user-mode and engineer-mode built-in,
                  //     so Train is always reachable for native workflows.
                  ((workflow.engineerModeEnabled && workflow.engineerModeFlowId) ||
                   workflow.runtimeMode === 'native') ? (
                    workflow.permissions.canEngineer ? (
                      <Link key="engineer" to={`/dashboard/workflows/${workflow.id}/execute?mode=engineer`}>
                        <Button type="link" icon={<ToolOutlined />} size="small" style={{ color: '#722ed1' }}>
                          {t.workflows.train}
                        </Button>
                      </Link>
                    ) : (
                      <Button key="engineer" type="link" icon={<ToolOutlined />} size="small" disabled>
                        {t.workflows.train}
                      </Button>
                    )
                  ) : null,
                  workflow.permissions.canEdit ? (
                    <Button
                      key="delete"
                      type="link"
                      danger
                      icon={<DeleteOutlined />}
                      size="small"
                      onClick={() => handleDelete(workflow.id, workflow.name)}
                    >
                      {t.common.delete}
                    </Button>
                  ) : (
                    <Button
                      key="delete"
                      type="link"
                      danger
                      icon={<DeleteOutlined />}
                      size="small"
                      disabled
                    >
                      {t.common.delete}
                    </Button>
                  ),
                ].filter(Boolean)}
              >
                <Card.Meta
                  avatar={<RocketOutlined style={{ fontSize: 24, color: '#1890ff' }} />}
                  title={
                    <Space direction="vertical" size={0} style={{ width: '100%' }}>
                      <Text strong ellipsis={{ tooltip: workflow.name }}>
                        {workflow.name}
                      </Text>
                      <Space size="small" wrap>
                        <span className={`status-badge ${workflow.isActive ? 'status-badge-active' : 'status-badge-disabled'}`}>
                          {workflow.isActive ? t.workflows.active : t.workflows.inactive}
                        </span>
                        <PrivacyBadge mode={workflow.privacyMode} size="small" />
                      </Space>
                    </Space>
                  }
                  description={
                    <Space direction="vertical" size="small" style={{ width: '100%', minHeight: '120px' }}>
                      {workflow.category && (
                        <Text type="secondary" style={{ fontSize: 12 }}>
                          <Tag color="geekblue">{workflow.category}</Tag>
                        </Text>
                      )}
                      <div style={{ minHeight: '48px' }}>
                        {workflow.description && (
                          <Paragraph
                            ellipsis={{ rows: 2, tooltip: workflow.description }}
                            style={{ fontSize: 12, margin: 0 }}
                          >
                            {workflow.description}
                          </Paragraph>
                        )}
                      </div>
                      <Divider style={{ margin: '8px 0' }} />
                      <Text type="secondary" style={{ fontSize: 11 }}>
                        <ClockCircleOutlined /> {t.workflows.updated}{' '}
                        {formatDate(workflow.updatedAt, locale)}
                      </Text>
                    </Space>
                  }
                />
              </Card>
            </Col>
          ))}
        </Row>
      )}
    </Space>
  );
}
