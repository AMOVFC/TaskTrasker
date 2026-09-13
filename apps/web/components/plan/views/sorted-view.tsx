'use client'

import { STATUS_PRIORITY } from '../../../lib/tasks/constants.mjs'
import type { TaskRecord } from '../../../lib/tasks/types'
import TaskSummaryCard from '../task-summary-card'
import { useWorkspace } from '../workspace-context'

/** Every task in one list, most-urgent status first. */
export default function SortedView() {
  const { visibleTasks } = useWorkspace()
  const priority = STATUS_PRIORITY as Record<TaskRecord['status'], number>

  const sorted = [...visibleTasks].sort((a, b) => {
    if (priority[a.status] !== priority[b.status]) return priority[a.status] - priority[b.status]
    if (a.sort_order !== b.sort_order) return a.sort_order - b.sort_order
    return a.created_at.localeCompare(b.created_at)
  })

  return (
    <section className="space-y-2 rounded-lg border border-slate-800 bg-slate-900/50 p-3">
      <h3 className="text-sm font-semibold text-white">Status priority order</h3>
      <p className="text-xs text-slate-400">Blocked → In progress → To do → Delayed → Done</p>
      <div className="space-y-2">
        {sorted.map((task) => (
          <TaskSummaryCard key={task.id} task={task} />
        ))}
      </div>
    </section>
  )
}
