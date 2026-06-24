/**
 * useChatStream Hook
 * Custom hook for SSE chat streaming with connection management
 */

import { useState, useCallback, useRef, useEffect } from 'react';
import type { ChatMessage, SSEChatEvent, PrivacyMode } from '@/lib/api';
import type { FollowUpType, FollowUpDetectionResult } from '../components/QuestionEnrichmentModal';

export type StreamingStep =
  | 'idle'
  | 'connecting'
  | 'detecting'
  | 'enriching'
  | 'awaiting_confirmation'
  | 'selecting'
  | 'validating'
  | 'executing'
  | 'transforming'
  | 'aggregating'
  | 'action_detected'
  | 'complete'
  | 'error';

export interface EnrichmentData {
  originalQuestion: string;
  enrichedQuestion: string;
  requiresConfirmation: boolean;
  followUpType: FollowUpType;
  confidence: number;
  detectedKeywords: string[];
  referencedQuery?: {
    question: string;
    topics?: string[];
  };
}

export interface ActionProposalSummary {
  id: string;
  actionType: 'sql_write' | 'knowledge_update';
  title: string;
  description: string;
  reasoning: string;
  severity: 'low' | 'medium' | 'high' | 'critical';
  status: string;
}

export interface ChatStreamState {
  isStreaming: boolean;
  streamingContent: string;
  currentStep: StreamingStep;
  error: string | null;
  workflowId: string | null;
  privacyMode: string | null;
  suggestions: string[];
  enrichmentData: EnrichmentData | null;
  actions: ActionProposalSummary[];
}

export interface UseChatStreamOptions {
  baseUrl?: string;
  onMessage?: (message: ChatMessage) => void;
  onComplete?: (response: any) => void;
  onError?: (error: string) => void;
  onStepChange?: (step: StreamingStep) => void;
  onEnrichmentConfirmation?: (data: EnrichmentData) => void;
  onActionsDetected?: (actions: ActionProposalSummary[], fromHistory?: boolean) => void;
  /** Skip enrichment/follow-up detection on initial request (saves a round-trip when confirmation is disabled) */
  skipEnrichment?: boolean;
}

export interface UseChatStreamReturn {
  state: ChatStreamState;
  sendMessage: (sessionId: string, question: string) => void;
  continueWithQuestion: (question: string) => void;
  cancel: () => void;
  reset: () => void;
}

const initialState: ChatStreamState = {
  isStreaming: false,
  streamingContent: '',
  currentStep: 'idle',
  error: null,
  workflowId: null,
  privacyMode: null,
  suggestions: [],
  enrichmentData: null,
  actions: [],
};

