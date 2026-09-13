'use client'

import { DropdownButton, DropdownOption, ToggleSwitch } from './ui'
import { WORKSPACE_VIEWS, getView } from './views/registry'
import { useWorkspace } from './workspace-context'
import type { RetentionDays } from '../../hooks/use-workspace-preferences'

/**
 * View picker and display preferences.
 *
 * The view list is read from the registry, so a new view appears here
 * automatically without this file changing.
 */
export default function WorkspaceToolbar() {
  const { preferences } = useWorkspace()
  const {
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
    retentionOptions,
  } = preferences

  return (
    <div className="flex flex-wrap items-center gap-2">
      <div
        className="relative flex items-center rounded border border-slate-700 bg-slate-950/80 text-slate-200"
        data-ui-dropdown="true"
      >
        <button type="button" className="px-2 py-1 text-xs transition-colors hover:bg-slate-800 hover:text-white">
          View: {getView(activeView).label}
        </button>
        <details>
          <summary className="list-none cursor-pointer px-2 py-1 text-xs text-slate-300 transition-colors hover:bg-slate-800 hover:text-white">
            ▾
          </summary>
          <div className="absolute left-0 z-20 mt-1 w-48 space-y-1 rounded border border-slate-700 bg-slate-950 p-2 shadow-lg">
            {WORKSPACE_VIEWS.map((view) => (
              <button
                key={view.id}
                type="button"
                onClick={() => setActiveView(view.id)}
                title={view.description}
                className={`block w-full rounded px-2 py-1 text-left text-xs transition-colors ${
                  view.id === activeView
                    ? 'bg-cyan-500/10 text-cyan-200'
                    : 'text-slate-200 hover:bg-slate-800 hover:text-white'
                }`}
              >
                {view.label}
              </button>
            ))}
          </div>
        </details>
        <button
          type="button"
          onClick={() => setIsWideScreen((prev) => !prev)}
          title={isWideScreen ? 'Exit wide screen' : 'Enter wide screen'}
          aria-label={isWideScreen ? 'Exit wide screen' : 'Enter wide screen'}
          className="border-l border-slate-700 px-2 py-1 text-xs text-slate-300 transition-colors hover:bg-slate-800 hover:text-white"
        >
          {isWideScreen ? '[×]' : '[ ]'}
        </button>
      </div>

      <div className="ml-auto flex flex-wrap items-center justify-end gap-2 text-xs text-slate-200">
        <PreferenceChip label="Hide completed">
          <ToggleSwitch
            checked={hideCompleted}
            onToggle={() => setHideCompleted((prev) => !prev)}
            label="Hide completed tasks"
          />
        </PreferenceChip>

        <PreferenceChip label="Delete after">
          <select
            value={completedRetentionDays}
            onChange={(event) => setCompletedRetentionDays(Number(event.target.value) as RetentionDays)}
            className="h-5 rounded border border-slate-700 bg-slate-950 px-1.5 text-xs text-slate-100"
            aria-label="Auto-delete completed tasks after"
          >
            {retentionOptions.map((days) => (
              <option key={days} value={days}>
                {days}d
              </option>
            ))}
          </select>
        </PreferenceChip>

        <PreferenceChip label="Group by keyword">
          <ToggleSwitch
            checked={groupByKeyword}
            onToggle={() => setGroupByKeyword((prev) => !prev)}
            label="Group tasks by keyword"
          />
        </PreferenceChip>
      </div>
    </div>
  )
}

function PreferenceChip({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="flex h-7 cursor-pointer items-center gap-1.5 rounded border border-slate-700 bg-slate-950/80 px-2 text-slate-200 transition-colors hover:bg-slate-800 hover:text-white">
      <span>{label}</span>
      {children}
    </label>
  )
}
