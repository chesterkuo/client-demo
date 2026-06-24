/**
 * Unit tests for mapCallStateToVoiceMode — pure function, no React,
 * no LiveKit. Same node:test pattern as voiceCallReducer.test.ts.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import type { CallState } from '../../../hooks/voiceCallReducer';
import { mapCallStateToVoiceMode } from '../voiceModeMapping.ts';

test('listening + muted both map to "listening"', () => {
  assert.equal(mapCallStateToVoiceMode('listening'), 'listening');
  assert.equal(mapCallStateToVoiceMode('muted'), 'listening');
});

test('bot_speaking maps to "responding"', () => {
  assert.equal(mapCallStateToVoiceMode('bot_speaking'), 'responding');
});

test('all waiting-class states map to "analyzing"', () => {
  const waiting: CallState[] = [
    'thinking',
    'interrupted',
    'requesting_permission',
    'connecting',
    'reconnecting',
  ];
  for (const s of waiting) {
    assert.equal(
      mapCallStateToVoiceMode(s),
      'analyzing',
      `expected "${s}" → analyzing`,
    );
  }
});

test('terminal + idle states fall through to "default"', () => {
  const fallthrough: CallState[] = [
    'idle',
    'permission_denied',
    'poor_network',
    'ended',
    'error',
  ];
  for (const s of fallthrough) {
    assert.equal(
      mapCallStateToVoiceMode(s),
      'default',
      `expected "${s}" → default`,
    );
  }
});
