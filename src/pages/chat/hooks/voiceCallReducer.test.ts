import test from 'node:test';
import assert from 'node:assert/strict';
import { callReducer, initialStore, type CallStore } from './voiceCallReducer.ts';

const inCall: CallStore = { ...initialStore, state: 'bot_speaking', sessionId: 's1', startedAt: 100 };

test('BOT_STOPPED_SPEAKING transitions bot_speaking → listening', () => {
  const next = callReducer(inCall, { type: 'BOT_STOPPED_SPEAKING' });
  assert.equal(next.state, 'listening');
});

test('BOT_STOPPED_SPEAKING is no-op when state is muted', () => {
  const muted: CallStore = { ...inCall, state: 'muted', isMuted: true };
  const next = callReducer(muted, { type: 'BOT_STOPPED_SPEAKING' });
  assert.equal(next.state, 'muted');
});

test('IDLE_WARNING sets idleWarningSecondsLeft without changing state', () => {
  const next = callReducer({ ...inCall, state: 'listening' }, { type: 'IDLE_WARNING', secondsLeft: 5 });
  assert.equal(next.state, 'listening');
  assert.equal(next.idleWarningSecondsLeft, 5);
});

test('ENDED_WITH_REASON sets state=ended and records reason', () => {
  const next = callReducer(inCall, { type: 'ENDED_WITH_REASON', reason: 'idle_timeout' });
  assert.equal(next.state, 'ended');
  assert.equal(next.endReason, 'idle_timeout');
  assert.ok(next.endedAt);
});
