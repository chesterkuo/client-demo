import React from 'react';
import { theme, Typography } from 'antd';
import {
  AudioOutlined,
  AudioMutedOutlined,
  SoundOutlined,
} from '@ant-design/icons';

import { useApp } from '../../../../contexts/AppContext';
import type { CallState } from '../../hooks/voiceCallReducer';
import {
  getHeroVisual,
  type HeroGlyph,
  type HeroRingTone,
  type HeroAnimation,
} from './heroVisual';

interface VoiceCallHeroProps {
  state: CallState;
  isMuted: boolean;
}

function GlyphIcon({ glyph, color }: { glyph: HeroGlyph; color: string }) {
  const style = { fontSize: 32, color };
  if (glyph === 'mic') return <AudioOutlined style={style} aria-hidden />;
  if (glyph === 'mic-muted') return <AudioMutedOutlined style={style} aria-hidden />;
  if (glyph === 'speaker') return <SoundOutlined style={style} aria-hidden />;
  // 'dots' — three inline circles. Animation is on the dots themselves
  // (see CSS `vch-dot` classes) rather than on the ring.
  return (
    <svg width="32" height="32" viewBox="0 0 32 32" aria-hidden>
      <circle className="vch-dot vch-dot-1" cx="6"  cy="16" r="3" fill={color} />
      <circle className="vch-dot vch-dot-2" cx="16" cy="16" r="3" fill={color} />
      <circle className="vch-dot vch-dot-3" cx="26" cy="16" r="3" fill={color} />
    </svg>
  );
}

export function VoiceCallHero({ state, isMuted }: VoiceCallHeroProps) {
  const { t } = useApp();
  const { token } = theme.useToken();

  const visual = getHeroVisual(state, isMuted);
  if (!visual) return null;

  const colorByTone: Record<HeroRingTone, string> = {
    success: token.colorSuccess,
    primary: token.colorPrimary,
    neutral: token.colorTextSecondary,
    error:   token.colorError,
  };
  const ringColor = colorByTone[visual.ringTone];

  const ringClassByAnim: Record<HeroAnimation, string> = {
    'breathe-slow': 'vch-ring vch-breathe-slow',
    'breathe-fast': 'vch-ring vch-breathe-fast',
    'dot-bounce':   'vch-ring vch-static', // dots animate; ring is calm
    'static':       'vch-ring vch-static',
  };

  const ariaLabel = t.channelVex?.voice?.widget?.heroAria?.[visual.ariaKey];

  return (
    <div
      className="vch-root"
      role="status"
      aria-live="polite"
      aria-label={ariaLabel ?? visual.ariaKey}
    >
      <div className="vch-disc">
        <span
          className={ringClassByAnim[visual.animation]}
          style={{ borderColor: ringColor }}
        />
        <GlyphIcon glyph={visual.glyph} color={ringColor} />
      </div>
      {ariaLabel && (
        <Typography.Text type="secondary" style={{ fontSize: 14, marginTop: 8 }}>
          {ariaLabel}
        </Typography.Text>
      )}
      <style>{`
        .vch-root {
          display: flex;
          flex-direction: column;
          align-items: center;
          padding: 8px 0;
        }
        .vch-disc {
          position: relative;
          width: 80px;
          height: 80px;
          display: flex;
          align-items: center;
          justify-content: center;
        }
        .vch-ring {
          position: absolute;
          inset: 4px;
          border-radius: 50%;
          border: 2px solid;
          opacity: 0.85;
        }
        @media (prefers-reduced-motion: no-preference) {
          .vch-breathe-slow { animation: vch-breathe 1600ms ease-in-out infinite; }
          .vch-breathe-fast { animation: vch-breathe  900ms ease-in-out infinite; }
          .vch-dot-1 { animation: vch-dot 1200ms ease-in-out infinite; animation-delay: 0ms;   }
          .vch-dot-2 { animation: vch-dot 1200ms ease-in-out infinite; animation-delay: 150ms; }
          .vch-dot-3 { animation: vch-dot 1200ms ease-in-out infinite; animation-delay: 300ms; }
        }
        .vch-static { opacity: 0.6; }
        @keyframes vch-breathe {
          0%   { transform: scale(0.92); opacity: 0.85; }
          50%  { transform: scale(1.04); opacity: 0.35; }
          100% { transform: scale(0.92); opacity: 0.85; }
        }
        @keyframes vch-dot {
          0%, 100% { transform: translateY(0);    opacity: 0.6; }
          50%      { transform: translateY(-4px); opacity: 1.0; }
        }
      `}</style>
    </div>
  );
}
