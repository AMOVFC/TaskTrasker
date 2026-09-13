import assert from 'node:assert/strict'
import test from 'node:test'

import {
  canMarkComplete,
  descendantsDone,
  indexById,
  indexByParent,
  isDescendant,
  orderTasks,
  planMove,
  ROOT_KEY,
} from '../lib/tasks/ordering.mjs'

function task(id, overrides = {}) {
  return {
    id,
    parent_id: null,
    blocking_task_id: null,
    status: 'todo',
    title: id,
    sort_order: 0,
    created_at: `2026-01-01T00:00:0${id.length}.000Z`,
    ...overrides,
  }
}

/** Render a move plan as `id:parent:order` strings for readable assertions. */
function describePlan(plan) {
  return plan.map((item) => `${item.id}:${item.parent_id ?? 'root'}:${item.sort_order}`).sort()
}

test('orderTasks sorts by sort_order then created_at, without mutating', () => {
  const input = [
    task('c', { sort_order: 1, created_at: '2026-01-01T00:00:03.000Z' }),
    task('a', { sort_order: 0, created_at: '2026-01-01T00:00:01.000Z' }),
    task('b', { sort_order: 1, created_at: '2026-01-01T00:00:02.000Z' }),
  ]

  assert.deepEqual(orderTasks(input).map((item) => item.id), ['a', 'b', 'c'])
  assert.deepEqual(input.map((item) => item.id), ['c', 'a', 'b'])
})

test('indexByParent groups under ROOT_KEY and orders each bucket', () => {
  const tasks = [
    task('child-b', { parent_id: 'root-1', sort_order: 1 }),
    task('child-a', { parent_id: 'root-1', sort_order: 0 }),
    task('root-1'),
  ]

  const index = indexByParent(tasks)
  assert.deepEqual(index[ROOT_KEY].map((item) => item.id), ['root-1'])
  assert.deepEqual(index['root-1'].map((item) => item.id), ['child-a', 'child-b'])
})

test('indexById keys every task', () => {
  const index = indexById([task('a'), task('b')])
  assert.deepEqual(Object.keys(index).sort(), ['a', 'b'])
})

test('descendantsDone requires the whole subtree to be done', () => {
  const done = indexByParent([
    task('parent'),
    task('child', { parent_id: 'parent', status: 'done' }),
    task('grandchild', { parent_id: 'child', status: 'done' }),
  ])
  assert.equal(descendantsDone(done, 'parent'), true)

  const openGrandchild = indexByParent([
    task('parent'),
    task('child', { parent_id: 'parent', status: 'done' }),
    task('grandchild', { parent_id: 'child', status: 'todo' }),
  ])
  assert.equal(descendantsDone(openGrandchild, 'parent'), false)
})

test('a leaf task has no outstanding descendants', () => {
  assert.equal(descendantsDone(indexByParent([task('leaf')]), 'leaf'), true)
})

test('isDescendant walks the whole subtree', () => {
  const index = indexByParent([
    task('a'),
    task('b', { parent_id: 'a' }),
    task('c', { parent_id: 'b' }),
    task('unrelated'),
  ])

  assert.equal(isDescendant(index, 'c', 'a'), true)
  assert.equal(isDescendant(index, 'a', 'c'), false)
  assert.equal(isDescendant(index, 'unrelated', 'a'), false)
})

test('canMarkComplete blocks on unfinished subtasks', () => {
  const tasks = [task('parent'), task('child', { parent_id: 'parent' })]
  const indexes = { childrenByParent: indexByParent(tasks), taskById: indexById(tasks) }

  const result = canMarkComplete(indexes.taskById.parent, indexes)
  assert.equal(result.ok, false)
  assert.match(result.message, /nested subtasks/)
})

test('canMarkComplete blocks on an unfinished blocker and names it', () => {
  const tasks = [task('blocked-task', { blocking_task_id: 'blocker' }), task('blocker', { title: 'Ship the API' })]
  const indexes = { childrenByParent: indexByParent(tasks), taskById: indexById(tasks) }

  const result = canMarkComplete(indexes.taskById['blocked-task'], indexes)
  assert.equal(result.ok, false)
  assert.match(result.message, /Ship the API/)
})

