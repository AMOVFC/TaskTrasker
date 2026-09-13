'use client'

import { TASK_STATUS_VALUES } from '../../../lib/tasks/constants.mjs'
import { orderTasks } from '../../../lib/tasks/ordering.mjs'
import type { TaskRecord, TaskStatus } from '../../../lib/tasks/types'
import TaskSummaryCard from '../task-summary-card'
import { useWorkspace } from '../workspace-context'

/** Kanban-style swimlanes, one per status. */
export default function StatusBoardView() {
  const { visibleTasks } = useWorkspace()

  return (
    <div className="grid gap-3 lg:grid-cols-5">
      {(TASK_STATUS_VALUES as readonly TaskStatus[]).map((status) => {
        const laneTasks = orderTasks(visibleTasks.filter((task) => task.status === status)) as TaskRecord[]

        return (
          <section key={status} className="space-y-2 rounded-lg border border-slate-800 bg-slate-900/60 p-3">
            <h3 className="text-sm font-semibold capitalize text-white">{status.replace('_', ' ')}</h3>
            {laneTasks.length ? (
              <div className="space-y-2">
                {laneTasks.map((task) => (
                  <TaskSummaryCard key={task.id} task={task} />
                ))}
              </div>
            ) : (
              <p className="text-xs text-slate-500">No tasks in this lane.</p>
            )}
          </section>
        )
      })}
    </div>
  )
}
