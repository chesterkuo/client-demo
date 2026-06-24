/**
 * InsightVex Query Page (F-IV-05)
 *
 * Enterprise AI query interface with:
 * - Session sidebar (left, 280px) for managing chat sessions
 * - Main chat area with message history
 * - Result visualization: data tables, ECharts, citations
 * - Intent selector (auto/document/database/hybrid)
 * - Export to PNG/Excel
 */

import { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import {
  Layout,
  Input,
  Button,
  Typography,
  Space,
  Tag,
  Table,
  Card,
  Empty,
  Spin,
  Tooltip,
  Dropdown,
  Collapse,
  App,
  Select,
  Badge,
} from 'antd';
import type { ColumnsType } from 'antd/es/table';
import {
  SendOutlined,
  PlusOutlined,
  DeleteOutlined,
  RobotOutlined,
  UserOutlined,
  DatabaseOutlined,
  FileTextOutlined,
  MergeCellsOutlined,
  ClockCircleOutlined,
  BarChartOutlined,
  TableOutlined,
  DownloadOutlined,
  FileExcelOutlined,
  FileImageOutlined,
  ThunderboltOutlined,
  MessageOutlined,
  SearchOutlined,
  QuestionCircleOutlined,
  BranchesOutlined,
} from '@ant-design/icons';
import * as echarts from 'echarts';
import { useApp } from '@/contexts/AppContext';
import { insightvexApi } from '@/lib/api';
import dayjs from 'dayjs';
import relativeTime from 'dayjs/plugin/relativeTime';

dayjs.extend(relativeTime);

const { Sider, Content } = Layout;
const { Text, Title, Paragraph } = Typography;
const { TextArea } = Input;

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

interface Citation {
  page: number;
  end_page?: number;
  section: string;
  snippet: string;
  docId?: string;
  docName?: string;
}

interface DatabaseResultData {
  sql: string;
  data: any[];
  columns: string[];
  rowCount: number;
}

interface DocumentResultData {
  answer: string;
  citations: Citation[];
  searchTimeMs: number;
}

interface VisualizationConfig {
  chartType: 'bar' | 'line' | 'pie' | 'table';
  title: string;
  echartsOption?: Record<string, any>;
}

interface ReasoningStep {
  key?: string;
  label: string;
  detail: string;
  params?: Record<string, string | number>;
  items?: string[];
}

interface ReasoningChain {
  steps: ReasoningStep[];
}

interface QueryResponse {
  intent: 'document' | 'database' | 'hybrid';
  classification: {
    intent: string;
    confidence: number;
    reasoning: string;
  };
  documentResult?: DocumentResultData;
  databaseResult?: DatabaseResultData;
  mergedAnswer?: string;
  reasoningChain?: ReasoningChain;
  visualization?: VisualizationConfig;
  sessionId: string;
  queryTimeMs: number;
}

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
  intent?: string;
  queryTimeMs?: number;
  databaseResult?: DatabaseResultData;
  documentResult?: DocumentResultData;
  visualization?: VisualizationConfig;
  mergedAnswer?: string;
  reasoningChain?: ReasoningChain;
}

interface Session {
  id: string;
  title: string;
  lastActivity: string;
  messageCount: number;
}

// ---------------------------------------------------------------------------
// ResultChart Component
// ---------------------------------------------------------------------------

