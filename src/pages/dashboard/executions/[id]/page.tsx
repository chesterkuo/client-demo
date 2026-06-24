import { useEffect, useState } from 'react';
import { useNavigate, useParams, Link } from 'react-router-dom';
import {
  Card,
  Descriptions,
  Badge,
  Button,
  Space,
  Typography,
  Spin,
  Alert,
  Tag,
  Divider,
  Table,
  Empty,
} from 'antd';
import {
  ArrowLeftOutlined,
  CheckCircleOutlined,
  CloseCircleOutlined,
  ClockCircleOutlined,
  LoadingOutlined,
  UserOutlined,
  RocketOutlined,
  CalendarOutlined,
  DatabaseOutlined,
  CodeOutlined,
  ThunderboltOutlined,
  CloudOutlined,
} from '@ant-design/icons';
import { useApp } from '@/contexts/AppContext';
import { useSqlPagination } from '@/hooks/useSqlPagination';
import { formatDate } from '@/lib/i18n/utils';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import ReactECharts from 'echarts-for-react';

const { Title, Text, Paragraph } = Typography;

// Parse the complex result structure from Flowise
function parseFlowiseResult(result: string): { type: 'table' | 'text', data: any } | null {
  try {
    // Try to extract JSON array from the result string
    const arrayStart = result.indexOf('[');
    const arrayEnd = result.lastIndexOf(']');

    if (arrayStart === -1 || arrayEnd === -1) return null;

    const jsonStr = result.substring(arrayStart, arrayEnd + 1);
    const parsed = JSON.parse(jsonStr);

    if (Array.isArray(parsed) && parsed[0]?.type === 'text' && parsed[0]?.text) {
      // Handle both string and object formats
      let innerJson = parsed[0].text;
      if (typeof innerJson === 'string') {
        innerJson = JSON.parse(innerJson);
      }

      // Check if it has rows data (table format)
      if (innerJson?.success && innerJson?.data?.rows && Array.isArray(innerJson.data.rows)) {
        return { type: 'table', data: innerJson.data };
      }

      return { type: 'text', data: innerJson };
    }
  } catch (e) {
    console.error('Failed to parse result:', e);
  }
  return null;
}

// Check if data is suitable for chart visualization
function isChartableData(rows: any[]): { xField: string | null, numericFields: string[] } {
  if (!rows || rows.length < 2) return { xField: null, numericFields: [] };

  const firstRow = rows[0];
  const keys = Object.keys(firstRow);

  // Find potential x-axis field (date/string field)
  let xField: string | null = null;
  const numericFields: string[] = [];

  for (const key of keys) {
    const value = firstRow[key];
    const lowerKey = key.toLowerCase();

    // Check if it's a date field
    if (lowerKey.includes('date') || lowerKey.includes('time') || lowerKey.includes('day') || lowerKey.includes('month') || lowerKey.includes('year')) {
      xField = key;
    } else {
      // Check if it's a numeric field (could be string representation of number)
      const numValue = parseFloat(String(value));
      if (!isNaN(numValue)) {
        numericFields.push(key);
      }
    }
  }

  // If no date field found, use first string field as x-axis
  if (!xField) {
    for (const key of keys) {
      const value = firstRow[key];
      if (typeof value === 'string' && isNaN(parseFloat(value))) {
        xField = key;
        break;
      }
    }
  }

  return { xField, numericFields };
}

// Locale map for date formatting
const localeMap: Record<string, string> = {
  'en': 'en-US',
  'zh-TW': 'zh-TW',
  'ja': 'ja-JP',
  'ko': 'ko-KR',
  'es': 'es-ES',
  'fr': 'fr-FR',
  'de': 'de-DE',
  'th': 'th-TH',
};

