/**
 * Tree shape, ordering and completion rules for tasks.
 *
 * Pure functions over plain task arrays — no React, no network. Every view
 * and hook derives its structure from here rather than re-deriving indexes
 * inline, so a change to ordering or to the "may this be completed?" rule
 * lands in one file.
 */

/** Key used for root-level tasks in a by-parent index. */
export const ROOT_KEY = 'root'

/**
 * Sort tasks by their manual `sort_order`, breaking ties by creation time so
 * the order is stable across reloads.
 *
 * @template {{ sort_order: number, created_at: string }} T
 * @param {T[]} tasks
 * @returns {T[]} a new sorted array; the input is not mutated
 */
export function orderTasks(tasks) {
  return [...tasks].sort((a, b) => {
    if (a.sort_order !== b.sort_order) return a.sort_order - b.sort_order
    return a.created_at.localeCompare(b.created_at)
  })
}

/**
 * Index tasks by `parent_id`, with root-level tasks under `ROOT_KEY`.
 * Each bucket is ordered.
 *
 * @template {{ id: string, parent_id: string | null, sort_order: number, created_at: string }} T
 * @param {T[]} tasks
 * @returns {Record<string, T[]>}
 */
export function indexByParent(tasks) {
  /** @type {Record<string, T[]>} */
  const map = {}

  for (const task of tasks) {
    const key = task.parent_id ?? ROOT_KEY
    map[key] = map[key] ?? []
    map[key].push(task)
  }

  for (const key of Object.keys(map)) {
    map[key] = orderTasks(map[key])
  }

  return map
}

/**
 * Index tasks by id.
 *
 * @template {{ id: string }} T
 * @param {T[]} tasks
 * @returns {Record<string, T>}
 */
export function indexById(tasks) {
  return Object.fromEntries(tasks.map((task) => [task.id, task]))
}

/**
 * Whether every task beneath `taskId` is done, recursively.
 *
 * @param {Record<string, { id: string, status: string }[]>} childrenByParent
 * @param {string} taskId
 * @returns {boolean}
 */
export function descendantsDone(childrenByParent, taskId) {
  const children = childrenByParent[taskId] ?? []
  return children.every((child) => child.status === 'done' && descendantsDone(childrenByParent, child.id))
}

/**
 * Whether `taskId` is an ancestor of `candidateParentId`. Used to reject a
 * drag that would drop a task inside its own subtree.
 *
 * @param {Record<string, { id: string }[]>} childrenByParent
 * @param {string} candidateParentId
 * @param {string} taskId
 * @returns {boolean}
 */
export function isDescendant(childrenByParent, candidateParentId, taskId) {
  const children = childrenByParent[taskId] ?? []

  for (const child of children) {
    if (child.id === candidateParentId) return true
    if (isDescendant(childrenByParent, candidateParentId, child.id)) return true
  }

  return false
}

/**
 * The rule gating the "Done" button: a task may only complete once its whole
 * subtree is done and its blocker (if any) is resolved. "Force complete"
 * bypasses this deliberately.
 *
 * @param {{ id: string, blocking_task_id: string | null }} task
 * @param {{ childrenByParent: Record<string, { id: string, status: string }[]>, taskById: Record<string, { title: string, status: string }> }} indexes
 * @returns {{ ok: boolean, message?: string }}
 */
export function canMarkComplete(task, { childrenByParent, taskById }) {
  if (!descendantsDone(childrenByParent, task.id)) {
    return { ok: false, message: 'Finish all nested subtasks before completing this task.' }
  }

  if (task.blocking_task_id) {
    const blocker = taskById[task.blocking_task_id]
    if (!blocker) {
      return { ok: false, message: 'The assigned blocking task no longer exists.' }
    }

    if (blocker.status !== 'done') {
      return { ok: false, message: `This task is blocked by: ${blocker.title}` }
    }
  }

  return { ok: true }
}

/**
 * Recompute `sort_order` for a drag-and-drop move, returning only the tasks
 * whose parent or position actually changed.
 *
 * Both the source and destination sibling lists are renumbered from zero so
 * ordering stays dense after the move.
 *
 * @template {{ id: string, parent_id: string | null, sort_order: number, created_at: string }} T
 * @param {object} args
 * @param {T} args.task the task being moved
 * @param {Record<string, T[]>} args.childrenByParent current tree index
 * @param {Record<string, T>} args.taskById current id index
 * @param {string | null} args.targetParentId new parent, or null for root
 * @param {number} args.targetSortOrder desired index among the new siblings
 * @param {string} [args.nowIso] timestamp stamped on the moved task
 * @returns {T[]} tasks needing a persisted update, in no particular order
 */
export function planMove({
  task,
  childrenByParent,
  taskById,
  targetParentId,
  targetSortOrder,
  nowIso = new Date().toISOString(),
}) {
  // Only renumber the old sibling list when the task actually leaves it.
  // Within a single list the destination pass below is authoritative; running
  // both would assign the same sort_order twice and corrupt the manual order.
  const sourceSiblings =
    (task.parent_id ?? null) === (targetParentId ?? null)
      ? []
      : [...(childrenByParent[task.parent_id ?? ROOT_KEY] ?? [])]
          .filter((sibling) => sibling.id !== task.id)
          .map((sibling, index) => ({ ...sibling, sort_order: index }))

  const destinationSiblings = [...(childrenByParent[targetParentId ?? ROOT_KEY] ?? [])].filter(
    (sibling) => sibling.id !== task.id,
  )

  const destinationIndex = Math.max(0, Math.min(targetSortOrder, destinationSiblings.length))
  const movedTask = { ...task, parent_id: targetParentId, sort_order: destinationIndex, updated_at: nowIso }

  destinationSiblings.splice(destinationIndex, 0, movedTask)
  const destinationReordered = destinationSiblings.map((sibling, index) => ({ ...sibling, sort_order: index }))

  const updates = new Map()

  for (const candidate of [...sourceSiblings, ...destinationReordered]) {
    const original = taskById[candidate.id]
    if (original && (original.sort_order !== candidate.sort_order || original.parent_id !== candidate.parent_id)) {
      updates.set(candidate.id, candidate)
    }
  }

  return Array.from(updates.values())
}
