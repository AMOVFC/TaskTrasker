'use client'

import { visibleRootTasks } from '../../../lib/tasks/grouping.mjs'
import type { TaskRecord } from '../../../lib/tasks/types'
import { useWorkspace } from '../workspace-context'

/** How many subtasks a card lists before collapsing to "+N more". */
const MAX_CHILDREN_PER_CARD = 4

/** Network-style cards: one per root task, previewing its subtasks. */
export default function WebLayoutView() {
  const { store, preferences } = useWorkspace()
  const { hideCompleted } = preferences
  const rootTasks = visibleRootTasks(store.childrenByParent, hideCompleted) as TaskRecord[]

  return (
    <section className="space-y-3 rounded-lg border border-slate-800 bg-slate-900/50 p-3">
      <h3 className="text-sm font-semibold text-white">Web layout</h3>
      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {rootTasks.map((task) => {
          const visibleChildren = (store.childrenByParent[task.id] ?? []).filter(
            (child) => !hideCompleted || child.status !== 'done',
          )
          const childCount = visibleChildren.length

          return (
            <article key={task.id} className="rounded-lg border border-cyan-500/30 bg-slate-950/80 p-3">
              <div className="flex items-center justify-between">
                <p className="text-sm font-semibold text-cyan-100">{task.title}</p>
                <span className="text-[10px] uppercase tracking-wide text-slate-400">
                  {task.status.replace('_', ' ')}
                </span>
              </div>
              <p className="mt-1 text-xs text-slate-400">{childCount} linked subtasks</p>
              <div className="mt-2 space-y-2">
                {visibleChildren.slice(0, MAX_CHILDREN_PER_CARD).map((child) => (
                  <div
                    key={child.id}
                    className="rounded border border-slate-700 bg-slate-900 px-2 py-1 text-xs text-slate-200"
                  >
                    {child.title}
                  </div>
                ))}
                {childCount > MAX_CHILDREN_PER_CARD ? (
                  <p className="text-xs text-slate-500">+{childCount - MAX_CHILDREN_PER_CARD} more</p>
                ) : null}
              </div>
            </article>
          )
        })}
      </div>
    </section>
  )
}
