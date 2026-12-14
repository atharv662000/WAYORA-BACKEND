import type { RequestHandler } from 'express';

type RateLimitOptions = {
  windowMs: number;
  max: number;
  message: string;
  now?: () => number;
};

type RateLimitEntry = {
  count: number;
  resetAt: number;
};

export function createRateLimit(options: RateLimitOptions): RequestHandler {
  const now = options.now ?? Date.now;
  const entries = new Map<string, RateLimitEntry>();

  return (req, res, next) => {
    const currentTime = now();
    for (const [entryKey, entry] of entries) {
      if (entry.resetAt <= currentTime) {
        entries.delete(entryKey);
      }
    }
    const key =
      req.ip ||
      req.socket.remoteAddress ||
      'unknown';
    let entry = entries.get(key);

    if (!entry || entry.resetAt <= currentTime) {
      entry = {
        count: 0,
        resetAt: currentTime + options.windowMs,
      };
      entries.set(key, entry);
    }

    entry.count += 1;

    const remaining = Math.max(options.max - entry.count, 0);
    const resetSeconds = Math.max(
      Math.ceil((entry.resetAt - currentTime) / 1000),
      0,
    );

    res.setHeader('X-RateLimit-Limit', String(options.max));
    res.setHeader('X-RateLimit-Remaining', String(remaining));
    res.setHeader(
      'X-RateLimit-Reset',
      String(Math.ceil(entry.resetAt / 1000)),
    );

    if (entry.count > options.max) {
      res.setHeader('Retry-After', String(resetSeconds));
      res.status(429).json({
        status: 'error',
        message: options.message,
      });
      return;
    }

    next();
  };
}
