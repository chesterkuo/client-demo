/**
 * WebChat Standalone Page (Public, no auth)
 *
 * Chat interface for end-users via /chat/:tenantSlug.
 * Supports ?mode=widget for compact iframe embed.
 */

import { useState, useEffect, useRef, useCallback } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { Input, Button, Spin, Typography, ConfigProvider, theme as antdTheme, Modal, Radio } from 'antd';
import { SendOutlined } from '@ant-design/icons';
import { VoiceCallButton } from './components/voice/VoiceCallButton';
import { VoiceCallPanel } from './components/voice/VoiceCallPanel';
import { OtpInputCard } from './OtpInputCard';
import { PairingCodeCard } from './PairingCodeCard';
import type { PairingCodeCardProps } from './PairingCodeCard';
import { FlipbookViewer, type FlipbookPage } from './components/FlipbookViewer';

const { Text } = Typography;

interface ChatMessageAttachment {
  type: 'image' | 'image_pending' | 'image_failed' | 'flipbook';
  url?: string;
  alt?: string;
  mimeType?: string;
  /** Server-issued id correlating image_pending → image */
  correlationId?: string;
  /** Phase 2: 3 LLM-suggested follow-up question chips */
  followUps?: string[];
  /** Phase 2 A3 — set when the cleanup cron has soft-deleted the image
   *  (ISO string). Client renders a localized placeholder instead of <img>. */
  deletedAt?: string | null;
  /** Phase 2 E4b — flipbook attachment payload (delivered via the named
   *  'flipbook' SSE event). Renders inline via <FlipbookViewer>. */
  flipbookId?: string;
  flipbookTitle?: string;
  flipbookPages?: FlipbookPage[];
}

interface ChatMessage {
  id: string;
  role: 'user' | 'ai';
  content: string;
  timestamp: number;
  attachments?: ChatMessageAttachment[];
}

interface VerificationPrompt {
  type: string;
  expiresAt: string;
  ttlMinutes: number;
}

interface BrandingConfig {
  name?: string;
  primaryColor?: string;
  logoUrl?: string;
  welcomeMessage?: string;
  // Phase 2 C2 — gates the 🎨 button on AI bubbles. Defaults to false so
  // the action is hidden until the server-side ENV flag is flipped.
  tutorImageOnDemandEnabled?: boolean;
}

// Use current origin for API calls (works in both dev and production)
const API_BASE = typeof window !== 'undefined' ? window.location.origin : 'http://localhost:3000';

