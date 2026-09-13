/**
 * Sample tasks for the surfaces that run without a database: the public
 * /demo page and the local no-Supabase mode on /plan.
 *
 * Kept out of the pages so a change to `TaskRecord` updates one place, and
 * so neither page has a block of literal data buried in its markup.
 */

import type { TaskRecord } from './types'

function sampleTask(task: Omit<TaskRecord, 'force_completed' | 'group_name'>): TaskRecord {
  return { force_completed: false, group_name: null, ...task }
}

/** Tasks shown on the public demo page. */
export const DEMO_TASKS: TaskRecord[] = [
  sampleTask({
    id: 'demo-root-1',
    user_id: 'demo-user',
    parent_id: null,
    blocking_task_id: null,
    title: 'Launch TaskTrasker v1',
    status: 'in_progress',
    due_at: null,
    sort_order: 0,
    created_at: '2026-01-01T00:00:00.000Z',
    updated_at: '2026-01-01T00:00:00.000Z',
  }),
  sampleTask({
    id: 'demo-child-1',
    user_id: 'demo-user',
    parent_id: 'demo-root-1',
    blocking_task_id: null,
    title: 'Build auth + onboarding',
    status: 'todo',
    due_at: null,
    sort_order: 0,
    created_at: '2026-01-01T00:01:00.000Z',
    updated_at: '2026-01-01T00:01:00.000Z',
  }),
  sampleTask({
    id: 'demo-child-2',
    user_id: 'demo-user',
    parent_id: 'demo-root-1',
    blocking_task_id: 'demo-child-1',
    title: 'Finalize task tree interactions',
    status: 'blocked',
    due_at: null,
    sort_order: 1,
    created_at: '2026-01-01T00:02:00.000Z',
    updated_at: '2026-01-01T00:02:00.000Z',
  }),
]

/** Tasks shown on /plan when Supabase env vars are absent and local mode is on. */
export const LOCAL_MODE_TASKS: TaskRecord[] = [
  sampleTask({
    id: 'local-root-1',
    user_id: 'local-user',
    parent_id: null,
    blocking_task_id: null,
    title: 'Local mode onboarding',
    status: 'in_progress',
    due_at: null,
    sort_order: 0,
    created_at: '2026-01-01T00:00:00.000Z',
    updated_at: '2026-01-01T00:00:00.000Z',
  }),
  sampleTask({
    id: 'local-child-1',
    user_id: 'local-user',
    parent_id: 'local-root-1',
    blocking_task_id: null,
    title: 'Try drag + drop and blockers',
    status: 'todo',
    due_at: null,
    sort_order: 0,
    created_at: '2026-01-01T00:01:00.000Z',
    updated_at: '2026-01-01T00:01:00.000Z',
  }),
]