function ResultChart({
  echartsOption,
  chartType,
  height = 360,
}: {
  echartsOption: Record<string, any>;
  chartType: string;
  height?: number;
}) {
  const chartRef = useRef<HTMLDivElement>(null);
  const chartInstance = useRef<echarts.ECharts | null>(null);
  const { isDark } = useApp();

  useEffect(() => {
    if (!chartRef.current || chartType === 'table') return;

    if (!chartInstance.current) {
      chartInstance.current = echarts.init(chartRef.current, isDark ? 'dark' : undefined);
    }

    // Apply dark theme overrides
    const option = { ...echartsOption };
    if (isDark) {
      option.backgroundColor = 'transparent';
      if (option.textStyle) option.textStyle.color = '#e5e7eb';
    }

    chartInstance.current.setOption(option, true);

    const handleResize = () => chartInstance.current?.resize();
    window.addEventListener('resize', handleResize);

    return () => {
      window.removeEventListener('resize', handleResize);
    };
  }, [echartsOption, chartType, isDark]);

  useEffect(() => {
    return () => {
      chartInstance.current?.dispose();
      chartInstance.current = null;
    };
  }, []);

  if (chartType === 'table' || !echartsOption) return null;

  return (
    <div
      ref={chartRef}
      style={{
        width: '100%',
        height: `${height}px`,
        borderRadius: 8,
        backgroundColor: isDark ? '#1f2937' : '#f9fafb',
      }}
    />
  );
}

// ---------------------------------------------------------------------------
// CitationList Component
// ---------------------------------------------------------------------------

function CitationList({ citations, t }: { citations: Citation[]; t: any }) {
  const { isDark } = useApp();

  if (!citations || citations.length === 0) return null;

  return (
    <Collapse
      size="small"
      style={{ marginTop: 8 }}
      items={[
        {
          key: 'citations',
          label: (
            <Space>
              <FileTextOutlined />
              <span>{t.insightvex.citationsCount} ({citations.length})</span>
            </Space>
          ),
          children: (
            <Space direction="vertical" size={8} style={{ width: '100%' }}>
              {citations.map((c, i) => (
                <Card
                  key={i}
                  size="small"
                  style={{
                    borderLeft: `3px solid #1677ff`,
                    background: isDark ? '#1a1a2e' : '#f0f5ff',
                  }}
                >
                  <div style={{ display: 'flex', gap: 8, marginBottom: 4, flexWrap: 'wrap' }}>
                    {c.docName && <Tag color="purple">{c.docName}</Tag>}
                    <Tag color="blue">
                      {c.end_page
                        ? `${t.insightvex.pageLabel} ${c.page}-${c.end_page}`
                        : `${t.insightvex.pageLabel} ${c.page}`}
                    </Tag>
                    {c.section && <Tag>{c.section}</Tag>}
                  </div>
                  <Text style={{ fontSize: 13 }}>{c.snippet}</Text>
                </Card>
              ))}
            </Space>
          ),
        },
      ]}
    />
  );
}

// ---------------------------------------------------------------------------
// ReasoningChainPanel Component
// ---------------------------------------------------------------------------

/**
 * Interpolate `{param}` placeholders in a template string with values from params.
 * For the `intent` param, translate using existing intent labels.
 */
function interpolateReasoning(
  template: string,
  params: Record<string, string | number> | undefined,
  t: any
): string {
  if (!params) return template;
  return template.replace(/\{(\w+)\}/g, (_, p: string) => {
    const val = params[p];
    if (val === undefined) return `{${p}}`;
    if (p === 'intent') {
      const intentMap: Record<string, string> = {
        document: t.insightvex.intentDocument,
        database: t.insightvex.intentDatabase,
        hybrid: t.insightvex.intentHybrid,
      };
      return intentMap[String(val)] || String(val);
    }
    return String(val);
  });
}

/**
 * Resolve a reasoning step's label and detail to the user's locale.
 * Falls back to the English `label`/`detail` when no translation key exists.
 */
function resolveReasoningStep(
  step: ReasoningStep,
  t: any
): { label: string; detail: string } {
  const rc = t.insightvex.rc as Record<string, { label?: string; detail?: string }> | undefined;
  const entry = step.key && rc ? rc[step.key] : undefined;
  return {
    label: entry?.label || step.label,
    detail: entry?.detail
      ? interpolateReasoning(entry.detail, step.params, t)
      : step.detail,
  };
}

