import test from 'node:test';
import assert from 'node:assert/strict';

import { parseHandoffFragment } from './handoff-fragment.ts';

test('parseHandoffFragment returns the trimmed token for a valid base64url fragment', () => {
  assert.equal(parseHandoffFragment('#token=AbCdEf-_123'), 'AbCdEf-_123');
});

test('parseHandoffFragment returns null for an empty hash', () => {
  assert.equal(parseHandoffFragment(''), null);
});

test('parseHandoffFragment rejects tokens containing non-base64url characters', () => {
  assert.equal(parseHandoffFragment('#token=has space here'), null);
});

test('parseHandoffFragment returns null when the #token= prefix is missing', () => {
  assert.equal(parseHandoffFragment('#somethingElse=foo'), null);
});
