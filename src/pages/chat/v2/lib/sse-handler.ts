// Pure SSE text-event handler. Extracted from page.tsx's handleSSEMessage closure
// so the text-bubble logic (T7: role + dedup) can be unit-tested without mounting
// the full chat page.
//
// Scope: only the `type === 'text'` branch. Other event types (stream_start,
// image_pending, image, flipbook, chunk) stay inline in the closure for now.

import type { ChatMessage } from '../page-types.js';

export type SSETextEvent = {
  type?: unknown;
  text?: unknown;
  role?: unknown;
  id?: unknown;
  voiceMode?: unknown;
};

/**
 * Append a chat bubble for a `type:'text'` SSE payload. Returns the original
 * array unchanged when:
 *   - payload is not a text event, or
 *   - payload has no text content.
 *
 * T6 scaffold: current production behaviour (always role='ai', client-generated
 * id `ai_${Date.now()}`). T7 will add:
 *   - role parsing (data.role === 'user' → user bubble; else ai for back-compat)
 *   - id parsing (data.id from server, fallback to client-generated)
 *   - dedup-by-id (skip append if prev already has a message with this id)
 */
export function parseTextEvent(prev: ChatMessage[], data: SSETextEvent): ChatMessage[] {
  if (data.type !== 'text' || typeof data.text !== 'string' || !data.text) {
    return prev;
  }

  // 2026-05-29: skip SSE messages that originated from voice mode. Sidecar's
  // bridge_frame_processor now publishes voice_transcript + voice_agent_text
  // directly to the chat list via the LiveKit data channel (handleVoiceDataMessage
  // → onVoiceText). The server still emits the same content over SSE for
  // history persistence + as fallback, but they carry different IDs (DB cuid
  // vs sidecar-generated voice_user_<hex>), so id-based dedup misses and the
  // user sees every voice exchange twice. Treating voiceMode='realtime' SSE
  // text events as already-handled prevents the duplicate without losing
  // history — the row is still written server-side, picked up by next
  // /history fetch, and that path collapses any sidecar/history id mismatch
  // because history is loaded as a full state replacement (page.tsx loadHistory).
  if (data.voiceMode === 'realtime') {
    return prev;
  }

  // T7 (voice transcript SSE):
  //   - role parsing: data.role === 'user' → user bubble; else ai (back-compat
  //     with text path where role is absent)
  //   - id parsing: data.id from server when present, else client-generated
  //     fallback (text path AI replies have no id today — see B3 in plan)
  //   - dedup-by-id: skip append when prev already contains a message with
  //     the same id (protects voice rows from history-refetch duplicates)
  const role: 'user' | 'ai' = data.role === 'user' ? 'user' : 'ai';
  const msgId: string = typeof data.id === 'string' && data.id
    ? data.id
    : `${role}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;

  if (prev.some(m => m.id === msgId)) {
    return prev;
  }

  const msg: ChatMessage = {
    id: msgId,
    role,
    content: data.text,
    timestamp: Date.now(),
  };
  return [...prev, msg];
}
