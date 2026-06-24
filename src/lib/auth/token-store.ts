/**
 * Centralised auth-token storage with same-tab change notifications.
 *
 * `localStorage.setItem` does not fire the `storage` event on the tab that
 * mutated it, so subscribers inside the same SPA (e.g. AppContext) miss
 * login/logout transitions and keep their stale empty state until the next
 * full page reload. Routing all writes through this module guarantees both
 * the storage write and a synchronous `auth-changed` CustomEvent dispatch,
 * so any in-app listener can refresh derived data (license, permissions,
 * tenant memberships) without waiting for a hard refresh.
 */

export const AUTH_CHANGED_EVENT = 'auth-changed';

export function setAuthSession(token: string, user: unknown): void {
  if (typeof window === 'undefined') return;
  localStorage.setItem('token', token);
  localStorage.setItem('user', JSON.stringify(user));
  window.dispatchEvent(new Event(AUTH_CHANGED_EVENT));
}

export function clearAuthSession(): void {
  if (typeof window === 'undefined') return;
  localStorage.removeItem('token');
  localStorage.removeItem('user');
  window.dispatchEvent(new Event(AUTH_CHANGED_EVENT));
}

export function getStoredToken(): string | null {
  if (typeof window === 'undefined') return null;
  return localStorage.getItem('token');
}