// Generate ECharts option for data visualization
function generateChartOption(rows: any[], xField: string, numericFields: string[], isDark: boolean, locale: string) {
  const textColor = isDark ? '#e8e8e8' : '#333';
  const axisLineColor = isDark ? '#555' : '#ccc';

  // Format x-axis labels (especially for dates)
  const xData = rows.map(row => {
    const value = row[xField];
    // Try to format date
    if (typeof value === 'string' && value.includes('T')) {
      try {
        const date = new Date(value);
        return date.toLocaleDateString(localeMap[locale] || 'en-US', { month: 'short', day: 'numeric' });
      } catch {
        return value;
      }
    }
    return value;
  });

  // Colors for different series
  const colors = ['#1890ff', '#52c41a', '#faad14', '#ff4d4f', '#722ed1', '#13c2c2'];

  const series = numericFields.map((field, index) => ({
    name: field.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase()),
    type: 'line',
    data: rows.map(row => parseFloat(String(row[field])) || 0),
    smooth: true,
    itemStyle: { color: colors[index % colors.length] },
    areaStyle: numericFields.length === 1 ? { opacity: 0.3 } : undefined,
  }));

  return {
    tooltip: {
      trigger: 'axis',
    },
    legend: {
      data: numericFields.map(f => f.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase())),
      bottom: 10,
      textStyle: { color: textColor },
    },
    grid: {
      left: '3%',
      right: '4%',
      bottom: '15%',
      containLabel: true,
    },
    xAxis: {
      type: 'category',
      data: xData,
      axisLine: { lineStyle: { color: axisLineColor } },
      axisLabel: { color: textColor, rotate: rows.length > 7 ? 30 : 0 },
    },
    yAxis: {
      type: 'value',
      axisLine: { lineStyle: { color: axisLineColor } },
      axisLabel: { color: textColor },
      splitLine: { lineStyle: { color: axisLineColor, opacity: 0.5 } },
    },
    series,
  };
}
// Extract SQL statement from workflow result
function extractSqlStatement(result: string): string | null {
  // Pattern to match "SQL Statement:" followed by SQL code
  const patterns = [
    /SQL Statement:\s*```sql\s*([\s\S]*?)```/i,
    /SQL Statement:\s*```\s*([\s\S]*?)```/i,
    /SQL Statement:\s*(SELECT[\s\S]*?)(?:\n\n|$)/i,
    /```sql\s*(SELECT[\s\S]*?)```/i,
  ];

  for (const pattern of patterns) {
    const match = result.match(pattern);
    if (match && match[1]) {
      return match[1].trim();
    }
  }

  return null;
}

interface ExecutionDetail {
  id: string;
  workflowId: string;
  userId: string;
  user: {
    id: string;
    email: string;
    name: string;
  };
  status: string;
  question: string;
  result: any;
  errorMessage: string | null;
  executionMode: string;
  flowIdUsed: string | null;
  createdAt: string;
  completedAt: string | null;
  metadata: any;
  assistantModeData?: {
    summary: string;
    chartData: any;
    subTasks: Array<{
      id: string;
      description: string;
      status: string;
      rowCount?: number;
    }>;
  };
}

// Helper to check if execution used cache
function getCacheInfo(metadata: any): { usedCache: boolean; cachedFromId?: string; cachedSql?: string } {
  if (!metadata) return { usedCache: false };
  try {
    const parsed = typeof metadata === 'string' ? JSON.parse(metadata) : metadata;
    if (parsed?.usedCache) {
      return {
        usedCache: true,
        cachedFromId: parsed.cachedFromExecutionId,
        cachedSql: parsed.cachedSql,
      };
    }
  } catch {
    // ignore
  }
  return { usedCache: false };
}