test('canMarkComplete blocks when the blocker has been deleted', () => {
  const tasks = [task('orphan', { blocking_task_id: 'missing' })]
  const indexes = { childrenByParent: indexByParent(tasks), taskById: indexById(tasks) }

  const result = canMarkComplete(indexes.taskById.orphan, indexes)
  assert.equal(result.ok, false)
  assert.match(result.message, /no longer exists/)
})

test('canMarkComplete allows a leaf with a finished blocker', () => {
  const tasks = [task('ready', { blocking_task_id: 'blocker' }), task('blocker', { status: 'done' })]
  const indexes = { childrenByParent: indexByParent(tasks), taskById: indexById(tasks) }

  assert.deepEqual(canMarkComplete(indexes.taskById.ready, indexes), { ok: true })
})

test('planMove reorders siblings when a task moves within its parent', () => {
  const tasks = [task('a', { sort_order: 0 }), task('b', { sort_order: 1 }), task('c', { sort_order: 2 })]
  const plan = planMove({
    task: tasks[2],
    childrenByParent: indexByParent(tasks),
    taskById: indexById(tasks),
    targetParentId: null,
    targetSortOrder: 0,
    nowIso: 'T',
  })

  assert.deepEqual(describePlan(plan), ['a:root:1', 'b:root:2', 'c:root:0'])
})

test('planMove reparents and renumbers both sibling lists', () => {
  const tasks = [
    task('parent', { sort_order: 0 }),
    task('mover', { sort_order: 1 }),
    task('trailing', { sort_order: 2 }),
    task('existing-child', { parent_id: 'parent', sort_order: 0 }),
  ]

  const plan = planMove({
    task: tasks[1],
    childrenByParent: indexByParent(tasks),
    taskById: indexById(tasks),
    targetParentId: 'parent',
    targetSortOrder: 1,
    nowIso: 'T',
  })

  assert.deepEqual(describePlan(plan), ['mover:parent:1', 'trailing:root:1'])
})

test('planMove clamps an out-of-range target index', () => {
  const tasks = [task('a', { sort_order: 0 }), task('b', { sort_order: 1 })]
  const plan = planMove({
    task: tasks[0],
    childrenByParent: indexByParent(tasks),
    taskById: indexById(tasks),
    targetParentId: null,
    targetSortOrder: 99,
    nowIso: 'T',
  })

  assert.deepEqual(describePlan(plan), ['a:root:1', 'b:root:0'])
})

test('planMove returns nothing when the position is unchanged', () => {
  const tasks = [task('a', { sort_order: 0 }), task('b', { sort_order: 1 })]
  const plan = planMove({
    task: tasks[0],
    childrenByParent: indexByParent(tasks),
    taskById: indexById(tasks),
    targetParentId: null,
    targetSortOrder: 0,
    nowIso: 'T',
  })

  assert.deepEqual(plan, [])
})

test('planMove stamps the moved task with the supplied timestamp', () => {
  const tasks = [task('a', { sort_order: 0 }), task('b', { sort_order: 1 })]
  const plan = planMove({
    task: tasks[1],
    childrenByParent: indexByParent(tasks),
    taskById: indexById(tasks),
    targetParentId: 'a',
    targetSortOrder: 0,
    nowIso: '2026-04-10T00:00:00.000Z',
  })

  const moved = plan.find((item) => item.id === 'b')
  assert.equal(moved.updated_at, '2026-04-10T00:00:00.000Z')
})

test('planMove never assigns the same sort_order twice within a parent', () => {
  const tasks = [task('a', { sort_order: 0 }), task('b', { sort_order: 1 }), task('c', { sort_order: 2 })]
  const taskById = indexById(tasks)

  for (let targetSortOrder = 0; targetSortOrder < 3; targetSortOrder += 1) {
    for (const moved of tasks) {
      const plan = planMove({
        task: moved,
        childrenByParent: indexByParent(tasks),
        taskById,
        targetParentId: null,
        targetSortOrder,
        nowIso: 'T',
      })

      const applied = tasks.map((item) => plan.find((update) => update.id === item.id) ?? item)
      const orders = applied.map((item) => item.sort_order).sort()
      assert.deepEqual(orders, [0, 1, 2], `moving ${moved.id} to index ${targetSortOrder} produced ${orders}`)
    }
  }
})
