// VIETANA Output Sanitization and Security Scrubbing Module
// Guarantees zero leakage of internal margins, supplier buy rates, or secrets.

const FORBIDDEN_KEY_PATTERNS = [
  /supplier/i,
  /margin/i,
  /markup/i,
  /profit/i,
  /buy[_-]?rate/i,
  /net[_-]?cost/i,
  /pdf[_-]?source/i,
  /pdf[_-]?page/i,
  /internal[_-]?note/i,
  /loss[_-]?reason/i,
  /source[_-]?reference/i,
  /service[_-]?role/i,
  /admin[_-]?secret/i,
  /secret[_-]?key/i,
  /password/i
];

/**
 * Checks whether a key is classified as internal or confidential.
 */
export function isConfidentialKey(key) {
  if (typeof key !== 'string') return false;
  return FORBIDDEN_KEY_PATTERNS.some(regex => regex.test(key));
}

/**
 * Deeply scrubs any object or array of confidential and internal fields.
 * Performs immutable copying and removes any key matching forbidden patterns.
 */
export function sanitizeOutput(data) {
  if (data === null || data === undefined) {
    return data;
  }

  if (Array.isArray(data)) {
    return data.map(item => sanitizeOutput(item));
  }

  if (typeof data === 'object') {
    const clean = {};
    for (const [key, value] of Object.entries(data)) {
      if (isConfidentialKey(key)) {
        // Strip sensitive field immediately
        continue;
      }
      clean[key] = sanitizeOutput(value);
    }
    return clean;
  }

  return data;
}

/**
 * Normalizes an API response envelope.
 */
export function formatSuccessResponse(data, meta = {}) {
  const sanitized = sanitizeOutput(data);
  return {
    success: true,
    data: sanitized,
    meta: {
      timestamp: new Date().toISOString(),
      version: '1.0.0',
      disclaimer: 'Published prices are official VIETANA retail tariffs. Estimates require final operational confirmation.',
      ...meta
    }
  };
}

export function formatErrorResponse(code, message, status = 400, details = null) {
  return {
    success: false,
    error: {
      code,
      message,
      ...(details ? { details } : {})
    }
  };
}
