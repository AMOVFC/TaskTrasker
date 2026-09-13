'use client'

import { createContext, useContext, type ReactNode } from 'react'

import type { TaskStore } from '../../hooks/use-task-store'
import type { useWorkspacePreferences } from '../../hooks/use-workspace-preferences'
import type { TaskRecord } from '../../lib/tasks/types'

/**
 * Everything a workspace view may read or call.
 *
 * Views pull what they need off this context instead of receiving props, so
 * adding state for one view never changes another view's signature — which
 * is what lets separate views be built on separate branches without
 * colliding on a shared props type.
 */
export type WorkspaceContextValue = {
  store: TaskStore
  preferences: ReturnType<typeof useWorkspacePreferences>
  /** Tasks after the "hide completed" filter; most views render these. */
  visibleTasks: TaskRecord[]
  /** True on the dev host, where task ids and Supabase wording are shown. */
  showDeveloperMetadata: boolean
  /** Per-task draft description text, keyed by task id (client-only). */
  descriptions: Record<string, string>
  setDescription: (taskId: string, value: string) => void
  /** Whether a task's due date is driven by its text rather than hand-set. */
  isDueDateLocked: (taskId: string) => boolean
  toggleDueDateLock: (taskId: string) => void
  /** Id of the task currently being dragged, if any. */
  dragTaskId: string | null
  setDragTaskId: (taskId: string | null) => void
}

const WorkspaceContext = createContext<WorkspaceContextValue | null>(null)

export function WorkspaceProvider({ value, children }: { value: WorkspaceContextValue; children: ReactNode }) {
  return <WorkspaceContext.Provider value={value}>{children}</WorkspaceContext.Provider>
}

/** Read the workspace context. Throws if used outside the provider. */
export function useWorkspace(): WorkspaceContextValue {
  const context = useContext(WorkspaceContext)
  if (!context) {
    throw new Error('useWorkspace must be used inside a WorkspaceProvider.')
  }
  return context
}
