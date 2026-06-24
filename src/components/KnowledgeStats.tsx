import { useState, useEffect } from 'react';
import {
  Drawer,
  Card,
  Statistic,
  Row,
  Col,
  Space,
  Typography,
  Tag,
  Spin,
  Alert,
} from 'antd';
import {
  FileTextOutlined,
  BlockOutlined,
  CheckCircleOutlined,
  CloseCircleOutlined,
  DatabaseOutlined,
} from '@ant-design/icons';
import ReactECharts from 'echarts-for-react';
import { useApp } from '@/contexts/AppContext';
import { knowledgeApi, KnowledgeStats as KnowledgeStatsType, DocType, DocTypeOption } from '@/lib/api';

const { Text, Title } = Typography;

// Doc type colors for chart
const docTypeChartColors: Record<DocType, string> = {
  POLICY: '#1890ff',
  SOP: '#52c41a',
  INCIDENT_REPORT: '#ff4d4f',
  MANUAL: '#722ed1',
  FAQ: '#fa8c16',
};

interface KnowledgeStatsProps {
  visible: boolean;
  onClose: () => void;
  docTypes: DocTypeOption[];
}

export default function KnowledgeStatsDrawer({
  visible,
  onClose,
  docTypes,
}: KnowledgeStatsProps) {
  const { locale, t, isDark } = useApp();
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState<KnowledgeStatsType | null>(null);
  const [health, setHealth] = useState<{ status: string; qdrant: boolean } | null>(null);

  // Fetch stats
  const fetchStats = async () => {
    setLoading(true);
    try {
      const [statsResponse, healthResponse] = await Promise.all([
        knowledgeApi.getStats(),
        knowledgeApi.getHealth(),
      ]);
      setStats(statsResponse.data);
      setHealth(healthResponse.data);
    } catch {
      // silently skip — drawer opened by admin only
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (visible) {
      fetchStats();
    }
  }, [visible]);

  // Get doc type label
  const getDocTypeLabel = (docType: DocType) => {
    const option = docTypes.find((dt) => dt.value === docType);
    if (option) {
      return locale === 'en' ? option.label : option.labelZh;
    }
    return docType;
  };

  // Prepare pie chart data
  const getPieChartOption = () => {
    if (!stats?.byDocType) return {};

    const data = Object.entries(stats.byDocType)
      .filter(([_, count]) => count > 0)
      .map(([type, count]) => ({
        name: getDocTypeLabel(type as DocType),
        value: count,
        itemStyle: { color: docTypeChartColors[type as DocType] },
      }));

    return {
      tooltip: {
        trigger: 'item',
        formatter: '{b}: {c} ({d}%)',
      },
      legend: {
        orient: 'horizontal',
        bottom: 0,
        textStyle: {
          color: isDark ? '#fff' : '#000',
        },
      },
      series: [
        {
          type: 'pie',
          radius: ['40%', '70%'],
          avoidLabelOverlap: false,
          itemStyle: {
            borderRadius: 10,
            borderColor: isDark ? '#141414' : '#fff',
            borderWidth: 2,
          },
          label: {
            show: false,
            position: 'center',
          },
          emphasis: {
            label: {
              show: true,
              fontSize: 18,
              fontWeight: 'bold',
            },
          },
          labelLine: {
            show: false,
          },
          data,
        },
      ],
    };
  };

  return (
    <Drawer
      title={
        <Space>
          <DatabaseOutlined />
          {t.knowledge.knowledgeBaseStatistics}
        </Space>
      }
      open={visible}
      onClose={onClose}
      width={500}
    >
      {loading ? (
        <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: 300 }}>
          <Spin size="large" />
        </div>
      ) : (
        <Space direction="vertical" size="large" style={{ width: '100%' }}>
          {/* Health Status */}
          <Card size="small">
            <Space style={{ width: '100%', justifyContent: 'space-between' }}>
              <Text strong>{t.knowledge.serviceHealth}</Text>
              {health?.status === 'healthy' ? (
                <Tag color="success" icon={<CheckCircleOutlined />}>
                  {t.knowledge.healthy}
                </Tag>
              ) : (
                <Tag color="error" icon={<CloseCircleOutlined />}>
                  {t.knowledge.unhealthy}
                </Tag>
              )}
            </Space>
            {health?.qdrant === false && (
              <Alert
                type="warning"
                message={t.knowledge.qdrantNotConnected}
                style={{ marginTop: 12 }}
              />
            )}
          </Card>

          {/* Summary Statistics */}
          <Row gutter={16}>
            <Col span={12}>
              <Card>
                <Statistic
                  title={t.knowledge.totalDocuments}
                  value={stats?.documentCount || 0}
                  prefix={<FileTextOutlined style={{ color: '#1890ff' }} />}
                />
              </Card>
            </Col>
            <Col span={12}>
              <Card>
                <Statistic
                  title={t.knowledge.totalChunks}
                  value={stats?.chunkCount || 0}
                  prefix={<BlockOutlined style={{ color: '#52c41a' }} />}
                />
              </Card>
            </Col>
          </Row>

          {/* Vector Count */}
          <Card size="small">
            <Statistic
              title={t.knowledge.vectorsInDatabase}
              value={stats?.vectorCount || 0}
              prefix={<DatabaseOutlined style={{ color: '#722ed1' }} />}
            />
          </Card>

          {/* Documents by Type - Pie Chart */}
          <Card
            title={t.knowledge.documentsByType}
            size="small"
          >
            {stats?.byDocType && Object.values(stats.byDocType).some((v) => v > 0) ? (
              <ReactECharts
                option={getPieChartOption()}
                style={{ height: 280 }}
              />
            ) : (
              <div style={{ textAlign: 'center', padding: 40 }}>
                <Text type="secondary">
                  {t.knowledge.noDocumentsYet}
                </Text>
              </div>
            )}
          </Card>

          {/* Documents by Type - List */}
          {stats?.byDocType && (
            <Card size="small" title={t.knowledge.breakdown}>
              <Space direction="vertical" style={{ width: '100%' }}>
                {Object.entries(stats.byDocType).map(([type, count]) => (
                  <div
                    key={type}
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      padding: '4px 0',
                    }}
                  >
                    <Tag color={docTypeChartColors[type as DocType]}>
                      {getDocTypeLabel(type as DocType)}
                    </Tag>
                    <Text strong>{count}</Text>
                  </div>
                ))}
              </Space>
            </Card>
          )}
        </Space>
      )}
    </Drawer>
  );
}
