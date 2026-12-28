import { Request, Response, NextFunction } from 'express';

interface BucketEntry {
  count: number;
  resetAt: number;
}

const MAX_STORE_ENTRIES = 10000;

/**
 * Middleware giới hạn tần suất gọi API (in-memory fixed window có giới hạn RAM) chống spam/brute-force.
 * Sử dụng req.ip (đã chuẩn hóa qua Express trust proxy), không tin cậy raw X-Forwarded-For từ client.
 */
export function createRateLimiter(opts: {
  windowMs: number;
  max: number;
  message?: string;
  keyPrefix?: string;
}) {
  const store = new Map<string, BucketEntry>();
  const { windowMs, max, message, keyPrefix = 'rl' } = opts;

  // Dọn bộ nhớ định kỳ mỗi 5 phút tránh rò rỉ RAM
  const cleanupTimer = setInterval(() => {
    const now = Date.now();
    for (const [k, entry] of store.entries()) {
      if (entry.resetAt <= now) store.delete(k);
    }
  }, 5 * 60 * 1000);
  if (cleanupTimer.unref) cleanupTimer.unref();

  return (req: Request, res: Response, next: NextFunction): any => {
    const ip = req.ip || req.socket.remoteAddress || 'unknown';
    const key = `${keyPrefix}:${ip}`;
    const now = Date.now();
    const existing = store.get(key);

    if (!existing || existing.resetAt <= now) {
      if (store.size >= MAX_STORE_ENTRIES) {
        // Loại bỏ mục hết hạn hoặc cũ nhất để chống OOM DoS
        for (const [k, entry] of store.entries()) {
          if (entry.resetAt <= now) store.delete(k);
        }
        if (store.size >= MAX_STORE_ENTRIES) {
          const oldestKey = store.keys().next().value;
          if (oldestKey) store.delete(oldestKey);
        }
      }
      store.set(key, { count: 1, resetAt: now + windowMs });
      return next();
    }

    existing.count += 1;
    if (existing.count > max) {
      const retrySec = Math.max(1, Math.ceil((existing.resetAt - now) / 1000));
      res.setHeader('Retry-After', String(retrySec));
      return res.status(429).json({
        error: message || `Quá nhiều yêu cầu trong thời gian ngắn. Vui lòng thử lại sau ${retrySec} giây.`
      });
    }

    return next();
  };
}
