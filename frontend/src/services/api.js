import axios from 'axios';

const LIVE_BACKEND_URL = 'https://swiftdesk-server.onrender.com';
const LOCAL_BACKEND_URL = 'http://localhost:5000';

const isLocalhost =
  typeof window !== 'undefined' &&
  (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1');

const DEFAULT_BASE = isLocalhost ? LOCAL_BACKEND_URL : LIVE_BACKEND_URL;

function resolveServiceUrl(envValue, fallback) {
  const cleaned = String(envValue || '').trim().replace(/\/+$/, '');
  if (!cleaned) return fallback;
  // Never let a build-time localhost env var break the live deployed site
  if (!isLocalhost && /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?/i.test(cleaned)) {
    return fallback;
  }
  return cleaned;
}

export const ASSET_URL = resolveServiceUrl(process.env.REACT_APP_ASSET_URL, DEFAULT_BASE);
export const SOCKET_URL = resolveServiceUrl(process.env.REACT_APP_SOCKET_URL, DEFAULT_BASE);
export const API_URL = resolveServiceUrl(process.env.REACT_APP_API_URL, `${DEFAULT_BASE}/api`);

const api = axios.create({
  baseURL: API_URL,
  timeout: 45000,
  headers: {
    'Content-Type': 'application/json',
  },
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('swiftdesk_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error.response?.status;
    const code = error.response?.data?.code || '';
    const thirdPartyErrorCodes = ['RAZORPAY_AUTH_FAILED', 'RAZORPAY_ORDER_FAILED', 'CLOUDINARY_UPLOAD_ERROR', 'CLOUDINARY_NOT_CONFIGURED'];
    const isAuthSessionError =
      status === 401 &&
      !thirdPartyErrorCodes.includes(code) &&
      !(error.config?.url || '').includes('/subscriptions/checkout') &&
      !(error.config?.url || '').includes('/uploads/');

    if (isAuthSessionError && !window.location.pathname.startsWith('/super-admin')) {
      const publicPaths = ['/', '/login', '/register', '/forgot-password', '/reset-password'];
      const isQr = window.location.pathname.startsWith('/m/') || window.location.pathname.startsWith('/track/');
      if (!publicPaths.includes(window.location.pathname) && !isQr) {
        localStorage.removeItem('swiftdesk_token');
        localStorage.removeItem('swiftdesk_session_cache');
      }
    }
    return Promise.reject(error);
  }
);

export function resolveAssetUrl(path) {
  if (!path) return '';
  if (path.startsWith('http://') || path.startsWith('https://') || path.startsWith('data:')) {
    return path;
  }
  return `${ASSET_URL}${path.startsWith('/') ? '' : '/'}${path}`;
}

export default api;
