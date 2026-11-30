import Link from 'next/link'

import BrandLogo from '../../components/brand-logo'
import GoogleLogo from '../../components/google-logo'
import PlanWorkspace from '../../components/plan-workspace'
import { getSupabaseEnvOrNull, isLocalNoSupabaseModeEnabled } from '../../lib/supabase/env'
import { createClient } from '../../lib/supabase/server'
import { signInWithGoogle, signOut } from './actions'

export const runtime = 'nodejs'

export default async function PlanPage() {
  const hasSupabase = Boolean(getSupabaseEnvOrNull())
  const allowLocalNoSupabase = isLocalNoSupabaseModeEnabled()
  const isProduction = process.env.NODE_ENV === 'production'
  const supabase = hasSupabase ? await createClient() : null
  const user = supabase ? (await supabase.auth.getUser()).data.user : null

  const tasks = user && supabase
    ? (
        await supabase
          .from('tasks')
          .select('id,user_id,parent_id,blocking_task_id,title,status,force_completed,due_at,sort_order,created_at,updated_at')
          .order('sort_order', { ascending: true })
          .order('created_at', { ascending: true })
      ).data ?? []
    : []

  const localTasks = [
    {
      id: 'local-root-1',
      user_id: 'local-user',
      parent_id: null,
      blocking_task_id: null,
      title: 'Local mode onboarding',
      status: 'in_progress' as const,
      force_completed: false,
      due_at: null,
      sort_order: 0,
      created_at: '2026-01-01T00:00:00.000Z',
      updated_at: '2026-01-01T00:00:00.000Z',
    },
    {
      id: 'local-child-1',
      user_id: 'local-user',
      parent_id: 'local-root-1',
      blocking_task_id: null,
      title: 'Try drag + drop and blockers',
      status: 'todo' as const,
      force_completed: false,
      due_at: null,
      sort_order: 0,
      created_at: '2026-01-01T00:01:00.000Z',
      updated_at: '2026-01-01T00:01:00.000Z',
    },
  ]

  return (
    <main className="min-h-screen bg-slate-950 text-white">
      <nav className="sticky top-0 z-30 border-b border-slate-800 bg-slate-900/80 backdrop-blur-sm">
        <div className="plan-nav-shell mx-auto flex max-w-5xl items-center justify-between px-6 py-4">
          <BrandLogo compact />

          {user ? (
            <div className="flex items-center gap-3">
              <Link href="/settings" className="text-sm text-slate-300 hover:text-white">
                Settings
              </Link>
              <Link href="/privacy" className="text-sm text-slate-300 hover:text-white">
                Privacy
              </Link>
              <form action={signOut}>
                <button data-analytics-event="sign_out" data-analytics-location="plan_nav" className="rounded-lg bg-white px-4 py-2 text-sm font-semibold text-slate-900 hover:bg-slate-100">
                  Sign out
                </button>
              </form>
            </div>
          ) : (
            <form action={signInWithGoogle}>
              <input type="hidden" name="next" value="/plan" />
              <button
                data-analytics-event="login_start"
                data-analytics-method="google"
                data-analytics-location="plan_nav"
                className="rounded-lg bg-white px-4 py-2 text-sm font-semibold text-slate-900 hover:bg-slate-100 inline-flex items-center gap-2">
                <GoogleLogo className="h-4 w-4" />
                Continue with Google
              </button>
            </form>
          )}
        </div>
      </nav>

      <div className="plan-shell mx-auto max-w-5xl space-y-4 px-4 py-6 sm:px-6">
        {hasSupabase ? (
          user ? (
            <PlanWorkspace userId={user.id} initialTasks={tasks} />
          ) : (
            <section className="rounded-xl border border-slate-800 bg-slate-900/70 p-5">
              <h2 className="text-xl font-semibold">Sign in required</h2>
              <p className="mt-2 text-sm text-slate-300">
                Use Continue with Google to start the OAuth flow and load your user-scoped tasks.
              </p>
              <Link href="/login?next=/plan" className="mt-4 inline-flex text-sm text-cyan-300 hover:text-cyan-200">
                Open login page
              </Link>
            </section>
          )
        ) : allowLocalNoSupabase ? (
          <section className="space-y-5 rounded-xl border border-amber-500/40 bg-amber-500/10 p-5">
            <div>
              <h2 className="text-xl font-semibold text-amber-100">Local mode (no Supabase)</h2>
              <p className="mt-2 text-sm text-amber-50">
                Supabase environment variables were not found, so this page is running in local-only mode for quick beta UI testing.
              </p>
            </div>
            <PlanWorkspace userId="local-user" initialTasks={localTasks} mode="demo" />
          </section>
        ) : (
          <section className="space-y-3 rounded-xl border border-slate-800 bg-slate-900/70 p-5">
            <h2 className="text-xl font-semibold">
              {isProduction ? 'Plan workspace is temporarily unavailable' : 'Enable Supabase configuration'}
            </h2>
            {isProduction ? (
              <p className="text-sm text-slate-300">Please try again shortly.</p>
            ) : (
              <p className="text-sm text-slate-300">
                This local development environment is missing Supabase keys. Add env vars to use the same sign-in flow as main, or set
                <code className="mx-1 rounded bg-slate-800 px-1 py-0.5">TASKTASKER_ENABLE_LOCAL_MODE=true</code> to use local offline mode.
              </p>
            )}
            <Link href="/login?next=/plan" className="inline-flex text-sm text-cyan-300 hover:text-cyan-200">
              Open login page
            </Link>
          </section>
        )}

        <div className="flex items-center gap-4">
          <Link href="/" className="text-sm text-cyan-300 hover:text-cyan-200">
            ← Back to home
          </Link>
          <Link
            href="/demo"
            data-analytics-event="cta_click"
            data-analytics-cta="view_demo"
            data-analytics-location="plan_footer"
            className="text-sm text-slate-300 hover:text-white"
          >
            Open public demo mode
          </Link>
          <Link href="/privacy" className="text-sm text-slate-300 hover:text-white">
            Privacy &amp; data policy
          </Link>
        </div>
      </div>
    </main>
  )
}
