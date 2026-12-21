/**
 * Quản lý khóa bí mật JWT thống nhất toàn hệ thống.
 * Ở môi trường production (NODE_ENV === 'production'), bắt buộc phải có biến môi trường JWT_SECRET.
 */
export function getJwtSecret(): string {
  const secret = process.env.JWT_SECRET;
  if (secret && secret.trim().length > 0) {
    return secret.trim();
  }
  if (process.env.NODE_ENV === 'production') {
    throw new Error('FATAL: Thiếu biến môi trường JWT_SECRET trong môi trường production!');
  }
  return 'dev_only_local_jwt_secret_hrm_2026';
}
