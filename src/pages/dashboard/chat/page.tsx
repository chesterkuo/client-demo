/**
 * Chat Page - AI Native Dashboard Chat Interface
 *
 * Redesigned with enhanced UX components
 */

import { useState, useEffect, useRef } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useApp } from '@/contexts/AppContext';
import {
  Card,
  Button,
  Typography,
  Space,
  Tag,
  Tooltip,
  App,
  Alert,
  Switch,
  Divider,
} from 'antd';
import {
  MessageOutlined,
  PlusOutlined,
  RobotOutlined,
  SettingOutlined,
  ExclamationCircleOutlined,
  BulbOutlined,
  MenuFoldOutlined,
  MenuUnfoldOutlined,
  WarningOutlined,
  DatabaseOutlined,
} from '@ant-design/icons';
import { chatApi, insightsApi, workflowApi, actionApi, type ChatSession, type ChatMessage, type PrivacyMode, type ActiveInsight, type Workflow, type ActionProposalResponse, type DryRunResultResponse } from '@/lib/api';
import { WorkflowSelector } from './components/WorkflowSelector';
import { MessageBubble } from './components/MessageBubble';
import { ThinkingIndicator } from './components/ThinkingIndicator';
import { StreamingIndicator } from './components/StreamingIndicator';
import { SuggestedPrompts } from './components/SuggestedPrompts';
import { EnhancedChatInput } from './components/EnhancedChatInput';
import { GroupedSessionList } from './components/GroupedSessionList';
import { QuickActionsBar } from './components/QuickActionsBar';
import { SuggestedFollowUps } from './components/SuggestedFollowUps';
import { ActiveInsightsCard } from './components/ActiveInsightsCard';
import { ColleaguesViewing } from './components/ColleaguesViewing';
import { PrivacyBadge } from './components/PrivacyBadge';
import { QuestionEnrichmentModal, type FollowUpDetectionResult } from './components/QuestionEnrichmentModal';
import { ActionConfirmModal } from './components/ActionConfirmModal';
import { useChatStream, type StreamingStep, type EnrichmentData, type ActionProposalSummary } from './hooks/useChatStream';
import { NoPermission } from '../components';
import dayjs from 'dayjs';
import relativeTime from 'dayjs/plugin/relativeTime';

dayjs.extend(relativeTime);

const { Title, Text } = Typography;

