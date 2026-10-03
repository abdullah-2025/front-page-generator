export function getApiUrl() {
  let url = process.env.REACT_APP_API_URL || 'http://localhost:5000';
  if (url.endsWith('/')) url = url.slice(0, -1);
  return url;
}

export function getAdminEmail() {
  return process.env.REACT_APP_ADMIN_EMAIL || '';
}
