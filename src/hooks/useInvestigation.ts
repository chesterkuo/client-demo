/**
 * useInvestigation Hook
 * Unified investigation flow with progress tracking via SSE
 *
 * Usage:
 * const { investigate, progress, isInvestigating, error } = useInvestigation();
 * await investigate(insight, { existingSessionId: currentSession?.id });
 */

import { useState, useCallback, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { message } from 'antd';
import { useApp } from '@/contexts/AppContext';
import type { ActiveInsight } from '@/lib/api';

export type InvestigationStep =
  | 'idle'
  | 'preparing'
  | 'generating_query'
  | 'fetching_data'
  | 'analyzing'
  | 'complete'
  | 'error';

export interface InvestigationProgress {
  step: InvestigationStep;
  stepNumber: number;
  totalSteps: number;
  message: string;
  data?: any;
}

export interface InvestigationResult {
  sessionId: string;
  workflowId?: string;
  isNewSession: boolean;
  dataRetrievalQuestion?: string;
  retrievedData?: string;
  analysis?: string;
}

export interface InvestigateOptions {
  /** If provided, add investigation to existing session instead of creating new */
  existingSessionId?: string;
  /** If true, navigate to chat after completion. Default: true */
  navigateOnComplete?: boolean;
  /** Callback when investigation completes */
  onComplete?: (result: InvestigationResult) => void;
  /** Callback when investigation fails */
  onError?: (error: string) => void;
}

const STEP_LABELS: Record<InvestigationStep, string> = {
  idle: '',
  preparing: 'Preparing investigation...',
  generating_query: 'Generating data query...',
  fetching_data: 'Fetching data from database...',
  analyzing: 'Analyzing data with AI...',
  complete: 'Investigation complete',
  error: 'Investigation failed',
};

const STEP_LABELS_ZH: Record<InvestigationStep, string> = {
  idle: '',
  preparing: '準備調查中...',
  generating_query: '生成數據查詢...',
  fetching_data: '從資料庫獲取數據...',
  analyzing: '使用 AI 分析數據...',
  complete: '調查完成',
  error: '調查失敗',
};

export function useInvestigation() {
  const navigate = useNavigate();
  const { locale, t } = useApp();
  const [isInvestigating, setIsInvestigating] = useState(false);
  const [progress, setProgress] = useState<InvestigationProgress>({
    step: 'idle',
    stepNumber: 0,
    totalSteps: 4,
    message: '',
  });
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<InvestigationResult | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);

  // Get localized step label
  const getStepLabel = useCallback(
    (step: InvestigationStep) => {
      if (locale.startsWith('zh')) {
        return STEP_LABELS_ZH[step] || STEP_LABELS[step];
      }
      return STEP_LABELS[step];
    },
    [locale]
  );

  const investigate = useCallback(
    async (insight: ActiveInsight, options: InvestigateOptions = {}) => {
      const { existingSessionId, navigateOnComplete = true, onComplete, onError } = options;

      // Reset state
      setIsInvestigating(true);
      setError(null);
      setResult(null);
      setProgress({
        step: 'preparing',
        stepNumber: 1,
        totalSteps: 4,
        message: getStepLabel('preparing'),
      });

      // Create abort controller for cancellation
      abortControllerRef.current = new AbortController();

      try {
        const token = localStorage.getItem('token');
        const apiUrl = import.meta.env.VITE_API_URL || 'http://localhost:3000/api';

        // Start SSE connection
        const response = await fetch(`${apiUrl}/insights/${insight.id}/investigate/stream`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            workflowId: insight.workflowId,
            insightTitle: insight.title,
            insightDescription: insight.description,
            insightSeverity: insight.severity,
            metricName: insight.metric?.name,
            currentValue: insight.metric?.currentValue,
            expectedValue: insight.metric?.expectedValue,
            changePercent: insight.metric?.deviation,
            existingSessionId,
            locale, // Pass user locale for response language
          }),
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
        let finalResult: InvestigationResult | null = null;

        while (true) {
          const { done, value } = await reader.read();

          if (done) break;

          buffer += decoder.decode(value, { stream: true });

          // Process complete SSE messages
          const lines = buffer.split('\n');
          buffer = lines.pop() || ''; // Keep incomplete line in buffer

          for (const line of lines) {
            if (line.startsWith('data: ')) {
              const data = line.slice(6).trim();

              if (data === '[DONE]') {
                // Stream complete
                continue;
              }

              try {
                const event = JSON.parse(data);

                if (event.type === 'progress') {
                  setProgress({
                    step: event.step,
                    stepNumber: event.stepNumber,
                    totalSteps: event.totalSteps,
                    message: event.message || getStepLabel(event.step),
                    data: event.data,
                  });
                } else if (event.type === 'complete') {
                  finalResult = {
                    sessionId: event.sessionId,
                    workflowId: event.workflowId,
                    isNewSession: event.isNewSession,
                    dataRetrievalQuestion: event.dataRetrievalQuestion,
                    retrievedData: event.retrievedData,
                    analysis: event.analysis,
                  };
                  setResult(finalResult);
                  setProgress({
                    step: 'complete',
                    stepNumber: 4,
                    totalSteps: 4,
                    message: getStepLabel('complete'),
                    data: finalResult,
                  });
                } else if (event.type === 'error') {
                  throw new Error(event.message || 'Investigation failed');
                }
              } catch (parseError) {
                // Ignore JSON parse errors for incomplete messages
                if (data !== '' && !data.startsWith('{')) {
                  console.warn('Failed to parse SSE message:', data);
                }
              }
            }
          }
        }

        // Handle completion
        if (finalResult) {
          message.success(
            t.insights?.investigationCompleted ||
              t.common?.investigationCompleted ||
              'Investigation completed'
          );

          onComplete?.(finalResult);

          if (navigateOnComplete) {
            navigate(`/dashboard/chat?session=${finalResult.sessionId}`);
          }
        } else {
          throw new Error('Investigation completed without result');
        }
      } catch (err: any) {
        if (err.name === 'AbortError') {
          // Cancelled by user
          setProgress({
            step: 'idle',
            stepNumber: 0,
            totalSteps: 4,
            message: '',
          });
          return;
        }

        const errorMessage = err.message || 'Investigation failed';
        setError(errorMessage);
        setProgress({
          step: 'error',
          stepNumber: 0,
          totalSteps: 4,
          message: errorMessage,
        });

        message.error(
          t.insights?.investigationError ||
            t.common?.failedToStartInvestigation ||
            errorMessage
        );

        onError?.(errorMessage);
      } finally {
        setIsInvestigating(false);
        abortControllerRef.current = null;
      }
    },
    [navigate, getStepLabel, t]
  );

  const cancel = useCallback(() => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }
  }, []);

  const reset = useCallback(() => {
    setIsInvestigating(false);
    setError(null);
    setResult(null);
    setProgress({
      step: 'idle',
      stepNumber: 0,
      totalSteps: 4,
      message: '',
    });
  }, []);

  return {
    investigate,
    cancel,
    reset,
    isInvestigating,
    progress,
    error,
    result,
    getStepLabel,
  };
}

export default useInvestigation;
