import test from 'node:test';
import assert from 'node:assert/strict';

import { getHeroVisual } from './heroVisual.ts';

test('returns null for any state outside the in-call set', () => {
  for (const s of ['idle', 'connecting', 'requesting_permission', 'reconnecting',
                   'permission_denied', 'error', 'ended', 'poor_network',
                   'interrupted'] as const) {
    assert.equal(getHeroVisual(s, false), null, `state=${s} not muted`);
    assert.equal(getHeroVisual(s, true),  null, `state=${s} muted`);
  }
});

test('listening → mic glyph, success ring, breathe-slow', () => {
  assert.deepEqual(getHeroVisual('listening', false), {
    glyph: 'mic',
    ringTone: 'success',
    animation: 'breathe-slow',
    ariaKey: 'listening',
  });
});

test('bot_speaking → speaker glyph, primary ring, breathe-fast', () => {
  assert.deepEqual(getHeroVisual('bot_speaking', false), {
    glyph: 'speaker',
    ringTone: 'primary',
    animation: 'breathe-fast',
    ariaKey: 'botSpeaking',
  });
});

test('thinking → dots glyph, neutral ring, dot-bounce', () => {
  assert.deepEqual(getHeroVisual('thinking', false), {
    glyph: 'dots',
    ringTone: 'neutral',
    animation: 'dot-bounce',
    ariaKey: 'thinking',
  });
});

test('isMuted overrides any in-call state with the muted visual', () => {
  for (const s of ['listening', 'bot_speaking', 'thinking'] as const) {
    assert.deepEqual(getHeroVisual(s, true), {
      glyph: 'mic-muted',
      ringTone: 'error',
      animation: 'static',
      ariaKey: 'muted',
    }, `muted state=${s}`);
  }
});

test('state=muted (the reducer-driven mute flow) returns the muted visual', () => {
  // The reducer's TOGGLE_MUTE sets state='muted' AND isMuted=true together,
  // so the realistic case is (muted, true). Defence-in-depth: also verify
  // (muted, false) returns the muted visual rather than null.
  const expected = {
    glyph: 'mic-muted',
    ringTone: 'error',
    animation: 'static',
    ariaKey: 'muted',
  };
  assert.deepEqual(getHeroVisual('muted', true),  expected);
  assert.deepEqual(getHeroVisual('muted', false), expected);
});
