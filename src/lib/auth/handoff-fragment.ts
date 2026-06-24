/**
 * PR10 — cross-subdomain workspace handoff (client-side fragment parsing).
 *
 * Pure helpers for parsing the one-time handoff token out of the URL fragment
 * and stripping it from the address bar. Kept separate from the React page so
 * they can be unit-tested in isolation under `node:test` (the client has no
 * jest/vitest runner — see `embed-retry.test.ts` for the precedent).
 *
 * The fragment shape is `#token=<base64url>`. Base64url uses the alphabet
 * `[A-Za-z0-9_-]` ONLY — any other character (`=`, `?`, `&`, whitespace,
 * Unicode, quotes, etc.) means the fragment was tampered with or doesn't
 * actually carry our token, so we reject up-front before sending it to the
 * exchange endpoint.
 */

const TOKEN_PREFIX = '#token=';

/** Allow only base64url alphabet — no padding, no query separators, no whitespace. */
const TOKEN_ALPHABET = /^[A-Za-z0-9_-]+$/;

/** Reasonable size envelope for a server-issued opaque token. */
const MIN_TOKEN_LENGTH = 8;
const MAX_TOKEN_LENGTH = 256;

/**
 * Parse the handoff token out of `window.location.hash` (or any string in
 * that shape). Returns the token iff:
 *   - the input starts with `#token=`,
 *   - the remainder uses only base64url chars `[A-Za-z0-9_-]`,
 *   - length is between {@link MIN_TOKEN_LENGTH} and {@link MAX_TOKEN_LENGTH}.
 *
 * Returns `null` for empty input, a missing prefix, tampered chars, or
 * out-of-range length.
 */
export function parseHandoffFragment(hash: string): string | null {
  if (!hash || typeof hash !== 'string') return null;
  if (!hash.startsWith(TOKEN_PREFIX)) return null;

  const token = hash.slice(TOKEN_PREFIX.length);
  if (token.length < MIN_TOKEN_LENGTH || token.length > MAX_TOKEN_LENGTH) {
    return null;
  }
  if (!TOKEN_ALPHABET.test(token)) return null;

  return token;
}

/**
 * Drop the URL fragment from the address bar without navigating. Uses
 * `history.replaceState` (NOT `location.hash = ''`, which can trigger a
 * hashchange + scroll reset in some browsers).
 *
 * No-op when `window` or `window.history` is unavailable (e.g. test envs).
 */
export function stripFragment(): void {
  if (typeof window === 'undefined' || !window.history) return;
  try {
    window.history.replaceState(
      null,
      '',
      window.location.pathname + window.location.search,
    );
  } catch {
    // No-op — non-browser env or sandboxed iframe; the fragment will simply
    // remain visible until the next navigation.
  }
}
