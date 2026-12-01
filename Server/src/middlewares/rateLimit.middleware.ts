import { Request, Response, NextFunction } from 'express';

interface RateLimitBucket {
  count: number;
  resetAt: number;
}

/**
 * In-memory sliding-window rate limiter per client IP.
 * Protects auth/OTP endpoints from brute force and agent routes from abuse.
 */
export function createRateLimiter(options: {
  windowMs: number;
  max: number;
  message?: string;
}) {
  const buckets = new Map<string, RateLimitBucket>();

  return (req: Request, res: Response, next: NextFunction) => {
    const now = Date.now();
    const forwarded = req.headers['x-forwarded-for'];
    const ip =
      (Array.isArray(forwarded) ? forwarded[0] : forwarded?.split(',')[0])?.trim() ||
      req.ip ||
      req.socket.remoteAddress ||
      'unknown';

    const existing = buckets.get(ip);
    if (!existing || existing.resetAt <= now) {
      buckets.set(ip, { count: 1, resetAt: now + options.windowMs });
      // Periodic cleanup to prevent unbounded growth in long-lived processes
      if (buckets.size > 5000) {
        for (const [key, entry] of buckets.entries()) {
          if (entry.resetAt <= now) buckets.delete(key);
        }
      }
      return next();
    }

    existing.count += 1;
    if (existing.count > options.max) {
      const retryAfterSec = Math.ceil((existing.resetAt - now) / 1000);
      res.setHeader('Retry-After', String(retryAfterSec));
      return res.status(429).json({
        error: options.message || 'Too many requests. Please try again later.',
      });
    }

    return next();
  };
}
