/**
 * WebChat v2 VoiceModeBar — Figma node 29:581 (4 states).
 *
 * Bottom-pinned sheet (102 px tall, 20 px top-rounded corners) that
 * replaces the InputBar while voice mode is active. Layered structure:
 *
 *   ┌── AI icon (24 × 24, optional loading ring when Analyzing) ──┐
 *   │  ┌── title "語音模式" 15/Medium                              │
 *   │  │   subtitle "聆聽中" / "分析中" / "回應中" 12/Regular Note │
 *   │  └── 25-bar waveform                                          │
 *   └── mute mic (36 × 36, bgIconButton) │ close X (36 × 36, error)─┘
 *
 * The waveform is 25 hand-drawn pills. When `state === 'listening'`,
 * a subset of bars scales on the Y axis using @keyframes webchat-v2-wave
 * (defined in styles/index.css). Other states render flat 3 × 3 dots.
 *
 * SVGs are inlined to avoid the Figma asset URL expiring after 7 days.
 */

import { v2Colors, v2Layout, v2Radii, v2Typography } from '../../styles/tokens';

export type VoiceModeState = 'default' | 'listening' | 'analyzing' | 'responding';

interface VoiceModeBarProps {
  state: VoiceModeState;
  /** Localized strings — title is always "語音模式", subtitle changes per state.
   *  `muted` is shown whenever the `muted` prop is true, overriding `state`. */
  strings: {
    title: string;
    listening: string;
    analyzing: string;
    responding: string;
    muted: string;
  };
  muted: boolean;
  onToggleMute: () => void;
  onClose: () => void;
}

export function VoiceModeBar({
  state,
  strings,
  muted,
  onToggleMute,
  onClose,
}: VoiceModeBarProps) {
  // Figma node 52:367 — when muted, the waveform freezes to flat gray
  // and the subtitle reads "已靜音" regardless of the underlying CallState.
  const subtitle = muted
    ? strings.muted
    : state === 'analyzing' ? strings.analyzing
      : state === 'responding' ? strings.responding
        : strings.listening;
  const isAnalyzing = !muted && state === 'analyzing';
  const isListening = !muted && state === 'listening';

  return (
    <div
      style={{
        height: v2Layout.voiceBarHeight,
        background: v2Colors.bgSurface,
        borderTopLeftRadius: v2Radii.voiceSheet,
        borderTopRightRadius: v2Radii.voiceSheet,
        padding: '12px 16px 20px 8px',
        display: 'flex',
        alignItems: 'center',
        gap: 8,
        flexShrink: 0,
        overflow: 'hidden',
      }}
    >
      {/* AI icon + optional loading ring */}
      <div
        style={{
          position: 'relative',
          width: 40,
          height: 40,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          flexShrink: 0,
        }}
      >
        <AiSparkleIcon color={v2Colors.waveformActive} />
        {isAnalyzing && (
          <LoadingRing color={v2Colors.waveformActive} />
        )}
      </div>

      {/* Title + subtitle + waveform */}
      <div
        style={{
          flex: 1,
          minWidth: 0,
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'center',
          gap: 4,
        }}
      >
        <div style={{ display: 'flex', flexDirection: 'column', paddingTop: 4 }}>
          <span
            style={{
              color: v2Colors.textPrimary,
              fontFamily: v2Typography.fontFamily,
              fontSize: v2Typography.subtitle3Medium.fontSize,
              fontWeight: v2Typography.subtitle3Medium.fontWeight,
              lineHeight: v2Typography.subtitle3Medium.lineHeight,
              letterSpacing: v2Typography.subtitle3Medium.letterSpacing,
            }}
          >
            {strings.title}
          </span>
          <span
            style={{
              color: v2Colors.textNote,
              fontFamily: v2Typography.fontFamily,
              fontSize: v2Typography.buttonSmall.fontSize,
              fontWeight: v2Typography.buttonSmall.fontWeight,
              letterSpacing: v2Typography.buttonSmall.letterSpacing,
            }}
          >
            {subtitle}
          </span>
        </div>
        <Waveform listening={isListening} />
      </div>

      {/* Mute mic */}
      <button
        type="button"
        onClick={onToggleMute}
        aria-label={muted ? 'Unmute microphone' : 'Mute microphone'}
        aria-pressed={muted}
        style={{
          width: 36,
          height: 36,
          borderRadius: v2Radii.iconBtn,
          border: 'none',
          background: v2Colors.bgIconButton,
          color: muted ? v2Colors.textNote : v2Colors.textPrimary,
          cursor: 'pointer',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          flexShrink: 0,
        }}
      >
        <MicIcon muted={muted} />
      </button>

      {/* Close X */}
      <button
        type="button"
        onClick={onClose}
        aria-label="End voice mode"
        style={{
          width: 36,
          height: 36,
          borderRadius: v2Radii.iconBtn,
          border: 'none',
          background: v2Colors.destructive,
          color: v2Colors.textOnPrimary,
          cursor: 'pointer',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          flexShrink: 0,
        }}
      >
        <CloseIcon />
      </button>
    </div>
  );
}

