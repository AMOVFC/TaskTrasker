/**
 * Natural-language due-date parsing and date formatting.
 *
 * Pure and dependency-free: no React, no network, no Supabase. This is the
 * most-edited piece of task behaviour (every new date phrase touches it), so
 * it is isolated here where it can be changed and unit tested on its own
 * branch without touching any UI file.
 */

const MONTH_NAMES = {
  january: 0, february: 1, march: 2, april: 3, may: 4, june: 5,
  july: 6, august: 7, september: 8, october: 9, november: 10, december: 11,
  jan: 0, feb: 1, mar: 2, apr: 3, jun: 5, jul: 6, aug: 7, sep: 8, oct: 9, nov: 10, dec: 11,
}

const DAY_NAMES = {
  sunday: 0, monday: 1, tuesday: 2, wednesday: 3, thursday: 4, friday: 5, saturday: 6,
  sun: 0, mon: 1, tue: 2, wed: 3, thu: 4, fri: 5, sat: 6,
}

/**
 * Extract a due date from free text — a title, a description, or both
 * concatenated. Understands ISO dates, US dates, month/day phrases with and
 * without a year, and relative phrases ("tomorrow", "in 3 days", "next friday").
 *
 * Bare month/day and weekday phrases resolve forward: a date already past
 * rolls to the next occurrence.
 *
 * @param {string} description free text to scan
 * @param {Date} [now] injectable clock, for deterministic tests
 * @returns {string | null} an ISO timestamp, or null when no date is found
 */
export function parseDueDateFromDescription(description, now = new Date()) {
  const text = description.toLowerCase().trim()
  if (!text) return null

  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate())

  // ISO: 2026-04-15
  const ymdMatch = description.match(/\b(\d{4}-\d{2}-\d{2})\b/)
  if (ymdMatch) {
    const parsed = new Date(ymdMatch[1] + 'T00:00:00')
    if (!Number.isNaN(parsed.getTime())) return parsed.toISOString()
  }

  // US: 04/15/2026 or 4/15/2026
  const mdyMatch = description.match(/\b(\d{1,2}\/\d{1,2}\/\d{4})\b/)
  if (mdyMatch) {
    const parts = mdyMatch[1].split('/')
    const parsed = new Date(Number(parts[2]), Number(parts[0]) - 1, Number(parts[1]))
    if (!Number.isNaN(parsed.getTime())) return parsed.toISOString()
  }

  // "Month Day, Year" or "Month Day Year" — e.g. "April 15, 2026" or "Apr 15 2026"
  const monthDayYearMatch = description.match(/\b([A-Za-z]{3,9})\s+(\d{1,2})(?:st|nd|rd|th)?,?\s*(\d{4})\b/i)
  if (monthDayYearMatch) {
    const monthIdx = MONTH_NAMES[monthDayYearMatch[1].toLowerCase()]
    if (monthIdx !== undefined) {
      const parsed = new Date(Number(monthDayYearMatch[3]), monthIdx, Number(monthDayYearMatch[2]))
      if (!Number.isNaN(parsed.getTime())) return parsed.toISOString()
    }
  }

  // "Month Day" without year — e.g. "April 15" or "Apr 15th"
  const monthDayMatch = description.match(/\b([A-Za-z]{3,9})\s+(\d{1,2})(?:st|nd|rd|th)?\b/i)
  if (monthDayMatch) {
    const monthIdx = MONTH_NAMES[monthDayMatch[1].toLowerCase()]
    if (monthIdx !== undefined) {
      const year = now.getFullYear()
      const candidate = new Date(year, monthIdx, Number(monthDayMatch[2]))
      if (candidate < today) candidate.setFullYear(year + 1)
      if (!Number.isNaN(candidate.getTime())) return candidate.toISOString()
    }
  }

  // "Day Month" — e.g. "15 April" or "15th Apr"
  const dayMonthMatch = description.match(/\b(\d{1,2})(?:st|nd|rd|th)?\s+([A-Za-z]{3,9})\b/i)
  if (dayMonthMatch) {
    const monthIdx = MONTH_NAMES[dayMonthMatch[2].toLowerCase()]
    if (monthIdx !== undefined) {
      const year = now.getFullYear()
      const candidate = new Date(year, monthIdx, Number(dayMonthMatch[1]))
      if (candidate < today) candidate.setFullYear(year + 1)
      if (!Number.isNaN(candidate.getTime())) return candidate.toISOString()
    }
  }

  // Relative: "today", "tomorrow", "next week", "next monday", etc.
  if (/\btoday\b/.test(text)) return today.toISOString()

  if (/\btomorrow\b/.test(text)) {
    const d = new Date(today)
    d.setDate(d.getDate() + 1)
    return d.toISOString()
  }

  if (/\bnext week\b/.test(text)) {
    const d = new Date(today)
    d.setDate(d.getDate() + 7)
    return d.toISOString()
  }

  if (/\bnext month\b/.test(text)) {
    const d = new Date(today)
    d.setMonth(d.getMonth() + 1)
    return d.toISOString()
  }

  const inNMatch = text.match(/\bin\s+(\d+)\s+(day|days|week|weeks)\b/)
  if (inNMatch) {
    const n = Number(inNMatch[1])
    const d = new Date(today)
    d.setDate(d.getDate() + (inNMatch[2].startsWith('week') ? n * 7 : n))
    return d.toISOString()
  }

  const nextDayMatch = text.match(/\b(?:next|this)\s+([a-z]+)\b/)
  if (nextDayMatch) {
    const targetDay = DAY_NAMES[nextDayMatch[1]]
    if (targetDay !== undefined) {
      const d = new Date(today)
      const diff = (targetDay - d.getDay() + 7) % 7 || 7
      d.setDate(d.getDate() + diff)
      return d.toISOString()
    }
  }

  for (const [dayName, dayNum] of Object.entries(DAY_NAMES)) {
    if (new RegExp(`\\b${dayName}\\b`).test(text)) {
      const d = new Date(today)
      const diff = (dayNum - d.getDay() + 7) % 7 || 7
      d.setDate(d.getDate() + diff)
      return d.toISOString()
    }
  }

  return null
}

/**
 * Format a stored due date for display, or null when absent/unparseable.
 *
 * @param {string | null | undefined} value
 * @returns {string | null}
 */
export function formatDueDate(value) {
  if (!value) return null
  const parsed = new Date(value)
  if (Number.isNaN(parsed.getTime())) return null
  return parsed.toLocaleDateString()
}

/**
 * Format a date as the `YYYY-MM-DD` string an `<input type="date">` expects,
 * in local time. Also used as the per-day bucket key for the calendar view.
 *
 * @param {string | Date | null | undefined} value
 * @returns {string} the formatted date, or '' when absent/unparseable
 */
export function formatDateInputValue(value) {
  if (!value) return ''
  const parsed = value instanceof Date ? value : new Date(value)
  if (Number.isNaN(parsed.getTime())) return ''

  const year = parsed.getFullYear()
  const month = String(parsed.getMonth() + 1).padStart(2, '0')
  const day = String(parsed.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

/**
 * Convert a `YYYY-MM-DD` date-input value into the ISO timestamp stored on
 * a task, or null when the field was cleared.
 *
 * @param {string} value
 * @returns {string | null}
 */
export function dateInputValueToIso(value) {
  if (!value) return null
  const parsed = new Date(`${value}T00:00:00`)
  return Number.isNaN(parsed.getTime()) ? null : parsed.toISOString()
}
