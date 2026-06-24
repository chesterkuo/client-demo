import { useEffect, useState, useCallback } from 'react';
import {
  Card,
  Row,
  Col,
  Typography,
  Spin,
  Alert,
  Segmented,
  Tag,
  List,
  Empty,
} from 'antd';
import {
  FileTextOutlined,
  SearchOutlined,
  TeamOutlined,
  CheckCircleOutlined,
  WarningOutlined,
  CloseCircleOutlined,
} from '@ant-design/icons';
import { useApp } from '@/contexts/AppContext';
import { usageDashboardApi } from '@/lib/api';
import { NoPermission } from '../components';
import ReactECharts from 'echarts-for-react';

const { Text } = Typography;

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

interface SummaryData {
  totalDocuments: number;
  totalVectors: number;
  totalQueries: number;
  queriesToday: number;
  queriesThisWeek: number;
  queriesThisMonth: number;
  activeUsers: number;
  indexHealth: 'healthy' | 'warning' | 'critical';
}

interface TrendDay {
  date: string;
  documentUploads: number;
  queries: number;
  reviews: number;
  kycCases: number;
  total: number;
}

interface VectorHealthData {
  totalDocuments: number;
  totalVectors: number;
  indexSizeBytes: number;
  indexSizeFormatted: string;
  byStatus: Record<string, number>;
  healthStatus: 'healthy' | 'warning' | 'critical';
  recentErrors: Array<{
    id: string;
    title: string;
    docType: string;
    updatedAt: string;
  }>;
}

