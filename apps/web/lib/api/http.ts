/**
 * Next.js-coupled HTTP plumbing for the /api/tasks route handlers.
 *
 * Route handlers own routing and orchestration only; the shared plumbing
 * (auth gate, error responses, scoped logging) lives here so changing the
 * wire format or the auth gate is a one-file change rather than an edit in
 * every route module. The pure pieces live in `./result.mjs`.
 */

import { NextResponse } from 'next/server'

import { extractError, extractStatus, getCause, isProduction, sanitizeError } from './result.mjs'
import { requireAuthenticatedUser } from './tasks-api.mjs'
import { createClient } from '../supabase/server'

export type ApiError = {
  code: string
  message: string
  details?: Record<string, unknown>
}

export { extractError, extractStatus, getCause, sanitizeError }

/** Build the JSON error body every task route returns on failure. */
export function errorResponse(status: number, error: ApiError) {
  return NextResponse.json({ error: sanitizeError(error) }, { status })
}

/**
 * Log a failure cause under a stable scope prefix, but only outside
 * production so internal messages never reach deployed logs.
 */
export function logCause(scope: string, result: unknown) {
  const cause = getCause(result)
  if (cause && !isProduction()) {
    console.error(`${scope}:`, cause)
  }
}

/**
 * Resolve the Supabase client and the authenticated user for a route handler.
 * Returns either the client plus the user id, or a ready-to-return 401
 * response, so every handler starts from the same two lines.
 */
export async function requireUser(scope: string) {
  const supabase = await createClient()
  const authResult = requireAuthenticatedUser(await supabase.auth.getUser()) as
    | { ok: true; user: { id: string } }
    | { ok: false }

  if (!authResult.ok) {
    logCause(`${scope} auth check failed`, authResult)
    return {
      ok: false as const,
      response: errorResponse(
        extractStatus(authResult, 401),
        extractError(authResult, 'Authentication is required.'),
      ),
    }
  }

  return { ok: true as const, supabase, userId: authResult.user.id }
}
