'use client'

import { formatDueDate } from '../../lib/tasks/due-date.mjs'
import type { TaskRecord } from '../../lib/tasks/types'
import { useWorkspace } from './workspace-context'

/**
 * Read-only task card used by every non-manual view.
 *
 * Views that only display tasks share this so their look stays consistent;
 * the interactive row lives in `task-tree-node.tsx`.
 */
export default function TaskSummaryCard({ task }: { task: TaskRecord }) {
  const { store } = useWorkspace()
  const blockedBy = task.blocking_task_id ? store.taskById[task.blocking_task_id] : null
  const parsedDue = formatDueDate(task.due_at)

  return (
    <article className="rounded-md border border-slate-700 bg-slate-950/80 p-3 text-sm">
      <p className={`font-medium ${task.status === 'done' ? 'text-slate-500 line-through' : 'text-slate-100'}`}>
        {task.title}
      </p>
      <div className="mt-2 space-y-1 text-xs text-slate-400">
        <p>Status: {task.status.replace('_', ' ')}</p>
        {parsedDue ? <p>Due: {parsedDue}</p> : <p>No due date</p>}
        {blockedBy ? <p className="text-amber-300">Blocked by: {blockedBy.title}</p> : null}
      </div>
    </article>
  )
}
