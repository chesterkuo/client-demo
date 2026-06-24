/**
 * OtpInputCard.test.ts
 *
 * Unit tests for the pure helper functions exported from OtpInputCard.tsx.
 * Uses Node.js built-in test runner (same pattern as voiceCallReducer.test.ts).
 *
 * Note: client does NOT have @testing-library/react, so we test the exported
 * pure functions (formatCountdown, isResendAvailable) in isolation.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { formatCountdown, isResendAvailable } from '../OtpInputCard.tsx';

// ---------------------------------------------------------------------------
// formatCountdown
// ---------------------------------------------------------------------------

test('formatCountdown: returns 00:00 for 0 seconds', () => {
  assert.equal(formatCountdown(0), '00:00');
});

test('formatCountdown: returns 00:00 for negative seconds', () => {
  assert.equal(formatCountdown(-5), '00:00');
});

test('formatCountdown: pads single-digit seconds', () => {
  assert.equal(formatCountdown(9), '00:09');
});

test('formatCountdown: correctly formats 1 minute 30 seconds', () => {
  assert.equal(formatCountdown(90), '01:30');
});

test('formatCountdown: correctly formats exactly 5 minutes', () => {
  assert.equal(formatCountdown(300), '05:00');
});

test('formatCountdown: correctly formats exactly 10 minutes', () => {
  assert.equal(formatCountdown(600), '10:00');
});

test('formatCountdown: pads minutes with leading zero', () => {
  assert.equal(formatCountdown(65), '01:05');
});

// ---------------------------------------------------------------------------
// isResendAvailable
// ---------------------------------------------------------------------------

test('isResendAvailable: false at 0 seconds elapsed', () => {
  assert.equal(isResendAvailable(0), false);
});

test('isResendAvailable: false at 59 seconds elapsed', () => {
  assert.equal(isResendAvailable(59), false);
});

test('isResendAvailable: true at exactly 60 seconds elapsed', () => {
  assert.equal(isResendAvailable(60), true);
});

test('isResendAvailable: true beyond 60 seconds', () => {
  assert.equal(isResendAvailable(120), true);
});
