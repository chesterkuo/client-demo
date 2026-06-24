import type { CallEvent, EndReason } from './voiceCallReducer';

/**
 * 2026-05-29 voice text via data channel: when the sidecar bridge publishes
 * a `voice_transcript` (user) or `voice_agent_text` (AI) event, route the
 * text upstream via this callback so the parent chat surface can append a
 * message bubble immediately — bypassing SSE entirely. iPhone Safari closes
 * the SSE EventSource during voice mode (resource pressure with the LiveKit
 * WS), so SSE-via-Node delivery lands in pendingMessages and never reaches
 * the user (voice-demo-tier-c session 6f6c589d 2026-05-29 repro: agent
 * replied + TTS played, but no text bubbles appeared). LiveKit's data
 * channel rides the same WS as audio, so it stays alive for the call's
 * full lifetime — the most reliable path during voice mode.
 */
export interface VoiceTextEvent {
  role: 'user' | 'ai';
  text: string;
  id: string;
}
export type VoiceTextHandler = (event: VoiceTextEvent) => void;

/**
 * Pure parser: LiveKit data-channel payload → CallEvent dispatch.
 *
 * Extracted to its own file (separate from useLiveKitVoice.ts) so the unit
 * test can import it without transitively pulling in livekit-client / React /
 * the Vite-compiled api.ts module — all of which fail to load under plain
 * `tsx --test`.
 *
 * The sidecar's SpeechEventEmitter publishes JSON frames on the LiveKit data
 * channel; this function maps each known event to the corresponding reducer
 * action. Unknown / malformed payloads are silently ignored — the data
 * channel is best-effort by design.
 */
export function handleVoiceDataMessage(
  payload: Uint8Array,
  dispatch: (a: CallEvent) => void,
  onVoiceText?: VoiceTextHandler,
): void {
  try {
    const msg = JSON.parse(new TextDecoder().decode(payload)) as {
      event?: string;
      secondsLeft?: number;
      reason?: EndReason;
      text?: string;
      id?: string;
    };
    switch (msg.event) {
      case 'bot_speaking':
        dispatch({ type: 'BOT_SPEAKING' });
        break;
      case 'user_speaking':
        // 2026-05-29: sidecar emits this on VADUserStartedSpeakingFrame.
        // Previously dropped (no case branch) so the UI sat on the
        // generic "listening" state and gave no feedback that capture
        // was actually catching the user — testers reported "no idea
        // if this be received or detected". Now surface as USER_SPEAKING
        // so the reducer can transition to a distinct visual state.
        dispatch({ type: 'USER_SPEAKING' });
        break;
      case 'listening':
        // Sidecar emits 'listening' for BOTH BotStoppedSpeakingFrame AND
        // UserStoppedSpeakingFrame (see sidecar/src/event_emitter.py). The
        // reducer's BOT_STOPPED_SPEAKING action is the right alias because
        // either way the UI returns to "listening" — a UserStopped event
        // arriving while state='listening' is a no-op (still 'listening'),
        // and a BotStopped event correctly transitions bot_speaking → listening.
        dispatch({ type: 'BOT_STOPPED_SPEAKING' });
        break;
      case 'thinking':
        dispatch({ type: 'AGENT_THINKING' });
        break;
      case 'voice_transcript':
        // 2026-05-29: sidecar bridge_frame_processor publishes final user
        // transcript via data channel so iPhone Safari users see their
        // bubble even when SSE is dropped during voice mode.
        if (onVoiceText && typeof msg.text === 'string' && msg.text && typeof msg.id === 'string') {
          onVoiceText({ role: 'user', text: msg.text, id: msg.id });
        }
        break;
      case 'voice_agent_text':
        // 2026-05-29: sidecar bridge_frame_processor publishes agent reply
        // text via data channel — original reply (no brand substitution)
        // so the chat bubble matches what history will show on reload.
        if (onVoiceText && typeof msg.text === 'string' && msg.text && typeof msg.id === 'string') {
          onVoiceText({ role: 'ai', text: msg.text, id: msg.id });
        }
        break;
      case 'idle_warning':
        if (typeof msg.secondsLeft === 'number') {
          dispatch({ type: 'IDLE_WARNING', secondsLeft: msg.secondsLeft });
        }
        break;
      case 'ended':
        if (msg.reason) dispatch({ type: 'ENDED_WITH_REASON', reason: msg.reason });
        break;
    }
  } catch {
    // malformed payload — silently ignore
  }
}
