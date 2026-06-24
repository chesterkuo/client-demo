import { useState, useEffect, useRef, useCallback } from 'react';
import {
  Input,
  Button,
  Card,
  Collapse,
  Spin,
  Space,
  Typography,
  Tag,
  Modal,
  Tooltip,
  App,
} from 'antd';
import {
  PlusOutlined,
  DeleteOutlined,
  SendOutlined,
  RobotOutlined,
  UserOutlined,
  ToolOutlined,
  DatabaseOutlined,
  FileSearchOutlined,
  ThunderboltOutlined,
  BulbOutlined,
  LoadingOutlined,
  MessageOutlined,
  ClockCircleOutlined,
  CheckCircleOutlined,
  CloseCircleOutlined,
  CodeOutlined,
  BarChartOutlined,
} from '@ant-design/icons';
import { useApp } from '@/contexts/AppContext';
import {
  agentChatApi,
  agentConfigApi,
  backgroundTaskApi,
  actionApi,
  type ActionProposalResponse,
  type DryRunResultResponse,
} from '../../../lib/api';
import TaskProgress from './task-progress';
import { PlanReviewCard } from '../../../components/agent-chat/PlanReviewCard';
import { ActionConfirmModal } from '../chat/components/ActionConfirmModal';
import type { ActionProposalSummary } from '../chat/hooks/useChatStream';
import { type ChartData } from '../chat/components/DynamicChart';
import * as echarts from 'echarts';

const { TextArea } = Input;
const { Text, Title, Paragraph } = Typography;

// ---- Types ----
interface AgentSession {
  id: string;
  title: string;
  createdAt: string;
  updatedAt: string;
}

interface ToolCallCard {
  id: string;
  toolName: string;
  args?: any;
  result?: any;
  chartData?: ChartData;
  status: 'running' | 'done' | 'error';
  needsConfirmation?: boolean;
}

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  toolCalls?: ToolCallCard[];
  chartData?: ChartData;
  createdAt: string;
}

// ---- Inline Chart Component (avoids DynamicChart cache issues) ----
function AgentChart({ chartData, isDark }: { chartData: ChartData; isDark: boolean }) {
  const chartRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!chartRef.current || !chartData.data || chartData.data.length === 0) return;

    const chart = echarts.init(chartRef.current, isDark ? 'dark' : undefined);
    const data = chartData.data;
    const xField = chartData.xAxis || Object.keys(data[0])[0];
    const yField = chartData.yAxis || Object.keys(data[0]).find(k => k !== xField) || Object.keys(data[0])[1];

    const xAxisData = data.map(d => {
      const val = String(d[xField] || '');
      // Compact date format: "2026-02-01" → "02/01"
      return /^\d{4}-\d{2}-\d{2}$/.test(val) ? val.slice(5) : val;
    });
    const seriesData = data.map(d => {
      const v = d[yField];
      return typeof v === 'number' ? v : parseFloat(String(v)) || 0;
    });

    const textColor = isDark ? 'rgba(255,255,255,0.7)' : 'rgba(0,0,0,0.65)';
    const gridLineColor = isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.06)';
    const chartType = chartData.type === 'line' ? 'line' : chartData.type === 'pie' ? 'pie' : 'bar';

    const option: any = {
      backgroundColor: 'transparent',
      title: chartData.title ? {
        text: chartData.title.length > 40 ? chartData.title.slice(0, 40) + '...' : chartData.title,
        textStyle: { color: textColor, fontSize: 13, fontWeight: 500 },
        left: 'center',
        top: 8,
      } : undefined,
      tooltip: { trigger: 'axis' },
      grid: { left: 80, right: 30, top: 45, bottom: xAxisData.length > 15 ? 90 : 60 },
      xAxis: {
        type: 'category',
        data: xAxisData,
        axisLabel: {
          color: textColor,
          rotate: xAxisData.length > 15 ? 55 : xAxisData.length > 8 ? 35 : 0,
          interval: 0,
          fontSize: 11,
        },
        axisLine: { lineStyle: { color: gridLineColor } },
      },
      yAxis: {
        type: 'value',
        axisLabel: {
          color: textColor,
          formatter: (v: number) => v >= 1e9 ? (v / 1e9).toFixed(1) + 'B' : v >= 1e6 ? (v / 1e6).toFixed(0) + 'M' : v >= 1e3 ? (v / 1e3).toFixed(0) + 'K' : String(v),
        },
        splitLine: { lineStyle: { color: gridLineColor, type: 'dashed' } },
      },
      series: [{
        name: yField,
        type: chartType,
        data: seriesData,
        smooth: chartType === 'line',
        areaStyle: chartType === 'line' ? { opacity: 0.15 } : undefined,
        itemStyle: {
          borderRadius: chartType === 'bar' ? [4, 4, 0, 0] : undefined,
          color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
            { offset: 0, color: '#1890ff' },
            { offset: 1, color: '#69c0ff' },
          ]),
        },
      }],
    };

    chart.setOption(option);

    // Delayed resize — container may not have full width on first render.
    // Multiple retries needed: layout settles at different times for SSE stream vs session load.
    const resizeTimers = [100, 300, 600, 1000, 2000].map(ms =>
      setTimeout(() => { try { chart.resize(); } catch {} }, ms)
    );

    const handleResize = () => { try { chart.resize(); } catch {} };
    window.addEventListener('resize', handleResize);

    // ResizeObserver catches container size changes (e.g. sidebar collapse, layout shifts)
    const observer = new ResizeObserver(() => { try { chart.resize(); } catch {} });
    observer.observe(chartRef.current);

    return () => {
      resizeTimers.forEach(clearTimeout);
      window.removeEventListener('resize', handleResize);
      observer.disconnect();
      chart.dispose();
    };
  }, [chartData, isDark]);

  return (
    <div style={{
      marginTop: 8,
      borderRadius: 8,
      overflow: 'hidden',
      border: `1px solid ${isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.06)'}`,
      background: isDark ? '#1f1f1f' : '#fff',
    }}>
      <div ref={chartRef} style={{ width: '100%', height: 420 }} />
    </div>
  );
}

// ---- Actionable AI: inline ActionCard (Wave 2a) ----
// Mirrors the ActionCard sub-component in
// `client/src/pages/dashboard/chat/components/MessageBubble.tsx:741`. We
// inline a copy here instead of pulling MessageBubble in to keep agent-chat's
// renderMessage shape (string ids + custom layout) intact.
const actionSeverityColors: Record<string, string> = {
  low: 'green',
  medium: 'blue',
  high: 'orange',
  critical: 'red',
};

const actionTypeIcons: Record<string, React.ReactNode> = {
  sql_write: <CodeOutlined />,
  knowledge_update: <BarChartOutlined />,
};

