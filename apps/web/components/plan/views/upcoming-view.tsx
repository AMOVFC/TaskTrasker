'use client'

import { groupByUpcoming } from '../../../lib/tasks/grouping.mjs'
import type { TaskRecord } from '../../../lib/tasks/types'
import TaskSummaryCard from '../task-summary-card'
import { useWorkspace } from '../workspace-context'

/** Tasks bucketed by urgency: overdue, today, this week, later, unscheduled. */
export default function UpcomingView() {
  const { visibleTasks } = useWorkspace()
  const buckets = groupByUpcoming(visibleTasks) as { id: string; label: string; tasks: TaskRecord[] }[]

  return (
    <div className="grid gap-3 md:grid-cols-2">
      {buckets.map((bucket) => (
        <section key={bucket.id} className="space-y-2 rounded-lg border border-slate-800 bg-slate-900/50 p-3">
          <h3 className="text-sm font-semibold text-white">{bucket.label}</h3>
          {bucket.tasks.length ? (
            <div className="space-y-2">
              {bucket.tasks.map((task) => (
                <TaskSummaryCard key={task.id} task={task} />
              ))}
            </div>
          ) : (
            <p className="text-xs text-slate-500">No tasks in this bucket.</p>
          )}
        </section>
      ))}
    </div>
  )
}
