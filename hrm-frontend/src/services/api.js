import axios from 'axios';
import toast from 'react-hot-toast';
import { clearInternalAuthStorage } from '../utils/securityUtils';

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

/**
 * Xin signed URL ngắn hạn (5 phút) từ GET /api/files/sign rồi mở tệp ở tab mới,
 * tuyệt đối KHÔNG fallback lộ JWT chính trên thanh địa chỉ / lịch sử trình duyệt.
 */
export async function openSignedFile(rawUrl, preferredToken = null) {
  if (!rawUrl) return;
  const urlStr = String(rawUrl).trim();
  if (!urlStr.startsWith('/uploads/')) {
    if (/^https?:\/\//i.test(urlStr)) {
      window.open(urlStr, '_blank', 'noopener,noreferrer');
    } else {
      toast.error('Đường dẫn tệp không hợp lệ.');
    }
    return;
  }
  const token = preferredToken || localStorage.getItem('token') || localStorage.getItem('candidateToken') || '';
  try {
    const res = await axios.get(apiUrl('/api/files/sign'), {
      params: { path: urlStr },
      headers: token ? { Authorization: `Bearer ${token}` } : {}
    });
    if (res.data?.signedUrl) {
      window.open(apiUrl(res.data.signedUrl), '_blank', 'noopener,noreferrer');
      return;
    }
    toast.error('Không thể cấp đường dẫn bảo mật cho tệp này.');
  } catch (err) {
    toast.error(err?.response?.data?.error || 'Bạn không có quyền xem tệp này hoặc phiên đã hết hạn.');
  }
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
          delete axios.defaults.headers.common['Authorization'];
          clearInternalAuthStorage();
          window.location.href = isEmployeePath ? '/employee/login' : '/admin';
        }
      }
      if (error.response && error.response.status === 403 && error.response.data?.code === 'MUST_CHANGE_PASSWORD') {
        localStorage.setItem('mustChangePassword', 'true');
        window.dispatchEvent(new Event('hrm:must-change-password'));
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