function AgentActionCard({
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
        <Tag color={actionSeverityColors[action.severity] || 'default'} style={{ fontSize: 10, margin: 0 }}>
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

// ---- Tool icon helper ----
function toolIcon(toolName: string) {
  if (toolName?.includes('database') || toolName?.includes('sql') || toolName?.includes('query')) {
    return <DatabaseOutlined />;
  }
  if (toolName?.includes('search') || toolName?.includes('document') || toolName?.includes('knowledge')) {
    return <FileSearchOutlined />;
  }
  if (toolName?.includes('memory') || toolName?.includes('fact')) {
    return <BulbOutlined />;
  }
  if (toolName?.includes('workflow') || toolName?.includes('flowise')) {
    return <ThunderboltOutlined />;
  }
  return <ToolOutlined />;
}

// ---- Main component ----
export default function AgentChatPage() {
  const { t, isDark, locale } = useApp();
  const { message: messageApi, modal } = App.useApp();

  const [sessions, setSessions] = useState<AgentSession[]>([]);
  const [activeSessionId, setActiveSessionId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [input, setInput] = useState('');
  const [isStreaming, setIsStreaming] = useState(false);
  const [isThinking, setIsThinking] = useState(false);
  const [sessionsLoading, setSessionsLoading] = useState(false);
  const [messagesLoading, setMessagesLoading] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [agentConfigs, setAgentConfigs] = useState<any[]>([]);
  const [showAgentSelector, setShowAgentSelector] = useState(false);

  // Wave 3A Workstream D: ask_agent_async background tasks.
  // Tracks { taskId → { status, agent, messageId, expanded, result } }. The
  // ask_agent_async tool metadata only includes { taskId, status='queued' }; we
  // poll /api/v1/agent/tasks/:id/status every 5s until the task transitions
  // out of queued/running, at which point we swap the badge to
  // completed/failed/cancelled and fetch the result payload on user expand.
  const [backgroundTasks, setBackgroundTasks] = useState<
    Record<string, {
      id: string;
      agent?: string;
      status: string;
      messageId: string;
      expanded: boolean;
      result?: any;
      errorSummary?: string | null;
    }>
  >({});

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const abortControllerRef = useRef<AbortController | null>(null);
  const textAreaRef = useRef<any>(null);
  // Wave 3D: track the most recent user question so handleAcceptPlan can
  // thread it to the server as `originalMessage` when the plan is accepted.
  const lastUserQuestionRef = useRef<string>('');

  // Wave 3D: PlanReviewCard integration. When the server emits a `plan-ready`
  // SSE event we park the plan here; the chat-message renderer then drops a
  // <PlanReviewCard> underneath the owning assistant message. Cleared when
  // the user accepts, cancels, or starts a new message.
  const [pendingPlan, setPendingPlan] = useState<{
    plan: string;
    originalMessage: string;
    messageId: string;
  } | null>(null);

  // Wave 2a: Actionable AI parity with InsightVex chat. The server emits
  // `actionable:detected` SSE events after each turn; we park the per-message
  // action summaries here (keyed by the assistant message id, which is the
  // string id minted client-side in `sendMessage`/`acceptPlan`). The
  // ActionConfirmModal is driven by `selectedAction` + `dryRunResult` —
  // populated on demand via `actionApi.getById` / `actionApi.dryRun`.
  const [messageActions, setMessageActions] = useState<Record<string, ActionProposalSummary[]>>({});
  const [actionModalOpen, setActionModalOpen] = useState(false);
  const [selectedAction, setSelectedAction] = useState<ActionProposalResponse | null>(null);
  const [dryRunResult, setDryRunResult] = useState<DryRunResultResponse | null>(null);
  const [actionLoading, setActionLoading] = useState(false);

  const ac = t?.agentChat;

  const scrollToBottom = useCallback(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, []);

  // Load sessions on mount
  useEffect(() => {
    loadSessions();
    loadSuggestions();
    loadAgentConfigs();
  }, []);

  const loadAgentConfigs = async () => {
    try {
      const res = await agentConfigApi.getAvailable();
      setAgentConfigs(res.data?.data || res.data || []);
    } catch { /* ignore */ }
  };

  // Scroll when messages change
  useEffect(() => {
    scrollToBottom();
  }, [messages, isThinking]);

  // Wave 3A Workstream D: poll pending background tasks every 5s. Stops once
  // every known task has settled. Individual /status calls are independent so
  // one slow one doesn't block the others.
  useEffect(() => {
    const pendingIds = Object.values(backgroundTasks)
      .filter((t) => t.status === 'queued' || t.status === 'running')
      .map((t) => t.id);
    if (pendingIds.length === 0) return;

    const timer = setInterval(async () => {
      for (const id of pendingIds) {
        try {
          const res = await backgroundTaskApi.getStatus(id);
          const shaped = res.data?.data ?? res.data;
          if (!shaped) continue;
          setBackgroundTasks((prev) => {
            const prior = prev[id];
            if (!prior) return prev;
            return {
              ...prev,
              [id]: {
                ...prior,
                status: shaped.status ?? prior.status,
                agent: shaped.agent ?? prior.agent,
                errorSummary: shaped.errorSummary ?? prior.errorSummary ?? null,
              },
            };
          });
        } catch {
          // Ignore transient polling errors — retry next tick.
        }
      }
    }, 5000);
    return () => clearInterval(timer);
  }, [backgroundTasks]);

  const toggleTaskExpanded = async (taskId: string) => {
    const task = backgroundTasks[taskId];
    if (!task) return;
    // Fetch result lazily on first expand when completed.
    if (!task.expanded && task.status === 'completed' && !task.result) {
      try {
        const res = await backgroundTaskApi.getResult(taskId);
        const payload = res.data?.data ?? res.data;
        setBackgroundTasks((prev) => ({
          ...prev,
          [taskId]: { ...prev[taskId], result: payload?.result ?? payload, expanded: true },
        }));
        return;
      } catch (err: any) {
        messageApi.error(ac?.error || 'Failed to load task result');
      }
    }
    setBackgroundTasks((prev) => ({
      ...prev,
      [taskId]: { ...prev[taskId], expanded: !prev[taskId].expanded },
    }));
  };

  const cancelBackgroundTask = async (taskId: string) => {
    try {
      const res = await backgroundTaskApi.cancel(taskId);
      const shaped = res.data?.data ?? res.data;
      setBackgroundTasks((prev) => ({
        ...prev,
        [taskId]: { ...prev[taskId], status: shaped?.status ?? 'cancelled' },
      }));
      messageApi.success(ac?.done || 'Cancelled');
    } catch (err: any) {
      messageApi.error(err?.response?.data?.error?.message || ac?.error || 'Cancel failed');
    }
  };

  const loadSessions = async () => {
    try {
      setSessionsLoading(true);
      const res = await agentChatApi.listSessions();
      const data = res.data?.data || res.data || [];
      setSessions(Array.isArray(data) ? data : data.sessions || []);
    } catch (err) {
      console.error('Failed to load sessions:', err);
    } finally {
      setSessionsLoading(false);
    }
  };

  const loadSuggestions = async () => {
    try {
      const res = await agentChatApi.getSuggestions();
      const data = res.data?.data || res.data || [];
      const items = Array.isArray(data) ? data : [];
      // API returns { text, source, confidence } objects — extract text strings
      setSuggestions(items.map((item: any) => typeof item === 'string' ? item : item.text || '').filter(Boolean));
    } catch {
      // Suggestions are optional — fail silently
    }
  };

  const loadSession = async (sessionId: string) => {
    try {
      setMessagesLoading(true);
      setActiveSessionId(sessionId);
      // Drop the previous session's per-message action summaries; they're
      // keyed by transient `assistant-${ts}` ids and don't survive a reload.
      setMessageActions({});
      const res = await agentChatApi.getSession(sessionId);
      const session = res.data?.data || res.data;
      // Normalize stored messages: merge tool results into assistant toolCalls,
      // handle both old format (name/arguments + separate tool msgs) and new format (toolName/args/result merged)
      const rawMsgs: any[] = session?.messages || [];
      const msgs: ChatMessage[] = [];

      for (let i = 0; i < rawMsgs.length; i++) {
        const m = rawMsgs[i];
        if (m.role === 'system' || m.role === 'tool') continue; // Skip system prompt and raw tool results

        if (m.role === 'assistant' && m.toolCalls && m.toolCalls.length > 0) {
          const toolCards = m.toolCalls.map((tc: any) => {
            // Normalize field names: name→toolName, arguments→args
            const toolName = tc.toolName || tc.name || 'tool';
            const args = tc.args || tc.arguments;
            // If result already merged (new format), use it; otherwise find from subsequent tool msgs
            let result = tc.result;
            let chartData = tc.chartData;
            if (!result) {
              const toolResultMsg = rawMsgs.slice(i + 1).find(
                (r: any) => r.role === 'tool' && (r.toolCallId === tc.id || r.metadata?.toolName === toolName)
              );
              if (toolResultMsg) {
                result = toolResultMsg.content || '';
                chartData = chartData || toolResultMsg.metadata?.chartData;
              }
            }
            return { id: tc.id || String(Math.random()), toolName, args, result: result || '', chartData, status: tc.status || 'done' };
          });
          const msgChartData = m.chartData || toolCards.find((tc: any) => tc.chartData)?.chartData;
          msgs.push({
            id: m.id || String(Math.random()),
            role: 'assistant',
            content: m.content || '',
            toolCalls: toolCards,
            chartData: msgChartData,
            createdAt: m.createdAt || new Date().toISOString(),
          });
        } else if (m.role === 'user' || m.role === 'assistant') {
          msgs.push({
            id: m.id || String(Math.random()),
            role: m.role,
            content: m.content || '',
            chartData: m.chartData || undefined,
            createdAt: m.createdAt || new Date().toISOString(),
          });
        }
      }

      setMessages(msgs);
      // Trigger chart resize after messages render and layout settles
      setTimeout(() => window.dispatchEvent(new Event('resize')), 300);
      setTimeout(() => window.dispatchEvent(new Event('resize')), 800);
      setTimeout(() => window.dispatchEvent(new Event('resize')), 1500);
    } catch (err) {
      messageApi.error(ac?.createError || 'Failed to load session');
      console.error(err);
    } finally {
      setMessagesLoading(false);
    }
  };

  const createNewSession = async (agentConfigId?: string) => {
    try {
      const res = await agentChatApi.createSession(ac?.newChat || 'New Chat', agentConfigId);
      const session = res.data?.data || res.data;
      setSessions((prev) => [session, ...prev]);
      setActiveSessionId(session.id);
      setMessages([]);
      setMessageActions({});
    } catch {
      messageApi.error(ac?.createError || 'Failed to create session');
    }
  };

  const handleNewChat = () => {
    if (agentConfigs.length > 1) {
      setShowAgentSelector(true);
    } else if (agentConfigs.length === 1) {
      createNewSession(agentConfigs[0].id);
    } else {
      createNewSession();
    }
  };

  const deleteSession = async (sessionId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    modal.confirm({
      title: ac?.deleteConfirm || 'Delete this conversation?',
      okType: 'danger',
      okText: t?.common?.delete || 'Delete',
      cancelText: t?.common?.cancel || 'Cancel',
      onOk: async () => {
        try {
          await agentChatApi.deleteSession(sessionId);
          setSessions((prev) => prev.filter((s) => s.id !== sessionId));
          if (activeSessionId === sessionId) {
            setActiveSessionId(null);
            setMessages([]);
            setMessageActions({});
          }
          messageApi.success(ac?.deleteSuccess || 'Conversation deleted');
        } catch {
          messageApi.error(ac?.error || 'Failed to delete session');
        }
      },
    });
  };

  const sendMessage = async () => {
    const question = input.trim();
    if (!question || isStreaming) return;

    // Ensure session exists
    let sessionId = activeSessionId;
    if (!sessionId) {
      // Auto-select agent config if available (ensures scheduling/delegation tools work)
      const autoConfigId = agentConfigs.length === 1
        ? agentConfigs[0].id
        : agentConfigs.find((c: any) => c.type === 'master')?.id || agentConfigs[0]?.id;

      if (agentConfigs.length > 1 && !autoConfigId) {
        setShowAgentSelector(true);
        return;
      }

      try {
        const res = await agentChatApi.createSession(question.substring(0, 50), autoConfigId);
        const session = res.data?.data || res.data;
        sessionId = session.id;
        setSessions((prev) => [session, ...prev]);
        setActiveSessionId(session.id);
      } catch {
        messageApi.error(ac?.createError || 'Failed to create session');
        return;
      }
    }

    // Add user message immediately
    const userMsg: ChatMessage = {
      id: `user-${Date.now()}`,
      role: 'user',
      content: question,
      createdAt: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, userMsg]);
    // Wave 3D: record the raw question so handleAcceptPlan can forward it as
    // `originalMessage` if the agent emits a plan-ready event this turn.
    lastUserQuestionRef.current = question;
    // Clear any stale PlanReviewCard from a previous turn.
    setPendingPlan(null);
    setInput('');
    setIsStreaming(true);
    setIsThinking(true);

    // Placeholder for assistant response
    const assistantMsgId = `assistant-${Date.now()}`;
    const assistantMsg: ChatMessage = {
      id: assistantMsgId,
      role: 'assistant',
      content: '',
      toolCalls: [],
      createdAt: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, assistantMsg]);

    // Start SSE stream
    const controller = new AbortController();
    abortControllerRef.current = controller;

    const resolvedSessionId = sessionId as string;

    try {
      const url = agentChatApi.getMessageStreamUrl(resolvedSessionId);
      const token = localStorage.getItem('token');
      const response = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
          'Accept-Language': locale || 'en',
        },
        body: JSON.stringify({ question }),
        signal: controller.signal,
      });

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }

      const reader = response.body!.getReader();
      const decoder = new TextDecoder();
      let buffer = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });

        // Parse SSE chunks: "event: xxx\ndata: {...}\n\n"
        const chunks = buffer.split('\n\n');
        buffer = chunks.pop() || '';

        for (const chunk of chunks) {
          if (!chunk.trim()) continue;

          const lines = chunk.split('\n');
          let eventType = 'message';
          let dataStr = '';

          for (const line of lines) {
            if (line.startsWith('event: ')) {
              eventType = line.slice(7).trim();
            } else if (line.startsWith('data: ')) {
              dataStr = line.slice(6).trim();
            }
          }

          if (!dataStr) continue;

          let data: any = {};
          try {
            data = JSON.parse(dataStr);
          } catch {
            data = { content: dataStr };
          }

          handleSSEEvent(eventType, data, assistantMsgId);
        }
      }
    } catch (err: any) {
      if (err.name !== 'AbortError') {
        console.error('Stream error:', err);
        messageApi.error(ac?.sendError || 'Connection error. Please try again.');
        setMessages((prev) =>
          prev.map((m) =>
            m.id === assistantMsgId
              ? { ...m, content: ac?.sendError || 'Error: Failed to get response. Please try again.' }
              : m
          )
        );
      }
    } finally {
      setIsStreaming(false);
      setIsThinking(false);
      abortControllerRef.current = null;
      loadSessions();
      // Resize all ECharts instances after stream completes and layout settles
      setTimeout(() => window.dispatchEvent(new Event('resize')), 300);
      setTimeout(() => window.dispatchEvent(new Event('resize')), 800);
    }
  };

  // Wave 3D: accept a plan produced via plan mode. Posts to /accept-plan,
  // streams the execution back to the UI using the same SSE-parsing loop as
  // sendMessage. We spin up a fresh placeholder assistant message so the
  // execution output is anchored separately from the plan itself.
  const handleAcceptPlan = async (acceptedPlan: string) => {
    const sessionId = activeSessionId;
    if (!sessionId) return;
    const originalMessage = pendingPlan?.originalMessage ?? '';

    // Dismiss the plan card immediately — the plan has been accepted.
    setPendingPlan(null);

    // Anchor the execution stream to a fresh assistant bubble.
    const executingMsgId = `assistant-${Date.now()}-exec`;
    setMessages((prev) => [
      ...prev,
      {
        id: executingMsgId,
        role: 'assistant',
        content: (ac as any)?.executingPlan || 'Executing approved plan…',
        toolCalls: [],
        createdAt: new Date().toISOString(),
      },
    ]);
    setIsStreaming(true);
    setIsThinking(true);

    const controller = new AbortController();
    abortControllerRef.current = controller;

    try {
      const url = agentChatApi.getAcceptPlanStreamUrl(sessionId);
      const token = localStorage.getItem('token');
      const response = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
          'Accept-Language': locale || 'en',
        },
        body: JSON.stringify({ plan: acceptedPlan, originalMessage }),
        signal: controller.signal,
      });

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }

      // Reset the execution bubble content — the stream will fill it.
      setMessages((prev) =>
        prev.map((m) => (m.id === executingMsgId ? { ...m, content: '' } : m))
      );

      const reader = response.body!.getReader();
      const decoder = new TextDecoder();
      let buffer = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });

        const chunks = buffer.split('\n\n');
        buffer = chunks.pop() || '';

        for (const chunk of chunks) {
          if (!chunk.trim()) continue;

          const lines = chunk.split('\n');
          let eventType = 'message';
          let dataStr = '';
          for (const line of lines) {
            if (line.startsWith('event: ')) {
              eventType = line.slice(7).trim();
            } else if (line.startsWith('data: ')) {
              dataStr = line.slice(6).trim();
            }
          }
          if (!dataStr) continue;

          let data: any = {};
          try {
            data = JSON.parse(dataStr);
          } catch {
            data = { content: dataStr };
          }

          handleSSEEvent(eventType, data, executingMsgId);
        }
      }
    } catch (err: any) {
      if (err?.name !== 'AbortError') {
        console.error('Accept-plan stream error:', err);
        messageApi.error(ac?.sendError || 'Failed to execute plan');
        setMessages((prev) =>
          prev.map((m) =>
            m.id === executingMsgId
              ? { ...m, content: ac?.sendError || 'Error: Failed to execute plan.' }
              : m
          )
        );
      }
    } finally {
      setIsStreaming(false);
      setIsThinking(false);
      abortControllerRef.current = null;
      loadSessions();
    }
  };

  const handleCancelPlan = () => {
    setPendingPlan(null);
  };

  // === Wave 2a: Actionable AI handlers (ported from chat/page.tsx:589-645) ===
  // Note: InsightVex chat uses hardcoded English strings here (chat/page.tsx:603/616/...);
  // we route through the existing `actionable.*` i18n keys instead so future
  // locale work covers both surfaces. No new keys introduced.
  const handleActionDryRun = async (actionId: string) => {
    try {
      setActionLoading(true);
      const { data: actionDetail } = await actionApi.getById(actionId);
      setSelectedAction(actionDetail.data);
      setActionModalOpen(true);

      const { data: result } = await actionApi.dryRun(actionId);
      setDryRunResult(result.data);

      // Refresh action to get updated status
      const { data: refreshed } = await actionApi.getById(actionId);
      setSelectedAction(refreshed.data);
    } catch (error: any) {
      messageApi.error(
        error.response?.data?.error?.message
          || t?.actionable?.dryRunFailed
          || 'Dry run failed'
      );
    } finally {
      setActionLoading(false);
    }
  };

  const handleActionExecute = async (actionId: string, sql?: string) => {
    try {
      setActionLoading(true);
      const { data: result } = await actionApi.execute(actionId, {
        version: selectedAction?.version,
        sql,
      });
      const successBase = t?.actionable?.executeSuccess || 'Action executed successfully';
      messageApi.success(`${successBase}: ${result.data.affectedRows}`);
      setActionModalOpen(false);
      setSelectedAction(null);
      setDryRunResult(null);
    } catch (error: any) {
      const errMsg = error.response?.data?.error?.message
        || t?.actionable?.executeFailed
        || 'Execution failed';
      const errCode = error.response?.data?.error?.details?.code;
      if (errCode === 'DRY_RUN_EXPIRED') {
        messageApi.warning(t?.actionable?.dryRunExpired || 'Dry run has expired. Please run a new dry run.');
      } else if (errCode === 'SQL_MODIFIED') {
        messageApi.warning(t?.actionable?.sqlModifiedWarning || 'SQL was modified. Please run a new dry run.');
      } else {
        messageApi.error(errMsg);
      }
    } finally {
      setActionLoading(false);
    }
  };

  const handleActionCancel = async (actionId: string) => {
    try {
      await actionApi.cancel(actionId);
      messageApi.success(t?.actionable?.actionCancelled || 'Action cancelled');
      setActionModalOpen(false);
      setSelectedAction(null);
      setDryRunResult(null);
      // Reflect cancelled state in any inline ActionCard summaries.
      setMessageActions((prev) => {
        const next: Record<string, ActionProposalSummary[]> = {};
        for (const [msgId, actions] of Object.entries(prev)) {
          next[msgId] = actions.map((a) =>
            a.id === actionId ? { ...a, status: 'cancelled' } : a
          );
        }
        return next;
      });
    } catch (error: any) {
      messageApi.error(t?.actionable?.cancelFailed || 'Failed to cancel action');
    }
  };

  const handleSSEEvent = (eventType: string, data: any, assistantMsgId: string) => {
    switch (eventType) {
      case 'thinking':
        setIsThinking(true);
        break;

      case 'tool_call': {
        const toolCard: ToolCallCard = {
          id: data.toolCallId || data.id || `tool-${Date.now()}`,
          toolName: data.toolName || data.name || 'tool',
          args: data.args || data.arguments,
          status: 'running',
        };
        setMessages((prev) =>
          prev.map((m) =>
            m.id === assistantMsgId
              ? { ...m, toolCalls: [...(m.toolCalls || []), toolCard] }
              : m
          )
        );
        break;
      }

      case 'tool_result': {
        const toolCallId = data.toolCallId || data.id;
        const chartData = data.metadata?.chartData || undefined;
        setMessages((prev) =>
          prev.map((m) =>
            m.id === assistantMsgId
              ? {
                  ...m,
                  chartData: chartData || m.chartData, // Preserve chart data from tool results
                  toolCalls: (m.toolCalls || []).map((tc) =>
                    tc.id === toolCallId
                      ? { ...tc, result: data.result, chartData, status: data.error ? 'error' : 'done' }
                      : tc
                  ),
                }
              : m
          )
        );

        // Wave 3A Workstream D: detect ask_agent_async tool results and register
        // the background task for polling. The tool returns
        // metadata.taskId + metadata.status; we attach the task to the current
        // assistant message so the badge renders underneath it.
        const metaTaskId = data.metadata?.taskId as string | undefined;
        const metaStatus = data.metadata?.status as string | undefined;
        const toolName = data.toolName || data.name;
        if (metaTaskId && metaStatus && (toolName === 'ask_agent_async' || toolName?.endsWith('ask_agent_async'))) {
          // Try to pull agent name from the args if present; fall back to null.
          const agent = (data.args?.agent as string | undefined) ?? undefined;
          setBackgroundTasks((prev) => ({
            ...prev,
            [metaTaskId]: {
              id: metaTaskId,
              agent,
              status: metaStatus,
              messageId: assistantMsgId,
              expanded: false,
              result: prev[metaTaskId]?.result,
              errorSummary: prev[metaTaskId]?.errorSummary,
            },
          }));
        }
        break;
      }

      case 'delta':
      case 'content':
        setIsThinking(false);
        setMessages((prev) =>
          prev.map((m) =>
            m.id === assistantMsgId
              ? { ...m, content: m.content + (data.content || data.delta || '') }
              : m
          )
        );
        break;

      case 'complete':
      case 'done':
        setIsThinking(false);
        if (data.content) {
          setMessages((prev) =>
            prev.map((m) =>
              m.id === assistantMsgId ? { ...m, content: data.content } : m
            )
          );
        }
        break;

      case 'error': {
        // Plan-mode capability warning: non-fatal — surface as a warning and
        // keep the chat flowing (the route continues as a normal turn).
        const errText: string = data.error || data.message || '';
        const isPlanModeWarning = typeof errText === 'string' && errText.includes('Plan mode is not supported');
        if (isPlanModeWarning) {
          messageApi.warning(errText);
          break;
        }
        setIsThinking(false);
        messageApi.error(data.message || data.error || ac?.error || 'An error occurred');
        setMessages((prev) =>
          prev.map((m) =>
            m.id === assistantMsgId
              ? { ...m, content: `${ac?.error || 'Error'}: ${data.message || data.error || 'Unknown error'}` }
              : m
          )
        );
        break;
      }

      case 'nested_tool_call': {
        const prefix = data.prefix || data.agentName || 'sub-agent';
        const toolCard: ToolCallCard = {
          id: data.toolCallId || data.id || `nested-tool-${Date.now()}`,
          toolName: `${prefix} → ${data.toolName || data.name || 'tool'}`,
          args: data.args || data.arguments,
          status: 'running',
        };
        setMessages((prev) =>
          prev.map((m) =>
            m.id === assistantMsgId
              ? { ...m, toolCalls: [...(m.toolCalls || []), toolCard] }
              : m
          )
        );
        break;
      }

      case 'nested_tool_result': {
        const toolCallId = data.toolCallId || data.id;
        const chartData = data.metadata?.chartData || undefined;
        setMessages((prev) =>
          prev.map((m) =>
            m.id === assistantMsgId
              ? {
                  ...m,
                  chartData: chartData || m.chartData,
                  toolCalls: (m.toolCalls || []).map((tc) =>
                    tc.id === toolCallId
                      ? { ...tc, result: data.result, chartData, status: data.error ? 'error' : 'done' }
                      : tc
                  ),
                }
              : m
          )
        );
        break;
      }

      case 'tool_confirmation_required': {
        const toolCallId = data.toolCallId || `confirm-${Date.now()}`;
        setMessages((prev) =>
          prev.map((m) => {
            if (m.id !== assistantMsgId) return m;
            const existingCards = m.toolCalls || [];
            // Update existing tool_call card to add needsConfirmation flag
            const exists = existingCards.some(tc => tc.id === toolCallId);
            if (exists) {
              return {
                ...m,
                toolCalls: existingCards.map(tc =>
                  tc.id === toolCallId ? { ...tc, needsConfirmation: true } : tc
                ),
              };
            }
            // No existing card — create one (shouldn't happen normally)
            return {
              ...m,
              toolCalls: [...existingCards, {
                id: toolCallId,
                toolName: data.toolName || 'tool',
                args: data.arguments,
                status: 'running' as const,
                needsConfirmation: true,
              }],
            };
          })
        );
        break;
      }

      case 'tool_confirmation_resolved': {
        const toolCallId = data.toolCallId;
        const decision = data.decision;
        setMessages((prev) =>
          prev.map((m) =>
            m.id === assistantMsgId
              ? {
                  ...m,
                  toolCalls: (m.toolCalls || []).map((tc) =>
                    tc.id === toolCallId
                      ? { ...tc, status: decision === 'approved' ? 'done' : 'error', result: decision === 'approved' ? 'Approved' : 'Rejected by user' }
                      : tc
                  ),
                }
              : m
          )
        );
        break;
      }

      case 'planning':
        // Planning step — show a thinking indicator, no special UI needed
        setIsThinking(true);
        break;

      case 'plan-ready': {
        // Wave 3D: the agent finished plan mode and emitted its plan. Park it
        // in state so the message-renderer slots a PlanReviewCard underneath
        // the assistant message that owns it. The user can then Accept/Cancel.
        const planText = typeof data?.plan === 'string' ? data.plan : String(data?.plan ?? '');
        if (planText) {
          setIsThinking(false);
          setPendingPlan({
            plan: planText,
            originalMessage: lastUserQuestionRef.current,
            messageId: assistantMsgId,
          });
        }
        break;
      }

      case 'actionable:detected': {
        // Wave 2a: server post-loop detector emits `{ actions, fromHistory }`.
        // Attach the action summaries to the owning assistant message so the
        // renderer can show ActionCard buttons underneath it.
        const detectedActions = (data?.actions || []) as ActionProposalSummary[];
        if (detectedActions.length > 0) {
          setMessageActions((prev) => ({
            ...prev,
            [assistantMsgId]: detectedActions,
          }));
        }
        break;
      }

      case 'nested_thinking':
      case 'nested_complete':
        // Ignore nested thinking/complete — handled by primary events
        break;

      default:
        break;
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      sendMessage();
    }
  };

  const handleSuggestionClick = (suggestion: string) => {
    setInput(suggestion);
    textAreaRef.current?.focus();
  };

  const stopStreaming = () => {
    abortControllerRef.current?.abort();
  };

  // ---- Render helpers ----

  const renderToolCall = (tc: ToolCallCard) => {
    const statusTag = tc.status === 'running'
      ? <Spin indicator={<LoadingOutlined style={{ fontSize: 12 }} />} />
      : tc.status === 'done'
        ? <Tag color="success" style={{ fontSize: 11, lineHeight: '16px', padding: '0 4px' }}>{ac?.done || 'Done'}</Tag>
        : <Tag color="error" style={{ fontSize: 11, lineHeight: '16px', padding: '0 4px' }}>{ac?.error || 'Error'}</Tag>;

    const headerLabel = (
      <Space size={6}>
        {toolIcon(tc.toolName)}
        <Text style={{ fontSize: 12 }}>{tc.toolName}</Text>
        {statusTag}
      </Space>
    );

    return (
      <Collapse
        key={tc.id}
        size="small"
        ghost
        style={{
          marginBottom: 4,
          background: isDark ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.03)',
          borderRadius: 6,
        }}
        items={[{
          key: tc.id,
          label: headerLabel,
          children: (
            <div style={{ fontSize: 12, fontFamily: 'monospace' }}>
              {tc.args && (
                <div style={{ marginBottom: 4 }}>
                  <Text type="secondary" style={{ fontSize: 11 }}>{ac?.toolInput || 'Input'}:</Text>
                  <pre style={{
                    margin: 0,
                    background: isDark ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.05)',
                    padding: '4px 8px',
                    borderRadius: 4,
                    overflowX: 'auto',
                    fontSize: 11,
                  }}>
                    {typeof tc.args === 'string' ? tc.args : JSON.stringify(tc.args, null, 2)}
                  </pre>
                </div>
              )}
              {tc.result && (
                <div>
                  <Text type="secondary" style={{ fontSize: 11 }}>{ac?.toolResult || 'Result'}:</Text>
                  <pre style={{
                    margin: 0,
                    background: isDark ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.05)',
                    padding: '4px 8px',
                    borderRadius: 4,
                    overflowX: 'auto',
                    maxHeight: 200,
                    fontSize: 11,
                  }}>
                    {typeof tc.result === 'string' ? tc.result : JSON.stringify(tc.result, null, 2)}
                  </pre>
                </div>
              )}
              {/* Confirmation buttons for high-risk tools */}
              {tc.status === 'running' && tc.needsConfirmation && activeSessionId && (
                <div style={{ marginTop: 8, display: 'flex', gap: 8 }}>
                  <Button
                    type="primary"
                    size="small"
                    onClick={async () => {
                      try {
                        await agentChatApi.confirmTool(activeSessionId, tc.id, 'approved');
                      } catch (err) {
                        messageApi.error('Failed to confirm');
                      }
                    }}
                  >
                    {t?.common?.confirm || 'Approve'}
                  </Button>
                  <Button
                    danger
                    size="small"
                    onClick={async () => {
                      try {
                        await agentChatApi.confirmTool(activeSessionId, tc.id, 'rejected');
                      } catch (err) {
                        messageApi.error('Failed to reject');
                      }
                    }}
                  >
                    {t?.common?.cancel || 'Reject'}
                  </Button>
                </div>
              )}
            </div>
          ),
        }]}
      />
    );
  };

  // Wave 3A Workstream D: background-task badge renderer. Attached below each
  // assistant message that spawned an ask_agent_async tool call.
  const renderBackgroundTaskBadge = (task: (typeof backgroundTasks)[string]) => {
    const isPending = task.status === 'queued' || task.status === 'running';
    const isDone = task.status === 'completed';
    const isFailed = task.status === 'failed' || task.status === 'cancelled';
    const statusIcon = isPending
      ? <ClockCircleOutlined />
      : isDone
        ? <CheckCircleOutlined />
        : <CloseCircleOutlined />;
    const color = isPending ? 'processing' : isDone ? 'success' : 'error';

    return (
      <div key={task.id} style={{ marginTop: 8 }}>
        <Space size={8} wrap>
          <Tag
            icon={statusIcon}
            color={color}
            style={{ fontSize: 12, padding: '2px 8px' }}
          >
            {`${(ac as any)?.backgroundTask || 'Background task'}${task.agent ? ` · ${task.agent}` : ''} — ${task.status}`}
          </Tag>
          {isPending && (
            <Button
              size="small"
              danger
              onClick={() => cancelBackgroundTask(task.id)}
            >
              {(ac as any)?.cancel || t?.common?.cancel || 'Cancel'}
            </Button>
          )}
          {isDone && (
            <Button size="small" onClick={() => toggleTaskExpanded(task.id)}>
              {task.expanded
                ? ((ac as any)?.hideResult || 'Hide result')
                : ((ac as any)?.viewResult || 'View result')}
            </Button>
          )}
        </Space>
        {task.expanded && task.result && (
          <pre
            style={{
              marginTop: 6,
              padding: 8,
              borderRadius: 6,
              background: isDark ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.03)',
              fontSize: 12,
              whiteSpace: 'pre-wrap',
              wordBreak: 'break-word',
              maxHeight: 320,
              overflow: 'auto',
            }}
          >
            {typeof task.result === 'string' ? task.result : JSON.stringify(task.result, null, 2)}
          </pre>
        )}
        {isFailed && task.errorSummary && (
          <Text type="danger" style={{ fontSize: 12, display: 'block', marginTop: 4 }}>
            {task.errorSummary}
          </Text>
        )}
      </div>
    );
  };

  const renderMessage = (msg: ChatMessage) => {
    const isUser = msg.role === 'user';
    // Wave 3A: background tasks anchored to this message.
    const attachedTasks = !isUser
      ? Object.values(backgroundTasks).filter((t) => t.messageId === msg.id)
      : [];

    return (
      <div
        key={msg.id}
        className={isUser ? 'message-bubble-user' : 'message-bubble-assistant'}
        style={{
          display: 'flex',
          flexDirection: isUser ? 'row-reverse' : 'row',
          alignItems: 'flex-start',
          gap: 10,
          marginBottom: 16,
          padding: '0 4px',
        }}
      >
        {/* Avatar */}
        <div
          style={{
            width: 32,
            height: 32,
            borderRadius: '50%',
            background: isUser ? '#1890ff' : (isDark ? '#434343' : '#f0f0f0'),
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: isUser ? '#fff' : (isDark ? 'rgba(255,255,255,0.85)' : 'rgba(0,0,0,0.65)'),
            flexShrink: 0,
            fontSize: 14,
          }}
        >
          {isUser ? <UserOutlined /> : <RobotOutlined />}
        </div>

        {/* Bubble */}
        <div style={{ maxWidth: '85%', minWidth: 60 }}>
          {/* Tool calls (assistant only) */}
          {!isUser && msg.toolCalls && msg.toolCalls.length > 0 && (
            <div style={{ marginBottom: 8 }}>
              {msg.toolCalls.map((tc) => renderToolCall(tc))}
            </div>
          )}

          {/* Content */}
          {(msg.content || isUser) && (
            <div
              style={{
                padding: '10px 14px',
                borderRadius: isUser ? '16px 4px 16px 16px' : '4px 16px 16px 16px',
                background: isUser
                  ? '#1890ff'
                  : (isDark ? '#2a2a2a' : '#fff'),
                color: isUser
                  ? '#fff'
                  : (isDark ? 'rgba(255,255,255,0.85)' : 'rgba(0,0,0,0.85)'),
                boxShadow: '0 1px 3px rgba(0,0,0,0.08)',
                wordBreak: 'break-word',
                whiteSpace: 'pre-wrap',
                lineHeight: 1.6,
                fontSize: 14,
                border: isUser
                  ? 'none'
                  : `1px solid ${isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.06)'}`,
              }}
            >
              {msg.content}
            </div>
          )}

          {/* Chart — rendered inline with ECharts for full control */}
          {!isUser && msg.chartData && msg.chartData.data && msg.chartData.data.length > 0 && (
            <AgentChart chartData={msg.chartData} isDark={isDark} />
          )}

          {/* Wave 3D: PlanReviewCard — rendered under the assistant message
              that owns the plan-ready event. Accept POSTs to /accept-plan,
              Cancel just dismisses. */}
          {!isUser && pendingPlan && pendingPlan.messageId === msg.id && (
            <PlanReviewCard
              plan={pendingPlan.plan}
              onAccept={(updatedPlan) => handleAcceptPlan(updatedPlan)}
              onCancel={handleCancelPlan}
            />
          )}

          {/* Wave 2a: Actionable AI cards — surfaced by the post-loop
              detector via `actionable:detected` SSE. Mirrors InsightVex
              chat's MessageBubble ActionCard block (MessageBubble.tsx:621). */}
          {!isUser && messageActions[msg.id] && messageActions[msg.id].length > 0 && (
            <div style={{ marginTop: 8, display: 'flex', flexDirection: 'column', gap: 8 }}>
              {messageActions[msg.id].map((action) => (
                <AgentActionCard
                  key={action.id}
                  action={action}
                  isDark={isDark}
                  t={t}
                  onDryRun={handleActionDryRun}
                  onExecute={(id) => handleActionExecute(id)}
                  onCancel={handleActionCancel}
                />
              ))}
            </div>
          )}

          {/* Wave 3A Workstream D: background-task badges (one per ask_agent_async tool call) */}
          {attachedTasks.length > 0 && (
            <div>
              {attachedTasks.map((t) => renderBackgroundTaskBadge(t))}
            </div>
          )}
        </div>
      </div>
    );
  };

  const hasActiveSession = !!activeSessionId;
  const isEmpty = messages.length === 0;

  return (
    <div className="chat-page-container">
      {/* ---- Left sidebar: session list ---- */}
      <div className={`chat-session-sidebar${sidebarCollapsed ? ' collapsed' : ''}`}>
        {!sidebarCollapsed && (
          <div style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
            {/* Sidebar header */}
            <div className="chat-session-header" style={{ flexDirection: 'column', alignItems: 'stretch' }}>
              <div className="chat-session-header-title">
                <RobotOutlined />
                <span>{ac?.title || 'Agent Chat'}</span>
              </div>
              <Button
                type="primary"
                icon={<PlusOutlined />}
                block
                onClick={handleNewChat}
                style={{ marginTop: 12 }}
              >
                {ac?.newChat || 'New Chat'}
              </Button>
            </div>

            {/* Session list */}
            <div className="chat-session-list">
              {sessionsLoading ? (
                <div style={{ display: 'flex', justifyContent: 'center', padding: 24 }}>
                  <Spin />
                </div>
              ) : sessions.length === 0 ? (
                <div style={{ padding: 16, textAlign: 'center' }}>
                  <Text type="secondary" style={{ fontSize: 12 }}>
                    {ac?.noConversations || 'No conversations yet'}
                  </Text>
                </div>
              ) : (
                sessions.map((session) => (
                  <div
                    key={session.id}
                    className="chat-session-item"
                    onClick={() => loadSession(session.id)}
                    style={{
                      padding: '10px 16px',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 8,
                      background: session.id === activeSessionId
                        ? (isDark ? 'rgba(24,144,255,0.15)' : 'rgba(24,144,255,0.06)')
                        : 'transparent',
                      borderLeft: session.id === activeSessionId
                        ? '3px solid #1890ff'
                        : '3px solid transparent',
                    }}
                  >
                    <Text
                      ellipsis
                      style={{
                        fontSize: 13,
                        flex: 1,
                        fontWeight: session.id === activeSessionId ? 600 : 400,
                        color: session.id === activeSessionId ? '#1890ff' : undefined,
                      }}
                    >
                      {session.title || ac?.newChat || 'Untitled Chat'}
                    </Text>
                    <Tooltip title={t?.common?.delete || 'Delete'}>
                      <Button
                        type="text"
                        size="small"
                        icon={<DeleteOutlined />}
                        danger
                        onClick={(e) => deleteSession(session.id, e)}
                        style={{ opacity: 0.6, flexShrink: 0 }}
                      />
                    </Tooltip>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {sidebarCollapsed && (
          <div className="chat-session-collapsed-icons">
            <div
              className="chat-session-collapsed-icon"
              onClick={() => setSidebarCollapsed(false)}
            >
              <MessageOutlined />
            </div>
            <div
              className="chat-session-collapsed-icon"
              onClick={() => handleNewChat()}
            >
              <PlusOutlined />
            </div>
          </div>
        )}
      </div>

      {/* ---- Right: chat area ---- */}
      <div className="chat-main-area">
        {/* Chat header */}
        <div className="chat-header">
          <div className="chat-header-title">
            <Button
              type="text"
              icon={<MessageOutlined />}
              onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
              size="small"
            />
            <RobotOutlined />
            <span className="chat-header-title-text">
              {activeSessionId
                ? sessions.find((s) => s.id === activeSessionId)?.title || (ac?.title || 'Chat')
                : (ac?.title || 'Agent Chat')}
            </span>
          </div>
          <div className="chat-header-actions">
            {isStreaming && (
              <Tag color="processing">
                <Spin size="small" style={{ marginRight: 4 }} />
                {ac?.thinking || 'Analyzing...'}
              </Tag>
            )}
          </div>
        </div>

        {/* Messages area */}
        <div className="chat-messages-area">
          {messagesLoading ? (
            <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100%' }}>
              <Spin size="large" />
            </div>
          ) : isEmpty ? (
            <div className="chat-empty-state" style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              height: '100%',
              gap: 24,
              padding: '40px 20px',
            }}>
              <div
                className="chat-empty-icon"
                style={{
                  width: 72,
                  height: 72,
                  borderRadius: '50%',
                  background: 'linear-gradient(135deg, #1890ff, #40a9ff)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <RobotOutlined style={{ fontSize: 32, color: '#fff' }} />
              </div>
              <div style={{ textAlign: 'center' }}>
                <Title level={4} style={{ margin: 0 }}>
                  {ac?.emptyStateTitle || 'AI Agent'}
                </Title>
                <Paragraph type="secondary" style={{ margin: '4px 0 0', fontSize: 14 }}>
                  {ac?.emptyStateDescription || 'Ask me anything. I can query databases, search documents, and analyze data.'}
                </Paragraph>
              </div>

              {/* Suggestion chips */}
              {suggestions.length > 0 && (
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, justifyContent: 'center', maxWidth: 600 }}>
                  {suggestions.map((s, i) => (
                    <Tag
                      key={i}
                      className="chat-quick-prompt-tag"
                      onClick={() => handleSuggestionClick(s)}
                      style={{
                        padding: '6px 12px',
                        borderRadius: 20,
                        fontSize: 13,
                        userSelect: 'none',
                      }}
                    >
                      {s}
                    </Tag>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <div style={{ maxWidth: 1200, margin: '0 auto' }}>
              <TaskProgress messages={messages} />
              {messages.filter((msg) => msg.role === 'user' || msg.role === 'assistant').map((msg) => renderMessage(msg))}

              {/* Thinking indicator */}
              {isThinking && (
                <div style={{ display: 'flex', alignItems: 'flex-start', gap: 10, marginBottom: 16, padding: '0 4px' }}>
                  <div
                    style={{
                      width: 32,
                      height: 32,
                      borderRadius: '50%',
                      background: isDark ? '#434343' : '#f0f0f0',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      color: isDark ? 'rgba(255,255,255,0.85)' : 'rgba(0,0,0,0.65)',
                      flexShrink: 0,
                    }}
                  >
                    <RobotOutlined />
                  </div>
                  <div
                    style={{
                      padding: '10px 14px',
                      borderRadius: '4px 16px 16px 16px',
                      background: isDark ? '#2a2a2a' : '#fff',
                      border: `1px solid ${isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.06)'}`,
                      display: 'flex',
                      alignItems: 'center',
                      gap: 8,
                    }}
                  >
                    <Spin indicator={<LoadingOutlined style={{ fontSize: 14, color: '#1890ff' }} />} />
                    <Text type="secondary" style={{ fontSize: 13 }}>{ac?.thinking || 'Analyzing...'}</Text>
                  </div>
                </div>
              )}

              <div ref={messagesEndRef} />
            </div>
          )}
        </div>

        {/* Input area */}
        <div className="chat-input-area">
          <div style={{ maxWidth: 1200, margin: '0 auto' }}>
            <div style={{ display: 'flex', gap: 10, alignItems: 'flex-end' }}>
              <TextArea
                ref={textAreaRef}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder={ac?.inputPlaceholder || 'Ask anything... (Enter to send, Shift+Enter for newline)'}
                autoSize={{ minRows: 1, maxRows: 5 }}
                disabled={isStreaming}
                style={{
                  flex: 1,
                  borderRadius: 10,
                  resize: 'none',
                  fontSize: 14,
                }}
              />
              {isStreaming ? (
                <Button
                  danger
                  type="default"
                  onClick={stopStreaming}
                  style={{ borderRadius: 10, height: 40, minWidth: 80 }}
                >
                  {ac?.stop || 'Stop'}
                </Button>
              ) : (
                <Button
                  type="primary"
                  icon={<SendOutlined />}
                  onClick={sendMessage}
                  disabled={!input.trim()}
                  style={{ borderRadius: 10, height: 40, minWidth: 80 }}
                >
                  {ac?.send || 'Send'}
                </Button>
              )}
            </div>
            <Text type="secondary" style={{ fontSize: 11, marginTop: 6, display: 'block', textAlign: 'center' }}>
              {ac?.disclaimer || 'AI may make mistakes. Verify important information.'}
            </Text>
          </div>
        </div>
      </div>

      {/* Wave 2a: Actionable AI confirmation modal — driven by the per-message
          ActionCard buttons above. Imported from InsightVex chat (no duplicate
          component). */}
      <ActionConfirmModal
        open={actionModalOpen}
        action={selectedAction}
        dryRunResult={dryRunResult}
        loading={actionLoading}
        onDryRun={() => selectedAction && handleActionDryRun(selectedAction.id)}
        onExecute={(sql) => selectedAction && handleActionExecute(selectedAction.id, sql)}
        onCancel={() => selectedAction && handleActionCancel(selectedAction.id)}
        onClose={() => {
          setActionModalOpen(false);
          setSelectedAction(null);
          setDryRunResult(null);
        }}
      />

      {/* Agent Selector Modal */}
      <Modal
        title={t?.agentConfig?.selectAgent || 'Select Agent'}
        open={showAgentSelector}
        onCancel={() => setShowAgentSelector(false)}
        footer={null}
        width={560}
        className="b2b-modal"
      >
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, padding: '8px 0' }}>
          {agentConfigs.map(config => (
            <Card
              key={config.id}
              hoverable
              onClick={() => {
                createNewSession(config.id);
                setShowAgentSelector(false);
              }}
              style={{ width: 240, cursor: 'pointer' }}
              size="small"
            >
              <Space direction="vertical" size={4} style={{ width: '100%' }}>
                <Tag color={config.type === 'master' ? 'purple' : 'blue'}>
                  {config.type === 'master'
                    ? (t?.agentConfig?.master || 'Master')
                    : (t?.agentConfig?.child || 'Child')}
                </Tag>
                <Title level={5} style={{ margin: 0 }}>{config.name}</Title>
                <Text type="secondary" style={{ fontSize: 12 }}>
                  {config.description || (t?.agentConfig?.noAgents || 'No description')}
                </Text>
              </Space>
            </Card>
          ))}
        </div>
      </Modal>
    </div>
  );
}
