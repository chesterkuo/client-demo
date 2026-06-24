/**
 * PairingCodeCard.tsx
 *
 * Inline pairing code card shown in the webchat page when the user wants to
 * also receive notifications on LINE, Telegram, or WhatsApp.
 *
 * Flow:
 *  1. On mount: POST /api/v1/channelvex/webhook/:tenantSlug/binding-codes
 *  2. Response: { ok, code, expiresAt, targetChannel }
 *  3. Display: monospace code + copy button + "bind <code>" instruction +
 *              5-min countdown; optionally a QR (qrcode.react is present)
 *  4. On expiry: show "Code expired" + close button
 *
 * Deep-link limitation (Phase 2):
 *   Per-channel bot handles (LINE basic ID, WA phone, TG username) are NOT
 *   available in the current tenant config response. The component therefore
 *   renders the bind instruction as plain text ("Send 'bind <code>' to our bot")
 *   so the user can copy the code and paste it themselves.
 *   Task follow-up: expose bot handles via the /config endpoint so we can
 *   generate `https://line.me/R/oaMessage/...`, `https://wa.me/...`, etc.
 *
 * QR code:
 *   qrcode.react is present in client/package.json so we render a QR for the
 *   bind text "bind <code>". This lets mobile users scan it and copy the text.
 */

import { useState, useEffect, useCallback } from 'react';
import { Button, Typography, Alert, Space, Spin, Tag } from 'antd';
import { CopyOutlined, CheckOutlined, CloseOutlined } from '@ant-design/icons';
import { QRCodeSVG } from 'qrcode.react';
import { formatCountdown } from './OtpInputCard';

const { Text } = Typography;

// ---------------------------------------------------------------------------
// Pure helper functions (exported for unit tests)
// ---------------------------------------------------------------------------

/**
 * Build the canonical "bind <code>" text the user sends to the bot.
 * Exported for unit tests.
 */
export function buildBindText(code: string): string {
  return `bind ${code}`;
}

/**
 * Whether the given ISO timestamp has passed `now` (or Date.now() if omitted).
 * Exported for unit tests.
 */
export function isExpired(expiresAt: string, now?: number): boolean {
  const deadline = new Date(expiresAt).getTime();
  return (now ?? Date.now()) >= deadline;
}

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface PairingCodeCardProps {
  tenantSlug: string;
  sessionId: string;
  targetChannel: 'line' | 'whatsapp_cloud' | 'telegram';
  onClose?: () => void;
}

interface BindingCodeResponse {
  ok: boolean;
  code: string;
  expiresAt: string;
  targetChannel: string;
}

type FetchState = 'loading' | 'success' | 'error_quota' | 'error_generic';

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

const API_BASE = typeof window !== 'undefined' ? window.location.origin : 'http://localhost:3000';

