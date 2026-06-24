/**
 * WebChat v2 InputBar — Figma node 5:66 (4 states: Default, Focus,
 * Typing, Disable).
 *
 * Pill-shaped text input with a right-aligned mic icon embedded inside,
 * plus a separate circular send button outside on the right. Tapping
 * the mic dispatches `onStartVoice` so the parent can swap the bar for
 * VoiceModeBar (Task 9).
 *
 * Layout: 358px content width inside a 60px tall bottom bar (matches
 * `step 17` frame in Figma — node 38:1575).
 */

import { useState } from 'react';
import { v2Colors, v2Layout, v2Radii, v2Typography } from '../../styles/tokens';

interface InputBarProps {
  value: string;
  onChange: (next: string) => void;
  onSend: () => void;
  onStartVoice?: () => void;
  /** Set true while the latest message is in-flight; locks the bar. */
  disabled?: boolean;
  /** Hide the mic when voice is unavailable for this tenant. */
  voiceEnabled?: boolean;
  placeholder?: string;
  primaryColor: string;
}

export function InputBar({
  value,
  onChange,
  onSend,
  onStartVoice,
  disabled = false,
  voiceEnabled = false,
  placeholder,
  primaryColor,
}: InputBarProps) {
  const [focused, setFocused] = useState(false);
  const trimmed = value.trim();
  const canSend = trimmed.length > 0 && !disabled;
  const borderColor = disabled
    ? v2Colors.divider
    : focused
      ? primaryColor
      : v2Colors.divider;

  return (
    <div
      style={{
        height: v2Layout.inputBarHeight,
        padding: '8px 12px',
        display: 'flex',
        alignItems: 'center',
        gap: 8,
        flexShrink: 0,
        background: v2Colors.bgBase,
      }}
    >
      {/* Pill input + embedded mic */}
      <div
        style={{
          flex: 1,
          height: 44,
          display: 'flex',
          alignItems: 'center',
          background: disabled ? v2Colors.bgBubbleAi : v2Colors.bgBase,
          border: `1px solid ${borderColor}`,
          borderRadius: v2Radii.inputPill,
          padding: '0 8px 0 16px',
          transition: 'border-color 120ms ease',
        }}
      >
        <input
          type="text"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault();
              if (canSend) onSend();
            }
          }}
          placeholder={placeholder}
          disabled={disabled}
          style={{
            flex: 1,
            border: 'none',
            outline: 'none',
            background: 'transparent',
            color: v2Colors.textPrimary,
            fontFamily: v2Typography.fontFamily,
            fontSize: v2Typography.subtitle2Regular.fontSize,
            fontWeight: v2Typography.subtitle2Regular.fontWeight,
            lineHeight: v2Typography.subtitle2Regular.lineHeight,
            letterSpacing: v2Typography.subtitle2Regular.letterSpacing,
          }}
        />
        {voiceEnabled && onStartVoice && (
          <button
            type="button"
            onClick={onStartVoice}
            disabled={disabled}
            aria-label="Start voice mode"
            style={{
              border: 'none',
              background: 'transparent',
              cursor: disabled ? 'not-allowed' : 'pointer',
              padding: 4,
              marginLeft: 4,
              color: primaryColor,
              opacity: disabled ? 0.4 : 1,
              fontSize: 18,
              lineHeight: 1,
              display: 'flex',
              alignItems: 'center',
            }}
          >
            <MicWaveIcon color={primaryColor} />
          </button>
        )}
      </div>

      {/* Circular send button */}
      <button
        type="button"
        onClick={() => { if (canSend) onSend(); }}
        disabled={!canSend}
        aria-label="Send message"
        style={{
          width: 36,
          height: 36,
          borderRadius: v2Radii.iconBtn,
          border: 'none',
          background: canSend ? primaryColor : v2Colors.bgIconButton,
          color: canSend ? v2Colors.textOnPrimary : v2Colors.textNote,
          cursor: canSend ? 'pointer' : 'not-allowed',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          flexShrink: 0,
          transition: 'background-color 120ms ease',
        }}
      >
        <SendIcon />
      </button>
    </div>
  );
}

function MicWaveIcon({ color }: { color: string }) {
  return (
    <svg width="20" height="20" viewBox="0 0 20 20" fill="none" xmlns="http://www.w3.org/2000/svg">
      <rect x="2" y="8" width="1.5" height="4" rx="0.75" fill={color} />
      <rect x="5" y="6" width="1.5" height="8" rx="0.75" fill={color} />
      <rect x="8" y="4" width="1.5" height="12" rx="0.75" fill={color} />
      <rect x="11" y="6" width="1.5" height="8" rx="0.75" fill={color} />
      <rect x="14" y="8" width="1.5" height="4" rx="0.75" fill={color} />
      <circle cx="17" cy="4" r="1" fill={color} />
      <circle cx="17" cy="4" r="2" fill={color} fillOpacity="0.3" />
    </svg>
  );
}

function SendIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg">
      <path
        d="M2 8l11-6-3 6 3 6L2 8z"
        fill="currentColor"
        stroke="currentColor"
        strokeWidth="1"
        strokeLinejoin="round"
      />
    </svg>
  );
}