export function useChatStream(options: UseChatStreamOptions = {}): UseChatStreamReturn {
  const {
    baseUrl = import.meta.env.VITE_API_URL || '/api',
    onMessage,
    onComplete,
    onError,
    onStepChange,
    onEnrichmentConfirmation,
    onActionsDetected,
    skipEnrichment = false,
  } = options;

  const [state, setState] = useState<ChatStreamState>(initialState);
  const abortControllerRef = useRef<AbortController | null>(null);
  const eventSourceRef = useRef<EventSource | null>(null);
  const currentSessionRef = useRef<string | null>(null);
  const pendingQuestionRef = useRef<string | null>(null);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      cancel();
    };
  }, []);

  // Update step and notify
  const setStep = useCallback((step: StreamingStep) => {
    setState((prev) => ({ ...prev, currentStep: step }));
    onStepChange?.(step);
  }, [onStepChange]);

  // Cancel ongoing request
  const cancel = useCallback(() => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }
    if (eventSourceRef.current) {
      eventSourceRef.current.close();
      eventSourceRef.current = null;
    }
    setState((prev) => ({
      ...prev,
      isStreaming: false,
      currentStep: 'idle',
    }));
  }, []);

  // Reset state
  const reset = useCallback(() => {
    cancel();
    setState(initialState);
  }, [cancel]);

  // Continue with a confirmed/modified question after enrichment
  const continueWithQuestion = useCallback((question: string) => {
    const sessionId = currentSessionRef.current;
    if (!sessionId) {
      onError?.('No active session');
      return;
    }

    // Clear enrichment data and resend with the confirmed question
    setState((prev) => ({
      ...prev,
      enrichmentData: null,
    }));

    // Re-send the message with the confirmed question, skip enrichment to prevent loop
    sendMessageInternal(sessionId, question, true);
  }, []);

  // Internal send message function
  const sendMessageInternal = useCallback(async (sessionId: string, question: string, skipEnrichment: boolean = false) => {
    // Store session ID for potential continuation
    currentSessionRef.current = sessionId;
    pendingQuestionRef.current = question;

    // Reset state for new message
    setState({
      ...initialState,
      isStreaming: true,
      currentStep: 'connecting',
    });

    const token = localStorage.getItem('token');
    if (!token) {
      setState((prev) => ({
        ...prev,
        isStreaming: false,
        currentStep: 'error',
        error: 'Not authenticated',
      }));
      onError?.('Not authenticated');
      return;
    }

    // Create abort controller
    abortControllerRef.current = new AbortController();

    try {
      // Use fetch with ReadableStream for SSE
      const response = await fetch(`${baseUrl}/chat/sessions/${sessionId}/messages/stream`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
          'Accept': 'text/event-stream',
        },
        body: JSON.stringify({ question, skipEnrichment }),
        signal: abortControllerRef.current.signal,
      });

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }

      const reader = response.body?.getReader();
      if (!reader) {
        throw new Error('No response body');
      }

      const decoder = new TextDecoder();
      let buffer = '';
      let fullContent = '';

      setStep('executing');

      while (true) {
        const { done, value } = await reader.read();

        if (done) {
          console.log('[useChatStream] Reader done - stream ended');
          break;
        }

        buffer += decoder.decode(value, { stream: true });

        // Process SSE events in buffer
        const lines = buffer.split('\n');
        buffer = lines.pop() || ''; // Keep incomplete line in buffer

        for (const line of lines) {
          if (line.startsWith('data: ')) {
            const data = line.slice(6).trim();

            if (data === '[DONE]') {
              // Stream complete
              setStep('complete');
              setState((prev) => ({
                ...prev,
                isStreaming: false,
              }));

              // Create final message
              const finalMessage: ChatMessage = {
                role: 'assistant',
                content: fullContent,
                timestamp: new Date().toISOString(),
                metadata: {
                  workflowId: state.workflowId || undefined,
                  privacyMode: (state.privacyMode as PrivacyMode) || undefined,
                },
              };
              onMessage?.(finalMessage);
              onComplete?.({ content: fullContent });
              continue;
            }

            try {
              const event = JSON.parse(data) as any;

              // Handle backend event format: { type, data, timestamp }
              const eventType = event.type;
              const eventData = event.data || {};
              console.log('[useChatStream] Event received:', eventType);

              switch (eventType) {
                case 'start':
                  // Session started
                  setStep('connecting');
                  break;

                case 'step':
                  // Update current step (legacy format)
                  if (event.step) {
                    setStep(event.step as StreamingStep);
                  }
                  break;

                case 'follow_up_detected':
                  setStep('detecting');
                  break;

                case 'question_enriched':
                  // Check if confirmation is required
                  if (eventData.requiresConfirmation) {
                    const enrichmentData: EnrichmentData = {
                      originalQuestion: eventData.original || pendingQuestionRef.current || '',
                      enrichedQuestion: eventData.enriched || eventData.original || '',
                      requiresConfirmation: true,
                      followUpType: eventData.followUpType || 'none',
                      confidence: eventData.confidence || 0.5,
                      detectedKeywords: eventData.detectedKeywords || [],
                      referencedQuery: eventData.referencedQuery,
                    };

                    setStep('awaiting_confirmation');
                    setState((prev) => ({
                      ...prev,
                      enrichmentData,
                      isStreaming: false, // Pause streaming while waiting for confirmation
                    }));

                    // Notify the component that confirmation is needed
                    // If callback auto-continues (calls continueWithQuestion), a new stream starts
                    // If callback shows modal, user will manually continue later
                    onEnrichmentConfirmation?.(enrichmentData);

                    // Don't call cancel() here - if callback auto-continued, it would abort the new stream
                    // The server closes the old stream after sending question_enriched event
                    return;
                  }
                  setStep('enriching');
                  break;

                case 'workflow_selected':
                  setStep('selecting');
                  setState((prev) => ({
                    ...prev,
                    workflowId: eventData.workflowId || prev.workflowId,
                  }));
                  break;

                case 'privacy_validated':
                  setStep('validating');
                  setState((prev) => ({
                    ...prev,
                    privacyMode: eventData.mode || prev.privacyMode,
                  }));
                  break;

                case 'executing':
                  setStep('executing');
                  break;

                case 'analyzing':
                  setStep('transforming');  // LLM is analyzing SQL results
                  break;

                case 'content':
                  // Append content (legacy format)
                  if (event.content) {
                    fullContent += event.content;
                    setState((prev) => ({
                      ...prev,
                      streamingContent: fullContent,
                    }));
                  }
                  break;

                case 'metadata':
                  // Update metadata (legacy format)
                  setState((prev) => ({
                    ...prev,
                    workflowId: event.workflowId || prev.workflowId,
                    privacyMode: event.privacyMode || prev.privacyMode,
                  }));
                  break;

                case 'suggestions':
                  // Update suggestions (legacy format)
                  if (event.suggestions) {
                    setState((prev) => ({
                      ...prev,
                      suggestions: event.suggestions || [],
                    }));
                  }
                  break;

                case 'error':
                  // Handle error
                  const errorMsg = eventData.userMessage || eventData.message || event.error || 'Unknown error';
                  setState((prev) => ({
                    ...prev,
                    isStreaming: false,
                    currentStep: 'error',
                    error: errorMsg,
                  }));
                  onError?.(errorMsg);
                  return;

                case 'complete':
                  // Stream complete - extract response content from backend format
                  const responseContent = eventData.response?.content || event.content || fullContent;
                  const responseWorkflowId = eventData.response?.workflowId || eventData.workflowId || state.workflowId;
                  const responsePrivacyMode = eventData.response?.privacyMode || eventData.privacyMode || state.privacyMode;
                  const chartData = eventData.response?.chartData;
                  const sqlQuery = eventData.response?.sqlQuery;

                  setStep('complete');
                  setState((prev) => ({
                    ...prev,
                    isStreaming: false,
                    streamingContent: responseContent,
                  }));

                  const completeMessage: ChatMessage = {
                    role: 'assistant',
                    content: responseContent,
                    timestamp: new Date().toISOString(),
                    metadata: {
                      workflowId: responseWorkflowId || undefined,
                      privacyMode: (responsePrivacyMode || undefined) as PrivacyMode | undefined,
                      chartData,
                      sqlQuery,
                    },
                  };
                  onMessage?.(completeMessage);
                  onComplete?.(eventData);
                  break;

                case 'actionable:detected':
                  // Actionable AI actions detected in response
                  const detectedActions = eventData.actions || [];
                  if (detectedActions.length > 0) {
                    setState((prev) => ({
                      ...prev,
                      actions: detectedActions,
                    }));
                    onActionsDetected?.(detectedActions, eventData.fromHistory);
                  }
                  break;
              }
            } catch (parseError) {
              // If not JSON, treat as raw content
              if (data && data !== '[DONE]') {
                fullContent += data;
                setState((prev) => ({
                  ...prev,
                  streamingContent: fullContent,
                }));
              }
            }
          }
        }
      }

      // Finalize if not already done
      if (state.isStreaming) {
        setStep('complete');
        setState((prev) => ({
          ...prev,
          isStreaming: false,
        }));

        if (fullContent) {
          const finalMessage: ChatMessage = {
            role: 'assistant',
            content: fullContent,
            timestamp: new Date().toISOString(),
          };
          onMessage?.(finalMessage);
          onComplete?.({ content: fullContent });
        }
      }

    } catch (error: any) {
      if (error.name === 'AbortError') {
        // Request was cancelled
        setState((prev) => ({
          ...prev,
          isStreaming: false,
          currentStep: 'idle',
        }));
        return;
      }

      const errorMsg = error.message || 'Failed to send message';
      setState((prev) => ({
        ...prev,
        isStreaming: false,
        currentStep: 'error',
        error: errorMsg,
      }));
      onError?.(errorMsg);
    }
  }, [baseUrl, onMessage, onComplete, onError, onEnrichmentConfirmation, setStep, cancel, state.workflowId, state.privacyMode]);

  // Public sendMessage that cancels any existing request first
  const sendMessage = useCallback((sessionId: string, question: string) => {
    // Cancel any existing request
    cancel();
    // Use skipEnrichment option to skip follow-up detection (saves a round-trip)
    sendMessageInternal(sessionId, question, skipEnrichment);
  }, [cancel, sendMessageInternal, skipEnrichment]);

  return {
    state,
    sendMessage,
    continueWithQuestion,
    cancel,
    reset,
  };
}

export default useChatStream;
