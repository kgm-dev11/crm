import axios from 'axios';

const baseURL = import.meta.env.VITE_API_BASE_URL || '/api';

function readCookie(name) {
  if (typeof document === 'undefined') return null;
  const match = document.cookie.match(new RegExp(`(?:^|;\\s*)${name}=([^;]+)`));
  return match ? decodeURIComponent(match[1]) : null;
}

export const api = axios.create({
  baseURL,
  timeout: 15000,
  withCredentials: true, // Sends HttpOnly session cookie securely
  headers: {
    'Content-Type': 'application/json',
  },
});

// Attach CSRF token from cookie on state-changing requests
api.interceptors.request.use((config) => {
  const method = String(config.method || 'get').toUpperCase();
  if (!['GET', 'HEAD', 'OPTIONS'].includes(method)) {
    const csrf = readCookie('pv_csrf');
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
