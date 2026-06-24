/**
 * Mounts useLiveKitVoice and renders the VoiceModeBar bound to its
 * state. Lives alongside the bar so VoiceModeBar itself stays a pure
 * presentational component — easy to story-test and visual-QA without
 * needing LiveKit at all.
 *
 * Lifecycle:
 *   - Mount → start() auto-fires (once, mirrors VoiceCallPanel's pattern)
 *   - Close X → end('user_ended') + onClose() so parent can swap back
 *     to <InputBar>
 *   - Mute → toggleMute(); mic icon flips
 *
 * State mapping (CallState → VoiceModeState):
 *   listening, muted               → 'listening'
 *   bot_speaking                   → 'responding'
 *   thinking, interrupted,
 *   requesting_permission,
 *   connecting, reconnecting       → 'analyzing'
 *   everything else                → 'default'
 */

import { useEffect } from 'react';
import { useLiveKitVoice } from '../../hooks/useLiveKitVoice';
import { VoiceModeBar } from './VoiceModeBar';
import { mapCallStateToVoiceMode } from './voiceModeMapping';

interface VoiceModeContainerProps {
  tenantSlug: string;
  sessionId: string;
  accessToken?: string;
  onClose: () => void;
  // 2026-05-29: receive voice transcripts + agent reply text emitted via
  // LiveKit data channel from the sidecar bridge. Parent appends them to
  // the message list so the user sees bubbles even when SSE is dropped
  // mid-voice-mode on iPhone Safari (the SSE-fallback path).
  onVoiceText?: (event: { role: 'user' | 'ai'; text: string; id: string }) => void;
  strings: {
    title: string;
    listening: string;
    analyzing: string;
    responding: string;
    muted: string;
  };
}

export function VoiceModeContainer({
  tenantSlug,
  sessionId,
  accessToken,
  onClose,
  onVoiceText,
  strings,
}: VoiceModeContainerProps) {
  const { store, start, end, toggleMute } = useLiveKitVoice({
    tenantSlug,
    sessionId,
    accessToken,
    onVoiceText,
  });

  useEffect(() => {
    start();
    // 2026-05-29: defense-in-depth cleanup — if parent unmounts us
    // without going through onClose (e.g., parent route change), still
    // tear down the LiveKit room + mic track so iOS WebKit fully
    // releases the capture device before the next mount.
    return () => {
      void end('user_ended');
    };
    // start() is intentionally invoked only once on mount, mirroring
    // VoiceCallPanel; rerunning it would reset the LiveKit room.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // 2026-05-29: auto-close on sidecar-driven session end (idle_timeout,
  // max_duration, error). Previously the reducer transitioned to state
  // 'ended' but the UI sat there because only the X button called
  // onClose(). Tester report: "didn't auto close after silence". The
  // ENDED_WITH_REASON dispatch from voiceDataMessage runs before
  // end() finishes server-side, so we need to fire onClose() in
  // response to the local state change, not the event itself.
  useEffect(() => {
    if (store.state === 'ended') {
      // Defer one tick so the user briefly sees the ended state before
      // the panel collapses — feels less abrupt than instant tear-down.
      const t = setTimeout(() => onClose(), 400);
      return () => clearTimeout(t);
    }
    return undefined;
  }, [store.state, onClose]);

  return (
    <VoiceModeBar
      state={mapCallStateToVoiceMode(store.state)}
      strings={strings}
      muted={store.isMuted}
      onToggleMute={toggleMute}
      // 2026-05-29 fix: await end() BEFORE the parent unmounts us.
      // Previously `() => { end(...); onClose(); }` fired-and-forgot, so the
      // component unmounted mid-disconnect; the next mount's createLocalAudioTrack
      // raced against the still-releasing iOS capture device and got a silent
      // MediaStreamTrack (sidecar session b97b2e1e 2026-05-29 repro: track
      // subscribed but 0 STT frames, idle timeout fires 30s later).
      onClose={async () => {
        await end('user_ended');
        onClose();
      }}
    />
  );
}
