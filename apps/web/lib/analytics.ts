// Thin, safe wrapper around GA4 gtag.js.
//
// Rules for anything sent from here:
// - Never send task titles, descriptions, emails or any other user-entered text.
// - Prefer GA4 recommended event names (login, sign_up, generate_lead) where one fits.
// - Keep parameter names snake_case and register the ones you want to report on
//   as custom dimensions in GA4 (Admin > Custom definitions).

import { appVersion } from './app-version'

type GtagArgs = [command: string, ...rest: unknown[]]

declare global {
  interface Window {
    dataLayer?: unknown[]
    gtag?: (...args: GtagArgs) => void
    [gaDisableKey: `ga-disable-${string}`]: boolean | undefined
  }
}

export type AnalyticsParams = Record<string, string | number | boolean | null | undefined>

let configuredMeasurementId: string | null = null

// Written by the "Product analytics" toggle in Settings (privacy-settings-panel.tsx).
export const PRIVACY_STORAGE_KEY = 'tasktrasker-privacy-settings'

/** Analytics are on unless the user turned them off in Settings. */
export function isAnalyticsEnabled(): boolean {
  if (typeof window === 'undefined') return false
  try {
    const raw = window.localStorage.getItem(PRIVACY_STORAGE_KEY)
    if (!raw) return true
    return (JSON.parse(raw) as { analyticsEnabled?: boolean }).analyticsEnabled !== false
  } catch {
    return true
  }
}

/** Applies the user's choice immediately (gtag.js checks this flag before every hit). */
export function setAnalyticsEnabled(enabled: boolean) {
  const measurementId = configuredMeasurementId ?? envMeasurementId
  if (typeof window === 'undefined' || !measurementId) return
  window[`ga-disable-${measurementId}`] = !enabled
}

/**
 * Creates the dataLayer/gtag queue and sends the config command exactly once.
 * gtag.js (loaded later via next/script) drains the queue in order, so events
 * fired before the library finishes loading are not lost.
 */
export function initAnalytics(measurementId: string, config: AnalyticsParams = {}) {
  if (typeof window === 'undefined' || configuredMeasurementId === measurementId) {
    return
  }

  // Must be set before the config command so an opted-out visitor never sends a hit.
  window[`ga-disable-${measurementId}`] = !isAnalyticsEnabled()

  window.dataLayer = window.dataLayer || []
  if (typeof window.gtag !== 'function') {
    // gtag.js only understands Arguments objects, so this must not be an arrow function.
    window.gtag = function gtag() {
      // eslint-disable-next-line prefer-rest-params
      window.dataLayer!.push(arguments)
    }
  }

  window.gtag('js', new Date())
  window.gtag('config', measurementId, { send_page_view: false, ...config })
  configuredMeasurementId = measurementId
}

const envMeasurementId = process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID?.trim() || null

export function isAnalyticsReady() {
  // Child components' mount effects can run before GoogleAnalyticsPageTracker's, so set up
  // the queue on demand instead of dropping early events such as workspace_loaded.
  if (typeof window !== 'undefined' && configuredMeasurementId === null && envMeasurementId) {
    initAnalytics(envMeasurementId, { app_version: appVersion })
  }

  return (
    typeof window !== 'undefined' &&
    configuredMeasurementId !== null &&
    typeof window.gtag === 'function' &&
    isAnalyticsEnabled()
  )
}

export function trackEvent(name: string, params: AnalyticsParams = {}) {
  if (!isAnalyticsReady()) {
    return
  }

  const cleaned: Record<string, string | number | boolean> = {}
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null) {
      cleaned[key] = value
    }
  }

  try {
    window.gtag!('event', name, cleaned)
  } catch {
    // Analytics must never break the app.
  }
}

export function setAnalyticsUserProperties(properties: AnalyticsParams) {
  if (!isAnalyticsReady()) {
    return
  }

  try {
    window.gtag!('set', 'user_properties', properties)
  } catch {
    // ignore
  }
}

/** Collects `data-analytics-*` attributes (except the event name) into GA params. */
export function readAnalyticsDataAttributes(element: HTMLElement): AnalyticsParams {
  const params: AnalyticsParams = {}
  for (const [key, value] of Object.entries(element.dataset)) {
    if (!key.startsWith('analytics') || key === 'analyticsEvent') continue
    const rawName = key.slice('analytics'.length)
    if (!rawName) continue
    const paramName = rawName
      .replace(/^[A-Z]/, (letter) => letter.toLowerCase())
      .replace(/[A-Z]/g, (letter) => `_${letter.toLowerCase()}`)
    params[paramName] = value ?? ''
  }
  return params
}
