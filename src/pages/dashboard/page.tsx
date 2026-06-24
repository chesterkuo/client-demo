
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useApp } from '@/contexts/AppContext';
import { isPlatformOperator } from '@/lib/auth/role-helpers';
import {
  Card,
  Row,
  Col,
  Button,
  Space,
  Typography,
  message,
  Tooltip,
} from 'antd';
import {
  RocketOutlined,
  CheckCircleOutlined,
  TrophyOutlined,
  ReloadOutlined,
  TeamOutlined,
  MessageOutlined,
  QuestionCircleOutlined,
} from '@ant-design/icons';
import ReactECharts from 'echarts-for-react';
import { Link } from 'react-router-dom';
import { TodayInsightsCard, RecommendedQueriesCard } from './components';

const { Title, Text } = Typography;

interface DashboardData {
  executionTrends: Array<{
    date: string;
    completed: number;
    failed: number;
    total: number;
  }>;
}

export default function DashboardPage() {
  const navigate = useNavigate();
  const { t, isDark, canAccessFeature } = useApp();
  const [user, setUser] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [dashboardData, setDashboardData] = useState<DashboardData | null>(null);

  useEffect(() => {
    const token = localStorage.getItem('token');
    const userData = localStorage.getItem('user');

    if (!token || !userData) {
      navigate('/login');
      return;
    }

    setUser(JSON.parse(userData));
    fetchDashboardData();
  }, [navigate]);

  const fetchDashboardData = async () => {
    try {
      setLoading(true);

      // Skip API call if user has no analytics permission (avoids 403 in console)
      if (!canAccessFeature('analytics')) {
        setLoading(false);
        return;
      }

      const token = localStorage.getItem('token');
      const response = await fetch('/api/analytics/dashboard', {
        headers: { Authorization: `Bearer ${token}` },
      });

      if (response.ok) {
        const result = await response.json();
        if (result.success) {
          setDashboardData(result.data);
        }
      }
    } catch {
      // silently skip
    } finally {
      setLoading(false);
    }
  };

  const handleRefresh = async () => {
    setRefreshing(true);
    await fetchDashboardData();
    setRefreshing(false);
    message.success(t.dashboard.dataRefreshed);
  };

  // Execution Trend Chart
  const getExecutionTrendOption = () => {
    if (!dashboardData?.executionTrends) return {};

    const dates = dashboardData.executionTrends.map((trend) => {
      const date = new Date(trend.date);
      return `${date.getMonth() + 1}/${date.getDate()}`;
    });

    const textColor = isDark ? '#e8e8e8' : '#333';
    const axisLineColor = isDark ? '#555' : '#ccc';

    return {
      title: {
        text: t.dashboard.executionTrend,
        left: 'center',
        textStyle: { fontSize: 16, fontWeight: 'normal', color: textColor }
      },
      tooltip: {
        trigger: 'axis',
        axisPointer: { type: 'shadow' }
      },
      grid: { left: '3%', right: '4%', bottom: '3%', containLabel: true },
      xAxis: {
        type: 'category',
        data: dates,
        axisLine: { lineStyle: { color: axisLineColor } },
        axisLabel: { color: textColor }
      },
      yAxis: {
        type: 'value',
        axisLine: { lineStyle: { color: axisLineColor } },
        axisLabel: { color: textColor },
        splitLine: { lineStyle: { color: axisLineColor } }
      },
      series: [{
        name: t.dashboard.executionCount,
        type: 'line',
        smooth: true,
        data: dashboardData.executionTrends.map((trend) => trend.total),
        areaStyle: {
          color: {
            type: 'linear',
            x: 0, y: 0, x2: 0, y2: 1,
            colorStops: [
              { offset: 0, color: 'rgba(24, 144, 255, 0.3)' },
              { offset: 1, color: 'rgba(24, 144, 255, 0)' }
            ]
          }
        },
        lineStyle: { color: '#1890ff' },
        itemStyle: { color: '#1890ff' }
      }]
    };
  };

  if (loading || !user) {
    return (
      <div style={{
        minHeight: '60vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
      }}>
        <Space direction="vertical" align="center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500"></div>
          <Text>{t.common.loading}</Text>
        </Space>
      </div>
    );
  }

  const isAdmin = isPlatformOperator(user);

  return (
    <div>
      {/* Page Header */}
      <div style={{ marginBottom: 24, display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <div className="page-title-section">
          <Title level={2} style={{ margin: 0 }}>
            <RocketOutlined style={{ marginRight: 8 }} />
            {t.dashboard.title}
            <Tooltip title={t.pageTips.dashboard}>
              <QuestionCircleOutlined style={{ marginLeft: 8, fontSize: 16, color: '#999', cursor: 'help' }} />
            </Tooltip>
          </Title>
          <Text type="secondary">{t.dashboard.subtitle}</Text>
        </div>
        <Tooltip title={t.common.refresh}>
          <Button
            icon={<ReloadOutlined spin={refreshing} />}
            onClick={handleRefresh}
            loading={refreshing}
          >
            {t.common.refresh}
          </Button>
        </Tooltip>
      </div>

      {/* Today's Insights and Recommended Queries */}
      <Row gutter={[16, 16]} style={{ marginBottom: 24 }}>
        <Col xs={24} lg={16}>
          <TodayInsightsCard maxInsights={5} />
        </Col>
        <Col xs={24} lg={8}>
          <RecommendedQueriesCard maxItems={4} />
        </Col>
      </Row>

      {/* Execution Trend Chart */}
      <Row gutter={[16, 16]} style={{ marginBottom: 24 }}>
        <Col xs={24}>
          <Card variant="borderless" hoverable>
            <ReactECharts option={getExecutionTrendOption()} style={{ height: 300 }} />
          </Card>
        </Col>
      </Row>

      {/* Quick Action Cards */}
      <Row gutter={[20, 20]}>
        <Col xs={24} sm={12} md={6}>
          <Link to="/dashboard/chat" style={{ textDecoration: 'none' }}>
            <Card className="quick-action-card quick-action-card-purple" style={{ color: 'white' }}>
              <div style={{ textAlign: 'center', position: 'relative', zIndex: 1 }}>
                <MessageOutlined style={{ fontSize: 36, marginBottom: 12 }} />
                <div style={{ fontWeight: 600, fontSize: 16 }}>{t.nav.chat || 'AI Chat'}</div>
                <div style={{ fontSize: 13, opacity: 0.85 }}>{t.aiDashboard?.startConversation || 'Start a conversation'}</div>
              </div>
            </Card>
          </Link>
        </Col>
        <Col xs={24} sm={12} md={6}>
          <Link to="/dashboard/workflows" style={{ textDecoration: 'none' }}>
            <Card className="quick-action-card quick-action-card-pink" style={{ color: 'white' }}>
              <div style={{ textAlign: 'center', position: 'relative', zIndex: 1 }}>
                <RocketOutlined style={{ fontSize: 36, marginBottom: 12 }} />
                <div style={{ fontWeight: 600, fontSize: 16 }}>{t.nav.workflows}</div>
                <div style={{ fontSize: 13, opacity: 0.85 }}>{t.dashboard.manageAllWorkflows}</div>
              </div>
            </Card>
          </Link>
        </Col>
        <Col xs={24} sm={12} md={6}>
          <Link to="/dashboard/executions" style={{ textDecoration: 'none' }}>
            <Card className="quick-action-card quick-action-card-blue" style={{ color: 'white' }}>
              <div style={{ textAlign: 'center', position: 'relative', zIndex: 1 }}>
                <CheckCircleOutlined style={{ fontSize: 36, marginBottom: 12 }} />
                <div style={{ fontWeight: 600, fontSize: 16 }}>{t.executions.executionHistory}</div>
                <div style={{ fontSize: 13, opacity: 0.85 }}>{t.dashboard.viewExecutionRecords}</div>
              </div>
            </Card>
          </Link>
        </Col>
        {isAdmin && (
          <Col xs={24} sm={12} md={6}>
            <Link to="/dashboard/users" style={{ textDecoration: 'none' }}>
              <Card className="quick-action-card quick-action-card-orange" style={{ color: 'white' }}>
                <div style={{ textAlign: 'center', position: 'relative', zIndex: 1 }}>
                  <TeamOutlined style={{ fontSize: 36, marginBottom: 12 }} />
                  <div style={{ fontWeight: 600, fontSize: 16 }}>{t.users.title}</div>
                  <div style={{ fontSize: 13, opacity: 0.85 }}>{t.dashboard.manageSystemUsers}</div>
                </div>
              </Card>
            </Link>
          </Col>
        )}
      </Row>
    </div>
  );
}
