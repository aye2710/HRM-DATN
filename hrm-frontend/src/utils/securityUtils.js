/**
 * Tiện ích bảo mật dùng chung cho Frontend:
 * - Chống XSS khi nội suy chuỗi vào HTML (Swal.fire, print preview...)
 * - Chống Excel/CSV Formula Injection (=, +, -, @, \t, \r)
 * - Dọn phiên đăng nhập nội bộ an toàn (không xóa phiên Ứng viên candidateToken)
 */

export const escHtml = (value) => {
  if (value === null || value === undefined) return '';
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
};

export const sanitizeExcelCell = (value) => {
  if (value === null || value === undefined) return '';
  if (typeof value === 'number' || typeof value === 'boolean') return value;
  const str = String(value);
  if (/^[=+\-@\t\r]/.test(str)) {
    return `'${str}`;
  }
  return str;
};

export const escapeCsvCell = (value) => {
  const safe = sanitizeExcelCell(value);
  return `"${String(safe).replace(/"/g, '""')}"`;
};

export const INTERNAL_AUTH_STORAGE_KEYS = [
  'token',
  'role',
  'fullName',
  'employeeCode',
  'employeeId',
  'username',
  'mustChangePassword'
];

export const clearInternalAuthStorage = () => {
  INTERNAL_AUTH_STORAGE_KEYS.forEach((key) => {
    localStorage.removeItem(key);
  });
};
