/**
 * Fire-and-forget tracking helpers.
 *
 * Every function in this module sends a POST request to the backend tracking
 * endpoints. Failures are silently caught — tracking must NEVER block the
 * user-facing feature or show errors to normal users.
 */

import { getSessionId } from './sessionId';
import { getApiUrl } from './env';

function getDeviceType() {
  const ua = navigator.userAgent || '';
  if (/Mobi|Android/i.test(ua)) return 'mobile';
  if (/Tablet|iPad/i.test(ua)) return 'tablet';
  return 'desktop';
}

function fireAndForget(endpoint, payload) {
  try {
    const url = `${getApiUrl()}${endpoint}`;
    fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }).catch(() => {
      // silently ignore network errors
    });
  } catch {
    // silently ignore
  }
}

let lastTrackedRoute = null;
let lastTrackedTime = 0;

function isProductionTrackingEnabled() {
  const hostname = window.location.hostname.toLowerCase();
  return process.env.NODE_ENV === 'production' && !(
    hostname === 'localhost' || hostname.endsWith('.localhost') ||
    hostname === '0.0.0.0' || /^127\./.test(hostname) ||
    hostname === '[::1]' || hostname === '::1'
  );
}

/** Track a page visit (deduplicated against rapid re-renders / StrictMode). */
export function trackVisit(route) {
  if (!isProductionTrackingEnabled()) return;

  const normalizedRoute = route || '/';
  const now = Date.now();

  // Prevent duplicate tracking within 1.5 seconds for the same route
  if (lastTrackedRoute === normalizedRoute && (now - lastTrackedTime < 1500)) {
    return;
  }
  lastTrackedRoute = normalizedRoute;
  lastTrackedTime = now;

  fireAndForget('/api/track/visit', {
    session_id: getSessionId(),
    route: normalizedRoute,
    referrer: document.referrer || null,
    device_type: getDeviceType(),
  });
}

/** Track a frontend or backend error. */
export function trackError(errorMessage, stackTrace, inputParams) {
  fireAndForget('/api/track/error', {
    source: 'frontend',
    error_message: String(errorMessage).slice(0, 2000),
    stack_trace: stackTrace ? String(stackTrace).slice(0, 5000) : null,
    input_params: inputParams || null,
  });
}

/** Track a GPA calculation. */
export function trackGpa(mode, coursesCount, calculatedGpa) {
  if (!isProductionTrackingEnabled()) return;

  fireAndForget('/api/track/gpa', {
    mode: mode || 'percentage',
    courses_count: coursesCount || 0,
    calculated_gpa: calculatedGpa || 0,
  });
}
