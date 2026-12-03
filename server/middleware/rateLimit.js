import { ApiError } from '../lib/http.js';

const buckets = new Map();

function prune() {
  const now = Date.now();
  for (const [k, b] of buckets) if (now > b.resetAt) buckets.delete(k);
}

export function rateLimit({ windowMs = 60_000, max = 120, keyFn = (req) => req.ip } = {}) {
  return (req, res, next) => {
    if (process.env.NODE_ENV === 'test') return next();
    prune();
    const key = keyFn(req);
    const now = Date.now();
    let b = buckets.get(key);
    if (!b || now > b.resetAt) {
      b = { count: 0, resetAt: now + windowMs };
      buckets.set(key, b);
    }
    b.count += 1;
    if (b.count > max) {
      throw new ApiError(429, 'درخواست‌های بیش از حد؛ لطفاً کمی بعد تلاش کنید');
    }
    next();
  };
}