interface ModuleUsageData {
  period: string;
  modules: Array<{ name: string; count: number }>;
  total: number;
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export default function PlatformUsageTab() {
  const { isDark, t } = useApp();

  const [period, setPeriod] = useState<string>('7d');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [noPermission, setNoPermission] = useState(false);

  const [summary, setSummary] = useState<SummaryData | null>(null);
  const [trends, setTrends] = useState<TrendDay[]>([]);
  const [vectorHealth, setVectorHealth] = useState<VectorHealthData | null>(null);
  const [moduleUsage, setModuleUsage] = useState<ModuleUsageData | null>(null);

  // Fetch data that depends on the period
  const fetchPeriodData = useCallback(async (p: string) => {
    try {
      const [trendsRes, moduleRes] = await Promise.all([
        usageDashboardApi.getTrends(p),
        usageDashboardApi.getModuleUsage(p),
      ]);

      if (trendsRes.data?.success) {
        setTrends(trendsRes.data.data.trends);
      }
      if (moduleRes.data?.success) {
        setModuleUsage(moduleRes.data.data);
      }
    } catch {
      // 403 or unavailable — silently skip
    }
  }, []);

  // Initial fetch
  useEffect(() => {
    const fetchAll = async () => {
      setLoading(true);
      setError('');
      try {
        const [summaryRes, vectorRes] = await Promise.all([
          usageDashboardApi.getSummary(),
          usageDashboardApi.getVectorHealth(),
        ]);

        if (summaryRes.data?.success) {
          setSummary(summaryRes.data.data);
        }
        if (vectorRes.data?.success) {
          setVectorHealth(vectorRes.data.data);
        }

        await fetchPeriodData(period);
      } catch (err: any) {
        if (err?.response?.status === 403) {
          setNoPermission(true);
        } else {
          console.warn('Usage dashboard fetch error:', err);
          setError(err?.message || t.usage.loadError);
        }
      } finally {
        setLoading(false);
      }
    };

    fetchAll();
  }, []);

  // Re-fetch when period changes (skip initial since it's already covered)
  useEffect(() => {
    if (!loading) {
      fetchPeriodData(period);
    }
  }, [period, fetchPeriodData]);

  // ---------------------------------------------------------------------------
  // Chart options
  // ---------------------------------------------------------------------------

  const textColor = isDark ? '#e8e8e8' : '#333';
  const axisLineColor = isDark ? '#555' : '#ccc';

  const getDocUploadTrendOption = () => {
    if (!trends.length) return {};
    return {
      title: {
        text: t.usage.docUploadTrend,
        left: 'center',
        textStyle: { color: textColor, fontSize: 14 },
      },
      tooltip: { trigger: 'axis' },
      xAxis: {
        type: 'category',
        data: trends.map((d) => d.date.slice(5)), // MM-DD
        axisLine: { lineStyle: { color: axisLineColor } },
        axisLabel: { color: textColor, fontSize: 11, rotate: trends.length > 30 ? 45 : 0 },
      },
      yAxis: {
        type: 'value',
        minInterval: 1,
        axisLine: { lineStyle: { color: axisLineColor } },
        axisLabel: { color: textColor },
        splitLine: { lineStyle: { color: axisLineColor, opacity: 0.3 } },
      },
      series: [
        {
          name: t.usage.uploads,
          type: 'bar',
          data: trends.map((d) => d.documentUploads),
          itemStyle: { color: '#1890ff', borderRadius: [4, 4, 0, 0] },
          barMaxWidth: 40,
        },
      ],
      grid: { left: 50, right: 20, top: 50, bottom: 40 },
    };
  };

  const getQueryVolumeTrendOption = () => {
    if (!trends.length) return {};
    return {
      title: {
        text: t.usage.queryVolume,
        left: 'center',
        textStyle: { color: textColor, fontSize: 14 },
      },
      tooltip: { trigger: 'axis' },
      xAxis: {
        type: 'category',
        data: trends.map((d) => d.date.slice(5)),
        axisLine: { lineStyle: { color: axisLineColor } },
        axisLabel: { color: textColor, fontSize: 11, rotate: trends.length > 30 ? 45 : 0 },
      },
      yAxis: {
        type: 'value',
        minInterval: 1,
        axisLine: { lineStyle: { color: axisLineColor } },
        axisLabel: { color: textColor },
        splitLine: { lineStyle: { color: axisLineColor, opacity: 0.3 } },
      },
      series: [
        {
          name: t.usage.queries,
          type: 'line',
          data: trends.map((d) => d.queries),
          smooth: true,
          itemStyle: { color: '#52c41a' },
          areaStyle: { color: 'rgba(82, 196, 26, 0.15)' },
        },
      ],
      grid: { left: 50, right: 20, top: 50, bottom: 40 },
    };
  };

  const getModuleUsagePieOption = () => {
    if (!moduleUsage || !moduleUsage.modules.length) return {};
    const colors = ['#1890ff', '#52c41a', '#faad14', '#ff4d4f', '#722ed1', '#13c2c2', '#fa8c16', '#eb2f96'];
    return {
      title: {
        text: t.usage.moduleUsage,
        left: 'center',
        textStyle: { color: textColor, fontSize: 14 },
      },
      tooltip: {
        trigger: 'item',
        formatter: '{b}: {c} ({d}%)',
      },
      legend: {
        bottom: 10,
        textStyle: { color: textColor, fontSize: 11 },
      },
      series: [
        {
          name: t.usage.module,
          type: 'pie',
          radius: ['0%', '65%'],
          data: moduleUsage.modules.map((m, i) => ({
            name: m.name,
            value: m.count,
            itemStyle: { color: colors[i % colors.length] },
          })),
          label: {
            color: textColor,
            fontSize: 11,
          },
          emphasis: {
            label: { show: true, fontWeight: 'bold' },
          },
        },
      ],
    };
  };

  const getIndexStatusDoughnutOption = () => {
    if (!vectorHealth) return {};
    const { byStatus } = vectorHealth;
    const borderColor = isDark ? '#1f1f1f' : '#fff';
    return {
      title: {
        text: t.usage.indexStatus,
        left: 'center',
        textStyle: { color: textColor, fontSize: 14 },
      },
      tooltip: {
        trigger: 'item',
        formatter: '{b}: {c} ({d}%)',
      },
      legend: {
        bottom: 10,
        textStyle: { color: textColor, fontSize: 11 },
      },
      series: [
        {
          name: t.usage.status,
          type: 'pie',
          radius: ['40%', '70%'],
          avoidLabelOverlap: false,
          itemStyle: {
            borderRadius: 8,
            borderColor,
            borderWidth: 2,
          },
          label: { show: false, position: 'center' },
          emphasis: {
            label: {
              show: true,
              fontSize: 18,
              fontWeight: 'bold',
              color: textColor,
            },
          },
          labelLine: { show: false },
          data: [
            { value: byStatus.completed || 0, name: t.usage.indexed, itemStyle: { color: '#52c41a' } },
            { value: byStatus.pending || 0, name: t.usage.pending, itemStyle: { color: '#faad14' } },
            { value: byStatus.processing || 0, name: t.usage.processing, itemStyle: { color: '#1890ff' } },
            { value: byStatus.failed || 0, name: t.usage.error, itemStyle: { color: '#ff4d4f' } },
          ],
        },
      ],
    };
  };

  // ---------------------------------------------------------------------------
  // Health indicator
  // ---------------------------------------------------------------------------

  const healthConfig = {
    healthy: { color: '#52c41a', icon: <CheckCircleOutlined />, label: t.usage.healthy },
    warning: { color: '#faad14', icon: <WarningOutlined />, label: t.usage.warning },
    critical: { color: '#ff4d4f', icon: <CloseCircleOutlined />, label: t.usage.critical },
  };

  // ---------------------------------------------------------------------------
  // Render
  // ---------------------------------------------------------------------------

  if (loading) {
    return (
      <div style={{ textAlign: 'center', padding: '100px 0' }}>
        <Spin size="large" tip={t.usage.loading}>
          <div style={{ padding: 50 }} />
        </Spin>
      </div>
    );
  }

  if (noPermission) {
    return <NoPermission />;
  }

  if (error || !summary) {
    return (
      <Alert
        message={t.common.error}
        description={error || t.usage.loadError}
        type="error"
        showIcon
      />
    );
  }

  const health = healthConfig[summary.indexHealth] || healthConfig.healthy;

  return (
    <div>
      {/* Stats Cards Row */}
      <div className="b2b-table-container" style={{ marginBottom: 24 }}>
        <div className="b2b-table-stats">
          <div className="b2b-table-stat-item">
            <div className="b2b-table-stat-icon blue">
              <FileTextOutlined />
            </div>
            <div className="b2b-table-stat-content">
              <div className="b2b-table-stat-value">{summary.totalDocuments.toLocaleString()}</div>
              <div className="b2b-table-stat-label">{t.usage.totalDocuments}</div>
            </div>
          </div>
          <div className="b2b-table-stat-item">
            <div className="b2b-table-stat-icon green">
              <SearchOutlined />
            </div>
            <div className="b2b-table-stat-content">
              <div className="b2b-table-stat-value">{summary.queriesToday.toLocaleString()}</div>
              <div className="b2b-table-stat-label">{t.usage.queriesToday}</div>
            </div>
          </div>
          <div className="b2b-table-stat-item">
            <div className="b2b-table-stat-icon orange">
              <TeamOutlined />
            </div>
            <div className="b2b-table-stat-content">
              <div className="b2b-table-stat-value">{summary.activeUsers.toLocaleString()}</div>
              <div className="b2b-table-stat-label">{t.usage.activeUsers}</div>
            </div>
          </div>
          <div className="b2b-table-stat-item">
            <div className="b2b-table-stat-icon" style={{ background: `${health.color}15`, color: health.color }}>
              {health.icon}
            </div>
            <div className="b2b-table-stat-content">
              <div className="b2b-table-stat-value" style={{ color: health.color }}>{health.label}</div>
              <div className="b2b-table-stat-label">{t.usage.indexHealth}</div>
            </div>
          </div>
          <div className="b2b-table-stat-item">
            <div className="b2b-table-stat-icon blue">
              <SearchOutlined />
            </div>
            <div className="b2b-table-stat-content">
              <div className="b2b-table-stat-value">{summary.totalVectors.toLocaleString()}</div>
              <div className="b2b-table-stat-label">{t.usage.totalVectors}</div>
            </div>
          </div>
          <div className="b2b-table-stat-item">
            <div className="b2b-table-stat-icon green">
              <SearchOutlined />
            </div>
            <div className="b2b-table-stat-content">
              <div className="b2b-table-stat-value">{summary.queriesThisMonth.toLocaleString()}</div>
              <div className="b2b-table-stat-label">{t.usage.queriesMonth}</div>
            </div>
          </div>
        </div>
      </div>

      {/* Period Selector */}
      <div style={{ marginBottom: 24, display: 'flex', justifyContent: 'flex-end' }}>
        <Segmented
          options={[
            { label: t.usage.period7d, value: '7d' },
            { label: t.usage.period30d, value: '30d' },
            { label: t.usage.period90d, value: '90d' },
          ]}
          value={period}
          onChange={(val) => setPeriod(val as string)}
        />
      </div>

      {/* Charts Row 1 - Document Upload Trend + Query Volume */}
      <Row gutter={[16, 16]} style={{ marginBottom: 16 }}>
        <Col xs={24} lg={12}>
          <Card className="chart-card" variant="borderless">
            {trends.length > 0 ? (
              <ReactECharts option={getDocUploadTrendOption()} style={{ height: 320 }} />
            ) : (
              <Empty description={t.usage.noData} style={{ padding: '60px 0' }} />
            )}
          </Card>
        </Col>
        <Col xs={24} lg={12}>
          <Card className="chart-card" variant="borderless">
            {trends.length > 0 ? (
              <ReactECharts option={getQueryVolumeTrendOption()} style={{ height: 320 }} />
            ) : (
              <Empty description={t.usage.noData} style={{ padding: '60px 0' }} />
            )}
          </Card>
        </Col>
      </Row>

      {/* Charts Row 2 - Module Usage + Index Status */}
      <Row gutter={[16, 16]} style={{ marginBottom: 16 }}>
        <Col xs={24} lg={12}>
          <Card className="chart-card" variant="borderless">
            {moduleUsage && moduleUsage.modules.length > 0 ? (
              <ReactECharts option={getModuleUsagePieOption()} style={{ height: 350 }} />
            ) : (
              <Empty description={t.usage.noModuleData} style={{ padding: '60px 0' }} />
            )}
          </Card>
        </Col>
        <Col xs={24} lg={12}>
          <Card className="chart-card" variant="borderless">
            {vectorHealth ? (
              <ReactECharts option={getIndexStatusDoughnutOption()} style={{ height: 350 }} />
            ) : (
              <Empty description={t.usage.noVectorData} style={{ padding: '60px 0' }} />
            )}
          </Card>
        </Col>
      </Row>

      {/* Vector Health Detail */}
      {vectorHealth && (
        <Card
          title={
            <span>
              {t.usage.vectorIndexDetails}
              <Tag
                color={healthConfig[vectorHealth.healthStatus]?.color}
                style={{ marginLeft: 12 }}
              >
                {healthConfig[vectorHealth.healthStatus]?.label}
              </Tag>
            </span>
          }
          className="chart-card"
          variant="borderless"
          style={{ marginBottom: 16 }}
        >
          <Row gutter={[24, 16]}>
            <Col xs={12} sm={6}>
              <Text type="secondary">{t.usage.totalDocuments}</Text>
              <div style={{ fontSize: 20, fontWeight: 600 }}>
                {vectorHealth.totalDocuments.toLocaleString()}
              </div>
            </Col>
            <Col xs={12} sm={6}>
              <Text type="secondary">{t.usage.totalVectors}</Text>
              <div style={{ fontSize: 20, fontWeight: 600 }}>
                {vectorHealth.totalVectors.toLocaleString()}
              </div>
            </Col>
            <Col xs={12} sm={6}>
              <Text type="secondary">{t.usage.indexSize}</Text>
              <div style={{ fontSize: 20, fontWeight: 600 }}>
                {vectorHealth.indexSizeFormatted}
              </div>
            </Col>
            <Col xs={12} sm={6}>
              <Text type="secondary">{t.usage.failedDocuments}</Text>
              <div style={{ fontSize: 20, fontWeight: 600, color: (vectorHealth.byStatus.failed || 0) > 0 ? '#ff4d4f' : '#52c41a' }}>
                {(vectorHealth.byStatus.failed || 0).toLocaleString()}
              </div>
            </Col>
          </Row>

          {/* Recent Errors */}
          {vectorHealth.recentErrors.length > 0 && (
            <div style={{ marginTop: 24 }}>
              <Text strong style={{ display: 'block', marginBottom: 8 }}>
                {t.usage.recentErrors}
              </Text>
              <List
                size="small"
                dataSource={vectorHealth.recentErrors}
                renderItem={(item) => (
                  <List.Item>
                    <List.Item.Meta
                      title={item.title}
                      description={
                        <span>
                          <Tag>{item.docType}</Tag>
                          <Text type="secondary" style={{ fontSize: 12 }}>
                            {new Date(item.updatedAt).toLocaleString()}
                          </Text>
                        </span>
                      }
                    />
                  </List.Item>
                )}
              />
            </div>
          )}
        </Card>
      )}
    </div>
  );
}
