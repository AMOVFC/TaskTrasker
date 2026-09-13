'use client'

import { useMemo } from 'react'

import { groupByKeyword, visibleRootTasks } from '../../../lib/tasks/grouping.mjs'
import { ROOT_KEY } from '../../../lib/tasks/ordering.mjs'
import type { TaskRecord } from '../../../lib/tasks/types'
import TaskTreeNode from '../task-tree-node'
import { useWorkspace } from '../workspace-context'

/**
 * The default drag-and-drop tree, optionally split into auto-detected
 * keyword groups.
 */
export default function ManualView() {
  const { store, preferences, dragTaskId } = useWorkspace()
  const { hideCompleted, groupByKeyword: isGrouped } = preferences
  const { childrenByParent, actions } = store

  const keywordGroups = useMemo(() => {
    if (!isGrouped) return { groups: {} as Record<string, TaskRecord[]>, ungrouped: [] as TaskRecord[] }
    return groupByKeyword(visibleRootTasks(childrenByParent, hideCompleted)) as {
      groups: Record<string, TaskRecord[]>
      ungrouped: TaskRecord[]
    }
  }, [childrenByParent, hideCompleted, isGrouped])

  /** Render a branch, optionally restricted to a set of ids at the top level. */
  const renderBranch = (parentId: string | null, depth = 0, filterIds?: Set<string>) =>
    (childrenByParent[parentId ?? ROOT_KEY] ?? [])
      .filter((task: TaskRecord) => !filterIds || filterIds.has(task.id))
      .filter((task: TaskRecord) => !hideCompleted || task.status !== 'done')
      .map((task: TaskRecord) => (
        <TaskTreeNode key={task.id} task={task} depth={depth}>
          {renderBranch(task.id, depth + 1)}
        </TaskTreeNode>
      ))

  const groupEntries = Object.entries(keywordGroups.groups)

  return (
    <>
      <div
        className="rounded border border-dashed border-slate-700 p-2 text-xs text-slate-400"
        onDragOver={(event) => event.preventDefault()}
        onDrop={(event) => {
          event.preventDefault()
          if (!dragTaskId) return
          void actions.moveTask(dragTaskId, null, (childrenByParent[ROOT_KEY] ?? []).length)
        }}
      >
        Drop here to move a task to the root level
      </div>

      {isGrouped && groupEntries.length > 0 ? (
        <div className="space-y-4">
          {groupEntries.map(([keyword, groupTasks]) => (
            <KeywordGroup
              key={keyword}
              label={keyword}
              labelClassName="bg-cyan-500/10 text-cyan-300"
              borderClassName="border-cyan-500/20"
              count={groupTasks.length}
            >
              {renderBranch(null, 0, new Set(groupTasks.map((task) => task.id)))}
            </KeywordGroup>
          ))}
          {keywordGroups.ungrouped.length > 0 ? (
            <KeywordGroup
              label="Other"
              labelClassName="bg-slate-700/50 text-slate-400"
              borderClassName="border-slate-700/50"
              count={keywordGroups.ungrouped.length}
            >
              {renderBranch(null, 0, new Set(keywordGroups.ungrouped.map((task) => task.id)))}
            </KeywordGroup>
          ) : null}
        </div>
      ) : (
        <div className="space-y-2">{renderBranch(null)}</div>
      )}
    </>
  )
}

function KeywordGroup({
  label,
  labelClassName,
  borderClassName,
  count,
  children,
}: {
  label: string
  labelClassName: string
  borderClassName: string
  count: number
  children: React.ReactNode
}) {
  return (
    <div className="space-y-2">
      <h3 className="flex items-center gap-2 text-sm font-medium text-slate-300">
        <span className={`rounded px-2 py-0.5 text-xs ${labelClassName}`}>{label}</span>
        <span className="text-xs text-slate-500">
          {count} task{count === 1 ? '' : 's'}
        </span>
      </h3>
      <div className={`space-y-2 border-l-2 pl-3 ${borderClassName}`}>{children}</div>
    </div>
  )
}
