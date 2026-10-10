import { getSessionId } from './sessionId';
import { getApiUrl } from './env';

function getDeviceType() {
  const ua = navigator.userAgent || '';
  if (/Mobi|Android/i.test(ua)) return 'mobile';
  if (/Tablet|iPad/i.test(ua)) return 'tablet';
  return 'desktop';
}

/**
 * Submit user feedback to the backend API.
 * Accessible publicly without authentication.
 */
export async function submitUserFeedback({
  rating,
  message,
  feature = 'general',
  userName = '',
  userEmail = '',
  pageRoute = window.location.pathname || '/',
}) {
  const apiUrl = getApiUrl();
  const payload = {
    rating: Number(rating),
    message: String(message || '').trim(),
    feature: feature || 'general',
    user_name: userName ? String(userName).trim() : null,
    user_email: userEmail ? String(userEmail).trim() : null,
    page_route: pageRoute || '/',
    session_id: getSessionId(),
    device_type: getDeviceType(),
  };

  const response = await fetch(`${apiUrl}/api/feedback`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    const errorMsg = data.error || `Server responded with status ${response.status}`;
    throw new Error(errorMsg);
  }

  return data;
}