function ReasoningChainPanel({ chain, t, isDark }: { chain: ReasoningChain; t: any; isDark: boolean }) {
  return (
    <Collapse
      size="small"
      style={{ marginTop: 8 }}
      items={[
        {
          key: 'reasoning',
          label: (
            <Space>
              <BranchesOutlined />
              <span>{t.insightvex.reasoningChain} ({chain.steps.length})</span>
            </Space>
          ),
          children: (
            <div style={{ fontSize: 13 }}>
              {chain.steps.map((step, i) => {
                const resolved = resolveReasoningStep(step, t);
                return (
                  <div key={i} style={{ marginBottom: i < chain.steps.length - 1 ? 12 : 0 }}>
                    <div style={{ fontWeight: 600, marginBottom: 2 }}>
                      {i + 1}. {resolved.label}
                    </div>
                    <div style={{ color: isDark ? '#aaa' : '#666', marginLeft: 16 }}>
                      {resolved.detail}
                    </div>
                    {step.items?.map((item, j) => (
                      <div key={j} style={{
                        marginLeft: 24,
                        color: '#888',
                        fontSize: 12,
                      }}>
                        &rarr; {item}
                      </div>
                    ))}
                  </div>
                );
              })}
            </div>
          ),
        },
      ]}
    />
  );
}

// ---------------------------------------------------------------------------
// DataTable Component
// ---------------------------------------------------------------------------

function DataTable({ data, columns: colNames }: { data: any[]; columns: string[] }) {
  if (!data || data.length === 0) return null;

  const columns: ColumnsType<any> = colNames.map(col => ({
    title: col,
    dataIndex: col,
    key: col,
    ellipsis: true,
    width: 150,
    render: (value: any) => {
      if (value === null || value === undefined) return <Text type="secondary">-</Text>;
      if (typeof value === 'number') return value.toLocaleString();
      return String(value);
    },
  }));

  return (
    <Table
      columns={columns}
      dataSource={data.map((row, i) => ({ ...row, _key: i }))}
      rowKey="_key"
      size="small"
      scroll={{ x: 'max-content', y: 300 }}
      pagination={data.length > 50 ? { pageSize: 50, showSizeChanger: true } : false}
      style={{ marginTop: 8 }}
    />
  );
}

// ---------------------------------------------------------------------------
// Export helpers
// ---------------------------------------------------------------------------

