/**
 * Customer 360 View Page
 *
 * Features:
 * - Search customer by ID
 * - Display customer info, chat history, orders
 * - AI-powered analysis with sentiment and recommendations
 */

import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Card,
  Input,
  Button,
  Space,
  Tabs,
  Table,
  Tag,
  Typography,
  Spin,
  Alert,
  Descriptions,
  Progress,
  List,
  Empty,
  Select,
  Divider,
  Badge,
  Tooltip,
  Statistic,
  Row,
  Col,
  message,
} from 'antd';
import {
  SearchOutlined,
  UserOutlined,
  MessageOutlined,
  ShoppingCartOutlined,
  RobotOutlined,
  ReloadOutlined,
  CheckCircleOutlined,
  WarningOutlined,
  ClockCircleOutlined,
  ExclamationCircleOutlined,
  InfoCircleOutlined,
  TeamOutlined,
  QuestionCircleOutlined,
} from '@ant-design/icons';
import CustomerBrowseModal from '@/components/CustomerBrowseModal';
import { useApp } from '@/contexts/AppContext';
import { isPlatformOperator } from '@/lib/auth/role-helpers';
import {
  customer360Api,
  permissionsApi,
  type Customer360Config,
  type Customer360ViewData,
  type CustomerMessage,
  type CustomerOrder,
  type CustomerAnalysis,
  type FieldMapping,
} from '@/lib/api';

const { Title, Text, Paragraph } = Typography;
const { Search } = Input;
const { TabPane } = Tabs;

