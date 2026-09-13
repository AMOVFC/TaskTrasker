'use client'

import { useCallback, useEffect } from 'react'

import { usePersistedBoolean, usePersistedState } from './use-persisted-state'
import { DEFAULT_VIEW_ID, isViewId, type WorkspaceViewId } from '../components/plan/views/registry'

export type RetentionDays = 7 | 30 | 90

const RETENTION_OPTIONS: RetentionDays[] = [7, 30, 90]

/**
 * The user's workspace display preferences, each persisted to localStorage.
 *
 * Adding a preference is one entry here plus one control in the toolbar —
 * it does not touch the task store, any view, or the workspace shell.
 */
export function useWorkspacePreferences() {
  const parseView = useCallback((stored: string) => (isViewId(stored) ? stored : undefined), [])
  const parseRetention = useCallback((stored: string) => {
    const parsed = Number(stored) as RetentionDays
    return RETENTION_OPTIONS.includes(parsed) ? parsed : undefined
  }, [])

  const [activeView, setActiveView] = usePersistedState<WorkspaceViewId>(
    'tasktasker-plan-active-view',
    DEFAULT_VIEW_ID,
    parseView,
  )
  const [isWideScreen, setIsWideScreen] = usePersistedBoolean('tasktasker-plan-wide-screen')
  const [hideCompleted, setHideCompleted] = usePersistedBoolean('tasktasker-plan-hide-completed')
  const [groupByKeyword, setGroupByKeyword] = usePersistedBoolean('tasktasker-plan-group-by-keyword')
  const [completedRetentionDays, setCompletedRetentionDays] = usePersistedState<RetentionDays>(
    'tasktasker-plan-retention-days',
    30,
    parseRetention,
  )

  // Wide mode is a page-level layout switch, so it is published on the root
  // element for CSS to pick up rather than threaded through every component.
  useEffect(() => {
    if (typeof window === 'undefined') return
    document.documentElement.dataset.planWide = isWideScreen ? 'true' : 'false'

    return () => {
      delete document.documentElement.dataset.planWide
    }
  }, [isWideScreen])

  return {
    activeView,
    setActiveView,
    isWideScreen,
    setIsWideScreen,
    hideCompleted,
    setHideCompleted,
    groupByKeyword,
    setGroupByKeyword,
    completedRetentionDays,
    setCompletedRetentionDays,
    retentionOptions: RETENTION_OPTIONS,
  }
}
