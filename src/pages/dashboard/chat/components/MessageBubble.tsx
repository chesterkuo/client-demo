/**
 * MessageBubble Component
 * Enhanced message display with Markdown, syntax highlighting, charts, and actions
 */

import { useState, useMemo } from 'react';
import { Avatar, Typography, Tag, Tooltip, Button, message as antMessage, Space, Pagination } from 'antd';
import {
  UserOutlined,
  RobotOutlined,
  CopyOutlined,
  CheckOutlined,
  ReloadOutlined,
  LikeOutlined,
  DislikeOutlined,
  SafetyOutlined,
  ThunderboltOutlined,
  BarChartOutlined,
  TableOutlined,
  CodeOutlined,
  DownOutlined,
  RightOutlined,
} from '@ant-design/icons';
import ReactMarkdown from 'react-markdown';
import { Prism as SyntaxHighlighter } from 'react-syntax-highlighter';
import { oneDark, oneLight } from 'react-syntax-highlighter/dist/esm/styles/prism';
import { useApp } from '@/contexts/AppContext';
import type { ChatMessage, PrivacyMode, KnowledgeResponse } from '@/lib/api';
import dayjs from 'dayjs';
import { DynamicChart, type ChartData, type ChartType } from './DynamicChart';

const { Text } = Typography;

interface ActionProposalSummary {
  id: string;
  actionType: 'sql_write' | 'knowledge_update';
  title: string;
  description: string;
  reasoning: string;
  severity: 'low' | 'medium' | 'high' | 'critical';
  status: string;
}

interface MessageBubbleProps {
  message: ChatMessage;
  showTimestamp?: boolean;
  showPrivacyBadge?: boolean;
  onRegenerate?: () => void;
  onFeedback?: (type: 'like' | 'dislike') => void;
  showActions?: boolean;
  isStreaming?: boolean;
  // Chart preferences from user settings
  preferredChartType?: ChartType;
  showDataLabels?: boolean;
  showLegend?: boolean;
  colorTheme?: string;
  // Actionable AI
  actions?: ActionProposalSummary[];
  onActionDryRun?: (actionId: string) => void;
  onActionExecute?: (actionId: string) => void;
  onActionCancel?: (actionId: string) => void;
}

// Privacy mode config
const getPrivacyConfig = (t: any) => ({
  zero_data: { color: 'green', label: t?.aiDashboard?.privacyZeroData || 'Zero Data', icon: <SafetyOutlined /> },
  summary_only: { color: 'blue', label: t?.aiDashboard?.privacySummaryOnly || 'Summary Only', icon: <SafetyOutlined /> },
  full_ai: { color: 'orange', label: t?.aiDashboard?.privacyFullAi || 'Full AI', icon: <ThunderboltOutlined /> },
});