export default function Customer360ViewPage() {
  const navigate = useNavigate();
  const { t, locale } = useApp();

  // Access control state
  const [accessLoading, setAccessLoading] = useState(true);
  const [hasAccess, setHasAccess] = useState(false);

  const [loading, setLoading] = useState(false);
  const [configs, setConfigs] = useState<Customer360Config[]>([]);
  const [selectedConfigId, setSelectedConfigId] = useState<string | null>(null);
  const [customerId, setCustomerId] = useState('');
  const [viewData, setViewData] = useState<Customer360ViewData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [browseModalOpen, setBrowseModalOpen] = useState(false);

  // Check access (admin role OR feature permission)
  useEffect(() => {
    const checkAccess = async () => {
      try {
        const userStr = localStorage.getItem('user');
        if (!userStr) {
          navigate('/login');
          return;
        }

        const user = JSON.parse(userStr);
        const hasAdminRole = isPlatformOperator(user);

        if (hasAdminRole) {
          setHasAccess(true);
          setAccessLoading(false);
          return;
        }

        // Check feature permission
        try {
          const response = await permissionsApi.checkFeatureAccess('customer360_config');
          if (response.data?.data?.hasAccess) {
            setHasAccess(true);
          } else {
            navigate('/dashboard');
          }
        } catch {
          // 403 = no permission — silently redirect
          navigate('/dashboard');
        }
      } catch {
        navigate('/dashboard');
      } finally {
        setAccessLoading(false);
      }
    };

    checkAccess();
  }, [navigate, t]);

  useEffect(() => {
    if (hasAccess) {
      loadConfigs();
    }
  }, [hasAccess]);

  const loadConfigs = async () => {
    try {
      const res = await customer360Api.getConfigs();
      if (res.data?.data?.configs) {
        setConfigs(res.data.data.configs);
        // Auto-select default config
        const defaultConfig = res.data.data.configs.find((c: Customer360Config) => c.isDefault);
        if (defaultConfig) {
          setSelectedConfigId(defaultConfig.id);
        } else if (res.data.data.configs.length > 0) {
          setSelectedConfigId(res.data.data.configs[0].id);
        }
      }
    } catch (error) {
      console.error('Failed to load configs:', error);
    }
  };

  const handleSearch = async () => {
    if (!customerId.trim()) {
      setError(t.customer360?.enterCustomerId || 'Please enter a customer ID');
      return;
    }

    if (!selectedConfigId) {
      setError(t.customer360?.noConfigs || 'Please create a configuration first');
      return;
    }

    setLoading(true);
    setError(null);
    setViewData(null);

    try {
      const res = await customer360Api.generateView(customerId.trim(), selectedConfigId, {
        includeAnalysis: true,
        locale: locale,
      });

      if (res.data?.data) {
        setViewData(res.data.data);
      } else {
        setError(t.customer360?.noDataAvailable || 'No data available');
      }
    } catch (error: any) {
      setError(error.response?.data?.error?.message || t.customer360?.generateFailed || 'Failed to generate view');
    } finally {
      setLoading(false);
    }
  };

  const renderOverview = () => {
    if (!viewData) return null;

    const selectedConfig = configs.find(c => c.id === selectedConfigId);
    const customerFields: FieldMapping[] = selectedConfig?.customerFields
      ? JSON.parse(selectedConfig.customerFields)
      : [];

    return (
      <div>
        <Row gutter={[16, 16]}>
          <Col span={24}>
            <Card size="small">
              <Descriptions column={3} size="small">
                <Descriptions.Item label={t.customer360?.customerId || 'Customer ID'}>
                  <Text strong>{viewData.customerId}</Text>
                </Descriptions.Item>
                <Descriptions.Item label={t.customer360?.generatedAt || 'Generated At'}>
                  {new Date(viewData.metadata.generatedAt).toLocaleString()}
                </Descriptions.Item>
                <Descriptions.Item label={t.customer360?.generationTime || 'Generation Time'}>
                  {viewData.metadata.generationTimeMs}ms
                </Descriptions.Item>
              </Descriptions>
            </Card>
          </Col>
        </Row>

        {viewData.customerInfo && (
          <Card
            title={<><UserOutlined /> {t.customer360?.customerInfoSource || 'Customer Info'}</>}
            size="small"
            style={{ marginTop: 16 }}
          >
            <Descriptions column={2} size="small">
              {customerFields.map(field => (
                <Descriptions.Item key={field.column} label={field.label}>
                  {String(viewData.customerInfo?.fields[field.column] ?? '-')}
                </Descriptions.Item>
              ))}
              {customerFields.length === 0 &&
                Object.entries(viewData.customerInfo.fields).map(([key, value]) => (
                  <Descriptions.Item key={key} label={key}>
                    {String(value ?? '-')}
                  </Descriptions.Item>
                ))}
            </Descriptions>
          </Card>
        )}

        {/* Quick Stats */}
        <Row gutter={16} style={{ marginTop: 16 }}>
          <Col span={8}>
            <Card size="small">
              <Statistic
                title={t.customer360?.chatHistoryTab || 'Chat Messages'}
                value={viewData.chatHistory.length}
                prefix={<MessageOutlined />}
              />
            </Card>
          </Col>
          <Col span={8}>
            <Card size="small">
              <Statistic
                title={t.customer360?.ordersTab || 'Orders'}
                value={viewData.orders.length}
                prefix={<ShoppingCartOutlined />}
              />
            </Card>
          </Col>
          <Col span={8}>
            <Card size="small">
              <Statistic
                title={t.customer360?.dataSourcesTooltip || 'Data Sources'}
                value={viewData.metadata.dataSources.length}
                prefix={<CheckCircleOutlined />}
              />
            </Card>
          </Col>
        </Row>
      </div>
    );
  };

  const renderChatHistory = () => {
    if (!viewData || viewData.chatHistory.length === 0) {
      return <Empty description={t.customer360?.noChatHistory || 'No chat history'} />;
    }

    const columns = [
      {
        title: t.customer360?.platform || 'Platform',
        dataIndex: 'platform',
        key: 'platform',
        width: 100,
        render: (platform: string) => <Tag>{platform}</Tag>,
      },
      {
        title: t.customer360?.sender || 'Sender',
        dataIndex: 'sender',
        key: 'sender',
        width: 100,
      },
      {
        title: t.customer360?.message || 'Message',
        dataIndex: 'content',
        key: 'content',
        ellipsis: true,
      },
      {
        title: t.customer360?.sentiment || 'Sentiment',
        dataIndex: 'sentiment',
        key: 'sentiment',
        width: 120,
        render: (sentiment: CustomerMessage['sentiment']) => {
          if (!sentiment) return '-';
          const color = sentiment.category === 'positive' ? 'green' : sentiment.category === 'negative' ? 'red' : 'default';
          return (
            <Tag color={color}>
              {sentiment.category} ({sentiment.score.toFixed(2)})
            </Tag>
          );
        },
      },
    ];

    return (
      <Table
        columns={columns}
        dataSource={viewData.chatHistory.map((msg, idx) => ({ ...msg, key: idx }))}
        size="small"
        pagination={{ pageSize: 10 }}
      />
    );
  };

  const renderOrders = () => {
    if (!viewData) return null;

    const selectedConfig = configs.find(c => c.id === selectedConfigId);

    if (!selectedConfig?.ordersEnabled) {
      return (
        <Alert
          type="info"
          message={t.customer360?.ordersNotEnabled || 'Orders source is not enabled'}
          showIcon
        />
      );
    }

    if (viewData.orders.length === 0) {
      return <Empty description={t.customer360?.noOrders || 'No orders found'} />;
    }

    const ordersFields: FieldMapping[] = selectedConfig?.ordersFields
      ? JSON.parse(selectedConfig.ordersFields)
      : [];

    // Build columns from field mappings
    const columns = ordersFields.length > 0
      ? ordersFields.map(field => ({
          title: field.label,
          dataIndex: ['fields', field.column],
          key: field.column,
          render: (value: any) => String(value ?? '-'),
        }))
      : Object.keys(viewData.orders[0]?.fields || {}).map(key => ({
          title: key,
          dataIndex: ['fields', key],
          key,
          render: (value: any) => String(value ?? '-'),
        }));

    return (
      <Table
        columns={columns}
        dataSource={viewData.orders.map((order, idx) => ({ ...order, key: idx }))}
        size="small"
        pagination={{ pageSize: 10 }}
      />
    );
  };

  const renderAnalysis = () => {
    if (!viewData?.analysis) {
      return (
        <Empty
          description={t.monitoring?.noAnalysisAvailable || 'No analysis available'}
          image={Empty.PRESENTED_IMAGE_SIMPLE}
        />
      );
    }

    const analysis = viewData.analysis;

    return (
      <div>
        {/* Summary */}
        <Card size="small" title={<><InfoCircleOutlined /> {t.customer360?.summary || 'Summary'}</>} style={{ marginBottom: 16 }}>
          <Paragraph>{analysis.summary}</Paragraph>
        </Card>

        {/* Sentiment Overview */}
        <Card size="small" title={t.customer360?.sentimentOverview || 'Sentiment Overview'} style={{ marginBottom: 16 }}>
          <Row gutter={16}>
            <Col span={6}>
              <Statistic
                title={t.customer360?.averageScore || 'Average Score'}
                value={analysis.sentimentOverview.averageScore.toFixed(2)}
                valueStyle={{ color: analysis.sentimentOverview.averageScore > 0 ? '#3f8600' : analysis.sentimentOverview.averageScore < 0 ? '#cf1322' : '#666' }}
              />
            </Col>
            <Col span={6}>
              <Statistic
                title={t.customer360?.positive || 'Positive'}
                value={analysis.sentimentOverview.positiveCount}
                valueStyle={{ color: '#3f8600' }}
              />
            </Col>
            <Col span={6}>
              <Statistic
                title={t.customer360?.negative || 'Negative'}
                value={analysis.sentimentOverview.negativeCount}
                valueStyle={{ color: '#cf1322' }}
              />
            </Col>
            <Col span={6}>
              <Statistic
                title={t.customer360?.trend || 'Trend'}
                value={analysis.sentimentOverview.trend}
                prefix={
                  analysis.sentimentOverview.trend === 'improving' ? <CheckCircleOutlined style={{ color: '#3f8600' }} /> :
                  analysis.sentimentOverview.trend === 'declining' ? <WarningOutlined style={{ color: '#cf1322' }} /> :
                  <ClockCircleOutlined style={{ color: '#666' }} />
                }
              />
            </Col>
          </Row>
        </Card>

        {/* Risk Assessment */}
        <Card
          size="small"
          title={
            <Space>
              <ExclamationCircleOutlined />
              {t.customer360?.riskAssessment || 'Risk Assessment'}
              <Tag color={analysis.riskAssessment.churnRisk === 'high' ? 'red' : analysis.riskAssessment.churnRisk === 'medium' ? 'orange' : 'green'}>
                {t.customer360?.churnRisk || 'Churn Risk'}: {analysis.riskAssessment.churnRisk.toUpperCase()}
              </Tag>
            </Space>
          }
          style={{ marginBottom: 16 }}
        >
          {analysis.riskAssessment.riskFactors.length > 0 ? (
            <List
              size="small"
              dataSource={analysis.riskAssessment.riskFactors}
              renderItem={(factor: string) => (
                <List.Item>
                  <WarningOutlined style={{ color: '#faad14', marginRight: 8 }} />
                  {factor}
                </List.Item>
              )}
            />
          ) : (
            <Text type="secondary">No significant risk factors identified</Text>
          )}
        </Card>

        {/* Root Causes */}
        {analysis.rootCauses && analysis.rootCauses.length > 0 && (
          <Card size="small" title={t.customer360?.rootCauses || 'Root Causes'} style={{ marginBottom: 16 }}>
            <List
              size="small"
              dataSource={analysis.rootCauses}
              renderItem={(cause: any) => (
                <List.Item>
                  <List.Item.Meta
                    title={
                      <Space>
                        {cause.issue}
                        <Tag color="blue">{(cause.probability * 100).toFixed(0)}%</Tag>
                      </Space>
                    }
                    description={
                      <div>
                        <Text type="secondary">{t.customer360?.evidence || 'Evidence'}:</Text>
                        <ul style={{ margin: 0, paddingLeft: 20 }}>
                          {cause.evidence.map((e: string, i: number) => (
                            <li key={i}><Text type="secondary">{e}</Text></li>
                          ))}
                        </ul>
                      </div>
                    }
                  />
                </List.Item>
              )}
            />
          </Card>
        )}

        {/* Recommended Actions */}
        <Card size="small" title={<><RobotOutlined /> {t.customer360?.recommendedActions || 'Recommended Actions'}</>} style={{ marginBottom: 16 }}>
          <List
            size="small"
            dataSource={analysis.recommendedActions}
            renderItem={(action: any) => (
              <List.Item>
                <List.Item.Meta
                  avatar={
                    <Tag color={action.priority === 'high' ? 'red' : action.priority === 'medium' ? 'orange' : 'default'}>
                      {action.priority.toUpperCase()}
                    </Tag>
                  }
                  title={action.action}
                  description={action.rationale}
                />
              </List.Item>
            )}
          />
        </Card>

        {/* Related Documents */}
        {analysis.relatedDocuments && analysis.relatedDocuments.length > 0 && (
          <Card size="small" title={t.customer360?.relatedDocuments || 'Related Documents'}>
            <List
              size="small"
              dataSource={analysis.relatedDocuments}
              renderItem={(doc: any) => (
                <List.Item>
                  <Space>
                    <Tag>{doc.docType}</Tag>
                    <Text>{doc.title}</Text>
                    <Text type="secondary">({(doc.relevance * 100).toFixed(0)}% relevance)</Text>
                  </Space>
                </List.Item>
              )}
            />
          </Card>
        )}
      </div>
    );
  };

  // Show loading while checking access
  if (accessLoading) {
    return (
      <div style={{ textAlign: 'center', padding: 100 }}>
        <Spin size="large" />
      </div>
    );
  }

  // Show access denied if no permission
  if (!hasAccess) {
    return (
      <Alert
        type="error"
        message={t.common?.accessDenied || 'Access Denied'}
        description={t.customer360?.accessDeniedDesc || 'This page requires admin privileges or Customer 360 permission'}
        showIcon
      />
    );
  }

  return (
    <div className="customer360-view-page">
      <div className="page-title-section" style={{ marginBottom: 24 }}>
        <Title level={2} style={{ margin: 0 }}>
          <UserOutlined style={{ marginRight: 8 }} />
          {t.customer360?.title || 'Customer 360 View'}
          <Tooltip title={t.pageTips.customer360}>
            <QuestionCircleOutlined style={{ marginLeft: 8, fontSize: 16, color: '#999', cursor: 'help' }} />
          </Tooltip>
        </Title>
        <Text type="secondary">{t.customer360?.subtitle || 'Unified customer insights'}</Text>
      </div>

      {/* No Configurations Available */}
      {!loading && configs.length === 0 && (
        <Alert
          type="info"
          showIcon
          message={t.customer360?.noConfigs || 'No configurations available'}
          description="Please contact an administrator to set up Customer 360 configurations, or create one yourself if you have administrator permissions."
          style={{ marginBottom: 24 }}
          action={
            <Button
              size="small"
              type="primary"
              onClick={() => window.location.href = '/dashboard/customer360/config'}
            >
              {t.customer360?.createConfig || 'Go to Config'}
            </Button>
          }
        />
      )}

      {/* Search Section */}
      <Card style={{ marginBottom: 24 }}>
        <Space size="large" wrap>
          <Select
            style={{ width: 250 }}
            placeholder="Select Configuration"
            value={selectedConfigId}
            onChange={setSelectedConfigId}
            disabled={configs.length === 0}
          >
            {configs.map(config => (
              <Select.Option key={config.id} value={config.id}>
                {config.name} {config.isDefault && '(Default)'}
              </Select.Option>
            ))}
          </Select>

          <Search
            placeholder={t.customer360?.enterCustomerId || 'Enter Customer ID'}
            value={customerId}
            onChange={e => setCustomerId(e.target.value)}
            onSearch={handleSearch}
            enterButton={
              <Button type="primary" icon={<SearchOutlined />} loading={loading}>
                {t.customer360?.generateView || 'Generate View'}
              </Button>
            }
            style={{ width: 400 }}
          />

          <Button
            icon={<TeamOutlined />}
            onClick={() => setBrowseModalOpen(true)}
            disabled={!selectedConfigId}
          >
            {t.customer360?.browseCustomers || 'Browse Customers'}
          </Button>

          {viewData && (
            <Button icon={<ReloadOutlined />} onClick={handleSearch} loading={loading}>
              {t.common?.refresh || 'Refresh'}
            </Button>
          )}
        </Space>
      </Card>

      {/* Error */}
      {error && (
        <Alert
          type="error"
          message={error}
          closable
          onClose={() => setError(null)}
          style={{ marginBottom: 24 }}
        />
      )}

      {/* Loading */}
      {loading && (
        <Card>
          <div style={{ textAlign: 'center', padding: 40 }}>
            <Spin size="large" />
            <div style={{ marginTop: 16 }}>
              <Text type="secondary">{t.customer360?.generating || 'Generating...'}</Text>
            </div>
          </div>
        </Card>
      )}

      {/* Results */}
      {!loading && viewData && (
        <Card>
          <Tabs defaultActiveKey="overview">
            <TabPane
              tab={<><UserOutlined /> {t.customer360?.overviewTab || 'Overview'}</>}
              key="overview"
            >
              {renderOverview()}
            </TabPane>
            <TabPane
              tab={
                <Badge count={viewData.chatHistory.length} overflowCount={99} offset={[10, 0]}>
                  <MessageOutlined /> {t.customer360?.chatHistoryTab || 'Chat History'}
                </Badge>
              }
              key="chat"
            >
              {renderChatHistory()}
            </TabPane>
            <TabPane
              tab={
                <Badge count={viewData.orders.length} overflowCount={99} offset={[10, 0]}>
                  <ShoppingCartOutlined /> {t.customer360?.ordersTab || 'Orders'}
                </Badge>
              }
              key="orders"
            >
              {renderOrders()}
            </TabPane>
            <TabPane
              tab={<><RobotOutlined /> {t.customer360?.analysisTab || 'AI Analysis'}</>}
              key="analysis"
            >
              {renderAnalysis()}
            </TabPane>
          </Tabs>
        </Card>
      )}

      {/* Empty State */}
      {!loading && !viewData && !error && (
        <Card>
          <Empty
            description={t.customer360?.searchCustomer || 'Search for a customer to view their 360 profile'}
          />
        </Card>
      )}

      {/* Browse Customers Modal */}
      <CustomerBrowseModal
        open={browseModalOpen}
        configId={selectedConfigId}
        onClose={() => setBrowseModalOpen(false)}
        onSelect={(id) => {
          setCustomerId(id);
          setBrowseModalOpen(false);
        }}
      />
    </div>
  );
}
