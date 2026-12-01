'use client'

import { useEffect, useRef, useState } from 'react'
import { Mail, Check, ArrowRight } from 'lucide-react'
import Link from 'next/link'

import BrandLogo from '../components/brand-logo'
import GoogleLogo from '../components/google-logo'
import { appVersion } from '../lib/app-version'
import { getSupabaseEnvOrNull } from '../lib/supabase/env'
import { createClient as createSupabaseClient } from '../lib/supabase/client'
import { trackEvent } from '../lib/analytics'

export default function Home() {
  const [email, setEmail] = useState('')
  const [submitted, setSubmitted] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [isAuthenticated, setIsAuthenticated] = useState(false)
  const [accountDeleted, setAccountDeleted] = useState(false)
  const formStartedRef = useRef(false)

  useEffect(() => {
    if (typeof window !== 'undefined') {
      setAccountDeleted(new URLSearchParams(window.location.search).get('accountDeleted') === '1')
    }

    let ignore = false

    if (!getSupabaseEnvOrNull()) {
      return
    }

    createSupabaseClient()
      .then((supabase) => supabase.auth.getUser())
      .then(({ data }) => {
        if (!ignore) {
          setIsAuthenticated(Boolean(data.user))
        }
      })
      .catch(() => {
        if (!ignore) {
          setIsAuthenticated(false)
        }
      })

    return () => {
      ignore = true
    }
  }, [])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setError('')

    try {
      const response = await fetch('/api/launch-notify', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ email }),
      })

      const payload = await response.json()

      if (!response.ok) {
        trackEvent('launch_notify_failed', { status_code: response.status })
        setError(payload?.error ?? 'Something went wrong. Please try again.')
        return
      }

      trackEvent('generate_lead', { lead_source: 'launch_notify', form_location: 'home_hero' })
      setSubmitted(true)
      setEmail('')

      // Reset after 3 seconds
      setTimeout(() => setSubmitted(false), 3000)
    } catch {
      trackEvent('launch_notify_failed', { status_code: 0 })
      setError('Unable to connect right now. Please try again in a moment.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen flex flex-col">
      {/* Navigation */}
      <nav className="border-b border-slate-700/50 bg-slate-900/50 backdrop-blur-sm sticky top-0 z-40">
        <div className="max-w-6xl mx-auto px-6 py-4 flex items-center justify-between">
          <BrandLogo compact />
          <div className="flex items-center gap-2">
            <Link
              href="/demo"
              data-analytics-event="cta_click"
              data-analytics-cta="view_demo"
              data-analytics-location="home_nav"
              className="px-4 py-2 text-sm font-medium text-slate-200 hover:text-white transition-colors"
            >
              View Demo
            </Link>
            <Link
              href={isAuthenticated ? '/plan' : '/login?next=/plan'}
              data-analytics-event="cta_click"
              data-analytics-cta={isAuthenticated ? 'open_my_list' : 'sign_in'}
              data-analytics-location="home_nav"
              className="px-4 py-2 text-sm font-semibold rounded-lg bg-white text-slate-900 hover:bg-slate-100 transition-colors inline-flex items-center gap-2"
            >
              {isAuthenticated ? (
                'My list'
              ) : (
                <>
                  <GoogleLogo className="h-4 w-4" />
                  Sign in with Google
                </>
              )}
            </Link>
          </div>
        </div>
      </nav>

      {/* Hero Section */}
      <main className="flex-1 flex flex-col items-center justify-center px-6 py-20">
        <div className="max-w-2xl mx-auto text-center space-y-8">
          {/* Main Heading */}
          <div className="space-y-4">
            <h1 className="text-5xl sm:text-6xl font-bold text-white leading-tight">
              Planning for People Who Think in <span className="bg-gradient-to-r from-blue-400 to-cyan-400 bg-clip-text text-transparent">Trees</span>
            </h1>
            
            <p className="text-xl text-slate-300 leading-relaxed">
              tasktrasker is a modern task + planning web app built around structured thinking. No more flat lists. Just infinite nesting, workflow states, and dependencies.
            </p>
          </div>

          {/* Feature Highlights */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 py-8">
            <div className="bg-slate-800/50 rounded-lg p-4 border border-slate-700/50">
              <div className="text-blue-400 font-semibold text-sm mb-2">Nested Tasks</div>
              <p className="text-slate-400 text-sm">Unlimited nesting for complex planning</p>
            </div>
            <div className="bg-slate-800/50 rounded-lg p-4 border border-slate-700/50">
              <div className="text-cyan-400 font-semibold text-sm mb-2">Workflow States</div>
              <p className="text-slate-400 text-sm">todo, in progress, blocked, delayed, done</p>
            </div>
            <div className="bg-slate-800/50 rounded-lg p-4 border border-slate-700/50">
              <div className="text-purple-400 font-semibold text-sm mb-2">Dependencies</div>
              <p className="text-slate-400 text-sm">Track what depends on what</p>
            </div>
          </div>

          {/* Chrome Extension Banner */}
          <div className="bg-slate-800/50 rounded-xl p-5 border border-cyan-500/30 text-left flex items-start gap-4">
            <div className="flex-shrink-0 w-10 h-10 rounded-lg bg-cyan-500/15 border border-cyan-500/30 flex items-center justify-center text-cyan-400 text-lg font-bold">
              T
            </div>
            <div>
              <p className="text-slate-200 text-sm leading-relaxed">
                As part of our development, we&apos;re excited to offer a <span className="text-cyan-400 font-semibold">TaskTrasker Google Chrome Extension</span> — so you can take your tasks with you wherever you go.
              </p>
              <a
                href="https://chromewebstore.google.com/detail/tasktrasker/iedeiickhpfehlpfbenfccfjmakhnjmg"
                data-analytics-event="chrome_extension_click"
                data-analytics-location="home_banner"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 mt-2 text-sm text-cyan-400 hover:text-cyan-300 transition-colors font-medium"
              >
                Get it on the Chrome Web Store
                <ArrowRight className="w-3.5 h-3.5" />
              </a>
            </div>
          </div>

          {accountDeleted ? (
            <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-100">
              Your TaskTrasker workspace data has been deleted and you have been signed out.
            </div>
          ) : null}

          {/* CTA Section */}
          <div className="space-y-6 pt-8">
            <p className="text-slate-300">
              Get notified when tasktrasker v1 launches
            </p>

            <form
              onSubmit={handleSubmit}
              onFocus={() => {
                if (!formStartedRef.current) {
                  formStartedRef.current = true
                  trackEvent('launch_notify_start', { form_location: 'home_hero' })
                }
              }}
              className="flex flex-col sm:flex-row gap-3 max-w-md mx-auto">
              <div className="flex-1 relative">
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="your@email.com"
                  required
                  className="w-full px-4 py-3 bg-slate-800 border border-slate-700 rounded-lg text-white placeholder-slate-500 focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500/50 transition-all"
                />
                <Mail className="absolute right-4 top-3.5 w-5 h-5 text-slate-500" />
              </div>
              
              <button
                type="submit"
                disabled={loading || submitted}
                className={`px-6 py-3 rounded-lg font-semibold transition-all flex items-center justify-center gap-2 whitespace-nowrap ${
                  submitted
                    ? 'bg-green-500/20 text-green-400 border border-green-500/30'
                    : loading
                    ? 'bg-slate-700 text-slate-400 opacity-50 cursor-not-allowed'
                    : 'bg-gradient-to-r from-blue-500 to-cyan-500 text-white hover:shadow-lg hover:shadow-blue-500/50'
                }`}
              >
                {submitted ? (
                  <>
                    <Check className="w-5 h-5" />
                    Got it!
                  </>
                ) : loading ? (
                  <>
                    <span className="inline-block animate-spin">⏳</span>
                    Sending...
                  </>
                ) : (
                  <>
                    Notify Me
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>
            </form>

            {submitted && (
              <p className="text-green-400 text-sm animate-fade-in">
                ✓ Thanks! We&apos;ll let you know when we launch.
              </p>
            )}

          </div>

          {/* Demo Link */}
          <div className="pt-4">
            <Link
              href="/demo"
              data-analytics-event="cta_click"
              data-analytics-cta="view_demo"
              data-analytics-location="home_body"
              className="inline-flex items-center gap-2 text-slate-300 hover:text-white transition-colors group"
            >
              View interactive demo →
            </Link>
          </div>
        </div>

        {/* Floating Cards Background */}
        <div className="absolute inset-0 overflow-hidden pointer-events-none">
          <div className="absolute top-20 right-10 w-72 h-72 bg-blue-500/10 rounded-full blur-3xl" />
          <div className="absolute bottom-32 left-10 w-72 h-72 bg-cyan-500/10 rounded-full blur-3xl" />
        </div>
      </main>

      {/* Footer */}
      <footer className="border-t border-slate-700/50 bg-slate-900/50">
        <div className="max-w-6xl mx-auto px-6 py-8 text-center text-slate-400 text-sm">
          <p>tasktrasker {appVersion} • Early Proof of Concept • v1 First Full Release Coming Soon</p>
          <div className="mt-3 flex items-center justify-center gap-4">
            <Link href="/privacy" className="text-slate-300 hover:text-white">
              Privacy &amp; data policy
            </Link>
            <Link href="/settings" className="text-slate-300 hover:text-white">
              User settings
            </Link>
          </div>
        </div>
      </footer>
    </div>
  )
}