/**
 * 25 vertical pills. When listening, every bar animates with a per-bar
 * keyframe delay so the wave reads left-to-right. The bar heights mirror
 * the Figma sequence (3 → 21 px peaks) to preserve the visual rhythm.
 */
function Waveform({ listening }: { listening: boolean }) {
  // Figma-derived heights for the 25 bars (peaks at indices 4, 8, 14, 18).
  const heights = [3, 3, 3, 3, 5, 9, 13, 5, 9, 13, 13, 5, 17, 21, 13, 5, 9, 13, 13, 17, 9, 5, 3, 3, 3];
  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: 3,
        height: 21,
      }}
    >
      {heights.map((h, i) => (
        <div
          key={i}
          style={{
            width: 3,
            height: listening ? h : 3,
            borderRadius: 40,
            background: listening ? v2Colors.waveformActive : v2Colors.waveformIdle,
            transformOrigin: 'center',
            animation: listening
              ? `webchat-v2-wave 900ms ease-in-out ${i * 35}ms infinite`
              : undefined,
          }}
        />
      ))}
    </div>
  );
}

function AiSparkleIcon({ color }: { color: string }) {
  // Inlined "Icon AI2 對話" — three bars + sparkles.
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
      <rect x="2" y="9" width="2" height="6" rx="1" fill={color} />
      <rect x="6" y="6" width="2" height="12" rx="1" fill={color} />
      <rect x="10" y="9" width="2" height="6" rx="1" fill={color} />
      <path d="M18 4l1 2 2 1-2 1-1 2-1-2-2-1 2-1 1-2z" fill={color} />
      <path d="M20 14l0.6 1.2 1.2 0.6-1.2 0.6-0.6 1.2-0.6-1.2-1.2-0.6 1.2-0.6 0.6-1.2z" fill={color} />
    </svg>
  );
}

function LoadingRing({ color }: { color: string }) {
  return (
    <svg
      width="40"
      height="40"
      viewBox="0 0 40 40"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      style={{
        position: 'absolute',
        inset: 0,
        animation: 'webchat-v2-spin 1s linear infinite',
      }}
    >
      <circle
        cx="20"
        cy="20"
        r="18"
        stroke={color}
        strokeWidth="2"
        strokeLinecap="round"
        strokeDasharray="28 84"
      />
    </svg>
  );
}

function MicIcon({ muted }: { muted: boolean }) {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
      <rect x="9" y="3" width="6" height="12" rx="3" fill="currentColor" />
      <path
        d="M5 11a7 7 0 0014 0M12 18v3"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        fill="none"
      />
      {muted && (
        <path
          d="M3 3l18 18"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
        />
      )}
    </svg>
  );
}

function CloseIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 14 14" fill="none" xmlns="http://www.w3.org/2000/svg">
      <path
        d="M2 2l10 10M12 2L2 12"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  );
}
