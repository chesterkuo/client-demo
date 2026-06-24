import { useEffect, useRef, useReducer } from 'react';
import {
  Room, RoomEvent, ConnectionState, createLocalAudioTrack,
  RemoteAudioTrack, Track, type LocalAudioTrack,
} from 'livekit-client';
import { channelVexWebchatVoiceApi } from '../../../lib/api';
import { callReducer, initialStore, type EndReason } from './voiceCallReducer';
import { handleVoiceDataMessage } from './voiceDataMessage';

// Re-export so callers and downstream tests can keep importing it from
// useLiveKitVoice if they want the colocated API surface.
export { handleVoiceDataMessage };

/**
 * useLiveKitVoice — drives the WebChat voice call.
 *
 * Inputs are what the existing widget already has:
 *   - tenantSlug (URL param at /chat/:tenantSlug)
 *   - sessionId  (cvx_session_${tenantSlug} in localStorage)
 *   - accessToken (optional — read from channel config response if needed)
 *
 * Calls Plan B Task 24 PUBLIC-ANONYMOUS routes which resolve slug→tenantId
 * and sessionId→conversation+endUser server-side. No admin JWT involved.
 */
export function useLiveKitVoice({
  tenantSlug, sessionId, accessToken, onVoiceText,
}: {
  tenantSlug: string;
  sessionId: string;
  accessToken?: string;
  // 2026-05-29: optional callback for voice transcript + agent reply text
  // emitted by sidecar over the data channel (SSE-fallback path for iPhone
  // Safari sessions where SSE drops mid-voice-mode). Caller is the chat
  // surface that owns the message list — see VoiceModeContainer wiring.
  onVoiceText?: (event: { role: 'user' | 'ai'; text: string; id: string }) => void;
}) {
  const [store, dispatch] = useReducer(callReducer, initialStore);
  const roomRef = useRef<Room | null>(null);
  // Hold references to attached <audio> elements so we can detach + remove
  // them on disconnect (otherwise they linger on document.body across
  // start/end cycles).
  const attachedAudioElsRef = useRef<HTMLMediaElement[]>([]);
  // Hold the local mic track so we can explicitly stop() it on disconnect.
  // iOS WebKit doesn't release the underlying capture device when only
  // room.disconnect() runs; the second tap-call then gets a dead/silent
  // MediaStreamTrack and Deepgram receives zero audio (voice-demo-tier-c
  // session 3b42c495 iPhone Chrome WiFi 2026-05-03: 30 s session, 0 STT).
  const localAudioTrackRef = useRef<LocalAudioTrack | null>(null);

  const start = async () => {
    // iOS WebKit audio-unlock dance — must run SYNCHRONOUSLY inside the
    // click handler, before any await consumes the user gesture. Plays a
    // tiny silent MP3 to satisfy WebKit's "page must already be playing
    // audio to permit more audio" rule. Without this, every subsequent
    // play() on the remote bot audio track silently fails on iOS Chrome /
    // Safari, even when room.startAudio() runs later — confirmed in
    // voice-demo-tier-c session bb4e0f05 (iPhone Chrome WiFi 2026-05-03):
    // 5 TTS replies generated server-side, but no audio reached AirPods.
    // Using a 0.05 s silent MP3 as data URL to avoid any external fetch
    // that could be blocked by network or autoplay policy.
    try {
      const silentAudio = new Audio(
        'data:audio/mp3;base64,//uQxAAAAAAAAAAAAAAAAAAAAAAAWGluZwAAAA8AAAACAAACcQCAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgIAAAAA9TRUYHAAAAAAAAAAAAAAAA//uQZAAAAAQA',
      );
      silentAudio.volume = 0;
      // Fire-and-forget: rejection is fine, the play() call itself flips
      // the WebKit audio-permitted state regardless.
      void silentAudio.play().catch(() => undefined);
    } catch {
      // ignore — non-fatal
    }

    dispatch({ type: 'START_REQUEST' });
    // NOTE: previous version called getUserMedia(audio:true) just to test
    // permission, then immediately track.stop()'d that stream. On iOS WebKit
    // this leaves the audio device in a half-released state — the second
    // getUserMedia (inside createLocalAudioTrack below) sometimes returns
    // a MediaStreamTrack that doesn't actually capture. Skip the early
    // permission probe and rely on createLocalAudioTrack to surface the
    // PermissionDenied error if it happens. Repro: voice-demo-tier-c
    // sessions 1b977865 / 5841a5fc / 1d68344a (iPhone Chrome WiFi
    // 2026-05-02 / 17:25-17:26): 3 consecutive sessions, only stt_interim
    // fragments ("第", "没有那个发", "好") — Deepgram never received clean
    // audio for endpoint detection.

    let resp: Awaited<ReturnType<typeof channelVexWebchatVoiceApi.start>>;
    try {
      resp = await channelVexWebchatVoiceApi.start(tenantSlug, { sessionId }, accessToken);
    } catch (e: any) {
      dispatch({ type: 'ERROR', message: e.message ?? 'voice/start failed' });
      return;
    }
    const { livekitUrl, livekitJwt, sessionId: voiceSessionId } = resp.data;
    dispatch({ type: 'PERMISSION_GRANTED', sessionId: voiceSessionId });

    const room = new Room({ adaptiveStream: true, dynacast: true });
    roomRef.current = room;
    room.on(RoomEvent.ConnectionStateChanged, (s) => {
      if (s === ConnectionState.Connected) dispatch({ type: 'CONNECTED' });
      if (s === ConnectionState.Reconnecting) dispatch({ type: 'RECONNECTING' });
    });
    room.on(RoomEvent.TrackSubscribed, (track) => {
      if (track.kind === Track.Kind.Audio) {
        // Attach the bot's audio track so it actually plays out — but DO NOT
        // dispatch BOT_SPEAKING here. Track subscription happens the moment
        // the bot publishes (~300ms after session start), not when the bot
        // is actually producing speech. The sidecar's SpeechEventEmitter
        // sends {event:'bot_speaking'} via DataReceived when TTS frames
        // actually flow.
        const el = (track as RemoteAudioTrack).attach();
        // Off-screen instead of `display:none`. Chromium silently suppresses
        // playback of `display:none` <audio> elements in some flag/version
        // combos (voice-demo-tier-c 2026-05-02 incident) — keep the element
        // rendered but visually invisible.
        el.autoplay = true;
        el.muted = false;
        el.style.cssText = 'position:absolute;width:0;height:0;opacity:0;pointer-events:none;';
        document.body.appendChild(el);
        attachedAudioElsRef.current.push(el);
        // Belt-and-braces play() — autoplay handles the happy path on
        // desktop. On iOS this play() will REJECT because the audio context
        // isn't unlocked yet (room.startAudio() runs later in the connect
        // flow, after publishTrack). The rejection MUST NOT dispatch ERROR
        // — that transitions the UI to 'error' and hides the 「我在聽」 /
        // 「回覆中」 labels, even though room.startAudio() will retry play()
        // on every attached element a few hundred ms later. Repro:
        // voice-demo-tier-c sessions 819741fe / cc84af8e / c57fc2f2
        // (Chrome iOS 2026-05-03) — UI froze in error state, user
        // disconnected after ~12 s without speaking.
        void el.play().catch((err) => {
          console.warn('[voice] el.play() rejected — startAudio() will retry', err);
        });
      }
    });
    room.on(RoomEvent.TrackUnsubscribed, (track) => {
      if (track.kind === Track.Kind.Audio) {
        (track as RemoteAudioTrack).detach().forEach((el) => el.remove());
      }
    });
    // Bot-speaking signaling — direct dispatch from data channel events.
    // The sidecar's SpeechEventEmitter emits {bot_speaking, listening} based
    // on Pipecat's BotStartedSpeakingFrame / BotStoppedSpeakingFrame, which
    // BaseOutputTransport derives from the actual audio queue (real start:
    // first OutputAudioRawFrame; real stop: TTSStoppedFrame after the queue
    // has drained, or audio_out_end_silence_secs of silence). These are the
    // audio-accurate boundaries; do not paper over them with timer-based
    // heuristics on the client.
    room.on(RoomEvent.DataReceived, (payload) => handleVoiceDataMessage(payload, dispatch, onVoiceText));
    room.on(RoomEvent.Disconnected, () => dispatch({ type: 'ENDED' }));

    // No ActiveSpeakers fallback: the SFU's RTP-level "active speaker"
    // detection cannot distinguish brief inter-sentence silences from
    // "bot truly stopped", and the data channel events from the sidecar
    // are now audio-accurate on both ends (start: BotStartedSpeakingFrame
    // when first OutputAudioRawFrame is processed; stop: deferred until
    // LiveKit AudioSource.wait_for_playout() returns — see
    // sidecar/src/event_emitter.py). A purely-additive `BOT_SPEAKING`
    // dispatch from ActiveSpeakers also caused trailing-edge flicker:
    // when the data channel "listening" event arrived, ActiveSpeakers
    // hadn't yet removed the bot (audio still on the wire), so it
    // re-dispatched BOT_SPEAKING and the UI flipped back to 「回覆中」
    // briefly before the audio truly drained. Removed entirely; data
    // channel is the sole authority.
    // Diagnostic-only: log audio playback status transitions so we can debug
    // iOS WebKit blocking. Do NOT dispatch ERROR here — the initial state on
    // iOS is "blocked", and `room.startAudio()` (called below after connect +
    // publishTrack) unblocks it. Dispatching ERROR on the initial blocked
    // state transitions the UI to 'error' and hides the 「我在聽」 / 「回覆中」
    // labels, even when the bot is actually replying — repro in
    // voice-demo-tier-c session 70d13633 (Chrome iOS 2026-05-03).
    room.on(RoomEvent.AudioPlaybackStatusChanged, () => {
      console.log('[voice] AudioPlaybackStatusChanged: canPlaybackAudio =', room.canPlaybackAudio);
    });

    try {
      await room.connect(livekitUrl, livekitJwt);
      // Explicit AEC/NS/AGC — defaults are true on Chromium but we set them
      // explicitly so future livekit-client / browser changes don't silently
      // disable echo cancellation (echo loop guard, layer 1).
      let localTrack;
      try {
        localTrack = await createLocalAudioTrack({
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        });
      } catch (micErr: any) {
        // The early permission probe is removed (see note in start()), so
        // permission denial first surfaces here.
        if (micErr?.name === 'NotAllowedError' || micErr?.name === 'NotFoundError') {
          dispatch({ type: 'PERMISSION_DENIED' });
          return;
        }
        throw micErr;
      }
      // Hold the reference so end() can explicitly stop() it. iOS WebKit
      // doesn't release the underlying capture device when only
      // room.disconnect() runs, leaving the second tap-call with a dead
      // mic track (Deepgram receives zero audio).
      localAudioTrackRef.current = localTrack;
      await room.localParticipant.publishTrack(localTrack);
      // Unlock iOS WebKit audio playback while we still have an active user
      // gesture (the click that called start()). Without this, iOS Safari +
      // Chrome silently mute every remote audio track even though the
      // <audio> element exists, has srcObject, and reports paused=false.
      // The SDK creates a hidden silent audio element that satisfies WebKit's
      // "page must be playing audio to allow more audio" rule, then calls
      // play() on every attached element. Failure is non-fatal — the
      // AudioPlaybackStatusChanged listener above surfaces it as a
      // re-enable prompt to the user.
      try {
        await room.startAudio();
      } catch (audioErr) {
        console.warn('[voice] room.startAudio() failed — relying on per-element play()', audioErr);
      }
    } catch (e: any) {
      dispatch({ type: 'ERROR', message: e.message ?? 'connect failed' });
    }
  };

  const cleanupAudioEls = () => {
    attachedAudioElsRef.current.forEach((el) => el.remove());
    attachedAudioElsRef.current = [];
  };

  const releaseLocalTrack = () => {
    const t = localAudioTrackRef.current;
    if (t) {
      try {
        t.stop();
      } catch {
        // ignore — track may already be stopped by room.disconnect()
      }
      localAudioTrackRef.current = null;
    }
  };

  const end = async (reason: EndReason = 'user_ended') => {
    if (roomRef.current) await roomRef.current.disconnect();
    // Order matters: stop the mic track AFTER disconnect so we don't yank
    // the source mid-publish. iOS holds the capture device hostage if we
    // only disconnect the room (session 3b42c495 repro: 2nd call gets 0
    // audio).
    releaseLocalTrack();
    // 2026-05-29: even after LocalAudioTrack.stop() + room.disconnect(),
    // iOS WebKit keeps the capture device "half-released" for several
    // hundred ms. If the user re-opens voice mode in that window, the
    // next createLocalAudioTrack returns a track wired to the zombie
    // device and the sidecar sees a subscribed audio track with zero
    // frames (voice-demo-tier-c sessions 8ae62e67 + be77b865 2026-05-29
    // repro: 30s idle timeout after close-then-immediate-reopen). Forcing
    // 800 ms guarantees iOS finishes releasing the device before the
    // next mount's start() runs. Desktop browsers absorb the delay
    // imperceptibly (close button latency stays under 1s).
    await new Promise((r) => setTimeout(r, 800));
    cleanupAudioEls();
    if (store.sessionId) {
      try {
        await channelVexWebchatVoiceApi.end(
          tenantSlug,
          { sessionId, voiceSessionId: store.sessionId, endReason: reason },
          accessToken,
        );
      } catch { /* ignore */ }
    }
    dispatch({ type: 'ENDED_WITH_REASON', reason });
  };

  const toggleMute = async () => {
    const room = roomRef.current;
    if (!room) return;
    const tracks = room.localParticipant.audioTrackPublications;
    tracks.forEach((p) => {
      if (p.audioTrack) {
        if (store.isMuted) p.audioTrack.unmute();
        else p.audioTrack.mute();
      }
    });
    dispatch({ type: 'TOGGLE_MUTE' });
  };

  useEffect(() => () => {
    if (roomRef.current) roomRef.current.disconnect();
    releaseLocalTrack();
    cleanupAudioEls();
  }, []);

  return { store, start, end, toggleMute };
}
