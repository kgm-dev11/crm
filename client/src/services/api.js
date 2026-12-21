import axios from 'axios';

const baseURL = import.meta.env.VITE_API_BASE_URL || '/api';

function readCookie(name) {
  if (typeof document === 'undefined') return null;
  const match = document.cookie.match(new RegExp(`(?:^|;\\s*)${name}=([^;]+)`));
  return match ? decodeURIComponent(match[1]) : null;
}

// Held in memory only (never localStorage) so cross-origin deployments
// (e.g. Vercel -> Render) can echo X-CSRF-Token when cookies live on the API domain.
let inMemoryCsrfToken = null;

export function setCsrfToken(token) {
  inMemoryCsrfToken = token || null;
}

export const api = axios.create({
  baseURL,
  timeout: 15000,
  withCredentials: true, // Sends HttpOnly session cookie securely
  headers: {
    'Content-Type': 'application/json',
  },
});

// Attach CSRF token on state-changing requests (Axios 1.x safe)
api.interceptors.request.use((config) => {
  const method = String(config.method || 'get').toUpperCase();
  if (!['GET', 'HEAD', 'OPTIONS'].includes(method)) {
    const csrf = inMemoryCsrfToken || readCookie('pv_csrf');
    if (csrf) {
      if (typeof config.headers?.set === 'function') {
        config.headers.set('X-CSRF-Token', csrf);
      } else {
        config.headers = { ...config.headers, 'X-CSRF-Token': csrf };
      }
    }
  }
  return config;
});

api.interceptors.response.use(
  (response) => {
    // Capture fresh CSRF token automatically from auth JSON responses
    const freshCsrf = response.data?.data?.csrfToken;
    if (freshCsrf) {
      inMemoryCsrfToken = freshCsrf;
    }
    return response;
  },
  async (error) => {
    const status = error.response?.status;
    const reqUrl = String(error.config?.url || '');
    const rawMessage = error.response?.data?.error?.message || '';

    // One-time self-heal if a mutation ran before CSRF token was populated in memory
    if (
      status === 403 &&
      rawMessage.toLowerCase().includes('csrf') &&
      error.config &&
      !error.config._csrfRetried &&
      !reqUrl.includes('/auth/login')
    ) {
      error.config._csrfRetried = true;
      try {
        const meRes = await api.get('/auth/me');
        const token = meRes.data?.data?.csrfToken;
        if (token) {
          inMemoryCsrfToken = token;
          if (typeof error.config.headers?.set === 'function') {
            error.config.headers.set('X-CSRF-Token', token);
          } else {
            error.config.headers = { ...error.config.headers, 'X-CSRF-Token': token };
          }
          return api.request(error.config);
        }
      } catch {
        // Fall through to standard error rejection
      }
    }

    // Trigger session-expired redirect on 401 for protected routes (not login / initial /me)
    if (status === 401 && !reqUrl.includes('/auth/login') && !reqUrl.includes('/auth/me')) {
      window.dispatchEvent(new CustomEvent('pv-auth-expired'));
    }

    const message =
      rawMessage ||
      error.response?.data?.database?.message ||
      error.message ||
      'Network error while contacting API server';
    return Promise.reject({
      ...error,
      status,
      friendlyMessage: message,
    });
  }
);
