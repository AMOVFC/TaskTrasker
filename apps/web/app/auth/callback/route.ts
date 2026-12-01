import { NextResponse } from 'next/server'

import { buildLoginErrorRedirectUrl, normalizeNextPath } from '../../../lib/auth/login-flow.mjs'
import { createClient } from '../../../lib/supabase/server'

export const runtime = 'nodejs'

function redirectWithAuthError(origin: string, next: string, reason: string) {
  return NextResponse.redirect(buildLoginErrorRedirectUrl(origin, next, reason))
}

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url)
  const code = searchParams.get('code')
  const next = normalizeNextPath(searchParams.get('next'))

  if (!code) {
    console.error('[auth/callback] Missing OAuth code in callback request.')
    return redirectWithAuthError(origin, next, 'missing_code')
  }

  const supabase = await createClient()
  const { data, error } = await supabase.auth.exchangeCodeForSession(code)

  if (error) {
    console.error('[auth/callback] Failed to exchange OAuth code for session:', error.message)
    return redirectWithAuthError(origin, next, 'oauth_exchange_failed')
  }

  // Hand the auth outcome to the client so GA4 can record login / sign_up.
  // A user created within the last few minutes is treated as a new sign-up.
  const createdAt = data.user?.created_at ? new Date(data.user.created_at).getTime() : Number.NaN
  const isNewUser = Number.isFinite(createdAt) && Date.now() - createdAt < 5 * 60 * 1000
  const redirectUrl = new URL(next, origin)
  redirectUrl.searchParams.set('auth', isNewUser ? 'signup' : 'login')

  return NextResponse.redirect(redirectUrl)
}
