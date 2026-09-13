/**
 * Pure helpers for reading the `{ ok, status, error, cause }` results that
 * `tasks-api.mjs` returns, and for shaping them into a wire-safe error body.
 *
 * Deliberately free of any Next.js or Supabase import so it can be unit
 * tested in a bare Node process. Anything that needs `NextResponse` lives
 * in `./http.ts` instead.
 *
 * @typedef {{ code: string, message: string, details?: Record<string, unknown> }} ApiError
 */

/** @returns {boolean} */
export function isProduction() {
  return process.env.NODE_ENV === 'production'
}

/**
 * Strip internal detail out of an error before it crosses the network.
 * Outside production the error passes through unchanged so local debugging
 * keeps the specific message.
 *
 * @param {ApiError} error
 * @returns {ApiError}
 */
export function sanitizeError(error) {
  if (!isProduction()) {
    return error
  }

  return {
    code: error.code,
    message: error.code === 'unauthorized' ? 'Authentication is required.' : 'Something went wrong. Please try again.',
  }
}

/**
 * Read the HTTP status off a failed data-layer result.
 *
 * @param {unknown} result
 * @param {number} fallback
 * @returns {number}
 */
export function extractStatus(result, fallback) {
  if (typeof result !== 'object' || result === null || !('status' in result)) {
    return fallback
  }

  const status = result.status
  return typeof status === 'number' ? status : fallback
}

/**
 * Read the `{ code, message, details? }` error off a data-layer result,
 * falling back to a generic internal error when the shape is unexpected.
 *
 * @param {unknown} result
 * @param {string} fallbackMessage
 * @returns {ApiError}
 */
export function extractError(result, fallbackMessage) {
  if (typeof result === 'object' && result !== null && 'error' in result) {
    const error = result.error

    if (typeof error === 'object' && error !== null) {
      const code = 'code' in error ? error.code : null
      const message = 'message' in error ? error.message : null
      const details = 'details' in error ? error.details : undefined

      if (typeof code === 'string' && typeof message === 'string') {
        const normalized = { code, message }
        if (details && typeof details === 'object' && !Array.isArray(details)) {
          normalized.details = details
        }
        return normalized
      }
    }
  }

  return { code: 'internal_error', message: fallbackMessage }
}

/**
 * Read the developer-facing `cause` off a data-layer result, if present.
 *
 * @param {unknown} result
 * @returns {string | null}
 */
export function getCause(result) {
  if (typeof result !== 'object' || result === null || !('cause' in result)) {
    return null
  }

  const cause = result.cause
  return typeof cause === 'string' ? cause : null
}