export default function ChatPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { t, isDark, locale, canAccessFeature } = useApp();
  const { message: messageApi, modal } = App.useApp();
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // State
  const [sessions, setSessions] = useState<ChatSession[]>([]);
  const [currentSession, setCurrentSession] = useState<ChatSession | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [inputValue, setInputValue] = useState('');
  const [loading, setLoading] = useState(false);
  const [sessionsLoading, setSessionsLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [streamingMessage, setStreamingMessage] = useState<string>('');
  const [currentStep, setCurrentStep] = useState<string>('');
  const [insightContext, setInsightContext] = useState<ActiveInsight | null>(null);
  const [showWorkflowSelector, setShowWorkflowSelector] = useState(false);
  const [insightsPanelCollapsed, setInsightsPanelCollapsed] = useState(false);
  const [sessionSidebarCollapsed, setSessionSidebarCollapsed] = useState(false);
  const [suggestedFollowUps, setSuggestedFollowUps] = useState<string[]>([]);
  const [useStreaming, setUseStreaming] = useState(true); // Toggle for SSE streaming
  const [selectedWorkflowHasDb, setSelectedWorkflowHasDb] = useState<boolean | null>(null); // Track if selected workflow has DB connection

  // Actionable AI state
  const [actionModalOpen, setActionModalOpen] = useState(false);
  const [selectedAction, setSelectedAction] = useState<ActionProposalResponse | null>(null);
  const [dryRunResult, setDryRunResult] = useState<DryRunResultResponse | null>(null);
  const [actionLoading, setActionLoading] = useState(false);
  const [messageActions, setMessageActions] = useState<Record<number, ActionProposalSummary[]>>({});

  // Enrichment confirmation modal state
  const [showEnrichmentModal, setShowEnrichmentModal] = useState(false);
  const [enrichmentDetectionResult, setEnrichmentDetectionResult] = useState<FollowUpDetectionResult | null>(null);
  const [pendingOriginalQuestion, setPendingOriginalQuestion] = useState<string>('');
  const [enrichmentConfirmationEnabled, setEnrichmentConfirmationEnabled] = useState(false); // Toggle for showing enrichment confirmation (disabled by default since memory handles context)

  // SSE Streaming hook
  const {
    state: streamState,
    sendMessage: sendStreamMessage,
    continueWithQuestion,
    cancel: cancelStream,
    reset: resetStream,
  } = useChatStream({
    // Always run enrichment on server (needed for follow-up context in cache keys)
    // Confirmation UI is controlled by enrichmentConfirmationEnabled below
    onMessage: (message) => {
      // Add assistant message when streaming completes
      setMessages((prev) => [...prev, message]);
      setSending(false);
      setStreamingMessage('');
      setCurrentStep('');
    },
    onActionsDetected: (actions, fromHistory) => {
      // Attach detected actions to the last assistant message
      setMessages((prev) => {
        const lastIdx = prev.length - 1;
        if (lastIdx >= 0) {
          setMessageActions((prevActions) => ({
            ...prevActions,
            [lastIdx]: actions,
          }));
          // When actions come from session history, replace the unhelpful
          // "no data" response with a contextual message
          if (fromHistory) {
            const updated = [...prev];
            updated[lastIdx] = {
              ...updated[lastIdx],
              content: t?.actionable?.actionsFromHistory || 'Based on your conversation history, the following data corrections are proposed. Please review each action before executing.',
              metadata: {
                ...updated[lastIdx].metadata,
                chartData: undefined,
                sqlQuery: undefined,
              },
            };
            return updated;
          }
        }
        return prev;
      });
    },
    onComplete: (response) => {
      // Update suggestions if available
      if (streamState.suggestions.length > 0) {
        setSuggestedFollowUps(streamState.suggestions);
      }
    },
    onError: (error) => {
      console.error('Stream error:', error);
      messageApi.error(error || t.aiDashboard?.sendMessageError || 'Failed to send message');
      setSending(false);
      setStreamingMessage('');
      setCurrentStep('');
    },
    onStepChange: (step) => {
      setCurrentStep(step);
    },
    onEnrichmentConfirmation: (enrichmentData: EnrichmentData) => {
      // If confirmation is disabled, auto-continue:
      // - For safe follow-up types (time_refinement, comparison, detail, metric_change):
      //   use enriched question so cache key and Flowise query are explicit
      // - For causality or none: use original question to avoid transforming
      //   data queries like "營收為何?" into causal "為什麼營收是這樣?"
      if (!enrichmentConfirmationEnabled) {
        const safeFollowUpTypes = ['time_refinement', 'comparison'];
        const useEnriched = safeFollowUpTypes.includes(enrichmentData.followUpType) && enrichmentData.enrichedQuestion;
        continueWithQuestion(useEnriched ? enrichmentData.enrichedQuestion : enrichmentData.originalQuestion);
        return;
      }

      // Convert EnrichmentData to FollowUpDetectionResult for the modal
      const detectionResult: FollowUpDetectionResult = {
        isFollowUp: true,
        followUpType: enrichmentData.followUpType,
        confidence: enrichmentData.confidence,
        detectedKeywords: enrichmentData.detectedKeywords,
        referencedQuery: enrichmentData.referencedQuery,
        enrichedQuestion: enrichmentData.enrichedQuestion,
      };

      setPendingOriginalQuestion(enrichmentData.originalQuestion);
      setEnrichmentDetectionResult(detectionResult);
      setShowEnrichmentModal(true);
      setSending(false); // Stop the sending indicator while waiting for confirmation
    },
  });

  // Sync streaming state
  useEffect(() => {
    if (streamState.streamingContent) {
      setStreamingMessage(streamState.streamingContent);
    }
  }, [streamState.streamingContent]);

  // Auto-collapse insights panel on smaller screens
  useEffect(() => {
    const handleResize = () => {
      if (window.innerWidth < 1200) {
        setInsightsPanelCollapsed(true);
      }
    };
    handleResize();
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  // Auto-collapse session sidebar when user starts typing
  useEffect(() => {
    if (inputValue.trim().length > 0) {
      setSessionSidebarCollapsed(true);
    }
  }, [inputValue]);

  // Load sessions on mount
  useEffect(() => {
    loadSessions();
  }, []);

  // Load session from URL param
  useEffect(() => {
    const sessionId = searchParams.get('session');
    if (!sessionId) return;

    // Don't re-select if already on this session (prevents message reset)
    if (currentSession?.id === sessionId) {
      return;
    }

    // Check if session is in the list
    const session = sessions.find((s) => s.id === sessionId);
    if (session) {
      selectSession(session);
    } else if (!sessionsLoading) {
      // Session not in list - fetch it directly (e.g., from investigation)
      const fetchSession = async () => {
        try {
          const response = await chatApi.getSession(sessionId);
          if (response.data?.success && response.data.data) {
            const fetchedSession = response.data.data;
            // Add to sessions list
            setSessions((prev) => [fetchedSession, ...prev.filter((s) => s.id !== sessionId)]);
            // Select it
            selectSession(fetchedSession);
          }
        } catch (error) {
          console.error('Failed to fetch session:', error);
          messageApi.error(t.aiDashboard?.loadSessionsError || 'Failed to load session');
        }
      };
      fetchSession();
    }
  }, [searchParams, sessions, sessionsLoading]);

  // Handle insight parameter - load insight and pre-fill question
  useEffect(() => {
    const insightId = searchParams.get('insight');
    const questionParam = searchParams.get('question');

    // If we have a pre-filled question from URL, set it
    if (questionParam && !inputValue) {
      setInputValue(decodeURIComponent(questionParam));
    }

    // If we have an insight ID, fetch and set context
    if (insightId && !insightContext) {
      loadInsightContext(insightId);
    }
  }, [searchParams]);

  // Load insight context
  const loadInsightContext = async (insightId: string) => {
    try {
      // Try to get the insight details
      const response = await insightsApi.getActive(20);
      if (response.data?.success && Array.isArray(response.data.data)) {
        const insight = response.data.data.find((i) => i.id === insightId);
        if (insight) {
          setInsightContext(insight);
          // If no input value, suggest a question based on the insight
          if (!inputValue && insight.suggestedActions?.length > 0) {
            const questionAction = insight.suggestedActions.find(a => a.type === 'question');
            if (questionAction) {
              setInputValue(questionAction.label);
            }
          } else if (!inputValue) {
            // Generate a default question
            setInputValue(`What's causing the ${insight.title.toLowerCase()}?`);
          }
          // Create a new session for investigation if no current session
          if (!currentSession) {
            createNewSessionWithContext(insight);
          }
        }
      }
    } catch (error) {
      console.error('Failed to load insight context:', error);
    }
  };

  // Create new session with insight context
  const createNewSessionWithContext = async (insight: ActiveInsight) => {
    try {
      setLoading(true);
      const title = `Investigation: ${insight.title}`;
      const response = await chatApi.createSession(insight.workflowId, title);
      if (response.data?.success) {
        const newSession = response.data.data;
        setSessions((prev) => [newSession, ...prev]);
        setCurrentSession(newSession);
        setMessages(newSession.conversationHistory || []);
        navigate(`/dashboard/chat?session=${newSession.id}`, { replace: true });
      }
    } catch (error) {
      console.error('Failed to create session:', error);
      messageApi.error(t.aiDashboard?.createSessionError || 'Failed to create session');
    } finally {
      setLoading(false);
    }
  };

  // Auto-scroll to bottom
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, streamingMessage]);

  const loadSessions = async () => {
    try {
      setSessionsLoading(true);
      const response = await chatApi.getSessions(1, 50);
      if (response.data?.success) {
        // API returns { sessions: [...], total, page, ... } - extract sessions array
        const sessionsData = response.data.data?.sessions;
        setSessions(Array.isArray(sessionsData) ? sessionsData : []);
      }
    } catch (error) {
      console.error('Failed to load sessions:', error);
      messageApi.error(t.aiDashboard?.loadSessionsError || 'Failed to load sessions');
    } finally {
      setSessionsLoading(false);
    }
  };

  const selectSession = async (session: ChatSession) => {
    // Set session immediately for UI responsiveness
    setCurrentSession(session);
    navigate(`/dashboard/chat?session=${session.id}`, { replace: true });

    // Fetch full session details (list view doesn't include conversation history)
    try {
      const response = await chatApi.getSession(session.id);
      if (response.data?.success && response.data.data) {
        const fullSession = response.data.data;
        setCurrentSession(fullSession);
        setMessages(fullSession.conversationHistory || []);

        // Update session in the list with full data
        setSessions((prev) =>
          prev.map((s) => (s.id === session.id ? fullSession : s))
        );
      } else {
        // Fallback to what we have
        setMessages(session.conversationHistory || []);
      }
    } catch (error) {
      console.error('Failed to fetch session details:', error);
      // Fallback to what we have
      setMessages(session.conversationHistory || []);
    }

    // Check workflow's database connection status
    if (session.workflowId && canAccessFeature('ai_chat')) {
      try {
        const workflowsResponse = await workflowApi.getAll();
        if (workflowsResponse.data?.data && Array.isArray(workflowsResponse.data.data)) {
          const workflow = workflowsResponse.data.data.find((w: Workflow) => w.id === session.workflowId);
          setSelectedWorkflowHasDb(workflow?.hasDatabaseConnection ?? null);
        }
      } catch {
        setSelectedWorkflowHasDb(null);
      }
    } else {
      setSelectedWorkflowHasDb(null);
    }
  };

  const createNewSession = async () => {
    try {
      setLoading(true);
      const response = await chatApi.createSession(undefined, t.aiDashboard.newConversationDefault);
      if (response.data?.success) {
        const newSession = response.data.data;
        setSessions((prev) => [newSession, ...prev]);
        selectSession(newSession);
        messageApi.success(t.messages?.createSuccess || 'New session created');
      }
    } catch (error) {
      console.error('Failed to create session:', error);
      messageApi.error(t.aiDashboard?.createSessionError || 'Failed to create session');
    } finally {
      setLoading(false);
    }
  };

  const deleteSession = async (session: ChatSession) => {
    modal.confirm({
      title: t.aiDashboard?.deleteSession || 'Delete Session?',
      content: t.aiDashboard?.deleteSessionConfirm || 'This will permanently delete this conversation.',
      okText: t.common?.delete || 'Delete',
      okType: 'danger',
      cancelText: t.common?.cancel || 'Cancel',
      onOk: async () => {
        try {
          await chatApi.deleteSession(session.id);
          setSessions((prev) => prev.filter((s) => s.id !== session.id));
          if (currentSession?.id === session.id) {
            setCurrentSession(null);
            setMessages([]);
            navigate('/dashboard/chat', { replace: true });
          }
          messageApi.success(t.messages?.deleteSuccess || 'Session deleted');
        } catch (error) {
          console.error('Failed to delete session:', error);
          messageApi.error(t.aiDashboard?.deleteSessionError || 'Failed to delete session');
        }
      },
    });
  };

  const sendMessage = async () => {
    if (!inputValue.trim() || !currentSession || sending) return;

    // Check if workflow is selected - prompt user to select one
    if (!currentSession.workflowId) {
      messageApi.warning(t.monitoring?.selectWorkflowFirst || 'Please select a workflow first');
      setShowWorkflowSelector(true);
      return;
    }

    const question = inputValue.trim();
    setInputValue('');
    setSending(true);
    setStreamingMessage('');
    setCurrentStep('');
    setSuggestedFollowUps([]); // Clear previous suggestions

    // Add user message immediately
    const userMessage: ChatMessage = {
      role: 'user',
      content: question,
      timestamp: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, userMessage]);

    // Update session title if it's the first message
    if (messages.length === 0) {
      const truncatedTitle = question.length > 30 ? question.substring(0, 30) + '...' : question;
      chatApi.updateSession(currentSession.id, { title: truncatedTitle }).then(() => {
        setSessions((prev) =>
          prev.map((s) =>
            s.id === currentSession.id ? { ...s, title: truncatedTitle } : s
          )
        );
      }).catch(console.error);
    }

    // Use SSE streaming if enabled
    if (useStreaming) {
      sendStreamMessage(currentSession.id, question);
      return;
    }

    // Fallback to POST method
    try {
      const response = await chatApi.sendMessagePost(currentSession.id, question);

      if (response.data?.success) {
        const data = response.data.data as any;
        const responseContent = data?.response || data?.content || '';

        const assistantMessage: ChatMessage = {
          role: 'assistant',
          content: responseContent,
          timestamp: new Date().toISOString(),
          metadata: {
            workflowId: data?.workflowId,
            privacyMode: data?.privacyMode,
          },
        };
        setMessages((prev) => [...prev, assistantMessage]);

        // Update suggestions if available
        if (data?.suggestions && Array.isArray(data.suggestions)) {
          setSuggestedFollowUps(data.suggestions);
        }
      } else {
        // Still try to show something if there's a response
        const respData = response.data as any;
        const errorContent = respData?.data?.response ||
                            respData?.data?.error?.userMessage ||
                            respData?.message ||
                            t.aiDashboard.noResponseReceived;
        const errorMessage: ChatMessage = {
          role: 'assistant',
          content: errorContent,
          timestamp: new Date().toISOString(),
        };
        setMessages((prev) => [...prev, errorMessage]);
      }
    } catch (error) {
      console.error('Failed to send message:', error);
      messageApi.error(t.aiDashboard?.sendMessageError || 'Failed to send message');

      // Add error message
      const errorMessage: ChatMessage = {
        role: 'assistant',
        content: t.aiDashboard?.chatProcessingError || 'Sorry, there was an error processing your message. Please try again.',
        timestamp: new Date().toISOString(),
      };
      setMessages((prev) => [...prev, errorMessage]);
    } finally {
      setSending(false);
      setStreamingMessage('');
      setCurrentStep('');
    }
  };

  const handleWorkflowChange = async (workflow: Workflow) => {
    if (!currentSession) return;

    try {
      await chatApi.updateSession(currentSession.id, { workflowId: workflow.id });
      const workflowInfo = {
        id: workflow.id,
        name: workflow.name,
        privacyMode: (workflow.privacyMode || 'full_ai') as PrivacyMode,
      };
      // Update the current session with the new workflow
      setCurrentSession({
        ...currentSession,
        workflowId: workflow.id,
        workflow: workflowInfo,
      });
      // Update in sessions list
      setSessions((prev) =>
        prev.map((s) =>
          s.id === currentSession.id
            ? { ...s, workflowId: workflow.id, workflow: workflowInfo }
            : s
        )
      );
      // Track database connection status
      setSelectedWorkflowHasDb(workflow.hasDatabaseConnection ?? null);
      messageApi.success(t.aiDashboard?.workflowUpdated || 'Workflow updated');
      setShowWorkflowSelector(false);
    } catch (error) {
      console.error('Failed to update workflow:', error);
      messageApi.error(t.aiDashboard?.workflowUpdateFailed || 'Failed to update workflow');
    }
  };

  // Handle cancel during sending
  const handleCancelSend = () => {
    if (useStreaming) {
      cancelStream();
    }
    setSending(false);
    setStreamingMessage('');
    setCurrentStep('');
  };

  // Handle regenerate message
  const handleRegenerate = async (messageIndex: number) => {
    // Find the user message before this assistant message
    if (messageIndex > 0 && messages[messageIndex - 1].role === 'user') {
      const userQuestion = messages[messageIndex - 1].content;
      // Remove the assistant message we want to regenerate
      setMessages(prev => prev.slice(0, messageIndex));
      // Set the input and trigger send
      setInputValue(userQuestion);
    }
  };

  // Handle message feedback
  const handleFeedback = (messageIndex: number, type: 'like' | 'dislike') => {
    messageApi.success(type === 'like' ? 'Thanks for the feedback!' : 'We\'ll improve based on your feedback');
    // TODO: Send feedback to API
  };

  // === Actionable AI Handlers ===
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
      messageApi.error(error.response?.data?.error?.message || 'Dry run failed');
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
      messageApi.success(`Action executed successfully: ${result.data.affectedRows} rows affected`);
      setActionModalOpen(false);
      setSelectedAction(null);
      setDryRunResult(null);
    } catch (error: any) {
      const errMsg = error.response?.data?.error?.message || 'Execution failed';
      const errCode = error.response?.data?.error?.details?.code;
      if (errCode === 'DRY_RUN_EXPIRED') {
        messageApi.warning('Dry run has expired. Please run a new dry run.');
      } else if (errCode === 'SQL_MODIFIED') {
        messageApi.warning('SQL was modified. Please run a new dry run.');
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
      messageApi.success('Action cancelled');
      setActionModalOpen(false);
      setSelectedAction(null);
      setDryRunResult(null);
    } catch (error: any) {
      messageApi.error('Failed to cancel action');
    }
  };

  // Handle suggested prompt selection
  const handlePromptSelect = (prompt: string) => {
    setInputValue(prompt);
  };

  // Handle quick action from insights panel - auto-execute the query
  const handleQuickAction = (query: string) => {
    if (!query.trim() || !currentSession || sending) {
      // If can't send, just fill the input
      setInputValue(query);
      return;
    }

    // Check if workflow is selected
    if (!currentSession.workflowId) {
      messageApi.warning(t.monitoring?.selectWorkflowFirst || 'Please select a workflow first');
      setShowWorkflowSelector(true);
      setInputValue(query); // Fill input so user can send after selecting workflow
      return;
    }

    // Auto-execute the query
    const question = query.trim();
    setSending(true);
    setStreamingMessage('');
    setCurrentStep('');
    setSuggestedFollowUps([]);

    // Add user message immediately
    const userMessage: ChatMessage = {
      role: 'user',
      content: question,
      timestamp: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, userMessage]);

    // Update session title if it's the first message
    if (messages.length === 0) {
      const truncatedTitle = question.length > 30 ? question.substring(0, 30) + '...' : question;
      chatApi.updateSession(currentSession.id, { title: truncatedTitle }).then(() => {
        setSessions((prev) =>
          prev.map((s) =>
            s.id === currentSession.id ? { ...s, title: truncatedTitle } : s
          )
        );
      }).catch(console.error);
    }

    // Use SSE streaming if enabled
    if (useStreaming) {
      sendStreamMessage(currentSession.id, question);
    }
  };

  // Handle suggestion selection from insights panel
  const handleSuggestionSelect = (suggestion: string) => {
    setInputValue(suggestion);
  };

  // Refresh current session messages (used after investigation completes in the same session)
  const refreshCurrentSessionMessages = async (sessionId: string) => {
    if (!currentSession || currentSession.id !== sessionId) return;

    try {
      const response = await chatApi.getSession(sessionId);
      if (response.data?.success && response.data.data) {
        const refreshedSession = response.data.data;
        // Update the messages
        setMessages(refreshedSession.conversationHistory || []);
        // Update the session in the sessions list
        setSessions((prev) =>
          prev.map((s) =>
            s.id === sessionId ? refreshedSession : s
          )
        );
        // Update current session
        setCurrentSession(refreshedSession);
      }
    } catch (error) {
      console.error('Failed to refresh session messages:', error);
    }
  };

  // Handle investigate insight from insights panel
  const handleInvestigateInsight = (insight: ActiveInsight) => {
    setInsightContext(insight);
    const suggestedQuestion = insight.suggestedActions?.[0]?.label ||
      `What's causing the ${insight.title.toLowerCase()}?`;
    setInputValue(suggestedQuestion);
  };

  // Handle enrichment confirmation - user confirms the enriched question
  const handleEnrichmentConfirm = (enrichedQuestion: string) => {
    setShowEnrichmentModal(false);
    setEnrichmentDetectionResult(null);

    if (!currentSession) return;

    // Continue with the enriched question
    setSending(true);
    continueWithQuestion(enrichedQuestion);
  };

  // Handle enrichment cancel - user cancels the operation
  const handleEnrichmentCancel = () => {
    setShowEnrichmentModal(false);
    setEnrichmentDetectionResult(null);
    setPendingOriginalQuestion('');
    setSending(false);
  };

  // Handle use original - user wants to send the original question as-is
  const handleEnrichmentUseOriginal = () => {
    setShowEnrichmentModal(false);
    setEnrichmentDetectionResult(null);

    if (!currentSession || !pendingOriginalQuestion) return;

    // Continue with the original question
    setSending(true);
    continueWithQuestion(pendingOriginalQuestion);
  };

  // Permission guard — users without ai_chat access cannot use this page
  if (!canAccessFeature('ai_chat')) {
    return <NoPermission />;
  }

  return (
    <div className="chat-page-container">
      {/* Session List Sidebar - 280px, Collapsible */}
      <div className={`chat-session-sidebar ${sessionSidebarCollapsed ? 'collapsed' : ''}`}>
        <div className="chat-session-header">
          <div className="chat-session-header-title">
            <MessageOutlined />
            <span>{t.nav?.chat || 'Conversations'}</span>
          </div>
          <div className="chat-session-header-actions">
            {!sessionSidebarCollapsed && (
              <Button
                type="primary"
                icon={<PlusOutlined />}
                size="small"
                onClick={createNewSession}
                loading={loading}
              >
                {t.aiDashboard?.newChat || 'New'}
              </Button>
            )}
            <Tooltip title={sessionSidebarCollapsed ? (t.common?.expand || 'Expand') : (t.common?.collapse || 'Collapse')}>
              <Button
                type="text"
                size="small"
                icon={sessionSidebarCollapsed ? <MenuUnfoldOutlined /> : <MenuFoldOutlined />}
                onClick={() => setSessionSidebarCollapsed(!sessionSidebarCollapsed)}
              />
            </Tooltip>
          </div>
        </div>
        {/* Session List - Hidden when collapsed */}
        {!sessionSidebarCollapsed && (
          <div className="chat-session-list">
            <GroupedSessionList
              sessions={sessions}
              currentSessionId={currentSession?.id}
              loading={sessionsLoading}
              onSelect={selectSession}
              onDelete={deleteSession}
              onCreateNew={createNewSession}
            />
          </div>
        )}
        {/* Collapsed Icons */}
        {sessionSidebarCollapsed && (
          <div className="chat-session-collapsed-icons">
            <Tooltip title={t.aiDashboard?.newChat || 'New Chat'} placement="right">
              <div
                className="chat-session-collapsed-icon"
                onClick={createNewSession}
              >
                <PlusOutlined />
              </div>
            </Tooltip>
            <Tooltip title={t.nav?.chat || 'Conversations'} placement="right">
              <div
                className="chat-session-collapsed-icon"
                onClick={() => setSessionSidebarCollapsed(false)}
              >
                <MessageOutlined />
              </div>
            </Tooltip>
          </div>
        )}
      </div>

      {/* Chat Main Area - Flex grow */}
      <div className="chat-main-area">
        {/* Chat Header */}
        <div className="chat-header">
          <div className="chat-header-title">
            <RobotOutlined />
            <span className="chat-header-title-text">
              {currentSession?.title || t.aiDashboard?.selectOrCreateConversation || 'Select or create a conversation'}
            </span>
            {currentSession?.workflow && (
              <Tag color="blue" style={{ marginLeft: 8 }}>{currentSession.workflow.name}</Tag>
            )}
            {currentSession?.workflow?.privacyMode && (
              <PrivacyBadge mode={currentSession.workflow.privacyMode} size="small" />
            )}
          </div>
          <div className="chat-header-actions">
            {currentSession && (
              <>
                <Tooltip title={enrichmentConfirmationEnabled
                  ? 'Follow-up confirmation enabled'
                  : 'Follow-up confirmation disabled'
                }>
                  <Switch
                    size="small"
                    checked={enrichmentConfirmationEnabled}
                    onChange={setEnrichmentConfirmationEnabled}
                    checkedChildren="✓"
                    unCheckedChildren="✗"
                    style={{ marginRight: 8 }}
                  />
                </Tooltip>
                <Tooltip title={t.aiDashboard?.changeWorkflow || 'Change Workflow'}>
                  <Button
                    type="text"
                    icon={<SettingOutlined />}
                    onClick={() => setShowWorkflowSelector(true)}
                  />
                </Tooltip>
              </>
            )}
          </div>
        </div>

        {/* Database Connection Warning Banner */}
        {currentSession?.workflowId && selectedWorkflowHasDb === false && (
          <Alert
            message={
              <Space>
                <DatabaseOutlined />
                <span>
                  {locale === 'zh-TW' || locale === 'zh-CN'
                    ? '資料庫連線未配置'
                    : 'Database Connection Not Configured'}
                </span>
              </Space>
            }
            description={
              locale === 'zh-TW' || locale === 'zh-CN'
                ? '此工作流程尚未配置資料庫連線。AI 生成的 SQL 查詢將無法執行。請聯絡管理員在工作流程設定中配置資料庫連線。'
                : 'This workflow does not have a database connection configured. SQL queries generated by AI cannot be executed. Please contact your administrator to configure a database connection in the workflow settings.'
            }
            type="warning"
            showIcon
            icon={<WarningOutlined />}
            style={{ margin: '0 16px 12px 16px', borderRadius: 8 }}
            action={
              <Button
                size="small"
                type="link"
                onClick={() => window.open(`/dashboard/workflows`, '_blank')}
              >
                {locale === 'zh-TW' || locale === 'zh-CN' ? '前往工作流程設定' : 'Go to Workflows'}
              </Button>
            }
          />
        )}

        {/* Messages Area */}
        <div className="chat-messages-area">
          {/* Insight Context Banner */}
          {insightContext && (
            <div
              style={{
                marginBottom: 16,
                padding: '12px 16px',
                borderRadius: 8,
                backgroundColor: isDark ? '#2a2a2a' : '#fff7e6',
                border: `1px solid ${insightContext.severity === 'critical' ? '#ff4d4f' : insightContext.severity === 'high' ? '#fa8c16' : '#faad14'}`,
              }}
            >
              <Space style={{ width: '100%', justifyContent: 'space-between' }}>
                <Space>
                  <ExclamationCircleOutlined
                    style={{
                      color: insightContext.severity === 'critical' ? '#ff4d4f' :
                             insightContext.severity === 'high' ? '#fa8c16' : '#faad14',
                      fontSize: 16
                    }}
                  />
                  <div>
                    <Text strong style={{ fontSize: 13 }}>
                      {(t.aiDashboard?.investigatingInsight || 'Investigating: {title}').replace('{title}', insightContext.title)}
                    </Text>
                    <br />
                    <Text type="secondary" style={{ fontSize: 12 }}>
                      {insightContext.description}
                    </Text>
                  </div>
                </Space>
                <Button
                  type="text"
                  size="small"
                  onClick={() => setInsightContext(null)}
                >
                  {t.aiDashboard?.dismiss || 'Dismiss'}
                </Button>
              </Space>
            </div>
          )}
          {!currentSession ? (
            <div
              style={{
                height: '100%',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                padding: 24,
              }}
            >
              <RobotOutlined style={{ fontSize: 64, color: '#1890ff', marginBottom: 24 }} />
              <Title level={4}>{t.aiDashboard?.welcomeToAiChat || 'Welcome to InsightVex AI'}</Title>
              <Text type="secondary" style={{ marginBottom: 24, textAlign: 'center' }}>
                {t.aiDashboard?.askQuestionsAboutData || 'Ask questions about your data in natural language'}
              </Text>
              <Button type="primary" onClick={createNewSession} icon={<PlusOutlined />} size="large">
                {t.aiDashboard?.startConversation || 'Start a conversation'}
              </Button>
            </div>
          ) : messages.length === 0 && !streamingMessage && !sending ? (
            <div
              style={{
                height: '100%',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                padding: 24,
              }}
            >
              {insightContext ? (
                <>
                  <ExclamationCircleOutlined
                    style={{
                      fontSize: 48,
                      color: insightContext.severity === 'critical' ? '#ff4d4f' :
                             insightContext.severity === 'high' ? '#fa8c16' : '#faad14',
                      marginBottom: 16
                    }}
                  />
                  <Title level={5} style={{ marginBottom: 8 }}>
                    {t.aiDashboard?.readyToInvestigate || 'Ready to Investigate'}
                  </Title>
                  <Text type="secondary" style={{ marginBottom: 16, textAlign: 'center', maxWidth: 400 }}>
                    {(t.aiDashboard?.askQuestionsAboutInsight || 'Ask questions about "{title}" to understand and resolve this issue.').replace('{title}', insightContext.title)}
                  </Text>
                </>
              ) : (
                <>
                  <RobotOutlined style={{ fontSize: 56, color: '#1890ff', marginBottom: 20 }} />
                  <Title level={4} style={{ marginBottom: 8 }}>
                    {t.aiDashboard?.howCanIHelp || 'How can I help you today?'}
                  </Title>
                  <Text type="secondary" style={{ marginBottom: 24, textAlign: 'center', maxWidth: 400 }}>
                    {t.aiDashboard?.askAnythingAboutData || 'Ask anything about your data, and I\'ll help you find insights.'}
                  </Text>
                  <SuggestedPrompts
                    workflowId={currentSession?.workflowId}
                    onSelect={handlePromptSelect}
                  />
                </>
              )}
            </div>
          ) : (
            <>
              {messages.map((msg, index) => (
                <MessageBubble
                  key={index}
                  message={msg}
                  showTimestamp
                  showPrivacyBadge
                  showActions={msg.role === 'assistant'}
                  onRegenerate={msg.role === 'assistant' ? () => handleRegenerate(index) : undefined}
                  onFeedback={msg.role === 'assistant' ? (type) => handleFeedback(index, type) : undefined}
                  actions={messageActions[index]}
                  onActionDryRun={handleActionDryRun}
                  onActionExecute={(id) => handleActionExecute(id)}
                  onActionCancel={handleActionCancel}
                />
              ))}
              {/* Streaming Progress Indicator */}
              {sending && useStreaming && currentStep && (
                <StreamingIndicator currentStep={currentStep} />
              )}
              {/* Streaming Content Preview */}
              {sending && streamingMessage && (
                <MessageBubble
                  message={{
                    role: 'assistant',
                    content: streamingMessage,
                    timestamp: new Date().toISOString(),
                  }}
                  isStreaming
                  showTimestamp={false}
                  showActions={false}
                />
              )}
              {/* Fallback ThinkingIndicator for non-streaming */}
              {sending && !useStreaming && <ThinkingIndicator currentStep={currentStep || 'analyzing'} />}
              <div ref={messagesEndRef} />
            </>
          )}
        </div>

        {/* Input Area */}
        <div className="chat-input-area">
          {currentSession && (
            <EnhancedChatInput
              value={inputValue}
              onChange={setInputValue}
              onSend={sendMessage}
              onCancel={handleCancelSend}
              disabled={!currentSession}
              loading={sending}
              showQuickPrompts={false}
            />
          )}
        </div>
      </div>

      {/* Insights Panel - 360px Collapsible */}
      <div className={`chat-insights-panel ${insightsPanelCollapsed ? 'collapsed' : ''}`}>
        {/* Panel Header */}
        <div className="chat-insights-header">
          <div className="chat-insights-header-title">
            <BulbOutlined />
            <span>{t.aiDashboard?.insights || 'Insights'}</span>
          </div>
          <Tooltip title={insightsPanelCollapsed ? (t.common?.expand || 'Expand') : (t.common?.collapse || 'Collapse')}>
            <Button
              type="text"
              size="small"
              icon={insightsPanelCollapsed ? <MenuUnfoldOutlined /> : <MenuFoldOutlined />}
              onClick={() => setInsightsPanelCollapsed(!insightsPanelCollapsed)}
            />
          </Tooltip>
        </div>

        {/* Panel Content - Hidden when collapsed */}
        {!insightsPanelCollapsed && (
          <div className="chat-insights-content">
            {/* Quick Actions */}
            <QuickActionsBar
              onQuickAction={handleQuickAction}
              disabled={sending || !currentSession}
              workflowId={currentSession?.workflowId}
              showSections={false}
            />

            {/* Suggested Follow-ups */}
            {suggestedFollowUps.length > 0 && (
              <SuggestedFollowUps
                suggestions={suggestedFollowUps}
                onSelectSuggestion={handleSuggestionSelect}
                disabled={sending || !currentSession}
              />
            )}

            {/* Colleagues Activity */}
            <div style={{ padding: '0 16px' }}>
              <ColleaguesViewing
                workflowId={currentSession?.workflowId}
                compact
                maxItems={5}
                style={{ marginBottom: 8 }}
              />
              <Divider style={{ margin: '12px 0' }} />
            </div>

            {/* Active Insights */}
            <div style={{ padding: '0 16px 16px' }}>
              <ActiveInsightsCard
                fetchFromApi
                workflowId={currentSession?.workflowId}
                existingSessionId={currentSession?.id}
                maxItems={4}
                title={t.aiDashboard?.activeInsights || 'Active Insights'}
                onInvestigationComplete={refreshCurrentSessionMessages}
              />
            </div>
          </div>
        )}

        {/* Collapsed Icons */}
        {insightsPanelCollapsed && (
          <div className="chat-insights-collapsed-icons">
            <Tooltip title={t.aiDashboard?.insights || 'Insights'} placement="left">
              <div
                className="chat-insights-collapsed-icon"
                onClick={() => setInsightsPanelCollapsed(false)}
              >
                <BulbOutlined />
              </div>
            </Tooltip>
          </div>
        )}
      </div>

      {/* Workflow Selector Modal */}
      <WorkflowSelector
        open={showWorkflowSelector}
        currentWorkflowId={currentSession?.workflowId}
        onSelect={handleWorkflowChange}
        onCancel={() => setShowWorkflowSelector(false)}
        title={t.aiDashboard?.changeWorkflow || 'Change Workflow'}
      />

      {/* Question Enrichment Confirmation Modal */}
      <QuestionEnrichmentModal
        open={showEnrichmentModal}
        originalQuestion={pendingOriginalQuestion}
        detectionResult={enrichmentDetectionResult}
        onConfirm={handleEnrichmentConfirm}
        onCancel={handleEnrichmentCancel}
        onUseOriginal={handleEnrichmentUseOriginal}
        loading={sending}
      />

      {/* Actionable AI Confirm Modal */}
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
    </div>
  );
}
