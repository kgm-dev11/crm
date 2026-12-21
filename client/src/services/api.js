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

// Attach CSRF token on state-changing requests
api.interceptors.request.use((config) => {
  const method = String(config.method || 'get').toUpperCase();
  if (!['GET', 'HEAD', 'OPTIONS'].includes(method)) {
    const csrf = inMemoryCsrfToken || readCookie('pv_csrf');
    if (csrf) {
      config.headers['X-CSRF-Token'] = csrf;
    }
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error.response?.status;
    const reqUrl = String(error.config?.url || '');
    // Trigger session-expired redirect on 401 for protected routes (not login / initial /me)
    if (status === 401 && !reqUrl.includes('/auth/login') && !reqUrl.includes('/auth/me')) {
      window.dispatchEvent(new CustomEvent('pv-auth-expired'));
    }

    const message =
      error.response?.data?.error?.message ||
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
