import type { ComponentType } from 'react'

import CalendarView from './calendar-view'
import ManualView from './manual-view'
import SortedView from './sorted-view'
import StatusBoardView from './status-board-view'
import UpcomingView from './upcoming-view'
import WebLayoutView from './web-layout-view'

/**
 * A workspace view: an id persisted in localStorage, the labels the picker
 * shows, and the component that renders it. Views take no props — they read
 * what they need off the workspace context.
 */
export type WorkspaceView = {
  id: string
  label: string
  description: string
  Component: ComponentType
}

/** Ids are stable, user-visible state (they persist across sessions). */
export type WorkspaceViewId = string

/**
 * The workspace view registry.
 *
 * Adding a view is a new file in this directory plus one entry here. No
 * existing view, the toolbar, or the workspace shell changes — the shell
 * looks the active view up by id and renders it. Removing a view is the
 * reverse; a persisted id that no longer exists falls back to the default.
 */
export const WORKSPACE_VIEWS: readonly WorkspaceView[] = [
  {
    id: 'manual',
    label: 'Manual',
    description: 'Default drag-and-drop layout. Your custom order is preserved.',
    Component: ManualView,
  },
  {
    id: 'upcoming',
    label: 'Upcoming',
    description: 'Timeline-style grouping focused on what needs attention soon.',
    Component: UpcomingView,
  },
  {
    id: 'calendar',
    label: 'Calendar',
    description: 'Monthly date grid grouped by each task due date.',
    Component: CalendarView,
  },
  {
    id: 'status_board',
    label: 'Status board',
    description: 'Kanban-style swimlanes by status for fast progress scanning.',
    Component: StatusBoardView,
  },
  {
    id: 'sorted',
    label: 'Sorted',
    description: 'Sorted by status priority: blocked, in progress, to do, delayed, done.',
    Component: SortedView,
  },
  {
    id: 'web',
    label: 'Web layout',
    description: 'Network-style cards that spread tasks across the page.',
    Component: WebLayoutView,
  },
]

export const DEFAULT_VIEW_ID: WorkspaceViewId = 'manual'

/** Whether `value` names a registered view. Used to validate persisted ids. */
export function isViewId(value: string): boolean {
  return WORKSPACE_VIEWS.some((view) => view.id === value)
}

/** Look a view up by id, falling back to the default for unknown ids. */
export function getView(id: WorkspaceViewId): WorkspaceView {
  return WORKSPACE_VIEWS.find((view) => view.id === id) ?? WORKSPACE_VIEWS[0]
}
