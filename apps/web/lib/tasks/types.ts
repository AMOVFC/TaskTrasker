/**
 * Shared task types.
 *
 * These live in lib/ rather than next to a component so that a page, a hook
 * or a view can describe a task without importing the workspace component.
 */

export type TaskStatus = 'todo' | 'in_progress' | 'blocked' | 'delayed' | 'done'

/** A task row exactly as stored in Supabase and returned by /api/tasks. */
export type TaskRecord = {
  id: string
  user_id: string
  parent_id: string | null
  blocking_task_id: string | null
  title: string
  status: TaskStatus
  force_completed: boolean
  due_at: string | null
  sort_order: number
  group_name: string | null
  created_at: string
  updated_at: string
}

/** Where a dragged task lands relative to its drop target. */
export type DropPosition = 'before' | 'inside'

/** Tasks indexed by `parent_id`, with root-level tasks under the 'root' key. */
export type TasksByParent = Record<string, TaskRecord[]>

/** Tasks indexed by id. */
export type TasksById = Record<string, TaskRecord>
