// In-memory sliding window rate limiter for serverless execution

const requestLog = new Map();

// Periodic cleanup of stale entries (every 5 minutes)
let lastCleanup = Date.now();
function cleanupStaleEntries() {
  const now = Date.now();
  if (now - lastCleanup < 300000) return;
  lastCleanup = now;

  for (const [key, timestamps] of requestLog.entries()) {
    const valid = timestamps.filter(ts => now - ts < 60000);
    if (valid.length === 0) {
      requestLog.delete(key);
    } else {
      requestLog.set(key, valid);
    }
  }
}

/**
 * Checks rate limit for a client identifier and endpoint category.
 * @param {string} clientId Client IP or key
 * @param {'read' | 'calculate' | 'inquiry'} tier
 * @returns {{ allowed: boolean, remaining: number, resetAfterSec: number }}
 */
export function checkRateLimit(clientId, tier = 'read') {
  cleanupStaleEntries();

  const limits = {
    read: 120,       // 120 requests per minute
    calculate: 40,   // 40 calculations per minute
    inquiry: 10      // 10 leads per minute (strict anti-spam)
  };

  const maxRequests = limits[tier] || 60;
  const now = Date.now();
  const windowMs = 60000;
  const bucketKey = `${tier}:${clientId || 'anonymous'}`;

  const timestamps = requestLog.get(bucketKey) || [];
  const recent = timestamps.filter(ts => now - ts < windowMs);

  if (recent.length >= maxRequests) {
    const oldest = recent[0];
    const resetAfterSec = Math.max(1, Math.ceil((oldest + windowMs - now) / 1000));
    return { allowed: false, remaining: 0, resetAfterSec };
  }

  recent.push(now);
  requestLog.set(bucketKey, recent);

  return {
    allowed: true,
    remaining: maxRequests - recent.length,
    resetAfterSec: 60
  };
}

export function enforceRateLimit(req, res, tier = 'read') {
  const clientIp = req.headers['x-forwarded-for']?.split(',')[0]?.trim() || 
                   req.socket?.remoteAddress || 
                   'unknown';

  const result = checkRateLimit(clientIp, tier);
  res.setHeader('X-RateLimit-Limit', tier === 'inquiry' ? 10 : tier === 'calculate' ? 40 : 120);
  res.setHeader('X-RateLimit-Remaining', result.remaining);

  if (!result.allowed) {
    res.setHeader('Retry-After', result.resetAfterSec);
    res.status(429).json({
      success: false,
      error: {
        code: 'RATE_LIMIT_EXCEEDED',
        message: `Rate limit exceeded for tier '${tier}'. Try again in ${result.resetAfterSec} seconds.`,
        retry_after_seconds: result.resetAfterSec
      }
    });
    return false;
  }

  return true;
}
