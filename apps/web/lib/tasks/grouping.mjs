/**
 * Groupings that the workspace views render.
 *
 * Each function turns a flat task list into the buckets one view needs.
 * Keeping them here — pure, and separate from the components that draw them —
 * means a new view is a new function plus a new component, with no edit to
 * any existing grouping.
 */

import { formatDateInputValue } from './due-date.mjs'
import { orderTasks, ROOT_KEY } from './ordering.mjs'

/**
 * Words too common to be useful as an auto-detected keyword group.
 * Frozen module-level so it is allocated once rather than per render.
 */
export const KEYWORD_STOP_WORDS = Object.freeze(
  new Set([
    'a', 'an', 'the', 'and', 'or', 'but', 'in', 'on', 'at', 'to', 'for',
    'of', 'with', 'by', 'is', 'it', 'this', 'that', 'from', 'as', 'be',
    'was', 'are', 'do', 'has', 'had', 'not', 'no', 'so', 'if', 'my', 'up',
    'add', 'get', 'set', 'new', 'make', 'due', 'all', 'we', 'i',
  ]),
)

/** A keyword must appear in at least this many titles to form a group. */
const MIN_KEYWORD_OCCURRENCES = 2

/** Keywords shorter than this are ignored. */
const MIN_KEYWORD_LENGTH = 3

/**
 * Bucket tasks by due day, keyed by `YYYY-MM-DD` local date. Tasks with no
 * due date are omitted. Used by the calendar view.
 *
 * @template {{ due_at: string | null, sort_order: number, created_at: string }} T
 * @param {T[]} tasks
 * @returns {Record<string, T[]>}
 */
export function groupByDueDate(tasks) {
  /** @type {Record<string, T[]>} */
  const map = {}

  for (const task of tasks) {
    if (!task.due_at) continue
    const dayKey = formatDateInputValue(task.due_at)
    if (!dayKey) continue
    map[dayKey] = map[dayKey] ?? []
    map[dayKey].push(task)
  }

  for (const key of Object.keys(map)) {
    map[key] = orderTasks(map[key])
  }

  return map
}

/**
 * Split root-level tasks into groups by keywords that recur across titles.
 * A task joins the first (most frequent) keyword group it matches; the rest
 * fall into `ungrouped`.
 *
 * @template {{ id: string, title: string }} T
 * @param {T[]} rootTasks root-level tasks, already filtered for visibility
 * @returns {{ groups: Record<string, T[]>, ungrouped: T[] }}
 */
export function groupByKeyword(rootTasks) {
  /** @type {Record<string, number>} */
  const frequency = {}

  for (const task of rootTasks) {
    const words = task.title
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, '')
      .split(/\s+/)
      .filter((word) => word.length > MIN_KEYWORD_LENGTH - 1 && !KEYWORD_STOP_WORDS.has(word))

    for (const word of new Set(words)) {
      frequency[word] = (frequency[word] ?? 0) + 1
    }
  }

  const keywords = Object.entries(frequency)
    .filter(([, count]) => count >= MIN_KEYWORD_OCCURRENCES)
    .sort((a, b) => b[1] - a[1])
    .map(([word]) => word)

  /** @type {Record<string, T[]>} */
  const groups = {}
  const grouped = new Set()

  for (const keyword of keywords) {
    for (const task of rootTasks) {
      if (grouped.has(task.id)) continue
      if (!task.title.toLowerCase().includes(keyword)) continue
      groups[keyword] = groups[keyword] ?? []
      groups[keyword].push(task)
      grouped.add(task.id)
    }
  }

  return { groups, ungrouped: rootTasks.filter((task) => !grouped.has(task.id)) }
}

/**
 * The buckets the "Upcoming" view renders, in display order. Exported so the
 * view can label them without duplicating the bucketing rule.
 */
export const UPCOMING_BUCKETS = Object.freeze([
  { id: 'overdue', label: 'Overdue' },
  { id: 'today', label: 'Due today' },
  { id: 'week', label: 'Next 7 days' },
  { id: 'later', label: 'Later scheduled' },
  { id: 'unscheduled', label: 'No due date' },
])

/**
 * Sort tasks into the upcoming buckets relative to `now`.
 *
 * @template {{ due_at: string | null, sort_order: number, created_at: string }} T
 * @param {T[]} tasks
 * @param {Date} [now] injectable clock, for deterministic tests
 * @returns {{ id: string, label: string, tasks: T[] }[]}
 */
export function groupByUpcoming(tasks, now = new Date()) {
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  const sevenDaysFromNow = new Date(startOfToday)
  sevenDaysFromNow.setDate(startOfToday.getDate() + 7)

  const buckets = UPCOMING_BUCKETS.map((bucket) => ({ ...bucket, tasks: /** @type {T[]} */ ([]) }))
  const [overdue, today, week, later, unscheduled] = buckets

  for (const task of tasks) {
    if (!task.due_at) {
      unscheduled.tasks.push(task)
      continue
    }

    const dueDate = new Date(task.due_at)
    const dueDay = new Date(dueDate.getFullYear(), dueDate.getMonth(), dueDate.getDate())

    if (dueDay < startOfToday) {
      overdue.tasks.push(task)
    } else if (dueDay.getTime() === startOfToday.getTime()) {
      today.tasks.push(task)
    } else if (dueDay <= sevenDaysFromNow) {
      week.tasks.push(task)
    } else {
      later.tasks.push(task)
    }
  }

  return buckets.map((bucket) => ({ ...bucket, tasks: orderTasks(bucket.tasks) }))
}

/**
 * Build the cell grid for a month view: leading blanks to line the 1st up
 * with its weekday, then one cell per day, padded out to whole weeks.
 *
 * @param {Date} monthSeed any date within the month to render
 * @returns {{ key: string, date: Date | null }[]}
 */
export function buildMonthGrid(monthSeed) {
  const year = monthSeed.getFullYear()
  const month = monthSeed.getMonth()
  const leadingBlanks = new Date(year, month, 1).getDay()
  const daysInMonth = new Date(year, month + 1, 0).getDate()
  const totalCells = Math.ceil((leadingBlanks + daysInMonth) / 7) * 7

  const cells = []
  for (let index = 0; index < totalCells; index += 1) {
    const dateNumber = index - leadingBlanks + 1
    const withinMonth = dateNumber >= 1 && dateNumber <= daysInMonth
    cells.push({ key: `cell-${index}`, date: withinMonth ? new Date(year, month, dateNumber) : null })
  }

  return cells
}

/**
 * Root-level tasks for a given visibility filter.
 *
 * @template {{ status: string }} T
 * @param {Record<string, T[]>} childrenByParent
 * @param {boolean} hideCompleted
 * @returns {T[]}
 */
export function visibleRootTasks(childrenByParent, hideCompleted) {
  return (childrenByParent[ROOT_KEY] ?? []).filter((task) => !hideCompleted || task.status !== 'done')
}