export function MessageBubble({
  message,
  showTimestamp = true,
  showPrivacyBadge = true,
  onRegenerate,
  onFeedback,
  showActions = true,
  isStreaming = false,
  preferredChartType,
  showDataLabels = false,
  showLegend = true,
  colorTheme = 'default',
  actions,
  onActionDryRun,
  onActionExecute,
  onActionCancel,
}: MessageBubbleProps) {
  const { isDark, t } = useApp();
  const [copied, setCopied] = useState(false);
  const [isHovered, setIsHovered] = useState(false);
  const [showChart, setShowChart] = useState(true); // Toggle between chart and table view
  const [tablePage, setTablePage] = useState(1);
  const [tablePageSize, setTablePageSize] = useState(20);

  const [sqlExpanded, setSqlExpanded] = useState(false);

  const isUser = message.role === 'user';
  const privacyMode = message.metadata?.privacyMode as PrivacyMode | undefined;
  const privacyConfig = getPrivacyConfig(t);
  const chartData = message.metadata?.chartData as ChartData | undefined;
  const sqlQuery = message.metadata?.sqlQuery as string | undefined;

  // Check if we have data (for chart or table display)
  const hasChartData = useMemo(() => {
    return chartData?.data && chartData.data.length > 0;
  }, [chartData]);

  // Check if we can render a chart (not table type)
  const canShowChart = useMemo(() => {
    return chartData?.type && chartData.type !== 'table';
  }, [chartData]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(message.content);
      setCopied(true);
      antMessage.success(t?.messages?.copiedToClipboard || 'Copied to clipboard');
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      antMessage.error(t?.messages?.copyFailed || 'Failed to copy');
    }
  };

  // Custom code block renderer with syntax highlighting
  const CodeBlock = ({ className, children, ...props }: any) => {
    const [codeCopied, setCodeCopied] = useState(false);
    const match = /language-(\w+)/.exec(className || '');
    const language = match ? match[1] : '';
    const code = String(children).replace(/\n$/, '');

    const handleCodeCopy = () => {
      navigator.clipboard.writeText(code);
      setCodeCopied(true);
      setTimeout(() => setCodeCopied(false), 2000);
    };

    if (match || code.includes('\n')) {
      return (
        <div style={{ position: 'relative', marginBlock: 12 }}>
          <div style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            padding: '6px 12px',
            backgroundColor: isDark ? '#2d2d2d' : '#e8e8e8',
            borderRadius: '8px 8px 0 0',
            fontSize: 12,
          }}>
            <Text type="secondary" style={{ textTransform: 'uppercase', fontSize: 11, fontWeight: 500 }}>
              {language || 'code'}
            </Text>
            <Button
              type="text"
              size="small"
              icon={codeCopied ? <CheckOutlined style={{ color: '#52c41a' }} /> : <CopyOutlined />}
              onClick={handleCodeCopy}
              style={{ fontSize: 11, height: 22, padding: '0 8px' }}
            >
              {codeCopied ? 'Copied!' : 'Copy'}
            </Button>
          </div>
          <SyntaxHighlighter
            style={isDark ? oneDark : oneLight}
            language={language || 'sql'}
            PreTag="div"
            customStyle={{
              margin: 0,
              borderRadius: '0 0 8px 8px',
              fontSize: 13,
              padding: 12,
            }}
          >
            {code}
          </SyntaxHighlighter>
        </div>
      );
    }

    // Inline code
    return (
      <code
        style={{
          backgroundColor: isDark ? '#3d3d3d' : '#f0f0f0',
          padding: '2px 6px',
          borderRadius: 4,
          fontSize: 13,
          fontFamily: 'var(--font-mono)',
        }}
        {...props}
      >
        {children}
      </code>
    );
  };

  return (
    <div
      style={{
        display: 'flex',
        justifyContent: isUser ? 'flex-end' : 'flex-start',
        marginBottom: 20,
        animation: 'fadeInUp 0.3s ease-out',
      }}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
    >
      <div
        style={{
          display: 'flex',
          flexDirection: isUser ? 'row-reverse' : 'row',
          alignItems: 'flex-start',
          maxWidth: '85%',
          gap: 12,
        }}
      >
        {/* Avatar */}
        <Avatar
          icon={isUser ? <UserOutlined /> : <RobotOutlined />}
          style={{
            backgroundColor: isUser ? '#1890ff' : '#52c41a',
            flexShrink: 0,
            boxShadow: '0 2px 8px rgba(0,0,0,0.15)',
          }}
          size={36}
        />

        {/* Message Content */}
        <div style={{ flex: 1, minWidth: 0 }}>
          {/* Bubble */}
          <div
            style={{
              padding: isUser ? '12px 16px' : '14px 18px',
              borderRadius: isUser ? '18px 18px 4px 18px' : '18px 18px 18px 4px',
              backgroundColor: isUser
                ? 'linear-gradient(135deg, #1890ff 0%, #096dd9 100%)'
                : isDark
                ? '#262626'
                : '#ffffff',
              background: isUser
                ? 'linear-gradient(135deg, #1890ff 0%, #096dd9 100%)'
                : undefined,
              color: isUser ? '#fff' : isDark ? '#e8e8e8' : '#1f1f1f',
              boxShadow: isDark
                ? '0 2px 12px rgba(0,0,0,0.3)'
                : '0 2px 12px rgba(0,0,0,0.06)',
              border: isUser ? 'none' : `1px solid ${isDark ? '#303030' : '#f0f0f0'}`,
              transition: 'box-shadow 0.2s ease',
            }}
          >
            {isUser ? (
              <div style={{ whiteSpace: 'pre-wrap', lineHeight: 1.6 }}>{message.content}</div>
            ) : (
              <div className="markdown-content" style={{ lineHeight: 1.7 }}>
                {isStreaming && (
                  <style>{`
                    @keyframes streamingCursor {
                      0%, 100% { opacity: 1; }
                      50% { opacity: 0; }
                    }
                    .streaming-cursor {
                      display: inline-block;
                      width: 8px;
                      height: 18px;
                      background: #1890ff;
                      margin-left: 2px;
                      animation: streamingCursor 1s ease-in-out infinite;
                      vertical-align: text-bottom;
                      border-radius: 2px;
                    }
                  `}</style>
                )}
                <ReactMarkdown
                  components={{
                    code: CodeBlock,
                    p: ({ children }) => <p style={{ margin: '0 0 12px 0', lineHeight: 1.7 }}>{children}</p>,
                    ul: ({ children }) => <ul style={{ margin: '8px 0 12px', paddingLeft: 20 }}>{children}</ul>,
                    ol: ({ children }) => <ol style={{ margin: '8px 0 12px', paddingLeft: 20 }}>{children}</ol>,
                    li: ({ children }) => <li style={{ marginBottom: 6, lineHeight: 1.6 }}>{children}</li>,
                    h1: ({ children }) => <h1 style={{ fontSize: 20, margin: '16px 0 10px', fontWeight: 600 }}>{children}</h1>,
                    h2: ({ children }) => <h2 style={{ fontSize: 18, margin: '14px 0 8px', fontWeight: 600 }}>{children}</h2>,
                    h3: ({ children }) => <h3 style={{ fontSize: 16, margin: '12px 0 6px', fontWeight: 600 }}>{children}</h3>,
                    strong: ({ children }) => <strong style={{ fontWeight: 600, color: isDark ? '#fff' : '#000' }}>{children}</strong>,
                    blockquote: ({ children }) => (
                      <blockquote style={{
                        borderLeft: `3px solid ${isDark ? '#4a4a4a' : '#d9d9d9'}`,
                        margin: '12px 0',
                        paddingLeft: 16,
                        color: isDark ? '#999' : '#666',
                        fontStyle: 'italic',
                      }}>
                        {children}
                      </blockquote>
                    ),
                    hr: () => <hr style={{ border: 'none', borderTop: `1px solid ${isDark ? '#303030' : '#e8e8e8'}`, margin: '16px 0' }} />,
                    a: ({ href, children }) => (
                      <a
                        href={href}
                        target="_blank"
                        rel="noopener noreferrer"
                        style={{ color: '#1890ff', textDecoration: 'none' }}
                      >
                        {children}
                      </a>
                    ),
                    table: ({ children }) => (
                      <div style={{ overflowX: 'auto', margin: '12px 0', borderRadius: 8, maxHeight: 400 }}>
                        <table style={{
                          width: '100%',
                          borderCollapse: 'collapse',
                          fontSize: 13,
                          border: `1px solid ${isDark ? '#404040' : '#e8e8e8'}`,
                        }}>
                          {children}
                        </table>
                      </div>
                    ),
                    th: ({ children }) => (
                      <th style={{
                        padding: '10px 14px',
                        backgroundColor: isDark ? '#1f1f1f' : '#fafafa',
                        borderBottom: `2px solid ${isDark ? '#404040' : '#e8e8e8'}`,
                        textAlign: 'left',
                        fontWeight: 600,
                        position: 'sticky',
                        top: 0,
                        zIndex: 1,
                      }}>
                        {children}
                      </th>
                    ),
                    td: ({ children }) => {
                      // Format dates and numbers in table cells
                      let formattedContent = children;
                      if (typeof children === 'string') {
                        // Check for date strings and format them
                        if (/^\d{4}-\d{2}-\d{2}|^[A-Z][a-z]{2}\s[A-Z][a-z]{2}\s\d{2}\s\d{4}/.test(children)) {
                          try {
                            const date = new Date(children);
                            if (!isNaN(date.getTime())) {
                              formattedContent = date.toLocaleDateString();
                            }
                          } catch {
                            // Keep original value
                          }
                        }
                        // Format numbers with proper decimal places
                        else if (/^-?\d+\.?\d*$/.test(children)) {
                          const num = parseFloat(children);
                          if (!isNaN(num)) {
                            formattedContent = Number.isInteger(num) ? num.toLocaleString() : num.toFixed(2);
                          }
                        }
                      }
                      return (
                        <td style={{
                          padding: '10px 14px',
                          borderBottom: `1px solid ${isDark ? '#303030' : '#f0f0f0'}`,
                          whiteSpace: 'nowrap',
                        }}>
                          {formattedContent}
                        </td>
                      );
                    },
                  }}
                >
                  {message.content}
                </ReactMarkdown>

                {/* Chart Toggle and Rendering */}
                {hasChartData && !isStreaming && (
                  <div style={{ marginTop: 12 }}>
                    {/* Only show toggle buttons if chart type is not 'table' */}
                    {canShowChart && (
                      <div style={{
                        display: 'flex',
                        justifyContent: 'flex-end',
                        marginBottom: 8,
                        gap: 4,
                      }}>
                        <Tooltip title="Show Chart">
                          <Button
                            type={showChart ? 'primary' : 'text'}
                            size="small"
                            icon={<BarChartOutlined />}
                            onClick={() => setShowChart(true)}
                            style={{ padding: '2px 8px', height: 26 }}
                          />
                        </Tooltip>
                        <Tooltip title="Show Table">
                          <Button
                            type={!showChart ? 'primary' : 'text'}
                            size="small"
                            icon={<TableOutlined />}
                            onClick={() => {
                              setShowChart(false);
                              setTablePage(1); // Reset to first page when switching to table
                            }}
                            style={{ padding: '2px 8px', height: 26 }}
                          />
                        </Tooltip>
                      </div>
                    )}

                    {/* Show chart only if canShowChart and showChart is true */}
                    {showChart && canShowChart ? (
                      <DynamicChart
                        chartData={chartData!}
                        height={320}
                        preferredType={preferredChartType}
                        showDataLabels={showDataLabels}
                        showLegend={showLegend}
                        colorTheme={colorTheme}
                      />
                    ) : (
                      <div>
                        <div style={{
                          overflowX: 'auto',
                          maxHeight: 400,
                          borderRadius: 8,
                          border: `1px solid ${isDark ? '#404040' : '#e8e8e8'}`,
                        }}>
                          <table style={{
                            width: '100%',
                            borderCollapse: 'collapse',
                            fontSize: 13,
                          }}>
                            <thead>
                              <tr>
                                {chartData!.columns?.map((col, i) => (
                                  <th key={i} style={{
                                    padding: '10px 14px',
                                    backgroundColor: isDark ? '#1f1f1f' : '#fafafa',
                                    borderBottom: `2px solid ${isDark ? '#404040' : '#e8e8e8'}`,
                                    textAlign: 'left',
                                    fontWeight: 600,
                                    position: 'sticky',
                                    top: 0,
                                    zIndex: 1,
                                  }}>
                                    {col}
                                  </th>
                                ))}
                              </tr>
                            </thead>
                            <tbody>
                              {chartData!.data?.slice((tablePage - 1) * tablePageSize, tablePage * tablePageSize).map((row, i) => (
                                <tr key={i}>
                                  {chartData!.columns?.map((col, j) => {
                                    let value = row[col];
                                    // Format values
                                    if (value instanceof Date || (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}|^[A-Z][a-z]{2}\s[A-Z][a-z]{2}/.test(value))) {
                                      try {
                                        const date = new Date(value);
                                        if (!isNaN(date.getTime())) {
                                          value = date.toLocaleDateString();
                                        }
                                      } catch {
                                        // Keep original
                                      }
                                    } else if (typeof value === 'number') {
                                      value = Number.isInteger(value) ? value.toLocaleString() : value.toFixed(2);
                                    }
                                    return (
                                      <td key={j} style={{
                                        padding: '10px 14px',
                                        borderBottom: `1px solid ${isDark ? '#303030' : '#f0f0f0'}`,
                                        whiteSpace: 'nowrap',
                                      }}>
                                        {value ?? '-'}
                                      </td>
                                    );
                                  })}
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                        {chartData!.data && chartData!.data.length > tablePageSize && (
                          <div style={{
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            padding: '12px 14px',
                            backgroundColor: isDark ? '#1f1f1f' : '#fafafa',
                            borderRadius: '0 0 8px 8px',
                            borderTop: `1px solid ${isDark ? '#404040' : '#e8e8e8'}`,
                          }}>
                            <span style={{ fontSize: 12, color: isDark ? '#999' : '#666' }}>
                              Total: {chartData!.data.length} rows
                            </span>
                            <Pagination
                              current={tablePage}
                              pageSize={tablePageSize}
                              total={chartData!.data.length}
                              onChange={(page, size) => {
                                setTablePage(page);
                                if (size !== tablePageSize) {
                                  setTablePageSize(size);
                                  setTablePage(1);
                                }
                              }}
                              showSizeChanger
                              pageSizeOptions={['10', '20', '50', '100']}
                              size="small"
                              showQuickJumper={chartData!.data.length > 100}
                            />
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}

                {isStreaming && <span className="streaming-cursor" />}
              </div>
            )}
          </div>

          {/* SQL Query (collapsible) */}
          {!isUser && sqlQuery && (
            <div
              style={{
                marginTop: 8,
                borderRadius: 8,
                backgroundColor: isDark ? '#1a1a2e' : '#f6f8fa',
                border: `1px solid ${isDark ? '#2a2a4a' : '#e1e4e8'}`,
                overflow: 'hidden',
              }}
            >
              <div
                onClick={() => setSqlExpanded(!sqlExpanded)}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 6,
                  padding: '8px 12px',
                  cursor: 'pointer',
                  fontSize: 12,
                  fontWeight: 500,
                  color: isDark ? '#8b8bcd' : '#586069',
                  userSelect: 'none',
                }}
              >
                {sqlExpanded ? <DownOutlined style={{ fontSize: 10 }} /> : <RightOutlined style={{ fontSize: 10 }} />}
                <CodeOutlined style={{ fontSize: 13 }} />
                <span>SQL Query</span>
              </div>
              {sqlExpanded && (
                <div style={{ padding: '0 4px 4px' }}>
                  <SyntaxHighlighter
                    style={isDark ? oneDark : oneLight}
                    language="sql"
                    PreTag="div"
                    customStyle={{
                      margin: 0,
                      borderRadius: '0 0 6px 6px',
                      fontSize: 12,
                      lineHeight: 1.5,
                    }}
                  >
                    {sqlQuery}
                  </SyntaxHighlighter>
                </div>
              )}
            </div>
          )}

          {/* Knowledge Base Citations */}
          {!isUser && message.metadata?.knowledge?.retrieved && message.metadata.knowledge.documents.length > 0 && (
            <div
              style={{
                marginTop: 8,
                padding: '10px 14px',
                borderRadius: 8,
                backgroundColor: isDark ? '#1d1d1d' : '#f9f9f9',
                border: `1px solid ${isDark ? '#303030' : '#e8e8e8'}`,
              }}
            >
              <div style={{ fontSize: 11, fontWeight: 600, color: isDark ? '#888' : '#666', marginBottom: 6 }}>
                {t?.aiDashboard?.kbReferences || 'Knowledge Base References'}
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                {message.metadata.knowledge.documents.slice(0, 3).map((doc, idx) => (
                  <div
                    key={doc.docId}
                    style={{
                      display: 'flex',
                      alignItems: 'flex-start',
                      gap: 8,
                      padding: '6px 8px',
                      borderRadius: 4,
                      backgroundColor: isDark ? '#262626' : '#fff',
                      border: `1px solid ${isDark ? '#404040' : '#f0f0f0'}`,
                    }}
                  >
                    <Tag
                      color={doc.docType === 'SOP' ? 'blue' : doc.docType === 'INCIDENT_REPORT' ? 'orange' : doc.docType === 'POLICY' ? 'green' : 'default'}
                      style={{ fontSize: 9, margin: 0, flexShrink: 0 }}
                    >
                      {doc.docType}
                    </Tag>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontSize: 12, fontWeight: 500, color: isDark ? '#e0e0e0' : '#333' }}>
                        {doc.title}
                      </div>
                      {doc.excerpt && (
                        <div style={{ fontSize: 11, color: isDark ? '#888' : '#666', marginTop: 2, lineHeight: 1.4 }}>
                          {doc.excerpt.substring(0, 100)}{doc.excerpt.length > 100 ? '...' : ''}
                        </div>
                      )}
                    </div>
                    <Tag style={{ fontSize: 9, margin: 0 }}>
                      {Math.round(doc.relevanceScore * 100)}%
                    </Tag>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Actionable AI - Action Cards */}
          {!isUser && actions && actions.length > 0 && (
            <div style={{ marginTop: 8, display: 'flex', flexDirection: 'column', gap: 8 }}>
              {actions.map((action) => (
                <ActionCard
                  key={action.id}
                  action={action}
                  isDark={isDark}
                  t={t}
                  onDryRun={onActionDryRun}
                  onExecute={onActionExecute}
                  onCancel={onActionCancel}
                />
              ))}
            </div>
          )}

          {/* Meta info & Actions */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 8,
              marginTop: 6,
              justifyContent: isUser ? 'flex-end' : 'flex-start',
              minHeight: 26,
            }}
          >
            {/* Timestamp */}
            {showTimestamp && (
              <Text type="secondary" style={{ fontSize: 11 }}>
                {dayjs(message.timestamp).format('HH:mm')}
              </Text>
            )}

            {/* Privacy tag */}
            {showPrivacyBadge && privacyMode && privacyConfig[privacyMode] && (
              <Tag
                color={privacyConfig[privacyMode].color}
                style={{ fontSize: 10, margin: 0, padding: '0 6px', lineHeight: '18px' }}
              >
                {privacyConfig[privacyMode].icon}
                <span style={{ marginLeft: 4 }}>{privacyConfig[privacyMode].label}</span>
              </Tag>
            )}

            {/* Action buttons - show on hover for AI messages */}
            {showActions && !isUser && (
              <Space
                size={2}
                style={{
                  marginLeft: 4,
                  opacity: isHovered ? 1 : 0,
                  transition: 'opacity 0.2s ease',
                }}
              >
                <Tooltip title={t?.common?.copy || 'Copy'}>
                  <Button
                    type="text"
                    size="small"
                    icon={copied ? <CheckOutlined style={{ color: '#52c41a' }} /> : <CopyOutlined />}
                    onClick={handleCopy}
                    style={{ padding: '2px 6px', height: 24, width: 24 }}
                  />
                </Tooltip>
                {onRegenerate && (
                  <Tooltip title={t?.aiDashboard?.regenerate || 'Regenerate'}>
                    <Button
                      type="text"
                      size="small"
                      icon={<ReloadOutlined />}
                      onClick={onRegenerate}
                      style={{ padding: '2px 6px', height: 24, width: 24 }}
                    />
                  </Tooltip>
                )}
                {onFeedback && (
                  <>
                    <Tooltip title={t?.aiDashboard?.helpful || 'Helpful'}>
                      <Button
                        type="text"
                        size="small"
                        icon={<LikeOutlined />}
                        onClick={() => onFeedback('like')}
                        style={{ padding: '2px 6px', height: 24, width: 24 }}
                      />
                    </Tooltip>
                    <Tooltip title={t?.aiDashboard?.notHelpful || 'Not helpful'}>
                      <Button
                        type="text"
                        size="small"
                        icon={<DislikeOutlined />}
                        onClick={() => onFeedback('dislike')}
                        style={{ padding: '2px 6px', height: 24, width: 24 }}
                      />
                    </Tooltip>
                  </>
                )}
              </Space>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

// Inline ActionCard sub-component for action proposals
const severityColors: Record<string, string> = {
  low: 'green',
  medium: 'blue',
  high: 'orange',
  critical: 'red',
};

const actionTypeIcons: Record<string, React.ReactNode> = {
  sql_write: <CodeOutlined />,
  knowledge_update: <BarChartOutlined />,
};

function ActionCard({
  action,
  isDark,
  t,
  onDryRun,
  onExecute,
  onCancel,
}: {
  action: ActionProposalSummary;
  isDark: boolean;
  t: any;
  onDryRun?: (id: string) => void;
  onExecute?: (id: string) => void;
  onCancel?: (id: string) => void;
}) {
  const isProposed = action.status === 'proposed';
  const isDryRunComplete = action.status === 'dry_run_complete' || action.status === 'approved';
  const isExecuted = action.status === 'executed';
  const isCancelled = action.status === 'cancelled' || action.status === 'expired';

  return (
    <div
      style={{
        padding: '12px 14px',
        borderRadius: 8,
        backgroundColor: isDark ? '#1a1a2e' : '#f0f5ff',
        border: `1px solid ${isDark ? '#2a2a4e' : '#d6e4ff'}`,
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
        {actionTypeIcons[action.actionType] || <ThunderboltOutlined />}
        <span style={{ fontWeight: 600, fontSize: 13, flex: 1 }}>{action.title}</span>
        <Tag color={severityColors[action.severity] || 'default'} style={{ fontSize: 10, margin: 0 }}>
          {action.severity.toUpperCase()}
        </Tag>
        {isExecuted && <Tag color="green" style={{ fontSize: 10, margin: 0 }}>EXECUTED</Tag>}
        {isCancelled && <Tag style={{ fontSize: 10, margin: 0 }}>CANCELLED</Tag>}
      </div>
      <div style={{ fontSize: 12, color: isDark ? '#aaa' : '#666', marginBottom: 8 }}>
        {action.reasoning}
      </div>
      {!isExecuted && !isCancelled && (
        <Space size={8}>
          {isProposed && onDryRun && (
            <Button size="small" type="primary" ghost onClick={() => onDryRun(action.id)}>
              {t?.actionable?.dryRun || 'Dry Run'}
            </Button>
          )}
          {isDryRunComplete && onExecute && (
            <Button size="small" type="primary" onClick={() => onExecute(action.id)}>
              {t?.actionable?.execute || 'Execute'}
            </Button>
          )}
          {onCancel && (
            <Button size="small" onClick={() => onCancel(action.id)}>
              {t?.common?.cancel || 'Cancel'}
            </Button>
          )}
        </Space>
      )}
    </div>
  );
}

export default MessageBubble;
