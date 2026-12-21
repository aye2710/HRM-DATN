import { Request, Response, NextFunction } from 'express';

interface BucketEntry {
  count: number;
  resetAt: number;
}

/**
 * Middleware giới hạn tần suất gọi API (in-memory sliding window) chống spam/brute-force.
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
    const ip =
      (req.headers['x-forwarded-for'] as string)?.split(',')[0]?.trim() ||
      req.socket.remoteAddress ||
      'unknown';
    const key = `${keyPrefix}:${ip}`;
    const now = Date.now();
    const existing = store.get(key);

    if (!existing || existing.resetAt <= now) {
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
