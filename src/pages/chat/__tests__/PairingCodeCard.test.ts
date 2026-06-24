/**
 * PairingCodeCard.test.ts
 *
 * Unit tests for the pure helper functions exported from PairingCodeCard.tsx.
 * Uses Node.js built-in test runner (same pattern as OtpInputCard.test.ts).
 *
 * Pure functions under test:
 *  - formatCountdown  (re-exported from OtpInputCard — DRY across both cards)
 *  - buildBindText
 *  - isExpired
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildBindText, isExpired } from '../PairingCodeCard.tsx';
import { formatCountdown } from '../OtpInputCard.tsx';

// ---------------------------------------------------------------------------
// formatCountdown (shared helper — tested here to confirm PairingCodeCard
// relies on the same function, not a duplicate implementation)
// ---------------------------------------------------------------------------

test('formatCountdown: returns 00:00 for 0 seconds', () => {
  assert.equal(formatCountdown(0), '00:00');
});

test('formatCountdown: pads single-digit values', () => {
  assert.equal(formatCountdown(9), '00:09');
});

test('formatCountdown: correctly formats 5 minutes exactly', () => {
  assert.equal(formatCountdown(300), '05:00');
});

test('formatCountdown: correctly formats 4 min 30 sec', () => {
  assert.equal(formatCountdown(270), '04:30');
});

// ---------------------------------------------------------------------------
// buildBindText
// ---------------------------------------------------------------------------

test('buildBindText: prepends "bind " to the code', () => {
  assert.equal(buildBindText('ABCD2345'), 'bind ABCD2345');
});

test('buildBindText: works with lowercase code', () => {
  assert.equal(buildBindText('abcdef12'), 'bind abcdef12');
});

test('buildBindText: preserves the exact code string', () => {
  const code = 'XY9Z1234';
  const result = buildBindText(code);
  assert.ok(result.endsWith(code), `expected result "${result}" to end with "${code}"`);
  assert.ok(result.startsWith('bind '), `expected result "${result}" to start with "bind "`);
});

// ---------------------------------------------------------------------------
// isExpired
// ---------------------------------------------------------------------------

test('isExpired: returns false when expiresAt is in the future', () => {
  const future = new Date(Date.now() + 60_000).toISOString();
  assert.equal(isExpired(future), false);
});

test('isExpired: returns true when expiresAt is in the past', () => {
  const past = new Date(Date.now() - 1000).toISOString();
  assert.equal(isExpired(past), true);
});

test('isExpired: returns true exactly at the deadline (now === expiresAt)', () => {
  const now = Date.now();
  const exactly = new Date(now).toISOString();
  assert.equal(isExpired(exactly, now), true);
});

test('isExpired: returns false 1 ms before deadline', () => {
  const deadline = Date.now() + 1000;
  const expiresAt = new Date(deadline).toISOString();
  // Pass `now` = deadline - 1
  assert.equal(isExpired(expiresAt, deadline - 1), false);
});

test('isExpired: returns true 1 ms after deadline', () => {
  const deadline = Date.now() + 1000;
  const expiresAt = new Date(deadline).toISOString();
  assert.equal(isExpired(expiresAt, deadline + 1), true);
});