function exportToCSV(data: any[], columns: string[], filename: string) {
  if (!data || data.length === 0) return;

  const header = columns.join(',');
  const rows = data.map(row =>
    columns.map(col => {
      const val = row[col];
      if (val === null || val === undefined) return '';
      const str = String(val);
      // Escape commas and quotes
      if (str.includes(',') || str.includes('"') || str.includes('\n')) {
        return `"${str.replace(/"/g, '""')}"`;
      }
      return str;
    }).join(',')
  );

  const csv = [header, ...rows].join('\n');
  const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${filename}.csv`;
  link.click();
  URL.revokeObjectURL(url);
}

function exportChartToPNG(chartElement: HTMLDivElement | null, filename: string) {
  if (!chartElement) return;
  const instance = echarts.getInstanceByDom(chartElement);
  if (!instance) return;

  const url = instance.getDataURL({
    type: 'png',
    pixelRatio: 2,
    backgroundColor: '#fff',
  });

  const link = document.createElement('a');
  link.href = url;
  link.download = `${filename}.png`;
  link.click();
}

// ---------------------------------------------------------------------------
// MessageBubble Component
// ---------------------------------------------------------------------------

function InsightVexMessage({
  msg,
  isDark,
  t,
}: {
  msg: ChatMessage;
  isDark: boolean;
  t: any;
}) {
  const chartRef = useRef<HTMLDivElement>(null);
  const isUser = msg.role === 'user';

  const intentConfig = useMemo(() => {
    const configs: Record<string, { color: string; icon: React.ReactNode; label: string }> = {
      document: { color: 'blue', icon: <FileTextOutlined />, label: t.insightvex.intentDocument },
      database: { color: 'green', icon: <DatabaseOutlined />, label: t.insightvex.intentDatabase },
      hybrid: { color: 'purple', icon: <MergeCellsOutlined />, label: t.insightvex.intentHybrid },
    };
    return msg.intent ? configs[msg.intent] : null;
  }, [msg.intent, t]);

  const [viewMode, setViewMode] = useState<'chart' | 'table'>('chart');

  const hasChart = msg.visualization?.echartsOption && msg.visualization?.chartType !== 'table';
  const hasTable = msg.databaseResult && msg.databaseResult.data.length > 0;
  const hasCitations = msg.documentResult && msg.documentResult.citations.length > 0;

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: isUser ? 'flex-end' : 'flex-start',
        marginBottom: 16,
        maxWidth: '100%',
      }}
    >
      {/* Avatar + Name row */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 8,
          marginBottom: 4,
          flexDirection: isUser ? 'row-reverse' : 'row',
        }}
      >
        <div
          style={{
            width: 28,
            height: 28,
            borderRadius: '50%',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: isUser ? '#1677ff' : '#722ed1',
            color: '#fff',
            fontSize: 14,
          }}
        >
          {isUser ? <UserOutlined /> : <RobotOutlined />}
        </div>
        <Text style={{ fontSize: 12, opacity: 0.6 }}>
          {isUser ? t.insightvex.you : t.insightvex.insightvexName} - {dayjs(msg.timestamp).format('HH:mm:ss')}
        </Text>
        {intentConfig && (
          <Tag color={intentConfig.color} icon={intentConfig.icon} style={{ margin: 0 }}>
            {intentConfig.label}
          </Tag>
        )}
        {msg.queryTimeMs !== undefined && (
          <Tooltip title={t.insightvex.queryTimeTooltip}>
            <Tag icon={<ClockCircleOutlined />} style={{ margin: 0 }}>
              {msg.queryTimeMs}ms
            </Tag>
          </Tooltip>
        )}
      </div>

      {/* Message content */}
      <div
        style={{
          maxWidth: isUser ? '70%' : '95%',
          minWidth: isUser ? undefined : '60%',
          padding: '12px 16px',
          borderRadius: isUser ? '16px 16px 4px 16px' : '16px 16px 16px 4px',
          backgroundColor: isUser
            ? '#1677ff'
            : isDark
              ? '#1a1a2e'
              : '#f5f5f5',
          color: isUser ? '#fff' : undefined,
        }}
      >
        {/* Text content */}
        <Paragraph
          style={{
            margin: 0,
            whiteSpace: 'pre-wrap',
            color: isUser ? '#fff' : undefined,
            fontSize: 14,
            lineHeight: 1.6,
          }}
        >
          {msg.mergedAnswer || msg.content}
        </Paragraph>

        {/* Document answer if different from content */}
        {msg.documentResult && msg.documentResult.answer && !msg.mergedAnswer && msg.role === 'assistant' && msg.content !== msg.documentResult.answer && (
          <Paragraph
            style={{
              margin: '8px 0 0',
              whiteSpace: 'pre-wrap',
              fontSize: 14,
              lineHeight: 1.6,
            }}
          >
            {msg.documentResult.answer}
          </Paragraph>
        )}

        {/* Toolbar for visualization/export when there's data */}
        {!isUser && (hasChart || hasTable) && (
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              marginTop: 12,
              paddingTop: 8,
              borderTop: `1px solid ${isDark ? '#333' : '#e8e8e8'}`,
            }}
          >
            <Space size={4}>
              {hasChart && (
                <Button
                  size="small"
                  type={viewMode === 'chart' ? 'primary' : 'text'}
                  icon={<BarChartOutlined />}
                  onClick={() => setViewMode('chart')}
                >
                  {t.insightvex.chart}
                </Button>
              )}
              {hasTable && (
                <Button
                  size="small"
                  type={viewMode === 'table' ? 'primary' : 'text'}
                  icon={<TableOutlined />}
                  onClick={() => setViewMode('table')}
                >
                  {t.insightvex.table}
                </Button>
              )}
            </Space>

            <Dropdown
              menu={{
                items: [
                  ...(hasChart
                    ? [
                        {
                          key: 'png',
                          icon: <FileImageOutlined />,
                          label: t.insightvex.exportChartPng,
                          onClick: () => {
                            const container = chartRef.current;
                            if (container) {
                              const chartDiv = container.querySelector('div[_echarts_instance_]') as HTMLDivElement;
                              exportChartToPNG(chartDiv, `insightvex-chart-${msg.id}`);
                            }
                          },
                        },
                      ]
                    : []),
                  ...(hasTable
                    ? [
                        {
                          key: 'csv',
                          icon: <FileExcelOutlined />,
                          label: t.insightvex.exportDataCsv,
                          onClick: () => {
                            if (msg.databaseResult) {
                              exportToCSV(
                                msg.databaseResult.data,
                                msg.databaseResult.columns,
                                `insightvex-data-${msg.id}`
                              );
                            }
                          },
                        },
                      ]
                    : []),
                ],
              }}
              trigger={['click']}
            >
              <Button size="small" type="text" icon={<DownloadOutlined />}>
                {t.common.export}
              </Button>
            </Dropdown>
          </div>
        )}

        {/* Chart or Table display */}
        {!isUser && (
          <div ref={chartRef}>
            {viewMode === 'chart' && hasChart && msg.visualization?.echartsOption && (
              <div style={{ marginTop: 8 }}>
                <ResultChart
                  echartsOption={msg.visualization.echartsOption}
                  chartType={msg.visualization.chartType}
                />
              </div>
            )}

            {viewMode === 'table' && hasTable && msg.databaseResult && (
              <DataTable
                data={msg.databaseResult.data}
                columns={msg.databaseResult.columns}
              />
            )}

            {/* Default to table if no chart but has data */}
            {!hasChart && hasTable && viewMode === 'chart' && msg.databaseResult && (
              <DataTable
                data={msg.databaseResult.data}
                columns={msg.databaseResult.columns}
              />
            )}
          </div>
        )}

        {/* SQL display */}
        {!isUser && msg.databaseResult?.sql && (
          <Collapse
            size="small"
            style={{ marginTop: 8 }}
            items={[
              {
                key: 'sql',
                label: (
                  <Space>
                    <DatabaseOutlined />
                    <span>{t.insightvex.generatedSql}</span>
                  </Space>
                ),
                children: (
                  <pre
                    style={{
                      margin: 0,
                      padding: 8,
                      borderRadius: 4,
                      fontSize: 12,
                      backgroundColor: isDark ? '#0d1117' : '#f6f8fa',
                      overflow: 'auto',
                      maxHeight: 200,
                    }}
                  >
                    {msg.databaseResult.sql}
                  </pre>
                ),
              },
            ]}
          />
        )}

        {/* Reasoning Chain */}
        {!isUser && msg.reasoningChain && msg.reasoningChain.steps.length > 0 && (
          <ReasoningChainPanel chain={msg.reasoningChain} t={t} isDark={isDark} />
        )}

        {/* Citations */}
        {!isUser && hasCitations && msg.documentResult && (
          <CitationList citations={msg.documentResult.citations} t={t} />
        )}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Main Component
// ---------------------------------------------------------------------------

export default function InsightVexPage() {
  const { isDark, t } = useApp();
  const { message: messageApi } = App.useApp();
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // State
  const [sessions, setSessions] = useState<Session[]>([]);
  const [currentSessionId, setCurrentSessionId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [inputValue, setInputValue] = useState('');
  const [loading, setLoading] = useState(false);
  const [sessionsLoading, setSessionsLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [forceIntent, setForceIntent] = useState<string>('document');

  // Load sessions on mount
  useEffect(() => {
    loadSessions();
  }, []);

  // Auto-scroll to bottom
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const loadSessions = useCallback(async () => {
    try {
      setSessionsLoading(true);
      const response = await insightvexApi.listSessions();
      const sessionsData = response.data?.data?.sessions || response.data?.data || [];
      setSessions(Array.isArray(sessionsData) ? sessionsData : []);
    } catch (error) {
      // Silently fail - sessions endpoint may not be implemented yet
      console.warn('Failed to load InsightVex sessions:', error);
      setSessions([]);
    } finally {
      setSessionsLoading(false);
    }
  }, []);

  const loadSession = useCallback(async (sessionId: string) => {
    try {
      setLoading(true);
      setCurrentSessionId(sessionId);
      const response = await insightvexApi.getSession(sessionId);
      if (response.data?.data?.messages) {
        const msgs = response.data.data.messages.map((m: any, i: number) => ({
          id: `session-${sessionId}-${i}`,
          role: m.role,
          content: m.content,
          timestamp: m.timestamp,
          intent: m.intent,
          queryTimeMs: m.queryTimeMs,
          documentResult: m.documentResult,
          databaseResult: m.databaseResult,
          mergedAnswer: m.mergedAnswer,
          reasoningChain: m.reasoningChain,
        }));
        setMessages(msgs);
      }
    } catch (error) {
      console.error('Failed to load session:', error);
      messageApi.error(t.insightvex.loadSessionFailed);
    } finally {
      setLoading(false);
    }
  }, [messageApi, t]);

  const handleNewSession = useCallback(() => {
    setCurrentSessionId(null);
    setMessages([]);
    setInputValue('');
  }, []);

  const handleDeleteSession = useCallback(async (sessionId: string) => {
    try {
      await insightvexApi.deleteSession(sessionId);
      setSessions(prev => prev.filter(s => s.id !== sessionId));
      if (currentSessionId === sessionId) {
        handleNewSession();
      }
      messageApi.success(t.insightvex.sessionDeleted);
    } catch (error) {
      console.error('Failed to delete session:', error);
      messageApi.error(t.insightvex.sessionDeleteFailed);
    }
  }, [currentSessionId, handleNewSession, messageApi, t]);

  const handleSend = useCallback(async () => {
    const question = inputValue.trim();
    if (!question || sending) return;

    // Add user message
    const userMsg: ChatMessage = {
      id: `user-${Date.now()}`,
      role: 'user',
      content: question,
      timestamp: new Date().toISOString(),
    };
    setMessages(prev => [...prev, userMsg]);
    setInputValue('');
    setSending(true);

    try {
      const payload: { question: string; sessionId?: string; forceIntent?: string } = {
        question,
      };

      if (currentSessionId) {
        payload.sessionId = currentSessionId;
      }

      if (forceIntent !== 'auto') {
        payload.forceIntent = forceIntent;
      }

      const response = await insightvexApi.query(payload);
      const result: QueryResponse = response.data?.data || response.data;

      // Update session ID if new
      if (result.sessionId && !currentSessionId) {
        setCurrentSessionId(result.sessionId);
      }

      // Build assistant message
      const assistantMsg: ChatMessage = {
        id: `assistant-${Date.now()}`,
        role: 'assistant',
        content: result.mergedAnswer || result.documentResult?.answer || t.insightvex.queryExecutedSuccessfully,
        timestamp: new Date().toISOString(),
        intent: result.intent,
        queryTimeMs: result.queryTimeMs,
        databaseResult: result.databaseResult,
        documentResult: result.documentResult,
        visualization: result.visualization,
        mergedAnswer: result.mergedAnswer,
        reasoningChain: result.reasoningChain,
      };

      setMessages(prev => [...prev, assistantMsg]);

      // Refresh sessions list
      loadSessions();
    } catch (error: any) {
      const errorMsg: ChatMessage = {
        id: `error-${Date.now()}`,
        role: 'assistant',
        content: error.response?.data?.message || error.message || t.insightvex.errorDefault,
        timestamp: new Date().toISOString(),
      };
      setMessages(prev => [...prev, errorMsg]);
    } finally {
      setSending(false);
    }
  }, [inputValue, sending, currentSessionId, forceIntent, loadSessions, t]);

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        handleSend();
      }
    },
    [handleSend]
  );

  // Current session info
  const currentSession = useMemo(
    () => sessions.find(s => s.id === currentSessionId),
    [sessions, currentSessionId]
  );

  return (
    <Layout style={{ height: 'calc(100vh - 180px)', borderRadius: 8, overflow: 'hidden' }}>
      {/* Session Sidebar */}
      <Sider
        width={280}
        style={{
          background: isDark ? '#141414' : '#fafafa',
          borderRight: `1px solid ${isDark ? '#303030' : '#f0f0f0'}`,
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
        }}
      >
        <div style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
          {/* Sidebar Header */}
          <div
            style={{
              padding: '16px',
              borderBottom: `1px solid ${isDark ? '#303030' : '#f0f0f0'}`,
            }}
          >
            <Button
              type="primary"
              icon={<PlusOutlined />}
              block
              onClick={handleNewSession}
              style={{ borderRadius: 8 }}
            >
              {t.insightvex.newSession}
            </Button>
          </div>

          {/* Session List */}
          <div
            style={{
              flex: 1,
              overflow: 'auto',
              padding: '8px',
            }}
          >
            {sessionsLoading ? (
              <div style={{ textAlign: 'center', padding: 24 }}>
                <Spin size="small" />
              </div>
            ) : sessions.length === 0 ? (
              <Empty
                image={Empty.PRESENTED_IMAGE_SIMPLE}
                description={t.insightvex.noSessionsYet}
                style={{ marginTop: 40 }}
              />
            ) : (
              sessions.map(session => (
                <div
                  key={session.id}
                  onClick={() => loadSession(session.id)}
                  style={{
                    padding: '10px 12px',
                    marginBottom: 4,
                    borderRadius: 8,
                    cursor: 'pointer',
                    backgroundColor:
                      currentSessionId === session.id
                        ? isDark
                          ? '#1a1a2e'
                          : '#e6f4ff'
                        : 'transparent',
                    border:
                      currentSessionId === session.id
                        ? `1px solid ${isDark ? '#1677ff40' : '#1677ff30'}`
                        : '1px solid transparent',
                    transition: 'all 0.2s',
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'flex-start',
                    }}
                  >
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <Text
                        strong
                        ellipsis
                        style={{
                          display: 'block',
                          fontSize: 13,
                          marginBottom: 2,
                        }}
                      >
                        {session.title || t.insightvex.untitledSession}
                      </Text>
                      <Text
                        type="secondary"
                        style={{ fontSize: 11 }}
                      >
                        {dayjs(session.lastActivity).fromNow()}
                        {session.messageCount > 0 && ` - ${session.messageCount} ${t.insightvex.messagesCount}`}
                      </Text>
                    </div>
                    <Tooltip title={t.insightvex.deleteSessionTooltip}>
                      <Button
                        type="text"
                        size="small"
                        danger
                        icon={<DeleteOutlined />}
                        onClick={e => {
                          e.stopPropagation();
                          handleDeleteSession(session.id);
                        }}
                        style={{ opacity: 0.5 }}
                      />
                    </Tooltip>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </Sider>

      {/* Main Chat Area */}
      <Content
        style={{
          display: 'flex',
          flexDirection: 'column',
          background: isDark ? '#0d0d0d' : '#fff',
          position: 'relative',
        }}
      >
        {/* Chat Header */}
        <div
          style={{
            padding: '12px 20px',
            borderBottom: `1px solid ${isDark ? '#303030' : '#f0f0f0'}`,
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
          }}
        >
          <Space>
            <ThunderboltOutlined style={{ fontSize: 18, color: '#722ed1' }} />
            <Title level={5} style={{ margin: 0 }}>
              {t.insightvex.headerTitle}
              <Tooltip title={t.pageTips.insightvex}>
                <QuestionCircleOutlined style={{ marginLeft: 8, fontSize: 16, color: '#999', cursor: 'help' }} />
              </Tooltip>
            </Title>
            {currentSession && (
              <Text type="secondary" style={{ fontSize: 12 }}>
                - {currentSession.title || t.insightvex.untitled}
              </Text>
            )}
          </Space>

          <Space>
            <Text type="secondary" style={{ fontSize: 12 }}>
              {t.insightvex.intentLabel}
            </Text>
            <Select
              value={forceIntent}
              onChange={setForceIntent}
              size="small"
              style={{ width: 130 }}
              options={[
                { value: 'auto', label: t.insightvex.autoDetect },
                { value: 'document', label: t.insightvex.intentDocument },
                { value: 'database', label: t.insightvex.intentDatabase },
                { value: 'hybrid', label: t.insightvex.intentHybrid },
              ]}
            />
          </Space>
        </div>

        {/* Messages Area */}
        <div
          style={{
            flex: 1,
            overflow: 'auto',
            padding: '20px',
          }}
        >
          {messages.length === 0 ? (
            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                height: '100%',
                opacity: 0.8,
              }}
            >
              <RobotOutlined style={{ fontSize: 48, marginBottom: 16, color: '#722ed1' }} />
              <Title level={4} style={{ margin: 0 }}>
                {t.insightvex.welcomeTitle}
              </Title>
              <Paragraph type="secondary" style={{ textAlign: 'center', maxWidth: 500, marginTop: 8 }}>
                {t.insightvex.welcomeDesc}
              </Paragraph>
              <Space style={{ marginTop: 16 }}>
                <Tag icon={<FileTextOutlined />} color="blue">{t.insightvex.documentSearch}</Tag>
                <Tag icon={<DatabaseOutlined />} color="green">{t.insightvex.databaseQuery}</Tag>
                <Tag icon={<MergeCellsOutlined />} color="purple">{t.insightvex.hybridAnalysis}</Tag>
              </Space>
              <div style={{ marginTop: 24, textAlign: 'left', maxWidth: 420 }}>
                <Text strong style={{ fontSize: 13 }}>{t.insightvex.welcomeCapabilities}</Text>
                <ul style={{ marginTop: 8, paddingLeft: 20, fontSize: 13 }}>
                  <li>{t.insightvex.welcomeExDoc}</li>
                  <li>{t.insightvex.welcomeExTrend}</li>
                  <li>{t.insightvex.welcomeExDetail}</li>
                </ul>
                <Text type="secondary" style={{ fontSize: 12 }}>{t.insightvex.welcomeTip}</Text>
              </div>
            </div>
          ) : (
            <>
              {messages.map(msg => (
                <InsightVexMessage key={msg.id} msg={msg} isDark={isDark} t={t} />
              ))}
              {sending && (
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 16 }}>
                  <div
                    style={{
                      width: 28,
                      height: 28,
                      borderRadius: '50%',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      backgroundColor: '#722ed1',
                      color: '#fff',
                      fontSize: 14,
                    }}
                  >
                    <RobotOutlined />
                  </div>
                  <Spin size="small" />
                  <Text type="secondary" style={{ fontSize: 13 }}>
                    {t.insightvex.analyzingQuery}
                  </Text>
                </div>
              )}
              <div ref={messagesEndRef} />
            </>
          )}
        </div>

        {/* Input Area */}
        <div
          style={{
            padding: '16px 20px',
            borderTop: `1px solid ${isDark ? '#303030' : '#f0f0f0'}`,
            background: isDark ? '#141414' : '#fafafa',
          }}
        >
          <div style={{ display: 'flex', gap: 12, alignItems: 'flex-end' }}>
            <TextArea
              value={inputValue}
              onChange={e => setInputValue(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder={t.insightvex.inputPlaceholder}
              autoSize={{ minRows: 1, maxRows: 4 }}
              style={{
                flex: 1,
                borderRadius: 12,
                fontSize: 14,
                padding: '10px 14px',
              }}
              disabled={sending}
            />
            <Button
              type="primary"
              icon={<SendOutlined />}
              onClick={handleSend}
              loading={sending}
              disabled={!inputValue.trim()}
              style={{
                borderRadius: 12,
                height: 42,
                width: 42,
                minWidth: 42,
                padding: 0,
              }}
            />
          </div>
          <Text
            type="secondary"
            style={{ fontSize: 11, display: 'block', marginTop: 6 }}
          >
            {t.insightvex.inputHint}
          </Text>
        </div>
      </Content>
    </Layout>
  );
}
