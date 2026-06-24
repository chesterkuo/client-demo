/**
 * Tokens contract tests — guard against silent drift of the Figma
 * variable values. If a designer updates Figma, these will fail and
 * the engineer has to consciously sync.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { v2Colors, v2Layout, withTenantPrimary } from '../tokens';

test('v2Colors.primary matches Figma Common/Primary/Primary', () => {
  assert.equal(v2Colors.primary, '#4f84bd');
});

test('v2Colors waveform pair matches Figma success + idle gray', () => {
  assert.equal(v2Colors.waveformActive, '#0ad6bb');
  assert.equal(v2Colors.waveformIdle, '#cbcbcb');
});

test('v2Colors.destructive matches Figma Common/Message/Error/200', () => {
  assert.equal(v2Colors.destructive, '#ec5454');
});

test('v2Layout.shellWidth matches Figma mobile frame width (390 px)', () => {
  assert.equal(v2Layout.shellWidth, 390);
});

test('v2Layout.voiceBarHeight matches Figma voice mode ui height (102 px)', () => {
  assert.equal(v2Layout.voiceBarHeight, 102);
});

test('withTenantPrimary: returns base tokens when no override', () => {
  const p = withTenantPrimary();
  assert.equal(p.primary, '#4f84bd');
  assert.equal(p.bgBubbleAi, v2Colors.bgBubbleAi);
});

test('withTenantPrimary: only the primary key is overridden', () => {
  const p = withTenantPrimary('#ff0000');
  assert.equal(p.primary, '#ff0000');
  // Voice + chrome surfaces must stay locked
  assert.equal(p.waveformActive, v2Colors.waveformActive);
  assert.equal(p.destructive, v2Colors.destructive);
  assert.equal(p.bgBubbleAi, v2Colors.bgBubbleAi);
});

test('withTenantPrimary: empty string falls back to design token', () => {
  const p = withTenantPrimary('');
  assert.equal(p.primary, '#4f84bd');
});
