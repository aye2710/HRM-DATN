import axios from 'axios';

const envApiUrl = import.meta.env.VITE_API_URL ? String(import.meta.env.VITE_API_URL).trim() : '';
const isProdBrowser =
  import.meta.env.PROD ||
  (typeof window !== 'undefined' &&
    window.location.hostname !== 'localhost' &&
    window.location.hostname !== '127.0.0.1');

export const API_BASE_URL = (envApiUrl || (isProdBrowser ? '' : 'http://localhost:5000')).replace(/\/$/, '');

export function apiUrl(path) {
  const normalized = path.startsWith('/') ? path : `/${path}`;
  return `${API_BASE_URL}${normalized}`;
}

/**
 * Tạo URL an toàn cho tệp đính kèm /uploads/... có đính kèm JWT hiện tại
 * để mở xem trực tiếp ở thẻ <img> hoặc tab PDF mới mà vẫn qua xác thực bảo mật.
 */
export function authFileUrl(rawUrl) {
  if (!rawUrl) return '';
  const urlStr = String(rawUrl).trim();
  if (!urlStr.startsWith('/uploads/')) return urlStr;
  const token = localStorage.getItem('token') || localStorage.getItem('candidateToken') || '';
  const full = apiUrl(urlStr);
  if (!token) return full;
  const sep = full.includes('?') ? '&' : '?';
  return `${full}${sep}token=${encodeURIComponent(token)}`;
}

function attachInterceptors(instance) {
  instance.interceptors.request.use((config) => {
    const token = localStorage.getItem('token');
    if (token && !config.headers.Authorization) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  });

  instance.interceptors.response.use(
    (response) => response,
    (error) => {
      if (error.response && error.response.status === 401) {
        const isLoginRequest = error.config?.url?.includes('/api/auth/login');
        const isEmployeePath = window.location.pathname.startsWith('/employee');
        const isInternalPath =
          window.location.pathname.startsWith('/internal') || isEmployeePath;
        if (!isLoginRequest && isInternalPath && localStorage.getItem('token')) {
          ['token', 'role', 'fullName', 'employeeCode', 'employeeId', 'username', 'mustChangePassword'].forEach(k =>
            localStorage.removeItem(k)
          );
          window.location.href = isEmployeePath ? '/employee/login' : '/admin';
        }
      }
      return Promise.reject(error);
    }
  );
}

export const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 30000
});

attachInterceptors(api);

let initialized = false;
export function setupAxiosDefaults() {
  if (initialized) return;
  initialized = true;
  axios.defaults.baseURL = API_BASE_URL;
  axios.defaults.timeout = 30000;
  attachInterceptors(axios);
}

export default api;
