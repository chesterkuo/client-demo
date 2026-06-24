export const MAX_EMBED_AUTO_RETRIES = 2;

export type EmbedRetryDecision = { shouldRetry: boolean; nextAttempt: number };

export function getEmbedRetryDecision(
  currentAttempt: number,
  maxRetries = MAX_EMBED_AUTO_RETRIES
): EmbedRetryDecision {
  if (currentAttempt >= maxRetries) {
    return {
      shouldRetry: false,
      nextAttempt: currentAttempt,
    };
  }

  return {
    shouldRetry: true,
    nextAttempt: currentAttempt + 1,
  };
}
