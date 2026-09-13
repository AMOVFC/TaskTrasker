'use client'

import { useState } from 'react'

import { formatStatusLabel, TASK_STATUS_VALUES } from '../../lib/tasks/constants.mjs'
import { dateInputValueToIso, formatDateInputValue, formatDueDate, parseDueDateFromDescription } from '../../lib/tasks/due-date.mjs'
import type { TaskRecord, TaskStatus } from '../../lib/tasks/types'
import { DropdownButton, DropdownOption, ToggleSwitch } from './ui'
import { useWorkspace } from './workspace-context'

/**
 * One interactive task row in the manual view, plus its subtree.
 *
 * This is the only component that mutates a task directly, so the status,
 * blocker, due-date and subtask controls all live here rather than being
 * spread across the workspace.
 */
export default function TaskTreeNode({
  task,
  depth,
  children,
}: {
  task: TaskRecord
  depth: number
  /** The rendered subtree, supplied by the view so recursion stays in one place. */
  children?: React.ReactNode
}) {
  const {
    store,
    showDeveloperMetadata,
    descriptions,
    setDescription,
    isDueDateLocked,
    toggleDueDateLock,
    setDragTaskId,
    dragTaskId,
  } = useWorkspace()
  const { actions, pending, taskById, tasks } = store

  const [isEditingTitle, setIsEditingTitle] = useState(false)
  const [titleDraft, setTitleDraft] = useState(task.title)
  const [childTitle, setChildTitle] = useState('')

  const blockedBy = task.blocking_task_id ? taskById[task.blocking_task_id] : null
  const isDone = task.status === 'done'
  const locked = isDueDateLocked(task.id)
  const description = descriptions[task.id] ?? ''

  const commitTitle = () => {
    setIsEditingTitle(false)
    void actions.updateTaskTitle(task.id, titleDraft, { description, dueDateLocked: locked })
  }

  const addSubtask = () => {
    const title = childTitle
    setChildTitle('')
    void actions.createTask(title, task)
  }

  return (
    <div className="space-y-2">
      <div
        onDragOver={(event) => event.preventDefault()}
        onDrop={(event) => {
          event.preventDefault()
          actions.dropTask(dragTaskId, task, 'before')
        }}
        className="h-1 rounded bg-transparent hover:bg-cyan-700/60"
      />
      <div
        draggable
        onDragStart={() => setDragTaskId(task.id)}
        onDragEnd={() => setDragTaskId(null)}
        onDragOver={(event) => event.preventDefault()}
        onDrop={(event) => {
          event.preventDefault()
          actions.dropTask(dragTaskId, task, 'inside')
        }}
        className={`rounded-lg border border-slate-700 ${isDone ? 'bg-slate-900/50 p-2' : 'bg-slate-950/80 p-3'}`}
        style={{ marginLeft: `${depth * 20}px` }}
      >
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0 flex-1">
            {isEditingTitle ? (
              <input
                autoFocus
                value={titleDraft}
                onChange={(event) => setTitleDraft(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter') {
                    event.preventDefault()
                    commitTitle()
                  }
                  if (event.key === 'Escape') {
                    setIsEditingTitle(false)
                  }
                }}
                onBlur={commitTitle}
                className="w-full rounded border border-cyan-500/40 bg-slate-900 px-2 py-1 text-sm font-medium text-slate-100 focus:border-cyan-500 focus:ring-1 focus:ring-cyan-500/50"
              />
            ) : (
              <p className={`font-medium ${isDone ? 'text-slate-500 line-through' : 'text-slate-100'}`}>{task.title}</p>
            )}
            {showDeveloperMetadata ? <p className="text-xs text-slate-500">{task.id}</p> : null}
            {blockedBy ? <p className="text-xs text-amber-300">Blocked by: {blockedBy.title}</p> : null}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {!isDone ? (
              <button
                type="button"
                onClick={() => {
                  setTitleDraft(task.title)
                  setIsEditingTitle(true)
                }}
                title="Edit title"
                className="rounded border border-slate-700 bg-slate-950 px-2 py-1 text-xs text-slate-300 transition-colors hover:bg-slate-800 hover:text-slate-100"
              >
                Edit
              </button>
            ) : null}

            <DropdownButton label={`Status: ${formatStatusLabel(task.status)}`}>
              {(TASK_STATUS_VALUES as readonly TaskStatus[]).map((status) => (
                <DropdownOption
                  key={status}
                  active={task.status === status}
                  onSelect={() => void actions.updateTaskStatus(task, status)}
                >
                  {formatStatusLabel(status)}
                </DropdownOption>
              ))}
            </DropdownButton>

            <DropdownButton
              label={`Blocker: ${blockedBy ? blockedBy.title : 'None'}`}
              title={blockedBy ? blockedBy.title : 'None'}
              labelClassName="max-w-40 truncate"
              menuClassName="max-h-60 w-56 overflow-auto"
            >
              <DropdownOption active={!task.blocking_task_id} onSelect={() => void actions.updateBlocker(task, '')}>
                No blocker
              </DropdownOption>
              {tasks
                .filter((candidate) => candidate.id !== task.id)
                .map((candidate) => (
                  <DropdownOption
                    key={candidate.id}
                    active={task.blocking_task_id === candidate.id}
                    onSelect={() => void actions.updateBlocker(task, candidate.id)}
                  >
                    {candidate.title}
                  </DropdownOption>
                ))}
            </DropdownButton>

            <DropdownButton label="Done ✓" tone="positive" onLabelClick={() => void actions.completeTask(task, false)}>
              <DropdownOption tone="warning" onSelect={() => void actions.completeTask(task, true)}>
                Force complete
              </DropdownOption>
              <DropdownOption tone="danger" onSelect={() => void actions.deleteTask(task)}>
                Delete
              </DropdownOption>
            </DropdownButton>
          </div>
        </div>

        {!isDone ? (
          <>
            <div className="mt-3 space-y-2">
              <label className="text-xs text-slate-400">
                {showDeveloperMetadata
                  ? 'Description (parses dates like 2026-03-01, 03/01/2026, or "due: March 1, 2026")'
                  : 'Description'}
              </label>
              <textarea
                value={description}
                onChange={(event) => {
                  const value = event.target.value
                  setDescription(task.id, value)
                  if (!locked) return
                  const current = taskById[task.id]
                  if (!current) return
                  actions.previewDueDate(task.id, parseDueDateFromDescription(`${current.title} ${value}`))
                }}
                onBlur={() => {
                  if (!locked) return
                  const current = taskById[task.id]
                  const combined = `${current?.title ?? ''} ${descriptions[task.id] ?? ''}`
                  void actions.updateTaskDueAt(task.id, parseDueDateFromDescription(combined))
                }}
                rows={2}
                placeholder="Add details and include a due date to auto-assign."
                className="w-full rounded border border-slate-700 bg-slate-900 px-2 py-1 text-xs text-slate-100"
              />
              <div className="flex items-center gap-3">
                <div className="flex items-center gap-2">
                  <span className="text-xs text-slate-400">Due date</span>
                  <ToggleSwitch
                    size="md"
                    checked={!locked}
                    onToggle={() => toggleDueDateLock(task.id)}
                    title={locked ? 'Unlock to edit due date' : 'Lock due date'}
                    label={locked ? 'Unlock due date' : 'Lock due date'}
                  />
                  <span className="text-xs text-slate-500">{locked ? 'Locked' : 'Unlocked'}</span>
                </div>
                {locked ? (
                  <span className="text-xs text-slate-400">
                    {formatDueDate(taskById[task.id]?.due_at) ?? 'No due date'}
                  </span>
                ) : (
                  <input
                    type="date"
                    value={formatDateInputValue(taskById[task.id]?.due_at)}
                    onChange={(event) => void actions.updateTaskDueAt(task.id, dateInputValueToIso(event.target.value))}
                    className="rounded border border-slate-700 bg-slate-900 px-2 py-0.5 text-xs text-slate-100"
                  />
                )}
              </div>
            </div>
            <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-center">
              <input
                value={childTitle}
                onChange={(event) => setChildTitle(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key !== 'Enter') return
                  event.preventDefault()
                  addSubtask()
                }}
                placeholder="Add subtask"
                className="w-full rounded border border-slate-700 bg-slate-900 px-2 py-1 text-xs text-slate-100 sm:max-w-xs"
              />
              <button
                type="button"
                onClick={addSubtask}
                className="rounded border border-cyan-500/40 px-2 py-1 text-xs text-cyan-300 hover:bg-cyan-500/10"
              >
                Add subtask
              </button>
            </div>
          </>
        ) : null}

        {task.force_completed ? <p className="mt-2 text-xs text-amber-300">Completed with override.</p> : null}
        {pending[task.id] ? <p className="mt-2 text-xs text-cyan-300">Syncing…</p> : null}
      </div>
      {children}
    </div>
  )
}
