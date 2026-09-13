'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'

import { useCompletedTaskCleanup } from '../../hooks/use-completed-task-cleanup'
import { useDismissDropdowns } from '../../hooks/use-dismiss-dropdowns'
import { useTaskStore, type WorkspaceMode } from '../../hooks/use-task-store'
import { useWorkspacePreferences } from '../../hooks/use-workspace-preferences'
import type { TaskRecord } from '../../lib/tasks/types'
import { getView } from './views/registry'
import { WorkspaceProvider, type WorkspaceContextValue } from './workspace-context'
import WorkspaceToolbar from './workspace-toolbar'

/** Host that shows task ids and Supabase-specific wording. */
const DEVELOPER_HOSTNAME = 'dev.tasktrasker.com'

/**
 * The plan workspace shell.
 *
 * Composes the task store, the user's preferences and the per-task editing
 * state, publishes them on the workspace context, and renders the active
 * view from the registry. It owns no task logic and no view markup of its
 * own, so adding a view or a mutation does not touch this file.
 */
export default function PlanWorkspace({
  userId,
  initialTasks,
  mode = 'supabase',
}: {
  userId: string
  initialTasks: TaskRecord[]
  mode?: WorkspaceMode
}) {
  const showDevDetails = process.env.NODE_ENV !== 'production'

  const store = useTaskStore({ userId, initialTasks, mode, showDevDetails })
  const preferences = useWorkspacePreferences()
  useDismissDropdowns()

  const [newTaskTitle, setNewTaskTitle] = useState('')
  const [descriptions, setDescriptions] = useState<Record<string, string>>({})
  const [dueDateLocked, setDueDateLocked] = useState<Record<string, boolean>>({})
  const [dragTaskId, setDragTaskId] = useState<string | null>(null)
  const [showDeveloperMetadata, setShowDeveloperMetadata] = useState(false)

  useEffect(() => {
    setShowDeveloperMetadata(window.location.hostname === DEVELOPER_HOSTNAME)
  }, [])

  useCompletedTaskCleanup({
    tasks: store.tasks,
    pending: store.pending,
    retentionDays: preferences.completedRetentionDays,
    deleteTask: store.actions.deleteTask,
  })

  const setDescription = useCallback((taskId: string, value: string) => {
    setDescriptions((prev) => ({ ...prev, [taskId]: value }))
  }, [])

  // Due dates track the task text until the user unlocks them, so an unseen
  // task is locked by default.
  const isDueDateLocked = useCallback((taskId: string) => dueDateLocked[taskId] !== false, [dueDateLocked])

  const toggleDueDateLock = useCallback((taskId: string) => {
    setDueDateLocked((prev) => ({ ...prev, [taskId]: prev[taskId] === false }))
  }, [])

  const visibleTasks = useMemo(
    () => store.tasks.filter((task) => !preferences.hideCompleted || task.status !== 'done'),
    [preferences.hideCompleted, store.tasks],
  )

  const contextValue: WorkspaceContextValue = useMemo(
    () => ({
      store,
      preferences,
      visibleTasks,
      showDeveloperMetadata,
      descriptions,
      setDescription,
      isDueDateLocked,
      toggleDueDateLock,
      dragTaskId,
      setDragTaskId,
    }),
    [
      descriptions,
      dragTaskId,
      isDueDateLocked,
      preferences,
      setDescription,
      showDeveloperMetadata,
      store,
      toggleDueDateLock,
      visibleTasks,
    ],
  )

  const submitNewTask = () => {
    const title = newTaskTitle
    void store.actions.createTask(title, null).then((created) => {
      if (created) setNewTaskTitle('')
    })
  }

  const ActiveView = getView(preferences.activeView).Component

  return (
    <WorkspaceProvider value={contextValue}>
      <section className="space-y-3 rounded-xl border border-slate-800 bg-slate-900/70 p-4">
        <div className="space-y-2">
          <h2 className="text-xl font-semibold text-white">
            {mode === 'demo'
              ? 'Demo Tasks (local placeholders)'
              : showDevDetails
                ? 'Signed-in Tasks (Supabase)'
                : 'Signed-in Tasks'}
          </h2>
          <p className="text-sm text-slate-400">
            Drag tasks before/inside each other, assign blockers, and complete with optional force override.
            {mode === 'demo' ? ' Changes stay in-memory for this browser session only.' : ''}
          </p>
        </div>

        <div className="flex flex-col gap-2 sm:flex-row">
          <input
            value={newTaskTitle}
            onChange={(event) => setNewTaskTitle(event.target.value)}
            onKeyDown={(event) => {
              if (event.key !== 'Enter') return
              event.preventDefault()
              submitNewTask()
            }}
            placeholder="Add a task title"
            className="flex-1 rounded-md border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
          />
          <button
            type="button"
            onClick={submitNewTask}
            className="rounded-md bg-cyan-500 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-cyan-400"
          >
            Create task
          </button>
        </div>

        {store.error ? <p className="text-sm text-rose-300">{store.error}</p> : null}

        <WorkspaceToolbar />

        <p className="text-xs text-slate-400">
          Manual drag-and-drop positions stay saved to each task, and you can switch between views anytime without
          losing layout.
        </p>

        <ActiveView />
      </section>
    </WorkspaceProvider>
  )
}
