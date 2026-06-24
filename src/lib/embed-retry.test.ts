import test from 'node:test';
import assert from 'node:assert/strict';

import { MAX_EMBED_AUTO_RETRIES, getEmbedRetryDecision } from './embed-retry.ts';

test('getEmbedRetryDecision allows the next auto-retry before the limit', () => {
  assert.deepEqual(getEmbedRetryDecision(0), {
    shouldRetry: true,
    nextAttempt: 1,
  });

  assert.deepEqual(getEmbedRetryDecision(MAX_EMBED_AUTO_RETRIES - 1), {
    shouldRetry: true,
    nextAttempt: MAX_EMBED_AUTO_RETRIES,
  });
});

test('getEmbedRetryDecision stops auto-retrying at the configured limit', () => {
  assert.deepEqual(getEmbedRetryDecision(MAX_EMBED_AUTO_RETRIES), {
    shouldRetry: false,
    nextAttempt: MAX_EMBED_AUTO_RETRIES,
  });

  assert.deepEqual(getEmbedRetryDecision(MAX_EMBED_AUTO_RETRIES + 1), {
    shouldRetry: false,
    nextAttempt: MAX_EMBED_AUTO_RETRIES + 1,
  });
});
