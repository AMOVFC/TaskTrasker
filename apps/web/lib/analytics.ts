// Thin, safe wrapper around GA4 gtag.js.
//
// Rules for anything sent from here:
// - Never send task titles, descriptions, emails or any other user-entered text.
// - Prefer GA4 recommended event names (login, sign_up, generate_lead) where one fits.
// - Keep parameter names snake_case and register the ones you want to report on
//   as custom dimensions in GA4 (Admin > Custom definitions).

type GtagArgs = [command: string, ...rest: unknown[]]

declare global {
  interface Window {
    dataLayer?: unknown[]
    gtag?: (...args: GtagArgs) => void
  }
}

export type AnalyticsParams = Record<string, string | number | boolean | null | undefined>

let configuredMeasurementId: string | null = null

/**
 * Creates the dataLayer/gtag queue and sends the config command exactly once.
 * gtag.js (loaded later via next/script) drains the queue in order, so events
 * fired before the library finishes loading are not lost.
 */
export function initAnalytics(measurementId: string, config: AnalyticsParams = {}) {
  if (typeof window === 'undefined' || configuredMeasurementId === measurementId) {
    return
  }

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

export function isAnalyticsReady() {
  return typeof window !== 'undefined' && configuredMeasurementId !== null && typeof window.gtag === 'function'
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
