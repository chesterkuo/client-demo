/**
 * OtpInputCard.tsx
 *
 * Inline OTP input card shown in the webchat page when the agent triggers
 * email verification (SSE event: verification_prompt).
 *
 * Props:
 *  - tenantSlug: used to construct the verify/confirm endpoint URL
 *  - sessionId: webchat session ID (sent in the confirm request body)
 *  - expiresAt: ISO string from the SSE event — drives the countdown
 *  - ttlMinutes: informational (used for initial display); actual deadline = expiresAt
 *  - onSuccess: called after a successful confirm response
 *  - onCancel: called when the user dismisses the card
 *
 * No i18n hook is imported — this page is a standalone public page that
 * does not have the react-i18next Provider in its subtree. English strings
 * are inlined directly. The OTP text is short and unlikely to need runtime
 * locale switching at the chat layer.
 */

import { useState, useEffect, useRef, useCallback } from 'react';
import { Button, Input, Typography, Alert, Space } from 'antd';
import type { InputRef } from 'antd';

const { Text } = Typography;

// ---------------------------------------------------------------------------
// Pure helper functions (exported for unit tests)
// ---------------------------------------------------------------------------

/**
 * Format remaining seconds as "MM:SS".
 * Exported so unit tests can exercise the pure function without mounting the component.
 */