const CHANNEL_LABEL: Record<PairingCodeCardProps['targetChannel'], string> = {
  line: 'LINE',
  whatsapp_cloud: 'WhatsApp',
  telegram: 'Telegram',
};

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export function PairingCodeCard({
  tenantSlug,
  sessionId,
  targetChannel,
  onClose,
}: PairingCodeCardProps) {
  const [fetchState, setFetchState] = useState<FetchState>('loading');
  const [code, setCode] = useState<string>('');
  const [expiresAt, setExpiresAt] = useState<string>('');
  const [remainingSeconds, setRemainingSeconds] = useState<number>(0);
  const [copied, setCopied] = useState(false);

  // Fetch the binding code on mount
  const fetchCode = useCallback(async () => {
    setFetchState('loading');
    try {
      const url = `${API_BASE}/api/v1/channelvex/webhook/${tenantSlug}/binding-codes`;
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sessionId, targetChannel }),
      });

      if (res.status === 429) {
        setFetchState('error_quota');
        return;
      }

      if (!res.ok) {
        setFetchState('error_generic');
        return;
      }

      const body = await res.json() as { data?: BindingCodeResponse } & Partial<BindingCodeResponse>;
      // Support both { data: {...} } and flat response shapes
      const payload: BindingCodeResponse = body.data ?? (body as BindingCodeResponse);

      if (!payload.code || !payload.expiresAt) {
        setFetchState('error_generic');
        return;
      }

      setCode(payload.code);
      setExpiresAt(payload.expiresAt);
      const diff = Math.floor((new Date(payload.expiresAt).getTime() - Date.now()) / 1000);
      setRemainingSeconds(Math.max(0, diff));
      setFetchState('success');
    } catch {
      setFetchState('error_generic');
    }
  }, [tenantSlug, sessionId, targetChannel]);

  useEffect(() => {
    fetchCode();
  }, [fetchCode]);

  // Countdown timer — ticks every second while code is active
  useEffect(() => {
    if (fetchState !== 'success' || remainingSeconds <= 0) return;
    const tick = setInterval(() => {
      setRemainingSeconds(prev => {
        const next = prev - 1;
        return next < 0 ? 0 : next;
      });
    }, 1000);
    return () => clearInterval(tick);
  }, [fetchState, remainingSeconds]);

  const codeExpired = fetchState === 'success' && remainingSeconds <= 0;
  const bindText = buildBindText(code);
  const channelLabel = CHANNEL_LABEL[targetChannel];

  const handleCopy = useCallback(async () => {
    if (!code) return;
    try {
      if (navigator.clipboard) {
        await navigator.clipboard.writeText(bindText);
      } else {
        // Fallback for environments without Clipboard API
        const el = document.createElement('textarea');
        el.value = bindText;
        document.body.appendChild(el);
        el.select();
        document.execCommand('copy');
        document.body.removeChild(el);
      }
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // copy failed silently
    }
  }, [code, bindText]);

  // ---------------------------------------------------------------------------
  // Render states
  // ---------------------------------------------------------------------------

  const cardStyle: React.CSSProperties = {
    margin: '8px 0',
    padding: '16px',
    background: '#f0fff4',
    borderRadius: 12,
    border: '1px solid #b7eb8f',
    maxWidth: '100%',
  };

  if (fetchState === 'loading') {
    return (
      <div style={cardStyle}>
        <Space>
          <Spin size="small" />
          <Text type="secondary" style={{ fontSize: 13 }}>
            Generating pairing code…
          </Text>
        </Space>
      </div>
    );
  }

  if (fetchState === 'error_quota') {
    return (
      <div style={cardStyle}>
        <Alert
          type="warning"
          message="Too many codes generated. Please wait 30 minutes before trying again."
          showIcon
          style={{ fontSize: 13 }}
          action={
            onClose && (
              <Button size="small" type="text" icon={<CloseOutlined />} onClick={onClose} />
            )
          }
        />
      </div>
    );
  }

  if (fetchState === 'error_generic') {
    return (
      <div style={cardStyle}>
        <Alert
          type="error"
          message="Failed to generate pairing code. Please try again."
          showIcon
          style={{ fontSize: 13 }}
          action={
            <Space>
              <Button size="small" onClick={fetchCode}>Retry</Button>
              {onClose && (
                <Button size="small" type="text" icon={<CloseOutlined />} onClick={onClose} />
              )}
            </Space>
          }
        />
      </div>
    );
  }

  // success state
  return (
    <div style={cardStyle}>
      <Space direction="vertical" style={{ width: '100%' }} size={12}>
        {/* Title row */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <Text strong style={{ fontSize: 14 }}>
            Pair with {channelLabel}
          </Text>
          {onClose && (
            <Button
              type="text"
              icon={<CloseOutlined />}
              size="small"
              onClick={onClose}
              style={{ color: '#999' }}
            />
          )}
        </div>

        {/* Instruction */}
        <Text style={{ fontSize: 13 }}>
          Open <Tag color="green">{channelLabel}</Tag> and send the following message to our bot:
        </Text>

        {/* Code display + copy button */}
        <div style={{
          display: 'flex',
          alignItems: 'center',
          gap: 8,
          padding: '10px 14px',
          background: '#fff',
          border: '1px dashed #52c41a',
          borderRadius: 8,
        }}>
          <Text
            style={{
              fontFamily: 'monospace',
              fontSize: 20,
              fontWeight: 700,
              letterSpacing: '0.15em',
              flex: 1,
              userSelect: 'all',
            }}
          >
            {bindText}
          </Text>
          <Button
            size="small"
            icon={copied ? <CheckOutlined style={{ color: '#52c41a' }} /> : <CopyOutlined />}
            onClick={handleCopy}
            type={copied ? 'default' : 'primary'}
            style={{ borderRadius: 6, flexShrink: 0 }}
            disabled={codeExpired}
          >
            {copied ? 'Copied!' : 'Copy'}
          </Button>
        </div>

        {/* QR code — qrcode.react is present, renders the bind text */}
        {!codeExpired && (
          <div style={{ display: 'flex', justifyContent: 'center', padding: '4px 0' }}>
            <QRCodeSVG
              value={bindText}
              size={120}
              level="M"
            />
          </div>
        )}

        {/* Countdown or expired */}
        {codeExpired ? (
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Text type="danger" style={{ fontSize: 12 }}>
              Code expired — generate a new one
            </Text>
            <Button size="small" onClick={fetchCode} style={{ borderRadius: 6 }}>
              New Code
            </Button>
          </div>
        ) : (
          <Text type="secondary" style={{ fontSize: 12 }}>
            Expires in {formatCountdown(remainingSeconds)}
          </Text>
        )}
      </Space>
    </div>
  );
}
