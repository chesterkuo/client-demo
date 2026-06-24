/**
 * RelatedChartsWidget Component
 * Display charts from current conversation
 * Placeholder for chart data visualization
 */

import { Card, Empty, Typography, Space, Button, Tooltip } from 'antd';
import {
  LineChartOutlined,
  BarChartOutlined,
  PieChartOutlined,
  AreaChartOutlined,
  ExpandOutlined,
  DownloadOutlined,
} from '@ant-design/icons';
import { useApp } from '@/contexts/AppContext';

const { Text } = Typography;

export type ChartType = 'line' | 'bar' | 'pie' | 'area';

export interface ChartData {
  id: string;
  title: string;
  type: ChartType;
  data?: any;
  previewImage?: string;
  timestamp?: string;
}

interface RelatedChartsWidgetProps {
  charts: ChartData[];
  loading?: boolean;
  onExpandChart?: (chart: ChartData) => void;
  onDownloadChart?: (chart: ChartData) => void;
  maxCharts?: number;
  title?: string;
}

const chartTypeIcons: Record<ChartType, React.ReactNode> = {
  line: <LineChartOutlined />,
  bar: <BarChartOutlined />,
  pie: <PieChartOutlined />,
  area: <AreaChartOutlined />,
};

const chartTypeColors: Record<ChartType, string> = {
  line: '#1890ff',
  bar: '#52c41a',
  pie: '#722ed1',
  area: '#13c2c2',
};

export function RelatedChartsWidget({
  charts,
  loading = false,
  onExpandChart,
  onDownloadChart,
  maxCharts = 4,
  title = 'Related Charts',
}: RelatedChartsWidgetProps) {
  const { isDark } = useApp();

  // Limit displayed charts
  const displayedCharts = charts.slice(0, maxCharts);

  return (
    <Card
      size="small"
      title={
        <Space>
          <BarChartOutlined style={{ color: '#1890ff' }} />
          <span>{title}</span>
        </Space>
      }
      style={{
        marginBottom: 16,
      }}
      bodyStyle={{
        padding: charts.length === 0 ? 16 : 8,
      }}
      loading={loading}
    >
      {charts.length === 0 ? (
        <Empty
          image={Empty.PRESENTED_IMAGE_SIMPLE}
          description={
            <Text type="secondary" style={{ fontSize: 12 }}>
              No charts in this conversation
            </Text>
          }
          style={{ margin: 0 }}
        />
      ) : (
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(2, 1fr)',
            gap: 8,
          }}
        >
          {displayedCharts.map((chart) => (
            <div
              key={chart.id}
              style={{
                padding: 8,
                borderRadius: 8,
                backgroundColor: isDark ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.02)',
                border: `1px solid ${isDark ? '#303030' : '#f0f0f0'}`,
                cursor: onExpandChart ? 'pointer' : 'default',
              }}
              onClick={() => onExpandChart?.(chart)}
            >
              {/* Chart Preview Placeholder */}
              <div
                style={{
                  height: 80,
                  borderRadius: 4,
                  backgroundColor: isDark ? '#262626' : '#fafafa',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  marginBottom: 8,
                  overflow: 'hidden',
                }}
              >
                {chart.previewImage ? (
                  <img
                    src={chart.previewImage}
                    alt={chart.title}
                    style={{
                      width: '100%',
                      height: '100%',
                      objectFit: 'cover',
                    }}
                  />
                ) : (
                  <div
                    style={{
                      color: chartTypeColors[chart.type],
                      fontSize: 32,
                      opacity: 0.5,
                    }}
                  >
                    {chartTypeIcons[chart.type]}
                  </div>
                )}
              </div>
              {/* Chart Title */}
              <Text
                ellipsis
                style={{
                  display: 'block',
                  fontSize: 12,
                  marginBottom: 4,
                }}
              >
                {chart.title}
              </Text>
              {/* Actions */}
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'flex-end',
                  gap: 4,
                }}
              >
                {onExpandChart && (
                  <Tooltip title="Expand">
                    <Button
                      type="text"
                      size="small"
                      icon={<ExpandOutlined />}
                      onClick={(e) => {
                        e.stopPropagation();
                        onExpandChart(chart);
                      }}
                    />
                  </Tooltip>
                )}
                {onDownloadChart && (
                  <Tooltip title="Download">
                    <Button
                      type="text"
                      size="small"
                      icon={<DownloadOutlined />}
                      onClick={(e) => {
                        e.stopPropagation();
                        onDownloadChart(chart);
                      }}
                    />
                  </Tooltip>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
      {charts.length > maxCharts && (
        <div
          style={{
            marginTop: 8,
            textAlign: 'center',
          }}
        >
          <Text type="secondary" style={{ fontSize: 12 }}>
            +{charts.length - maxCharts} more charts
          </Text>
        </div>
      )}
    </Card>
  );
}

export default RelatedChartsWidget;