export function formatCountdown(totalSeconds: number): string {
  if (totalSeconds <= 0) return '00:00';
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

/**
 * Whether the resend button should be available.
 * Resend is gated to 60 s after the last request (server rate-limit window).
 */
export function isResendAvailable(elapsedSeconds: number): boolean {
  return elapsedSeconds >= 60;
}

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface OtpInputCardProps {
  tenantSlug: string;
  sessionId: string;
  expiresAt: string;    // ISO string
  ttlMinutes: number;
  onSuccess: () => void;
  onCancel: () => void;
}

type ErrorKind = 'expired' | 'wrong' | 'locked' | 'notfound' | 'network' | null;

// ---------------------------------------------------------------------------
// API call helper
// ---------------------------------------------------------------------------

const API_BASE = typeof window !== 'undefined' ? window.location.origin : 'http://localhost:3000';

interface ConfirmResponse {
  ok: boolean;
  status: number;
  attempts?: number;
}

async function callConfirm(
  tenantSlug: string,
  sessionId: string,
  otp: string,
): Promise<ConfirmResponse> {
  const url = `${API_BASE}/api/v1/channelvex/webhook/webchat/${tenantSlug}/verify/confirm`;
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ sessionId, otp }),
  });
  let attempts: number | undefined;
  try {
    const body = await res.json() as { data?: { attemptsRemaining?: number }; error?: { attemptsRemaining?: number } };
    const remaining = body?.data?.attemptsRemaining ?? body?.error?.attemptsRemaining;
    if (typeof remaining === 'number') {
      attempts = 5 - remaining;
    }
  } catch { /* ignore parse failures */ }
  return { ok: res.ok, status: res.status, attempts };
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export function OtpInputCard({
  tenantSlug,
  sessionId,
  expiresAt,
  onSuccess,
  onCancel,
}: OtpInputCardProps) {
  const [otp, setOtp] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorKind, setErrorKind] = useState<ErrorKind>(null);
  const [errorAttempts, setErrorAttempts] = useState<number | undefined>(undefined);
  const [remainingSeconds, setRemainingSeconds] = useState<number>(() => {
    const diff = Math.floor((new Date(expiresAt).getTime() - Date.now()) / 1000);
    return Math.max(0, diff);
  });
  const [elapsedSinceRequest, setElapsedSinceRequest] = useState(0);

  // Ref for the OTP input so we can focus it on mount
  const inputRef = useRef<InputRef>(null);

  // Focus input on mount
  useEffect(() => {
    inputRef.current?.focus?.();
  }, []);

  // Countdown timer — ticks every second
  useEffect(() => {
    if (remainingSeconds <= 0) return;
    const tick = setInterval(() => {
      setRemainingSeconds(prev => {
        const next = prev - 1;
        return next < 0 ? 0 : next;
      });
      setElapsedSinceRequest(prev => prev + 1);
    }, 1000);
    return () => clearInterval(tick);
  }, [remainingSeconds]);

  const isExpired = remainingSeconds <= 0;
  const canResend = isResendAvailable(elapsedSinceRequest);

  const handleOtpChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value.replace(/\D/g, '').slice(0, 6);
    setOtp(val);
    setErrorKind(null);
  }, []);

  const handleSubmit = useCallback(async () => {
    if (otp.length !== 6 || submitting || isExpired) return;
    setSubmitting(true);
    setErrorKind(null);
    try {
      const result = await callConfirm(tenantSlug, sessionId, otp);
      if (result.ok) {
        onSuccess();
      } else if (result.status === 410) {
        setErrorKind('expired');
      } else if (result.status === 404) {
        setErrorKind('notfound');
      } else if (result.status === 429) {
        setErrorKind('locked');
      } else if (result.status === 400) {
        setErrorKind('wrong');
        setErrorAttempts(result.attempts);
      } else {
        setErrorKind('network');
      }
    } catch {
      setErrorKind('network');
    } finally {
      setSubmitting(false);
    }
  }, [otp, submitting, isExpired, tenantSlug, sessionId, onSuccess]);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') handleSubmit();
  };

  const handleResend = useCallback(() => {
    // Resend is a UX shortcut — user can type the same message that triggered
    // the original request_verification tool call. For now, dismiss the card
    // so the user can type a new request. A future task may wire a direct
    // POST to the resend endpoint.
    onCancel();
  }, [onCancel]);

  // Error message lookup
  const errorMessage = (() => {
    if (!errorKind) return null;
    switch (errorKind) {
      case 'expired':  return 'Code expired — please resend';
      case 'wrong':    return errorAttempts !== undefined
        ? `Wrong code — ${errorAttempts}/5 attempts used`
        : 'Wrong code — please try again';
      case 'locked':   return 'Too many failed attempts. Please request a new code.';
      case 'notfound': return 'No pending verification — please request a code first';
      case 'network':  return 'Network error — please try again';
    }
  })();

  return (
    <div
      style={{
        margin: '8px 0',
        padding: '16px',
        background: '#f9f9ff',
        borderRadius: 12,
        border: '1px solid #d0d0ff',
        maxWidth: '100%',
      }}
    >
      <Space direction="vertical" style={{ width: '100%' }} size={12}>
        {/* Title */}
        <Text strong style={{ fontSize: 14 }}>
          Enter your verification code
        </Text>

        {/* OTP single input (6 chars) */}
        <Input
          ref={inputRef}
          value={otp}
          onChange={handleOtpChange}
          onKeyDown={handleKeyDown}
          placeholder="6-digit code"
          maxLength={6}
          inputMode="numeric"
          pattern="[0-9]*"
          disabled={submitting || isExpired}
          style={{
            letterSpacing: '0.4em',
            fontSize: 20,
            fontWeight: 600,
            textAlign: 'center',
            borderRadius: 8,
          }}
          size="large"
        />

        {/* Countdown or expired notice */}
        {isExpired ? (
          <Text type="danger" style={{ fontSize: 12 }}>
            Code expired
          </Text>
        ) : (
          <Text type="secondary" style={{ fontSize: 12 }}>
            Expires in {formatCountdown(remainingSeconds)}
          </Text>
        )}

        {/* Error alert */}
        {errorMessage && (
          <Alert
            type="error"
            message={errorMessage}
            showIcon
            style={{ padding: '4px 12px', fontSize: 13 }}
          />
        )}

        {/* Actions */}
        <Space>
          <Button
            type="primary"
            onClick={handleSubmit}
            disabled={otp.length !== 6 || submitting || isExpired}
            loading={submitting}
            style={{ borderRadius: 8 }}
          >
            Verify
          </Button>

          {canResend ? (
            <Button
              onClick={handleResend}
              disabled={submitting}
              style={{ borderRadius: 8 }}
            >
              Resend Code
            </Button>
          ) : (
            <Text type="secondary" style={{ fontSize: 12 }}>
              Resend available in {Math.max(0, 60 - elapsedSinceRequest)}s
            </Text>
          )}

          <Button
            onClick={onCancel}
            disabled={submitting}
            type="text"
            style={{ color: '#888' }}
          >
            Dismiss
          </Button>
        </Space>
      </Space>
    </div>
  );
}
