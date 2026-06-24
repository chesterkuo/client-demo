/**
 * Unit tests for parseTextEvent — pure function, no React.
 * Same node:test pattern as voiceModeMapping.test.ts.
 *
 * T6 RED: all three assertions are expected to fail against the current
 * scaffold (always role='ai', client-generated id, no dedup). T7 will
 * extend parseTextEvent with role/id parsing + dedup-by-id to turn them
 * green.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { parseTextEvent } from '../lib/sse-handler.ts';
import type { ChatMessage } from '../page-types.ts';

test('appends a user bubble for type:text role:user with server id', () => {
  const prev: ChatMessage[] = [];
  const next = parseTextEvent(prev, {
    type: 'text',
    role: 'user',
    id: 'msg_u_1',
    text: '考我台灣戰後',
  });
  assert.equal(next.length, 1);
  assert.equal(next[0].id, 'msg_u_1');
  assert.equal(next[0].role, 'user');
  assert.equal(next[0].content, '考我台灣戰後');
});

test('appends an ai bubble when role is absent (backward compat with text path)', () => {
  const prev: ChatMessage[] = [];
  const next = parseTextEvent(prev, {
    type: 'text',
    text: 'hello',
  });
  assert.equal(next.length, 1);
  assert.equal(next[0].role, 'ai');
  assert.equal(next[0].content, 'hello');
});

test('skips voiceMode=realtime SSE payloads to avoid duplicating data-channel bubbles', () => {
  // 2026-05-29 regression: sidecar bridge_frame_processor now publishes
  // voice_transcript + voice_agent_text directly via LiveKit data channel,
  // and the SSE-via-Node path still emits the same content with
  // voiceMode='realtime'. IDs differ (DB cuid vs sidecar uuid) so id-based
  // dedup misses; treating these SSE events as already-handled is the fix.
  const prev: ChatMessage[] = [];
  const next = parseTextEvent(prev, {
    type: 'text',
    role: 'user',
    id: 'msg_u_db_cuid',
    text: '我想了解彈道英雄遊戲',
    voiceMode: 'realtime',
  });
  assert.deepEqual(next, prev);
});

test('dedupes by id — same payload twice yields one bubble', () => {
  const first = parseTextEvent([], {
    type: 'text',
    role: 'user',
    id: 'msg_u_1',
    text: 'hi',
  });
  const second = parseTextEvent(first, {
    type: 'text',
    role: 'user',
    id: 'msg_u_1',
    text: 'hi',
  });
  assert.equal(second.length, 1);
  // identity preserved when dedup fires
  assert.deepEqual(second, first);
});
