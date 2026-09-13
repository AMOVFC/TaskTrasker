'use client'

import { useMemo } from 'react'

import { formatDateInputValue } from '../../../lib/tasks/due-date.mjs'
import { buildMonthGrid, groupByDueDate } from '../../../lib/tasks/grouping.mjs'
import type { TaskRecord } from '../../../lib/tasks/types'
import { useWorkspace } from '../workspace-context'

const WEEKDAY_LABELS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

/** How many task chips fit in a day cell before collapsing to "+N more". */
const MAX_CHIPS_PER_DAY = 3

/**
 * Month grid of due dates. The month shown is the one holding the earliest
 * dated task, falling back to the current month when nothing is scheduled.
 */
export default function CalendarView() {
  const { visibleTasks } = useWorkspace()

  const tasksByDueDate = useMemo(() => groupByDueDate(visibleTasks) as Record<string, TaskRecord[]>, [visibleTasks])

  const { monthSeed, cells } = useMemo(() => {
    const earliestKey = Object.keys(tasksByDueDate).sort()[0]
    const seed = earliestKey ? new Date(`${earliestKey}T00:00:00`) : new Date()
    return { monthSeed: seed, cells: buildMonthGrid(seed) as { key: string; date: Date | null }[] }
  }, [tasksByDueDate])

  return (
    <section className="space-y-3 rounded-lg border border-slate-800 bg-slate-900/50 p-3">
      <h3 className="text-sm font-semibold text-white">
        {monthSeed.toLocaleString(undefined, { month: 'long', year: 'numeric' })}
      </h3>
      <div className="grid grid-cols-7 gap-2 text-center text-xs text-slate-400">
        {WEEKDAY_LABELS.map((label) => (
          <p key={label}>{label}</p>
        ))}
      </div>
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-7">
        {cells.map((cell) => {
          if (!cell.date) {
            return <div key={cell.key} className="hidden rounded border border-transparent p-2 lg:block" />
          }

          const dayTasks = tasksByDueDate[formatDateInputValue(cell.date)] ?? []

          return (
            <div key={cell.key} className="min-h-24 rounded border border-slate-800 bg-slate-950/70 p-2">
              <p className="text-xs font-semibold text-slate-300">{cell.date.getDate()}</p>
              <div className="mt-1 space-y-1">
                {dayTasks.slice(0, MAX_CHIPS_PER_DAY).map((task) => (
                  <p key={task.id} className="truncate rounded bg-cyan-500/10 px-1 py-0.5 text-xs text-cyan-200">
                    {task.title}
                  </p>
                ))}
                {dayTasks.length > MAX_CHIPS_PER_DAY ? (
                  <p className="text-xs text-slate-500">+{dayTasks.length - MAX_CHIPS_PER_DAY} more</p>
                ) : null}
              </div>
            </div>
          )
        })}
      </div>
    </section>
  )
}
