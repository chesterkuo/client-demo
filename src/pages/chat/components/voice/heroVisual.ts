import type { CallState } from '../../hooks/voiceCallReducer';

export type HeroGlyph = 'mic' | 'speaker' | 'dots' | 'mic-muted';
export type HeroRingTone = 'success' | 'primary' | 'neutral' | 'error';
export type HeroAnimation = 'breathe-slow' | 'breathe-fast' | 'dot-bounce' | 'static';
export type HeroAriaKey = 'listening' | 'botSpeaking' | 'thinking' | 'muted';

export interface HeroVisual {
  glyph: HeroGlyph;
  ringTone: HeroRingTone;
  animation: HeroAnimation;
  ariaKey: HeroAriaKey;
}

const MUTED_VISUAL: HeroVisual = {
  glyph: 'mic-muted',
  ringTone: 'error',
  animation: 'static',
  ariaKey: 'muted',
};

const STATE_MAP: Partial<Record<CallState, HeroVisual>> = {
  listening: {
    glyph: 'mic',
    ringTone: 'success',
    animation: 'breathe-slow',
    ariaKey: 'listening',
  },
  bot_speaking: {
    glyph: 'speaker',
    ringTone: 'primary',
    animation: 'breathe-fast',
    ariaKey: 'botSpeaking',
  },
  thinking: {
    glyph: 'dots',
    ringTone: 'neutral',
    animation: 'dot-bounce',
    ariaKey: 'thinking',
  },
  // The reducer's TOGGLE_MUTE sets state='muted' AND isMuted=true together
  // (voiceCallReducer.ts:47). Recognising 'muted' as in-call keeps the hero
  // visible while the user is muted; the isMuted override below ensures
  // the muted glyph wins regardless of which path got us here.
  muted: MUTED_VISUAL,
};

/**
 * Map the call reducer's state + mute flag to a hero visual config.
 *
 * Precedence:
 * 1. State outside the in-call set ⇒ null (panel falls back to existing chrome).
 *    The in-call set is {listening, bot_speaking, thinking, muted}.
 * 2. isMuted=true OR state='muted' ⇒ muted visual.
 * 3. Otherwise ⇒ state-mapped visual.
 */
export function getHeroVisual(state: CallState, isMuted: boolean): HeroVisual | null {
  const base = STATE_MAP[state];
  if (!base) return null;
  return isMuted ? MUTED_VISUAL : base;
}
