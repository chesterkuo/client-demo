import test from 'node:test';
import assert from 'node:assert/strict';
// Note: handleVoiceDataMessage lives in a sibling pure-parser module
// (voiceDataMessage.ts) so this test can run under `tsx --test` without
// transitively loading livekit-client / React / Vite-only api.ts.
// useLiveKitVoice.ts re-exports it for callers that want the colocated API.
import { handleVoiceDataMessage } from './voiceDataMessage.ts';

test('bot_speaking event dispatches BOT_SPEAKING', () => {
  const calls: any[] = [];
  handleVoiceDataMessage(
    new TextEncoder().encode(JSON.stringify({ event: 'bot_speaking' })),
    (a) => calls.push(a),
  );
  assert.deepEqual(calls, [{ type: 'BOT_SPEAKING' }]);
});

test('listening event dispatches BOT_STOPPED_SPEAKING (alias)', () => {
  const calls: any[] = [];
  handleVoiceDataMessage(
    new TextEncoder().encode(JSON.stringify({ event: 'listening' })),
    (a) => calls.push(a),
  );
  assert.deepEqual(calls, [{ type: 'BOT_STOPPED_SPEAKING' }]);
});

test('idle_warning event dispatches IDLE_WARNING with secondsLeft', () => {
  const calls: any[] = [];
  handleVoiceDataMessage(
    new TextEncoder().encode(JSON.stringify({ event: 'idle_warning', secondsLeft: 5 })),
    (a) => calls.push(a),
  );
  assert.deepEqual(calls, [{ type: 'IDLE_WARNING', secondsLeft: 5 }]);
});

test('ended event dispatches ENDED_WITH_REASON', () => {
  const calls: any[] = [];
  handleVoiceDataMessage(
    new TextEncoder().encode(JSON.stringify({ event: 'ended', reason: 'idle_timeout' })),
    (a) => calls.push(a),
  );
  assert.deepEqual(calls, [{ type: 'ENDED_WITH_REASON', reason: 'idle_timeout' }]);
});

test('thinking event still dispatches AGENT_THINKING (back-compat)', () => {
  const calls: any[] = [];
  handleVoiceDataMessage(
    new TextEncoder().encode(JSON.stringify({ event: 'thinking' })),
    (a) => calls.push(a),
  );
  assert.deepEqual(calls, [{ type: 'AGENT_THINKING' }]);
});

test('malformed payload silently no-ops', () => {
  const calls: any[] = [];
  handleVoiceDataMessage(new Uint8Array([0xff, 0xfe, 0xfd]), (a) => calls.push(a));
  assert.equal(calls.length, 0);
});

test('unknown event silently no-ops (forward-compat for new sidecar events)', () => {
  const calls: any[] = [];
  handleVoiceDataMessage(
    new TextEncoder().encode(JSON.stringify({ event: 'transcript_partial', text: 'hi' })),
    (a) => calls.push(a),
  );
  assert.equal(calls.length, 0);
});

test('valid JSON with no event field silently no-ops', () => {
  const calls: any[] = [];
  handleVoiceDataMessage(
    new TextEncoder().encode(JSON.stringify({ foo: 'bar' })),
    (a) => calls.push(a),
  );
  assert.equal(calls.length, 0);
});

test('idle_warning without numeric secondsLeft silently no-ops', () => {
  const calls: any[] = [];
  handleVoiceDataMessage(
    new TextEncoder().encode(JSON.stringify({ event: 'idle_warning', secondsLeft: 'soon' })),
    (a) => calls.push(a),
  );
  assert.equal(calls.length, 0);
});

test('ended without reason silently no-ops', () => {
  const calls: any[] = [];
  handleVoiceDataMessage(
    new TextEncoder().encode(JSON.stringify({ event: 'ended' })),
    (a) => calls.push(a),
  );
  assert.equal(calls.length, 0);
});
