/**
 * Pure mapping from useLiveKitVoice CallState → VoiceModeBar visual
 * state. Kept in its own module (not co-located with the container)
 * so unit tests can import it without pulling in LiveKit + livekit-client.
 */

import type { CallState } from '../../hooks/voiceCallReducer';
import type { VoiceModeState } from './VoiceModeBar';

export function mapCallStateToVoiceMode(state: CallState): VoiceModeState {
  switch (state) {
    case 'listening':
    case 'muted':
      return 'listening';
    case 'bot_speaking':
      return 'responding';
    // 2026-05-29: user_speaking maps to analyzing so the bar visibly
    // changes ("我正在聽" / animated state) the moment VAD detects
    // capture. Previously this transient state was unmapped and the
    // UI stayed on the static listening waveform.
    case 'user_speaking':
    case 'thinking':
    case 'interrupted':
    case 'requesting_permission':
    case 'connecting':
    case 'reconnecting':
      return 'analyzing';
    default:
      return 'default';
  }
}
