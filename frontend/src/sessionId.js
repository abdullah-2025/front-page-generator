/**
 * Anonymous session ID — persisted in localStorage.
 * Used to correlate tracking events from the same browser session.
 * Never uses email, registration number, or any PII.
 */

const STORAGE_KEY = 'front_page_session_id';

export function getSessionId() {
  try {
    let id = localStorage.getItem(STORAGE_KEY);
    if (!id) {
      id = typeof crypto !== 'undefined' && crypto.randomUUID
        ? crypto.randomUUID()
        : `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
      localStorage.setItem(STORAGE_KEY, id);
    }
    return id;
  } catch {
    // localStorage may be unavailable (private browsing, SSR, etc.)
    return `ephemeral-${Date.now()}`;
  }
}