export default function ExecutionDetailPage() {
  const navigate = useNavigate();
  const params = useParams();
  const executionId = params.id as string;
  const { locale, isDark, t } = useApp();

  const [execution, setExecution] = useState<ExecutionDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const {
    sqlResult,
    sqlLoading,
    sqlError,
    detectedSql,
    sqlTotal,
    sqlPage,
    sqlPageSize,
    setDetectedSql,
    executeSql,
    fetchSqlPage,
  } = useSqlPagination({
    networkErrorMessage: t.executions.networkError,
    requestErrorMessage: t.executions.sqlExecutionFailed,
  });

  useEffect(() => {
    const token = localStorage.getItem('token');
    if (!token) {
      navigate('/login');
      return;
    }
    fetchExecutionDetail();
  }, [executionId, navigate]);

  const fetchExecutionDetail = async () => {
    try {
      setLoading(true);
      const token = localStorage.getItem('token');

      const response = await fetch(`/api/executions/${executionId}`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      const data = await response.json();

      if (data.success) {
        // Parse the result field if it's a JSON string
        let parsedData = data.data;
        if (parsedData.result && typeof parsedData.result === 'string') {
          try {
            const resultObj = JSON.parse(parsedData.result);
            // Check if it's an Assistant Mode result with report field
            if (resultObj && typeof resultObj === 'object' && resultObj.report) {
              // Use the report field as the display text for Assistant Mode
              parsedData.result = resultObj.report;
              // Store additional data for potential display
              parsedData.assistantModeData = {
                summary: resultObj.summary,
                chartData: resultObj.chartData,
                subTasks: resultObj.subTasks,
              };
            } else if (resultObj && typeof resultObj === 'object' && resultObj.text) {
              // If the parsed result has a 'text' field, use that as the display text
              parsedData.result = resultObj.text;
            } else if (typeof resultObj === 'string') {
              parsedData.result = resultObj;
            }
            // Otherwise keep it as stringified JSON
          } catch (e) {
            // If parsing fails, keep the original string
          }
        }
        setExecution(parsedData);
        setError('');
      } else {
        setError(data.error?.message || t.executions.fetchFailed);
      }
    } catch (err) {
      console.error('Fetch execution detail error:', err);
      setError(t.executions.networkError);
    } finally {
      setLoading(false);
    }
  };

  // Auto-execute SQL when execution data is loaded
  useEffect(() => {
    if (execution?.result) {
      const sql = extractSqlStatement(execution.result);
      if (sql) {
        setDetectedSql(sql);
        executeSql({ sql, workflowId: execution.workflowId, page: 1, pageSize: 10 });
      }
    }
  }, [execution]);

  const getStatusConfig = (status: string) => {
    const configs: Record<string, { color: string; icon: any; text: string }> = {
      completed: { color: 'success', icon: <CheckCircleOutlined />, text: t.executions.completed },
      success: { color: 'success', icon: <CheckCircleOutlined />, text: t.executions.success },
      failed: { color: 'error', icon: <CloseCircleOutlined />, text: t.executions.failed },
      running: { color: 'processing', icon: <LoadingOutlined />, text: t.executions.running },
      pending: { color: 'warning', icon: <ClockCircleOutlined />, text: t.executions.pending },
    };

    return configs[status] || { color: 'default', icon: <ClockCircleOutlined />, text: status };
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

  if (error || !execution) {
    return (
      <Space direction="vertical" size="large" style={{ width: '100%' }}>
        <Link to="/dashboard/executions">
          <Button icon={<ArrowLeftOutlined />}>
            {t.executions.backToHistory}
          </Button>
        </Link>
        <Alert
          message={t.common.error}
          description={error || t.executions.executionNotFound}
          type="error"
          showIcon
        />
      </Space>
    );
  }

  const statusConfig = getStatusConfig(execution.status);
  const cacheInfo = getCacheInfo(execution.metadata);

  return (
    <Space direction="vertical" size="large" style={{ width: '100%' }}>
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <Link to="/dashboard/executions">
          <Button icon={<ArrowLeftOutlined />}>
            {t.executions.backToHistory}
          </Button>
        </Link>
        <div style={{ flex: 1, textAlign: 'center' }}>
          <Title level={2} style={{ margin: 0 }}>
            {t.executions.executionDetails}
          </Title>
        </div>
        <div style={{ width: '120px' }}></div>
      </div>

      {/* Status Card */}
      <Card>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <Space size="large">
            <div>
              <Text type="secondary">{t.common.status}</Text>
              <div style={{ marginTop: 8 }}>
                <Badge
                  status={statusConfig.color as any}
                  text={
                    <Text strong style={{ fontSize: 16 }}>
                      {statusConfig.text}
                    </Text>
                  }
                />
              </div>
            </div>
            <Divider type="vertical" style={{ height: 40 }} />
            <div>
              <Text type="secondary">{t.executions.source}</Text>
              <div style={{ marginTop: 8 }}>
                {cacheInfo.usedCache ? (
                  <Tag icon={<ThunderboltOutlined />} color="green" style={{ fontSize: 14, padding: '4px 8px' }}>
                    {t.executions.cachedSql}
                  </Tag>
                ) : (
                  <Tag icon={<CloudOutlined />} color="blue" style={{ fontSize: 14, padding: '4px 8px' }}>
                    {t.executions.aiGenerated}
                  </Tag>
                )}
              </div>
            </div>
            <Divider type="vertical" style={{ height: 40 }} />
            <div>
              <Text type="secondary">{t.executions.executionId}</Text>
              <div style={{ marginTop: 8 }}>
                <Text code style={{ fontSize: 14 }}>
                  {execution.id}
                </Text>
              </div>
            </div>
          </Space>
        </div>
      </Card>

      {/* Cache Info Alert */}
      {cacheInfo.usedCache && (
        <Alert
          message={t.executions.usedCachedSql}
          description={
            <Space direction="vertical" size="small">
              <Text>
                {t.executions.usedCachedSqlDesc}
              </Text>
              {cacheInfo.cachedFromId && (
                <Text type="secondary">
                  {t.executions.cachedFromExecution}{' '}
                  <Link to={`/dashboard/executions/${cacheInfo.cachedFromId}`}>
                    <Text code>{cacheInfo.cachedFromId}</Text>
                  </Link>
                </Text>
              )}
            </Space>
          }
          type="success"
          showIcon
          icon={<ThunderboltOutlined />}
        />
      )}

      {/* Basic Information */}
      <Card title={<Space><UserOutlined /><Text strong>{t.executions.basicInfo}</Text></Space>}>
        <Descriptions bordered column={{ xs: 1, sm: 2, md: 2, lg: 2 }}>
          <Descriptions.Item label={<Text strong>{t.executions.workflowId}</Text>}>
            <Text code>{execution.workflowId}</Text>
          </Descriptions.Item>
          <Descriptions.Item label={<Text strong>{t.executions.user}</Text>}>
            <Space>
              <UserOutlined />
              <Text>{execution.user.name}</Text>
              <Text type="secondary">({execution.user.email})</Text>
            </Space>
          </Descriptions.Item>
          <Descriptions.Item label={<Text strong>{t.executions.startedAt}</Text>}>
            <Space>
              <CalendarOutlined />
              <Text>{formatDate(execution.createdAt, locale, { hour: 'numeric', minute: 'numeric', second: 'numeric' })}</Text>
            </Space>
          </Descriptions.Item>
          {execution.completedAt && (
            <Descriptions.Item label={<Text strong>{t.executions.completedAt}</Text>}>
              <Space>
                <CalendarOutlined />
                <Text>{formatDate(execution.completedAt, locale, { hour: 'numeric', minute: 'numeric', second: 'numeric' })}</Text>
              </Space>
            </Descriptions.Item>
          )}
        </Descriptions>
      </Card>

      {/* Input */}
      {execution.question && (
        <Card
          title={
            <Space>
              <RocketOutlined />
              <Text strong>{t.executions.input}</Text>
            </Space>
          }
        >
          <Card
            size="small"
            style={{
              backgroundColor: isDark ? '#1f1f1f' : '#fafafa',
              maxHeight: '400px',
              overflow: 'auto',
            }}
          >
            <Paragraph style={{ margin: 0, whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>
              {execution.question}
            </Paragraph>
          </Card>
        </Card>
      )}

      {/* Result */}
      {execution.result && (
        <Card
          title={
            <Space>
              <CheckCircleOutlined style={{ color: '#52c41a' }} />
              <Text strong>{t.executions.executionResult}</Text>
            </Space>
          }
        >
          {(() => {
            const parsedResult = parseFlowiseResult(execution.result);

            // Check if it's a table result with count: 0 (no data)
            if (parsedResult?.type === 'table' && parsedResult.data?.count === 0) {
              return (
                <Empty
                  image={Empty.PRESENTED_IMAGE_SIMPLE}
                  description={t.common.noData}
                />
              );
            }

            if (parsedResult?.type === 'table' && parsedResult.data?.rows?.length > 0) {
              // Render as table
              const { rows, count } = parsedResult.data;
              const columns = Object.keys(rows[0]).map(key => ({
                title: key.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase()),
                dataIndex: key,
                key: key,
              }));

              // Check if data is suitable for chart visualization
              const { xField, numericFields } = isChartableData(rows);
              const showChart = xField && numericFields.length > 0;

              return (
                <div>
                  {/* Chart visualization for multi-row data */}
                  {showChart && (
                    <div style={{ marginBottom: 24 }}>
                      <Text strong style={{ display: 'block', marginBottom: 12 }}>
                        {t.executions.dataVisualization}
                      </Text>
                      <ReactECharts
                        option={generateChartOption(rows, xField, numericFields, isDark, locale)}
                        style={{ height: 300 }}
                      />
                    </div>
                  )}
                  <Table
                    dataSource={rows}
                    columns={columns}
                    pagination={false}
                    rowKey={(record, index) => index?.toString() || '0'}
                    size="small"
                    bordered
                  />
                  {count !== undefined && (
                    <Text type="secondary" style={{ marginTop: 8, display: 'block' }}>
                      {t.executions.totalRows.replace('{count}', String(count))}
                    </Text>
                  )}
                </div>
              );
            } else {
              // Fallback to markdown rendering - no height limit, show all content
              return (
                <div
                  style={{
                    backgroundColor: isDark ? 'rgba(255, 255, 255, 0.04)' : '#f6ffed',
                    borderColor: isDark ? 'rgba(255, 255, 255, 0.12)' : '#b7eb8f',
                    border: `1px solid ${isDark ? 'rgba(255, 255, 255, 0.12)' : '#b7eb8f'}`,
                    borderRadius: '8px',
                    padding: '16px',
                    color: isDark ? 'rgba(255, 255, 255, 0.85)' : 'rgba(0, 0, 0, 0.88)'
                  }}
                  className="markdown-content"
                >
                  <ReactMarkdown remarkPlugins={[remarkGfm]}>
                    {execution.result || ''}
                  </ReactMarkdown>
                </div>
              );
            }
          })()}
        </Card>
      )}

      {/* SQL Auto-Execution Result */}
      {(detectedSql || sqlLoading || sqlResult || sqlError) && (
        <Card
          title={
            <Space>
              <DatabaseOutlined style={{ color: '#1890ff' }} />
              <Text strong>{t.executions.dbQueryResult}</Text>
            </Space>
          }
        >
          <Space direction="vertical" size="middle" style={{ width: '100%' }}>
            {/* SQL Loading - Show prominently when fetching data */}
            {sqlLoading && (
              <Alert
                message={t.executions.fetchingData}
                description={t.executions.fetchingDataDesc}
                type="info"
                showIcon
                icon={<LoadingOutlined spin />}
              />
            )}

            {/* Detected SQL - Show in collapsible or smaller section */}
            {detectedSql && !sqlLoading && (
              <details style={{ cursor: 'pointer' }}>
                <summary style={{ marginBottom: 8, color: isDark ? '#8c8c8c' : '#595959' }}>
                  <CodeOutlined /> {t.executions.viewSqlQuery}
                </summary>
                <pre
                  style={{
                    marginTop: 8,
                    padding: 12,
                    backgroundColor: isDark ? '#1f1f1f' : '#f5f5f5',
                    borderRadius: 6,
                    overflow: 'auto',
                    fontSize: 12,
                    maxHeight: 150,
                  }}
                >
                  {detectedSql}
                </pre>
              </details>
            )}

            {/* SQL Error */}
            {sqlError && (
              <Alert
                message={t.executions.sqlExecutionError}
                description={sqlError}
                type="error"
                showIcon
              />
            )}

            {/* SQL Result Data */}
            {sqlResult && sqlResult.rows && (
              <div>
                {sqlResult.rows.length === 0 ? (
                  <Empty
                    image={Empty.PRESENTED_IMAGE_SIMPLE}
                    description={t.common.noData}
                  />
                ) : (
                  <>
                    {/* Chart visualization for SQL result */}
                    {(() => {
                      const { xField, numericFields } = isChartableData(sqlResult.rows);
                      if (xField && numericFields.length > 0) {
                        return (
                          <div style={{ marginBottom: 24 }}>
                            <Text strong style={{ display: 'block', marginBottom: 12 }}>
                              {t.executions.dataVisualization}
                            </Text>
                            <ReactECharts
                              option={generateChartOption(sqlResult.rows, xField, numericFields, isDark, locale)}
                              style={{ height: 300 }}
                            />
                          </div>
                        );
                      }
                      return null;
                    })()}

                    {/* Table */}
                    <Table
                      dataSource={sqlResult.rows}
                      columns={Object.keys(sqlResult.rows[0]).map(key => ({
                        title: key.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase()),
                        dataIndex: key,
                        key: key,
                      }))}
                      pagination={{
                        current: sqlPage,
                        pageSize: sqlPageSize,
                        total: sqlTotal || sqlResult.rows.length,
                        onChange: (page, size) => fetchSqlPage(page, size),
                        showSizeChanger: true,
                        pageSizeOptions: ['10', '20', '50', '100', '200'],
                        showTotal: (total, range) => t.executions.showingRange
                          .replace('{start}', String(range[0]))
                          .replace('{end}', String(range[1]))
                          .replace('{total}', String(total)),
                      }}
                      rowKey={(record, index) => index?.toString() || '0'}
                      size="small"
                      bordered
                      scroll={{ x: 'max-content' }}
                    />
                  </>
                )}
              </div>
            )}
          </Space>
        </Card>
      )}

      {/* Error */}
      {execution.errorMessage && (
        <Card
          title={
            <Space>
              <CloseCircleOutlined style={{ color: '#ff4d4f' }} />
              <Text strong style={{ color: '#ff4d4f' }}>
                {t.executions.errorMessage}
              </Text>
            </Space>
          }
        >
          <Alert
            message={execution.errorMessage}
            type="error"
            showIcon
            style={{
              whiteSpace: 'pre-wrap',
              wordBreak: 'break-word',
            }}
          />
        </Card>
      )}

      {/* Metadata */}
      {execution.metadata && Object.keys(execution.metadata).length > 0 && (
        <Card
          title={
            <Space>
              <Text strong>{t.executions.metadata}</Text>
            </Space>
          }
        >
          <Card
            size="small"
            style={{
              backgroundColor: isDark ? '#1f1f1f' : '#fafafa',
              maxHeight: '400px',
              overflow: 'auto',
            }}
          >
            <pre
              style={{
                margin: 0,
                whiteSpace: 'pre-wrap',
                wordBreak: 'break-word',
                fontFamily: 'var(--font-mono)',
                fontSize: 13,
              }}
            >
              {JSON.stringify(execution.metadata, null, 2)}
            </pre>
          </Card>
        </Card>
      )}
    </Space>
  );
}
