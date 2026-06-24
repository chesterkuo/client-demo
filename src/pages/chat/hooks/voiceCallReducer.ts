export type CallState =
  | 'idle' | 'requesting_permission' | 'permission_denied' | 'connecting'
  | 'listening' | 'user_speaking' | 'bot_speaking' | 'thinking' | 'interrupted'
  | 'muted' | 'poor_network' | 'reconnecting' | 'ended' | 'error';

export type EndReason = 'user_ended' | 'idle_timeout' | 'max_duration' | 'abandoned' | 'error';

export interface CallStore {
  state: CallState;
  isMuted: boolean;
  errorMessage: string | null;
  startedAt: number | null;
  endedAt: number | null;
  sessionId: string | null;
  idleWarningSecondsLeft: number | null;
  endReason: EndReason | null;
}

export type CallEvent =
  | { type: 'START_REQUEST' }
  | { type: 'PERMISSION_GRANTED'; sessionId: string }
  | { type: 'PERMISSION_DENIED' }
  | { type: 'CONNECTED' }
  | { type: 'BOT_SPEAKING' }
  | { type: 'BOT_STOPPED_SPEAKING' }
  | { type: 'AGENT_THINKING' }
  | { type: 'USER_SPEAKING' }
  | { type: 'USER_LISTENING' }
  | { type: 'USER_INTERRUPTED' }
  | { type: 'TOGGLE_MUTE' }
  | { type: 'NETWORK_DEGRADED' }
  | { type: 'RECONNECTING' }
  | { type: 'NETWORK_RESTORED' }
  | { type: 'IDLE_WARNING'; secondsLeft: number }
  | { type: 'ENDED' }
  | { type: 'ENDED_WITH_REASON'; reason: EndReason }
  | { type: 'ERROR'; message: string }
  | { type: 'RESET' };

export const initialStore: CallStore = {
  state: 'idle', isMuted: false, errorMessage: null,
  startedAt: null, endedAt: null, sessionId: null,
  idleWarningSecondsLeft: null, endReason: null,
};

export function callReducer(s: CallStore, e: CallEvent): CallStore {
  switch (e.type) {
    case 'START_REQUEST': return { ...s, state: 'requesting_permission' };
    case 'PERMISSION_GRANTED': return { ...s, state: 'connecting', sessionId: e.sessionId, startedAt: Date.now() };
    case 'PERMISSION_DENIED': return { ...s, state: 'permission_denied' };
    case 'CONNECTED': return { ...s, state: 'listening' };
    case 'USER_LISTENING': return s.state === 'muted' ? s : { ...s, state: 'listening', idleWarningSecondsLeft: null };
    // 2026-05-29: surface VAD start as an explicit state so the user
    // sees "我正在聽你" feedback the moment they begin speaking
    // (sidecar event_emitter emits {event:'user_speaking'} on
    // VADUserStartedSpeakingFrame). Without this the UI stayed on
    // listening waveform with no signal that capture was active.
    case 'USER_SPEAKING': return s.state === 'muted' ? s : { ...s, state: 'user_speaking', idleWarningSecondsLeft: null };
    case 'BOT_SPEAKING': return s.state === 'muted' ? s : { ...s, state: 'bot_speaking', idleWarningSecondsLeft: null };
    case 'BOT_STOPPED_SPEAKING': return s.state === 'muted' ? s : { ...s, state: 'listening' };
    case 'AGENT_THINKING': return s.state === 'muted' ? s : { ...s, state: 'thinking', idleWarningSecondsLeft: null };
    case 'USER_INTERRUPTED': return s.state === 'muted' ? s : { ...s, state: 'listening' };
    case 'TOGGLE_MUTE': return { ...s, isMuted: !s.isMuted, state: !s.isMuted ? 'muted' : 'listening' };
    case 'NETWORK_DEGRADED': return { ...s, state: 'poor_network' };
    case 'RECONNECTING': return { ...s, state: 'reconnecting' };
    case 'NETWORK_RESTORED': return { ...s, state: 'listening' };
    case 'IDLE_WARNING': return { ...s, idleWarningSecondsLeft: e.secondsLeft };
    case 'ENDED': return { ...s, state: 'ended', endedAt: Date.now(), endReason: s.endReason ?? 'user_ended' };
    case 'ENDED_WITH_REASON': return { ...s, state: 'ended', endedAt: Date.now(), endReason: e.reason };
    case 'ERROR': return { ...s, state: 'error', errorMessage: e.message };
    case 'RESET': return initialStore;
  }
}
