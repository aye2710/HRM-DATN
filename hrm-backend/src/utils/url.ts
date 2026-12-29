/**
 * Chuẩn hóa origin công khai của Frontend từ biến môi trường (FRONTEND_URL / PORTAL_URL / ALLOWED_ORIGINS).
 * Xử lý được cả trường hợp Render Blueprint `property: host` trả về tên service nội bộ (VD: `hrm-frontend-j7q4`
 * thiếu `.onrender.com` và `https://`) cũng như URL có kèm path (VD: `.../employee/login`).
 */
export function normalizePublicOrigin(raw?: string | null): string {
  const trimmed = String(raw || '').trim();
  if (!trimmed) return '';

  const withProtocol = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const parsed = new URL(withProtocol);
    if (!parsed.hostname.includes('.') && parsed.hostname !== 'localhost') {
      return `https://${parsed.hostname}.onrender.com`;
    }
    return parsed.origin;
  } catch {
    return withProtocol.replace(/\/+$/, '');
  }
}

export function getFrontendBaseUrl(): string {
  return (
    normalizePublicOrigin(process.env.FRONTEND_URL) ||
    normalizePublicOrigin(process.env.PORTAL_URL) ||
    'http://localhost:5173'
  );
}

export function getEmployeePortalLoginUrl(): string {
  return `${getFrontendBaseUrl()}/employee/login`;
}