function getSessionId(tenantSlug: string): string {
  const key = `cvx_session_${tenantSlug}`;
  let sessionId = localStorage.getItem(key);
  if (!sessionId) {
    sessionId = `web_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
    localStorage.setItem(key, sessionId);
  }
  return sessionId;
}

export default function WebChatPage() {
  const { tenantSlug } = useParams<{ tenantSlug: string }>();
  const [searchParams] = useSearchParams();
  const isWidget = searchParams.get('mode') === 'widget';

  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [streaming, setStreaming] = useState(false);
  const [branding, setBranding] = useState<BrandingConfig>({});
  const [loadingConfig, setLoadingConfig] = useState(true);
  const [voicePanelOpen, setVoicePanelOpen] = useState(false);
  const [voiceAvailable, setVoiceAvailable] = useState(false);
  // Task 34: verification_prompt SSE event → show OTP input card
  const [verificationPrompt, setVerificationPrompt] = useState<VerificationPrompt | null>(null);
  // Task 35: pairing code modal state
  const [pairingModalOpen, setPairingModalOpen] = useState(false);
  const [pairingChannel, setPairingChannel] = useState<PairingCodeCardProps['targetChannel']>('line');
  // Phase 2 A3 + C2 — localized strings for the soft-delete placeholder,
  // hard-delete placeholder, and the student-triggered 🎨 button. Loaded
  // lazily based on browser locale so we don't ship the full i18n
  // provider into this standalone public page.
  const [imagePlaceholders, setImagePlaceholders] = useState<{
    softDeleted: string;
    hardDeleted: string;
    askForVisualButton: string;
    askForVisualLoading: string;
    quotaExhausted: string;
    derivationFailed: string;
  }>({
    softDeleted: 'This image is scheduled for cleanup — let your tutor know if you still need it.',
    hardDeleted: 'This image has been removed.',
    askForVisualButton: 'Ask for a visual',
    askForVisualLoading: 'Generating image…',
    quotaExhausted: 'Daily image limit reached. Please try again tomorrow.',
    derivationFailed: 'Can\'t derive a scene from this message.',
  });
  // Phase 2 E6 — flipbook UI strings. Same lazy-load pattern as
  // imagePlaceholders: English defaults until the locale loader finishes.
  const [flipbookStrings, setFlipbookStrings] = useState<{
    pageIndicator: string; // contains {current} / {total} placeholders
    failedPagePlaceholder: string;
    loadingHotspots: string;
    swipeHint: string;
  }>({
    pageIndicator: 'Page {current} / {total}',
    failedPagePlaceholder: 'This page failed to load.',
    loadingHotspots: 'Loading clickable regions…',
    swipeHint: 'Swipe or use arrows to turn the page',
  });
  // Phase 2 C2 — per-message lock so rapid taps on 🎨 only fire once.
  // Cleared on response, but the 1 s debounce also keeps the button
  // disabled even when the server takes longer than that.
  const [askingForVisual, setAskingForVisual] = useState<Set<string>>(new Set());
  // Per-AI-bubble inline deny tooltip — keyed by messageId so each bubble
  // shows its own most recent error without interfering with neighbours.
  const [askVisualErrorByMessage, setAskVisualErrorByMessage] = useState<Record<string, string>>({});
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const eventSourceRef = useRef<EventSource | null>(null);

  const sessionId = tenantSlug ? getSessionId(tenantSlug) : '';
  const primaryColor = branding.primaryColor || '#1A73E8';
  const accessToken = tenantSlug ? localStorage.getItem(`cvx_access_${tenantSlug}`) || undefined : undefined;

  // Fetch branding config
  useEffect(() => {
    if (!tenantSlug) return;
    const fetchConfig = async () => {
      try {
        const res = await fetch(`${API_BASE}/api/v1/channelvex/webhook/webchat/${tenantSlug}/config`);
        if (res.ok) {
          const raw = await res.json();
          const data = raw.data || raw || {};
          setBranding({
            name: data.botName || data.tenantName || data.name || 'Chat',
            primaryColor: data.themeColor || data.primaryColor || '#1A73E8',
            logoUrl: data.avatarUrl || data.logoUrl,
            welcomeMessage: data.initialMessages?.[0] || data.welcomeMessage,
            tutorImageOnDemandEnabled: !!data.tutorImageOnDemandEnabled,
          });
          setVoiceAvailable(!!data.voiceRealtimeEnabled);
        }
      } catch {
        // use defaults
      } finally {
        setLoadingConfig(false);
      }
    };
    fetchConfig();
  }, [tenantSlug]);

  // Phase 2 A3 + C2 — lazy-load the chat.image strings for the current
  // browser locale. We deliberately don't pull in the full i18n provider
  // here (this page intentionally stays light-weight) — we just read the
  // keys we need and fall back to the English defaults already in state.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const { getBrowserLocale, loadTranslations } = await import('../../lib/i18n');
        const locale = getBrowserLocale();
        const t = await loadTranslations(locale);
        const tChat = (
          t as {
            chat?: {
              image?: {
                softDeleted?: string;
                hardDeleted?: string;
                askForVisualButton?: string;
                askForVisualLoading?: string;
                quotaExhausted?: string;
                derivationFailed?: string;
              };
              flipbook?: {
                pageIndicator?: string;
                failedPagePlaceholder?: string;
                loadingHotspots?: string;
                swipeHint?: string;
              };
            };
          }
        ).chat;
        if (cancelled) return;
        const imageStrings = tChat?.image;
        if (imageStrings) {
          setImagePlaceholders((prev) => ({
            softDeleted: imageStrings.softDeleted ?? prev.softDeleted,
            hardDeleted: imageStrings.hardDeleted ?? prev.hardDeleted,
            askForVisualButton: imageStrings.askForVisualButton ?? prev.askForVisualButton,
            askForVisualLoading: imageStrings.askForVisualLoading ?? prev.askForVisualLoading,
            quotaExhausted: imageStrings.quotaExhausted ?? prev.quotaExhausted,
            derivationFailed: imageStrings.derivationFailed ?? prev.derivationFailed,
          }));
        }
        const flipStrings = tChat?.flipbook;
        if (flipStrings) {
          setFlipbookStrings((prev) => ({
            pageIndicator: flipStrings.pageIndicator ?? prev.pageIndicator,
            failedPagePlaceholder: flipStrings.failedPagePlaceholder ?? prev.failedPagePlaceholder,
            loadingHotspots: flipStrings.loadingHotspots ?? prev.loadingHotspots,
            swipeHint: flipStrings.swipeHint ?? prev.swipeHint,
          }));
        }
      } catch {
        // i18n load failed — English defaults remain; never blocks the chat.
      }
    })();
    return () => { cancelled = true; };
  }, []);

  // Fetch prior conversation messages on mount so a refresh keeps history.
  // Without this, server-side SSE replies that landed while the browser was
  // disconnected would be lost from the UI even though they persist in DB.
  useEffect(() => {
    if (!tenantSlug || !sessionId) return;
    let cancelled = false;
    const loadHistory = async () => {
      try {
        const url = `${API_BASE}/api/v1/channelvex/webhook/webchat/${tenantSlug}/history?sessionId=${encodeURIComponent(sessionId)}&limit=100`;
        const res = await fetch(url);
        if (!res.ok) return;
        const data = await res.json();
        const items = Array.isArray(data?.messages) ? data.messages : [];
        if (cancelled || items.length === 0) return;
        // Phase 1 image-gen: history rows with messageType='image' carry the
        // imageUrl in their attachments[]. Reconstruct ChatMessage.attachments
        // so reload renders <img> instead of the raw URL as a text bubble.
        const restored: ChatMessage[] = items.map(
          (m: {
            id: string;
            role: 'user' | 'ai';
            content: string;
            timestamp: number;
            messageType?: string;
            attachments?: ChatMessageAttachment[];
          }) => {
            const isImage = m.messageType === 'image' && Array.isArray(m.attachments) && m.attachments.length > 0;
            return {
              id: m.id,
              role: m.role,
              content: isImage ? '' : m.content,
              timestamp: m.timestamp,
              attachments: isImage ? m.attachments : undefined,
            };
          },
        );
        // Replace state instead of merging — history is the source of truth on mount.
        setMessages(restored);
      } catch {
        // network error — leave the chat empty, SSE handler will populate live
      }
    };
    loadHistory();
    return () => { cancelled = true; };
  }, [tenantSlug, sessionId]);

  // Setup SSE stream.
  //
  // Lifecycle correctness (issues found via Playwright debug 2026-05-07):
  //   1. `mounted` flag — onerror reconnect is cancelled if cleanup ran first,
  //      so an unmounted component cannot create new EventSource instances.
  //   2. `reconnectTimer` ref — pending reconnect setTimeout is cleared in
  //      cleanup so a stale 3s timer does not fire after navigation.
  //   3. Exponential backoff (3s → 6s → 12s → 30s cap) — prevents tight
  //      reconnect loops when the server is restarting.
  //   4. Before each connect, the previous `eventSourceRef.current` is closed,
  //      so duplicate connectSSE invocations cannot leave orphan EventSources.
  //
  // Without (4), a cleanup that closes only the LAST ref would leak any
  // earlier EventSource still receiving server events, racing with the
  // re-render's new connection.
  useEffect(() => {
    if (!tenantSlug || !sessionId) return;

    let mounted = true;
    let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
    let attempt = 0;
    const BASE_DELAY_MS = 3000;
    const MAX_DELAY_MS = 30000;

    const handleSSEMessage = (event: MessageEvent) => {
      try {
        const data = JSON.parse(event.data);
        if (data.type === 'text' && data.text) {
          const aiMsg: ChatMessage = {
            id: `ai_${Date.now()}`,
            role: 'ai',
            content: data.text,
            timestamp: Date.now(),
          };
          setMessages(prev => [...prev, aiMsg]);
          setStreaming(false);
        } else if (data.type === 'stream_start') {
          setStreaming(true);
        } else if (data.type === 'stream_end') {
          setStreaming(false);
        } else if (data.type === 'chunk') {
          // Append to last AI message or create new
          setMessages(prev => {
            const last = prev[prev.length - 1];
            if (last && last.role === 'ai' && last.id.startsWith('stream_')) {
              return [...prev.slice(0, -1), { ...last, content: last.content + (data.text || '') }];
            } else {
              return [...prev, { id: `stream_${Date.now()}`, role: 'ai', content: data.text || '', timestamp: Date.now() }];
            }
          });
        } else if (data.type === 'image_pending' && typeof data.correlationId === 'string') {
          // Phase 1 tutor image-gen: server announces it's about to generate
          // an image. Render a placeholder bubble with animated spinner so
          // the student knows something is coming. The real <img> arrives
          // ~5-7s later (or ~50ms on cache hit) via 'image' SSE.
          const placeholder: ChatMessage = {
            id: `ai_img_pending_${data.correlationId}`,
            role: 'ai',
            content: '',
            attachments: [
              { type: 'image_pending', correlationId: data.correlationId },
            ],
            timestamp: Date.now(),
          };
          setMessages(prev => [...prev, placeholder]);
        } else if (data.type === 'image' && typeof data.imageUrl === 'string') {
          // If this image carries a correlationId AND we have a placeholder
          // waiting, swap in-place. Otherwise append a fresh image bubble.
          const followUps = Array.isArray(data.followUps)
            ? (data.followUps as unknown[]).filter((s): s is string => typeof s === 'string').slice(0, 3)
            : undefined;
          setMessages(prev => {
            const corrId = typeof data.correlationId === 'string' ? data.correlationId : null;
            if (corrId) {
              const idx = prev.findIndex(
                (m) => m.attachments?.[0]?.type === 'image_pending' &&
                       m.attachments[0].correlationId === corrId,
              );
              if (idx >= 0) {
                const next = [...prev];
                next[idx] = {
                  ...next[idx],
                  attachments: [{
                    type: 'image',
                    url: data.imageUrl,
                    alt: typeof data.alt === 'string' ? data.alt : undefined,
                    followUps,
                  }],
                };
                return next;
              }
            }
            return [...prev, {
              id: `ai_img_${Date.now()}`,
              role: 'ai',
              content: '',
              attachments: [{
                type: 'image',
                url: data.imageUrl,
                alt: typeof data.alt === 'string' ? data.alt : undefined,
                followUps,
              }],
              timestamp: Date.now(),
            }];
          });
        } else if (data.type === 'image_failed' && typeof data.correlationId === 'string') {
          // Collapse the placeholder into a small "image unavailable" note.
          setMessages(prev => {
            const idx = prev.findIndex(
              (m) => m.attachments?.[0]?.type === 'image_pending' &&
                     m.attachments[0].correlationId === data.correlationId,
            );
            if (idx < 0) return prev;
            const next = [...prev];
            next[idx] = {
              ...next[idx],
              attachments: [{ type: 'image_failed', correlationId: data.correlationId }],
            };
            return next;
          });
        }
      } catch {
        // ignore parse errors
      }
    };

    // Task 34: Handle named SSE events (verification_prompt arrives as a named
    // event, not a generic `message` event, because sendSSEMessage writes
    // `event: verification_prompt` before `data:`).
    const handleVerificationPrompt = (event: MessageEvent) => {
      try {
        const data = JSON.parse(event.data) as { type?: string; expiresAt?: string; ttlMinutes?: number };
        if (data.expiresAt) {
          setVerificationPrompt({
            type: data.type ?? 'email',
            expiresAt: data.expiresAt,
            ttlMinutes: data.ttlMinutes ?? 10,
          });
        }
      } catch {
        // ignore parse errors
      }
    };

    // Phase 2 E4b — flipbook SSE event. Renders inline via <FlipbookViewer>.
    const handleFlipbook = (event: MessageEvent) => {
      try {
        const data = JSON.parse(event.data) as {
          type?: string;
          flipbookId?: string;
          title?: string;
          pages?: FlipbookPage[];
        };
        if (!data.flipbookId || !Array.isArray(data.pages) || data.pages.length === 0) return;
        setMessages((prev) => [
          ...prev,
          {
            id: `ai_flipbook_${data.flipbookId}_${Date.now()}`,
            role: 'ai',
            content: '',
            attachments: [{
              type: 'flipbook',
              flipbookId: data.flipbookId,
              flipbookTitle: data.title,
              flipbookPages: data.pages,
            }],
            timestamp: Date.now(),
          },
        ]);
      } catch {
        // ignore parse errors
      }
    };

    const connectSSE = () => {
      if (!mounted) return;

      // Close any prior EventSource before opening a new one. This guards
      // against React StrictMode double-invocation, dep changes, and racey
      // reconnect timers — orphan EventSources kept their handlers alive
      // and stole server-sent events from the active connection.
      if (eventSourceRef.current) {
        try { eventSourceRef.current.close(); } catch { /* ignore */ }
        eventSourceRef.current = null;
      }

      const url = `${API_BASE}/api/v1/channelvex/webhook/webchat/${tenantSlug}/stream?sessionId=${sessionId}`;
      const es = new EventSource(url);
      eventSourceRef.current = es;
      es.addEventListener('message', handleSSEMessage);
      // Task 34: named event for OTP prompt
      es.addEventListener('verification_prompt', handleVerificationPrompt);
      // Phase 2 E4b: named event for flipbook attachments
      es.addEventListener('flipbook', handleFlipbook);

      es.onopen = () => {
        attempt = 0; // reset backoff on successful (re)connect
      };

      es.onerror = () => {
        try { es.close(); } catch { /* ignore */ }
        if (eventSourceRef.current === es) eventSourceRef.current = null;
        if (!mounted) return;

        const delay = Math.min(BASE_DELAY_MS * 2 ** attempt, MAX_DELAY_MS);
        attempt += 1;
        reconnectTimer = setTimeout(() => {
          reconnectTimer = null;
          connectSSE();
        }, delay);
      };
    };

    connectSSE();

    return () => {
      mounted = false;
      if (reconnectTimer) {
        clearTimeout(reconnectTimer);
        reconnectTimer = null;
      }
      if (eventSourceRef.current) {
        try { eventSourceRef.current.close(); } catch { /* ignore */ }
        eventSourceRef.current = null;
      }
    };
  }, [tenantSlug, sessionId]);

  // Auto-scroll
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, streaming]);

  // Phase 2: extracted so follow-up chip clicks can reuse the same send path
  // without going through the input box.
  const sendUserMessage = useCallback(async (text: string) => {
    const trimmed = text.trim();
    if (!trimmed || !tenantSlug || sending) return;

    const userMsg: ChatMessage = {
      id: `user_${Date.now()}`,
      role: 'user',
      content: trimmed,
      timestamp: Date.now(),
    };
    setMessages(prev => [...prev, userMsg]);
    setSending(true);

    try {
      await fetch(`${API_BASE}/api/v1/channelvex/webhook/webchat/${tenantSlug}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sessionId, content: { type: 'text', text: trimmed } }),
      });
    } catch {
      // SSE will deliver the response
    } finally {
      setSending(false);
    }
  }, [tenantSlug, sessionId, sending]);

  const handleSend = useCallback(async () => {
    if (!input.trim()) return;
    const text = input.trim();
    setInput('');
    await sendUserMessage(text);
  }, [input, sendUserMessage]);

  // Phase 2 C2 — student tapped the 🎨 button on an AI bubble. Sends a
  // POST to the image-on-demand endpoint and seeds an image_pending
  // attachment so the existing SSE handler (lines ~227-260) replaces it
  // with the real image when it arrives. 1 s debounce + per-message lock
  // prevent rapid retap from firing multiple requests.
  const handleAskForVisual = useCallback(
    async (messageId: string) => {
      if (!tenantSlug || !sessionId || !messageId) return;
      if (askingForVisual.has(messageId)) return;

      setAskingForVisual((prev) => {
        const next = new Set(prev);
        next.add(messageId);
        return next;
      });
      setAskVisualErrorByMessage((prev) => {
        if (!prev[messageId]) return prev;
        const { [messageId]: _omit, ...rest } = prev;
        return rest;
      });

      const releaseLockAfter1s = window.setTimeout(() => {
        setAskingForVisual((prev) => {
          if (!prev.has(messageId)) return prev;
          const next = new Set(prev);
          next.delete(messageId);
          return next;
        });
      }, 1000);

      try {
        const res = await fetch(
          `${API_BASE}/api/v1/channelvex/webhook/webchat/${tenantSlug}/image-on-demand`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ sessionId, messageId }),
          },
        );
        // 503 = feature flag off; treat as quiet no-op so the button hides.
        if (res.status === 503) {
          setAskVisualErrorByMessage((prev) => ({
            ...prev,
            [messageId]: imagePlaceholders.derivationFailed,
          }));
          return;
        }
        const raw = await res.json().catch(() => ({}));
        const payload = (raw && raw.data) || raw || {};
        if (!res.ok || payload.ok === false) {
          const reason: string | undefined = payload.deniedReason;
          const tooltip =
            reason === 'rate_user' || reason === 'rate_tenant'
              ? imagePlaceholders.quotaExhausted
              : imagePlaceholders.derivationFailed;
          setAskVisualErrorByMessage((prev) => ({ ...prev, [messageId]: tooltip }));
          return;
        }
        const correlationId: string | undefined = payload.correlationId;
        if (!correlationId) return;
        // Insert an image_pending placeholder bubble — SSE 'image' event
        // will replace it via correlationId match (same path as the
        // socratic auto trigger).
        setMessages((prev) => [
          ...prev,
          {
            id: `pending_${correlationId}`,
            role: 'ai',
            content: '',
            timestamp: Date.now(),
            attachments: [
              {
                type: 'image_pending',
                correlationId,
                alt: imagePlaceholders.askForVisualLoading,
              },
            ],
          },
        ]);
      } catch {
        setAskVisualErrorByMessage((prev) => ({
          ...prev,
          [messageId]: imagePlaceholders.derivationFailed,
        }));
      } finally {
        window.clearTimeout(releaseLockAfter1s);
        setAskingForVisual((prev) => {
          if (!prev.has(messageId)) return prev;
          const next = new Set(prev);
          next.delete(messageId);
          return next;
        });
      }
    },
    [tenantSlug, sessionId, askingForVisual, imagePlaceholders],
  );

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  // Force light theme for public chat page (ignores app's dark mode)
  const lightTheme = { algorithm: antdTheme.defaultAlgorithm, token: { colorPrimary: primaryColor } };

  if (loadingConfig) {
    return (
      <ConfigProvider theme={lightTheme}>
        <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100vh', background: '#fff' }}>
          <Spin size="large" />
        </div>
      </ConfigProvider>
    );
  }

  return (
    <ConfigProvider theme={lightTheme}>
    <div style={{
      display: 'flex',
      flexDirection: 'column',
      height: '100vh',
      maxWidth: isWidget ? '100%' : 600,
      margin: isWidget ? 0 : '0 auto',
      background: '#fff',
      fontFamily: "'Inter', -apple-system, BlinkMacSystemFont, sans-serif",
    }}>
      {/* Header */}
      {!isWidget && (
        <div style={{
          padding: '12px 16px',
          background: primaryColor,
          color: '#fff',
          display: 'flex',
          alignItems: 'center',
          gap: 12,
          flexShrink: 0,
        }}>
          {branding.logoUrl && (
            <img src={branding.logoUrl} alt="" style={{ height: 32, borderRadius: 4 }} />
          )}
          <Text strong style={{ color: '#fff', fontSize: 16 }}>
            {branding.name || 'Chat'}
          </Text>
        </div>
      )}

      {/* Messages */}
      <div style={{
        flex: 1,
        overflow: 'auto',
        padding: isWidget ? '8px 12px' : '16px',
        display: 'flex',
        flexDirection: 'column',
        gap: 8,
      }}>
        {/* Welcome message */}
        {messages.length === 0 && branding.welcomeMessage && (
          <div style={{
            padding: 12,
            background: '#f5f5f5',
            borderRadius: 12,
            maxWidth: '80%',
          }}>
            <Text>{branding.welcomeMessage}</Text>
          </div>
        )}

        {messages.map(msg => (
          <div
            key={msg.id}
            style={{
              display: 'flex',
              justifyContent: msg.role === 'user' ? 'flex-end' : 'flex-start',
            }}
          >
            <div style={{
              padding: '8px 14px',
              borderRadius: msg.role === 'user' ? '16px 16px 4px 16px' : '16px 16px 16px 4px',
              background: msg.role === 'user' ? primaryColor : '#e8e8e8',
              color: msg.role === 'user' ? '#fff' : '#1a1a1a',
              maxWidth: '80%',
              wordBreak: 'break-word',
              whiteSpace: 'pre-wrap',
              fontSize: 14,
              lineHeight: 1.5,
            }}>
              {msg.content && <div>{msg.content}</div>}
              {msg.attachments?.map((att, i) => {
                if (att.type === 'image' && att.url) {
                  const imgAlt = att.alt ?? 'Visual aid';
                  const imgUrl = att.url;
                  // Phase 2 A3 — show a localized placeholder when the
                  // cleanup cron has soft-deleted the image. The hard-
                  // delete state is also driven from the same banner once
                  // the row is gone the load fails and the existing
                  // onError fallback handles it.
                  if (att.deletedAt) {
                    return (
                      <div
                        key={i}
                        className="tutor-image-soft-deleted"
                        style={{
                          marginTop: msg.content ? 8 : 0,
                          padding: '10px 12px',
                          borderRadius: 8,
                          background: '#FFF8E1',
                          color: '#5D4037',
                          fontSize: 13,
                          lineHeight: 1.4,
                        }}
                      >
                        🗑️ {imagePlaceholders.softDeleted}
                      </div>
                    );
                  }
                  return (
                    <div key={i}>
                      <img
                        src={imgUrl}
                        alt={imgAlt}
                        title="點圖追問 / Click to ask about this scene"
                        style={{
                          maxWidth: '100%',
                          borderRadius: 8,
                          marginTop: msg.content ? 8 : 0,
                          display: 'block',
                          cursor: 'pointer',
                        }}
                        onClick={() => sendUserMessage('可以再說明一下這張圖中的細節嗎？')}
                        onError={(e) => {
                          const target = e.currentTarget;
                          target.style.display = 'none';
                          if (target.parentElement && !target.parentElement.querySelector('.tutor-image-fallback')) {
                            const fb = document.createElement('div');
                            fb.className = 'tutor-image-fallback';
                            // A3 — once the row is hard-deleted the URL
                            // 404s and lands here; the soft-deleted state
                            // never reaches the <img> render path because
                            // we short-circuit on att.deletedAt above.
                            fb.innerText = `🖼️ ${imagePlaceholders.hardDeleted}`;
                            target.parentElement.appendChild(fb);
                          }
                        }}
                      />
                      {att.followUps && att.followUps.length > 0 && (
                        <div
                          style={{
                            marginTop: 8,
                            display: 'flex',
                            flexWrap: 'wrap',
                            gap: 6,
                          }}
                        >
                          {att.followUps.map((chip, ci) => (
                            <button
                              key={ci}
                              type="button"
                              onClick={() => sendUserMessage(chip)}
                              disabled={sending}
                              style={{
                                padding: '4px 10px',
                                borderRadius: 14,
                                border: `1px solid ${primaryColor}40`,
                                background: '#fff',
                                color: primaryColor,
                                fontSize: 12,
                                lineHeight: 1.4,
                                cursor: sending ? 'not-allowed' : 'pointer',
                                opacity: sending ? 0.6 : 1,
                                maxWidth: '100%',
                                textAlign: 'left',
                              }}
                            >
                              {chip}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                }
                if (att.type === 'image_pending') {
                  // Animated 16:9 placeholder while Vertex generates.
                  return (
                    <div
                      key={i}
                      className="tutor-image-pending"
                      style={{
                        width: '100%',
                        aspectRatio: '16 / 9',
                        borderRadius: 8,
                        marginTop: msg.content ? 8 : 0,
                        background:
                          'linear-gradient(110deg, #d6d6d6 8%, #ececec 18%, #d6d6d6 33%)',
                        backgroundSize: '200% 100%',
                        animation: 'tutor-img-shimmer 1.4s linear infinite',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        color: '#666',
                        fontSize: 13,
                      }}
                      role="status"
                      aria-label="Generating visual aid"
                    >
                      <span style={{ opacity: 0.8 }}>🎨 正在繪製中...</span>
                    </div>
                  );
                }
                if (att.type === 'image_failed') {
                  return (
                    <div
                      key={i}
                      style={{
                        marginTop: msg.content ? 8 : 0,
                        padding: '6px 10px',
                        borderRadius: 6,
                        background: '#f5f5f5',
                        color: '#666',
                        fontSize: 12,
                      }}
                    >
                      🖼️ Image unavailable
                    </div>
                  );
                }
                if (
                  att.type === 'flipbook'
                  && att.flipbookId
                  && Array.isArray(att.flipbookPages)
                  && att.flipbookPages.length > 0
                ) {
                  return (
                    <FlipbookViewer
                      key={i}
                      flipbookId={att.flipbookId}
                      tenantSlug={tenantSlug ?? ''}
                      sessionId={sessionId}
                      title={att.flipbookTitle}
                      pages={att.flipbookPages}
                      primaryColor={primaryColor}
                      sending={sending}
                      onHotspotClick={(text) => sendUserMessage(text)}
                      strings={{
                        pageIndicator: (current, total) =>
                          flipbookStrings.pageIndicator
                            .replace('{current}', String(current))
                            .replace('{total}', String(total)),
                        failedPagePlaceholder: flipbookStrings.failedPagePlaceholder,
                        loadingHotspots: flipbookStrings.loadingHotspots,
                        swipeHint: flipbookStrings.swipeHint,
                      }}
                    />
                  );
                }
                return null;
              })}
              {/* Phase 2 C2 — student-triggered 🎨 button. Visible only
                  when the feature flag is on AND the AI bubble references
                  a persisted ChannelVexMessage row (the server validates
                  messageId ownership). Live-streamed messages get a DB
                  id on the next history reload. */}
              {(() => {
                if (msg.role !== 'ai') return null;
                if (!branding.tutorImageOnDemandEnabled) return null;
                if (!msg.id || !/^c[a-z0-9]{20,}$/i.test(msg.id)) return null;
                if (msg.attachments?.some((a) => a.type === 'image' || a.type === 'image_pending')) {
                  return null;
                }
                const trimmed = msg.content?.trim() ?? '';
                if (trimmed.length === 0) return null;
                const disabled = sending || askingForVisual.has(msg.id);
                const errorTooltip = askVisualErrorByMessage[msg.id];
                return (
                  <div
                    className="tutor-image-on-demand"
                    style={{
                      marginTop: 8,
                      display: 'flex',
                      flexWrap: 'wrap',
                      alignItems: 'center',
                      gap: 6,
                    }}
                  >
                    <button
                      type="button"
                      onClick={() => { void handleAskForVisual(msg.id); }}
                      disabled={disabled}
                      title={disabled ? imagePlaceholders.askForVisualLoading : imagePlaceholders.askForVisualButton}
                      aria-label={imagePlaceholders.askForVisualButton}
                      style={{
                        padding: '4px 10px',
                        borderRadius: 14,
                        border: `1px solid ${primaryColor}40`,
                        background: '#fff',
                        color: primaryColor,
                        fontSize: 12,
                        lineHeight: 1.4,
                        cursor: disabled ? 'not-allowed' : 'pointer',
                        opacity: disabled ? 0.6 : 1,
                      }}
                    >
                      🎨 {imagePlaceholders.askForVisualButton}
                    </button>
                    {errorTooltip && (
                      <span
                        className="tutor-image-on-demand-error"
                        style={{ fontSize: 12, color: '#a05a00' }}
                      >
                        {errorTooltip}
                      </span>
                    )}
                  </div>
                );
              })()}
            </div>
          </div>
        ))}

        {streaming && (
          <div style={{ display: 'flex', justifyContent: 'flex-start' }}>
            <div style={{
              padding: '8px 14px',
              borderRadius: '16px 16px 16px 4px',
              background: '#f0f0f0',
            }}>
              <Spin size="small" />
            </div>
          </div>
        )}

        {/* Task 34: inline OTP verification card */}
        {verificationPrompt && tenantSlug && (
          <OtpInputCard
            tenantSlug={tenantSlug}
            sessionId={sessionId}
            expiresAt={verificationPrompt.expiresAt}
            ttlMinutes={verificationPrompt.ttlMinutes}
            onSuccess={() => {
              setVerificationPrompt(null);
              const successMsg: ChatMessage = {
                id: `ai_otp_success_${Date.now()}`,
                role: 'ai',
                content: 'Email verified successfully!',
                timestamp: Date.now(),
              };
              setMessages(prev => [...prev, successMsg]);
            }}
            onCancel={() => setVerificationPrompt(null)}
          />
        )}

        <div ref={messagesEndRef} />
      </div>

      {/* Task 35: pairing quick-action bar (shown above input) */}
      <div style={{
        padding: '4px 16px 0',
        display: 'flex',
        alignItems: 'center',
        gap: 8,
        flexShrink: 0,
        background: '#fff',
      }}>
        <Button
          size="small"
          type="text"
          onClick={() => setPairingModalOpen(true)}
          style={{ color: '#888', fontSize: 12, padding: '0 4px' }}
        >
          📱 Also receive on LINE / Telegram / WhatsApp
        </Button>
      </div>

      {/* Input */}
      <div style={{
        padding: isWidget ? '8px 12px' : '12px 16px',
        borderTop: '1px solid #e8e8e8',
        display: 'flex',
        alignItems: 'center',
        gap: 8,
        flexShrink: 0,
        background: '#fff',
      }}>
        {voiceAvailable && (
          <VoiceCallButton
            onStartCall={() => setVoicePanelOpen(true)}
            disabled={voicePanelOpen || sending}
          />
        )}
        <Input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder={branding.name ? `Message ${branding.name}...` : 'Type a message...'}
          disabled={sending}
          style={{ borderRadius: 20 }}
          size={isWidget ? 'middle' : 'large'}
        />
        <Button
          type="primary"
          icon={<SendOutlined />}
          onClick={handleSend}
          disabled={!input.trim() || sending}
          loading={sending}
          style={{
            borderRadius: 20,
            background: primaryColor,
            borderColor: primaryColor,
          }}
          size={isWidget ? 'middle' : 'large'}
        />
      </div>
    </div>
    {voicePanelOpen && tenantSlug && (
      <VoiceCallPanel
        tenantSlug={tenantSlug}
        sessionId={sessionId}
        accessToken={accessToken}
        onClose={() => setVoicePanelOpen(false)}
      />
    )}

    {/* Task 35: pairing code modal — channel selector + PairingCodeCard */}
    {tenantSlug && (
      <Modal
        open={pairingModalOpen}
        onCancel={() => setPairingModalOpen(false)}
        title="Pair with another channel"
        footer={null}
        destroyOnClose
      >
        <div style={{ marginBottom: 16 }}>
          <div style={{ marginBottom: 8, fontSize: 13, color: '#555' }}>Select channel:</div>
          <Radio.Group
            value={pairingChannel}
            onChange={(e) => setPairingChannel(e.target.value as PairingCodeCardProps['targetChannel'])}
            buttonStyle="solid"
          >
            <Radio.Button value="line">LINE</Radio.Button>
            <Radio.Button value="telegram">Telegram</Radio.Button>
            <Radio.Button value="whatsapp_cloud">WhatsApp</Radio.Button>
          </Radio.Group>
        </div>
        <PairingCodeCard
          key={pairingChannel}
          tenantSlug={tenantSlug}
          sessionId={sessionId}
          targetChannel={pairingChannel}
          onClose={() => setPairingModalOpen(false)}
        />
      </Modal>
    )}
    </ConfigProvider>
  );
}
