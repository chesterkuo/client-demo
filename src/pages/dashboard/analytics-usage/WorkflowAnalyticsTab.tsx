import { useEffect, useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import {
  Card,
  Row,
  Col,
  Typography,
  Space,
  Button,
  Spin,
  Alert,
  Table,
  Tag,
  Empty,
} from 'antd';
import type { TableProps } from 'antd';
import {
  RocketOutlined,
  CheckCircleOutlined,
  CloseCircleOutlined,
  ThunderboltOutlined,
  ClockCircleOutlined,
  EyeOutlined,
  UserOutlined,
} from '@ant-design/icons';
import { useApp } from '@/contexts/AppContext';
import { formatDate } from '@/lib/i18n/utils';
import { NoPermission } from '../components';
import ReactECharts from 'echarts-for-react';

const { Text } = Typography;

interface AnalyticsData {
  overview: {
    totalWorkflows: number;
    totalExecutions: number;
    completedExecutions: number;
    failedExecutions: number;
    successRate: number;
    avgExecutionTime: number;
  };
  executionTrends: Array<{
    date: string;
    completed: number;
    failed: number;
    total: number;
  }>;
  topWorkflows: Array<{
    workflowId: string;
    workflowName: string;
    executionCount: number;
  }>;
  recentActivity: Array<{
    id: string;
    workflowId: string;
    status: string;
    user: {
      id: string;
      name: string;
      email: string;
    };
    createdAt: string;
    executionTime: number | null;
  }>;
}

export default function WorkflowAnalyticsTab() {
  const navigate = useNavigate();
  const { locale, t, isDark, canAccessFeature } = useApp();
  const [data, setData] = useState<AnalyticsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [noPermission, setNoPermission] = useState(false);

  useEffect(() => {
    fetchAnalyticsData();
  }, []);

  const fetchAnalyticsData = async () => {
    try {
      const token = localStorage.getItem('token');
      if (!token) {
        navigate('/login');
        return;
      }

      // Check permission client-side first (avoids 403 in console)
      if (!canAccessFeature('analytics')) {
        setNoPermission(true);
        setLoading(false);
        return;
      }

      const response = await fetch('/api/analytics/dashboard', {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (response.status === 403) {
        setNoPermission(true);
        setLoading(false);
        return;
      }

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      const result = await response.json();

      if (result.success && result.data) {
        setData(result.data);
      } else {
        setError(result.error?.message || t.analytics.fetchFailed);
      }
    } catch (err) {
      console.warn('Analytics fetch error:', err);
      setError(t.analytics.endpointNotAvailable);
    } finally {
      setLoading(false);
    }
  };

  const getExecutionTrendOption = () => {
    if (!data) return {};

    const textColor = isDark ? '#e8e8e8' : '#333';
    const axisLineColor = isDark ? '#555' : '#ccc';

    return {
      title: {
        text: t.analytics.executionTrends,
        left: 'center',
        textStyle: { color: textColor },
      },
      tooltip: {
        trigger: 'axis',
      },
      legend: {
        data: [
          t.analytics.completed,
          t.analytics.failed,
          t.analytics.total,
        ],
        bottom: 10,
        textStyle: { color: textColor },
      },
      xAxis: {
        type: 'category',
        data: data.executionTrends.map((item) => item.date),
        axisLine: { lineStyle: { color: axisLineColor } },
        axisLabel: { color: textColor },
      },
      yAxis: {
        type: 'value',
        axisLine: { lineStyle: { color: axisLineColor } },
        axisLabel: { color: textColor },
        splitLine: { lineStyle: { color: axisLineColor } },
      },
      series: [
        {
          name: t.analytics.completed,
          type: 'line',
          data: data.executionTrends.map((item) => item.completed),
          smooth: true,
          itemStyle: { color: '#52c41a' },
        },
        {
          name: t.analytics.failed,
          type: 'line',
          data: data.executionTrends.map((item) => item.failed),
          smooth: true,
          itemStyle: { color: '#ff4d4f' },
        },
        {
          name: t.analytics.total,
          type: 'line',
          data: data.executionTrends.map((item) => item.total),
          smooth: true,
          itemStyle: { color: '#1890ff' },
        },
      ],
    };
  };

  const getSuccessRateOption = () => {
    if (!data) return {};

    const textColor = isDark ? '#e8e8e8' : '#333';
    const borderColor = isDark ? '#1f1f1f' : '#fff';

    return {
      title: {
        text: t.analytics.successRateDistribution,
        left: 'center',
        textStyle: { color: textColor },
      },
      tooltip: {
        trigger: 'item',
      },
      legend: {
        bottom: 10,
        textStyle: { color: textColor },
      },
      series: [
        {
          name: t.analytics.status,
          type: 'pie',
          radius: ['40%', '70%'],
          avoidLabelOverlap: false,
          itemStyle: {
            borderRadius: 10,
            borderColor: borderColor,
            borderWidth: 2,
          },
          label: {
            show: false,
            position: 'center',
          },
          emphasis: {
            label: {
              show: true,
              fontSize: 20,
              fontWeight: 'bold',
              color: textColor,
            },
          },
          labelLine: {
            show: false,
          },
          data: [
            {
              value: data.overview.completedExecutions,
              name: t.analytics.completed,
              itemStyle: { color: '#52c41a' },
            },
            {
              value: data.overview.failedExecutions,
              name: t.analytics.failed,
              itemStyle: { color: '#ff4d4f' },
            },
          ],
        },
      ],
    };
  };

  const getTopWorkflowsOption = () => {
    if (!data) return {};

    const textColor = isDark ? '#e8e8e8' : '#333';
    const axisLineColor = isDark ? '#555' : '#ccc';

    return {
      title: {
        text: t.analytics.topWorkflowsByExecutions,
        left: 'center',
        textStyle: { color: textColor },
      },
      tooltip: {
        trigger: 'axis',
        axisPointer: {
          type: 'shadow',
        },
      },
      xAxis: {
        type: 'category',
        data: data.topWorkflows.map((item) => item.workflowName || item.workflowId.substring(0, 8)),
        axisLabel: {
          interval: 0,
          rotate: 30,
          color: textColor,
        },
        axisLine: { lineStyle: { color: axisLineColor } },
      },
      yAxis: {
        type: 'value',
        minInterval: 1,
        axisLine: { lineStyle: { color: axisLineColor } },
        axisLabel: {
          color: textColor,
          formatter: (value: number) => Math.floor(value).toString()
        },
        splitLine: { lineStyle: { color: axisLineColor } },
      },
      series: [
        {
          name: t.analytics.executions,
          type: 'bar',
          data: data.topWorkflows.map((item) => item.executionCount),
          itemStyle: {
            color: '#1890ff',
          },
        },
      ],
    };
  };

  const activityColumns: TableProps<AnalyticsData['recentActivity'][0]>['columns'] = [
    {
      title: t.analytics.status,
      dataIndex: 'status',
      key: 'status',
      width: 100,
      render: (status: string) => (
        <Tag
          icon={status === 'completed' ? <CheckCircleOutlined /> : <CloseCircleOutlined />}
          color={status === 'completed' ? 'success' : 'error'}
        >
          {status === 'completed' ? t.analytics.success : t.analytics.failed}
        </Tag>
      ),
    },
    {
      title: t.analytics.user,
      dataIndex: ['user', 'name'],
      key: 'user',
      width: 150,
      render: (name: string) => (
        <Space>
          <UserOutlined />
          <Text>{name}</Text>
        </Space>
      ),
    },
    {
      title: t.analytics.workflow,
      dataIndex: 'workflowId',
      key: 'workflow',
      width: 150,
      render: (workflowId: string) => (
        <Text code copyable={{ text: workflowId }}>
          {workflowId.substring(0, 8)}...
        </Text>
      ),
    },
    {
      title: t.analytics.executionTime,
      dataIndex: 'executionTime',
      key: 'executionTime',
      width: 120,
      render: (time: number | null) => (
        <Text>{time !== null ? `${time.toFixed(2)}s` : '-'}</Text>
      ),
    },
    {
      title: t.analytics.createdAt,
      dataIndex: 'createdAt',
      key: 'createdAt',
      width: 180,
      render: (createdAt: string) => (
        <Text type="secondary">
          {formatDate(createdAt, locale)}
        </Text>
      ),
    },
    {
      title: t.analytics.action,
      key: 'action',
      width: 100,
      render: (_, record) => (
        <Link to={`/dashboard/executions/${record.id}`}>
          <Button type="link" icon={<EyeOutlined />} size="small">
            {t.analytics.view}
          </Button>
        </Link>
      ),
    },
  ];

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

  if (error || !data || !data.overview) {
    return (
      <Alert
        message={t.common.error}
        description={error || t.analytics.loadFailed}
        type="error"
        showIcon
      />
    );
  }

  return (
    <div>
      {/* B2B Stats Container */}
      <div className="b2b-table-container" style={{ marginBottom: 24 }}>
        <div className="b2b-table-stats">
          <div className="b2b-table-stat-item">
            <div className="b2b-table-stat-icon blue">
              <RocketOutlined />
            </div>
            <div className="b2b-table-stat-content">
              <div className="b2b-table-stat-value">{data.overview.totalWorkflows}</div>
              <div className="b2b-table-stat-label">{t.analytics.totalWorkflows}</div>
            </div>
          </div>
          <div className="b2b-table-stat-item">
            <div className="b2b-table-stat-icon green">
              <CheckCircleOutlined />
            </div>
            <div className="b2b-table-stat-content">
              <div className="b2b-table-stat-value">{data.overview.successRate.toFixed(1)}%</div>
              <div className="b2b-table-stat-label">{t.analytics.successRate}</div>
            </div>
          </div>
          <div className="b2b-table-stat-item">
            <div className="b2b-table-stat-icon blue">
              <ThunderboltOutlined />
            </div>
            <div className="b2b-table-stat-content">
              <div className="b2b-table-stat-value">{data.overview.totalExecutions}</div>
              <div className="b2b-table-stat-label">{t.analytics.totalExecutions}</div>
            </div>
          </div>
          <div className="b2b-table-stat-item">
            <div className="b2b-table-stat-icon green">
              <CheckCircleOutlined />
            </div>
            <div className="b2b-table-stat-content">
              <div className="b2b-table-stat-value">{data.overview.completedExecutions}</div>
              <div className="b2b-table-stat-label">{t.analytics.successfulExecutions}</div>
            </div>
          </div>
          <div className="b2b-table-stat-item">
            <div className="b2b-table-stat-icon red">
              <CloseCircleOutlined />
            </div>
            <div className="b2b-table-stat-content">
              <div className="b2b-table-stat-value">{data.overview.failedExecutions}</div>
              <div className="b2b-table-stat-label">{t.analytics.failedExecutions}</div>
            </div>
          </div>
          <div className="b2b-table-stat-item">
            <div className="b2b-table-stat-icon orange">
              <ClockCircleOutlined />
            </div>
            <div className="b2b-table-stat-content">
              <div className="b2b-table-stat-value">{data.overview.avgExecutionTime.toFixed(2)}s</div>
              <div className="b2b-table-stat-label">{t.analytics.avgExecutionTime}</div>
            </div>
          </div>
        </div>
      </div>

      {/* Charts */}
      <Row gutter={[16, 16]}>
        <Col xs={24} lg={12}>
          <Card className="chart-card" variant="borderless">
            <ReactECharts option={getExecutionTrendOption()} style={{ height: 350 }} />
          </Card>
        </Col>
        <Col xs={24} lg={12}>
          <Card className="chart-card" variant="borderless">
            <ReactECharts option={getSuccessRateOption()} style={{ height: 350 }} />
          </Card>
        </Col>
      </Row>

      <Card className="chart-card" variant="borderless">
        {data.topWorkflows && data.topWorkflows.length > 0 ? (
          <ReactECharts option={getTopWorkflowsOption()} style={{ height: 400 }} />
        ) : (
          <Empty
            description={t.analytics.noWorkflowData}
            style={{ padding: '60px 0' }}
          />
        )}
      </Card>

      {/* Recent Activity */}
      <Card
        className="chart-card"
        title={t.analytics.recentActivity}
        variant="borderless"
      >
        {data.recentActivity.length === 0 ? (
          <Empty description={t.analytics.noActivityRecords} />
        ) : (
          <Table
            columns={activityColumns}
            dataSource={data.recentActivity}
            rowKey="id"
            pagination={{ pageSize: 10 }}
            scroll={{ x: 800 }}
          />
        )}
      </Card>
    </div>
  );
}
