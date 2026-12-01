'use client'

import { useEffect, useRef } from 'react'
import { usePathname, useSearchParams } from 'next/navigation'

import { appVersion } from '../lib/app-version'
import { initAnalytics, readAnalyticsDataAttributes, trackEvent } from '../lib/analytics'

type GoogleAnalyticsPageTrackerProps = {
  measurementId: string
}

// One-shot query params used to hand events from server redirects to the client.
// They are stripped from page_view URLs so they don't fragment page reports.
const TRANSIENT_PARAMS = ['auth', 'accountDeleted']

function buildTrackedSearch(searchParams: URLSearchParams) {
  const params = new URLSearchParams(searchParams)
  for (const key of TRANSIENT_PARAMS) params.delete(key)
  const query = params.toString()
  return query ? `?${query}` : ''
}

export function GoogleAnalyticsPageTracker({ measurementId }: GoogleAnalyticsPageTrackerProps) {
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const lastTrackedLocation = useRef<string | null>(null)

  // Bootstrap the gtag queue synchronously so the landing page_view (the one that carries
  // source/medium/campaign attribution) is queued even before gtag.js has downloaded.
  useEffect(() => {
    initAnalytics(measurementId, { app_version: appVersion })
  }, [measurementId])

  // Page views (GA4 fields: page_location / page_title).
  useEffect(() => {
    if (!pathname || typeof window === 'undefined') return
    initAnalytics(measurementId, { app_version: appVersion })

    const pageLocation = `${window.location.origin}${pathname}${buildTrackedSearch(searchParams)}`
    if (lastTrackedLocation.current === pageLocation) return
    lastTrackedLocation.current = pageLocation

    trackEvent('page_view', {
      page_location: pageLocation,
      page_title: document.title,
      send_to: measurementId,
    })
  }, [measurementId, pathname, searchParams])

  // Auth / account lifecycle events handed over from server redirects.
  useEffect(() => {
    if (!pathname || typeof window === 'undefined') return

    const authResult = searchParams.get('auth')
    const accountDeleted = searchParams.get('accountDeleted') === '1'
    const loginError = pathname === '/login' ? searchParams.get('error') : null

    if (authResult === 'signup') {
      trackEvent('sign_up', { method: 'google' })
      trackEvent('login', { method: 'google', is_new_user: true })
    } else if (authResult === 'login') {
      trackEvent('login', { method: 'google', is_new_user: false })
    }

    if (loginError) {
      trackEvent('login_failed', { method: 'google', error_code: loginError })
    }

    if (accountDeleted) {
      trackEvent('account_data_deleted')
    }

    // Only strip `auth`; the home page reads `accountDeleted` itself to show its banner.
    if (authResult) {
      const url = new URL(window.location.href)
      url.searchParams.delete('auth')
      window.history.replaceState(window.history.state, '', `${url.pathname}${url.search}${url.hash}`)
    }
  }, [pathname, searchParams])

  // Declarative click tracking: any element with data-analytics-event="name" sends that
  // event, with other data-analytics-* attributes as params. Works in server components.
  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      const target = event.target as Element | null
      const element = target?.closest<HTMLElement>('[data-analytics-event]')
      if (!element) return
      const name = element.dataset.analyticsEvent
      if (!name) return
      trackEvent(name, { ...readAnalyticsDataAttributes(element), page_path: window.location.pathname })
    }

    document.addEventListener('click', onClick, { capture: true })
    return () => document.removeEventListener('click', onClick, { capture: true })
  }, [])

  return null
}
