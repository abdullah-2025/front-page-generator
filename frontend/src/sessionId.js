/**
 * Anonymous session ID with 30-minute sliding inactivity window.
 * Used to correlate tracking events from the same browsing session.
 * Multiple page navigations (Home -> Assignment -> GPA) within 30 minutes share 1 session.
 * Returning after 30 minutes of inactivity starts a new session (new visit).
 * Never uses email, registration number, or any PII.
 */

const SESSION_KEY = 'front_page_session_id';
const TIMESTAMP_KEY = 'front_page_session_ts';
const SESSION_TIMEOUT_MS = 30 * 60 * 1000; // 30 minutes

export function hasExistingVisitorMarker() {
  try {
    return Boolean(
      sessionStorage.getItem(SESSION_KEY) || localStorage.getItem(SESSION_KEY)
    );
  } catch {
    return false;
  }
}

function generateUUID() {
  return typeof crypto !== 'undefined' && crypto.randomUUID
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export function getSessionId() {
  try {
    const now = Date.now();
    const storedId = sessionStorage.getItem(SESSION_KEY) || localStorage.getItem(SESSION_KEY);
    const lastActiveStr = sessionStorage.getItem(TIMESTAMP_KEY) || localStorage.getItem(TIMESTAMP_KEY);
    const lastActive = lastActiveStr ? parseInt(lastActiveStr, 10) : 0;

    // Active session still valid (within 30 minutes of last activity)
    if (storedId && lastActive && (now - lastActive < SESSION_TIMEOUT_MS)) {
      try {
        sessionStorage.setItem(TIMESTAMP_KEY, String(now));
        localStorage.setItem(TIMESTAMP_KEY, String(now));
      } catch {}
      return storedId;
    }

    // New session starts
    const newId = generateUUID();
    try {
      sessionStorage.setItem(SESSION_KEY, newId);
      sessionStorage.setItem(TIMESTAMP_KEY, String(now));
      localStorage.setItem(SESSION_KEY, newId);
      localStorage.setItem(TIMESTAMP_KEY, String(now));
    } catch {}
    return newId;
  } catch {
    // Fallback if storage access is restricted
    return `ephemeral-${Date.now()}`;
  }
}

