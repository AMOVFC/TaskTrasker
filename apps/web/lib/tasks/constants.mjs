/**
 * Single source of truth for the task vocabulary shared by the API layer,
 * the server-rendered pages and the client workspace.
 *
 * Anything that both reads and writes tasks imports from here, so adding a
 * status or a column is one edit rather than a hunt through every surface.
 */

/** Every status a task may hold, in display order. */
export const TASK_STATUS_VALUES = Object.freeze(['todo', 'in_progress', 'blocked', 'delayed', 'done'])

/**
 * Columns selected whenever tasks are read, whether by a route handler or
 * directly by a server component. Keeping one string here stops the two
 * paths drifting into returning different shapes.
 */
export const TASK_SELECT_FIELDS =
  'id,user_id,parent_id,blocking_task_id,title,status,force_completed,due_at,sort_order,group_name,created_at,updated_at'

/** Ordering used by the "Sorted" view: most-urgent status first. */
export const STATUS_PRIORITY = Object.freeze({
  blocked: 0,
  in_progress: 1,
  todo: 2,
  delayed: 3,
  done: 4,
})

/**
 * Turn a stored status into a human label ('in_progress' -> 'In progress').
 *
 * @param {string} status
 * @returns {string}
 */
export function formatStatusLabel(status) {
  return status
    .split('_')
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ')
}
