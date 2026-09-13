import assert from 'node:assert/strict'
import test from 'node:test'

import {
  buildMonthGrid,
  groupByDueDate,
  groupByKeyword,
  groupByUpcoming,
  UPCOMING_BUCKETS,
  visibleRootTasks,
} from '../lib/tasks/grouping.mjs'
import { indexByParent } from '../lib/tasks/ordering.mjs'

function task(id, overrides = {}) {
  return { id, title: id, parent_id: null, status: 'todo', due_at: null, sort_order: 0, created_at: id, ...overrides }
}

/** Bucket id -> task ids, for readable assertions. */
function bucketMap(buckets) {
  return Object.fromEntries(buckets.map((bucket) => [bucket.id, bucket.tasks.map((item) => item.id)]))
}

test('groupByDueDate keys by local day and skips undated tasks', () => {
  const groups = groupByDueDate([
    task('a', { due_at: '2026-04-15T09:00:00.000Z' }),
    task('b', { due_at: null }),
    task('c', { due_at: 'not a date' }),
  ])

  assert.deepEqual(Object.keys(groups), ['2026-04-15'])
  assert.deepEqual(groups['2026-04-15'].map((item) => item.id), ['a'])
})

test('groupByDueDate orders the tasks inside each day', () => {
  const groups = groupByDueDate([
    task('late', { due_at: '2026-04-15T09:00:00.000Z', sort_order: 5 }),
    task('early', { due_at: '2026-04-15T09:00:00.000Z', sort_order: 1 }),
  ])

  assert.deepEqual(groups['2026-04-15'].map((item) => item.id), ['early', 'late'])
})

test('groupByKeyword groups titles sharing a repeated word', () => {
  const { groups, ungrouped } = groupByKeyword([
    task('1', { title: 'Deploy worker bundle' }),
    task('2', { title: 'Deploy chrome extension' }),
    task('3', { title: 'Write onboarding copy' }),
  ])

  assert.deepEqual(Object.keys(groups), ['deploy'])
  assert.deepEqual(groups.deploy.map((item) => item.id), ['1', '2'])
  assert.deepEqual(ungrouped.map((item) => item.id), ['3'])
})

test('groupByKeyword ignores stop words and short words', () => {
  const { groups, ungrouped } = groupByKeyword([
    task('1', { title: 'Add the new report' }),
    task('2', { title: 'Add the new chart' }),
  ])

  // 'add', 'the' and 'new' are stop words, so nothing groups these two.
  assert.deepEqual(Object.keys(groups), [])
  assert.equal(ungrouped.length, 2)
})

test('groupByKeyword places each task in only one group', () => {
  const { groups } = groupByKeyword([
    task('1', { title: 'billing export' }),
    task('2', { title: 'billing import' }),
    task('3', { title: 'export pipeline' }),
  ])

  const memberships = Object.values(groups).flat().map((item) => item.id)
  assert.equal(new Set(memberships).size, memberships.length)
})

test('groupByKeyword returns empty groups for an empty list', () => {
  assert.deepEqual(groupByKeyword([]), { groups: {}, ungrouped: [] })
})

test('groupByUpcoming sorts tasks into urgency buckets', () => {
  const now = new Date(2026, 3, 10)
  const buckets = groupByUpcoming(
    [
      task('overdue', { due_at: new Date(2026, 3, 1).toISOString() }),
      task('today', { due_at: new Date(2026, 3, 10, 18).toISOString() }),
      task('soon', { due_at: new Date(2026, 3, 14).toISOString() }),
      task('later', { due_at: new Date(2026, 5, 1).toISOString() }),
      task('none'),
    ],
    now,
  )

  assert.deepEqual(bucketMap(buckets), {
    overdue: ['overdue'],
    today: ['today'],
    week: ['soon'],
    later: ['later'],
    unscheduled: ['none'],
  })
})

test('groupByUpcoming always returns every bucket, in display order', () => {
  const buckets = groupByUpcoming([], new Date(2026, 3, 10))
  assert.deepEqual(buckets.map((bucket) => bucket.id), UPCOMING_BUCKETS.map((bucket) => bucket.id))
  assert.ok(buckets.every((bucket) => bucket.tasks.length === 0))
})

test('groupByUpcoming counts the seventh day as within the week', () => {
  const now = new Date(2026, 3, 10)
  const buckets = groupByUpcoming([task('edge', { due_at: new Date(2026, 3, 17).toISOString() })], now)
  assert.deepEqual(bucketMap(buckets).week, ['edge'])
})

test('buildMonthGrid pads to whole weeks with leading blanks', () => {
  // 1 April 2026 is a Wednesday, so three blanks precede it.
  const cells = buildMonthGrid(new Date(2026, 3, 10))
  assert.equal(cells.length % 7, 0)
  assert.deepEqual(cells.slice(0, 3).map((cell) => cell.date), [null, null, null])
  assert.equal(cells[3].date.getDate(), 1)
  assert.equal(cells.filter((cell) => cell.date).length, 30)
})

test('buildMonthGrid handles a month starting on Sunday', () => {
  // 1 February 2026 is a Sunday: no leading blanks.
  const cells = buildMonthGrid(new Date(2026, 1, 15))
  assert.equal(cells[0].date.getDate(), 1)
  assert.equal(cells.filter((cell) => cell.date).length, 28)
})

test('visibleRootTasks filters completed tasks only when asked', () => {
  const index = indexByParent([
    task('open', { sort_order: 0 }),
    task('finished', { status: 'done', sort_order: 1 }),
    task('child', { parent_id: 'open' }),
  ])

  assert.deepEqual(visibleRootTasks(index, false).map((item) => item.id), ['open', 'finished'])
  assert.deepEqual(visibleRootTasks(index, true).map((item) => item.id), ['open'])
})
