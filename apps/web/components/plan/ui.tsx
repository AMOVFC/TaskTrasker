'use client'

import type { MouseEvent as ReactMouseEvent, ReactNode } from 'react'

/**
 * Small presentational primitives shared across the workspace.
 *
 * The split-button dropdown and the pill toggle were each hand-rolled four
 * and three times in the original workspace; every restyle meant editing all
 * of those copies. They live here so a visual change is one edit.
 */

/** Close the `<details>` dropdown that contains the clicked element. */
export function closeEnclosingDropdown(event: ReactMouseEvent<HTMLElement>) {
  const details = event.currentTarget.closest('details')
  if (details) details.open = false
}

/**
 * A labelled button with an attached `▾` menu.
 *
 * `onLabelClick` makes the label itself actionable (as the Done/force-complete
 * control needs); without it the label is inert and only the caret opens.
 */
export function DropdownButton({
  label,
  title,
  tone = 'neutral',
  labelClassName = '',
  onLabelClick,
  menuClassName = 'w-40',
  children,
}: {
  label: ReactNode
  title?: string
  tone?: 'neutral' | 'positive'
  labelClassName?: string
  onLabelClick?: () => void
  menuClassName?: string
  children: ReactNode
}) {
  const toneClassName =
    tone === 'positive'
      ? 'border-emerald-500/40 bg-emerald-500/5 text-emerald-300'
      : 'border-slate-700 bg-slate-950 text-slate-100'

  return (
    <div className={`relative flex items-center rounded border ${toneClassName}`} data-ui-dropdown="true">
      <button
        type="button"
        title={title}
        onClick={onLabelClick}
        className={`px-2 py-1 text-xs ${
          onLabelClick && tone === 'positive' ? 'transition-colors hover:bg-emerald-500/15 hover:text-emerald-200' : ''
        } ${labelClassName}`}
      >
        {label}
      </button>
      <details>
        <summary
          className={`list-none cursor-pointer px-2 py-1 text-xs text-slate-300 transition-colors hover:bg-slate-800 ${
            tone === 'positive' ? 'hover:text-white' : 'border-l border-slate-700 hover:text-slate-100'
          }`}
        >
          ▾
        </summary>
        <div
          className={`absolute left-0 z-20 mt-1 space-y-1 rounded border border-slate-700 bg-slate-950 p-2 shadow-lg ${menuClassName}`}
        >
          {children}
        </div>
      </details>
    </div>
  )
}

/** A full-width option inside a `DropdownButton` menu. */
export function DropdownOption({
  active = false,
  tone = 'neutral',
  onSelect,
  children,
}: {
  active?: boolean
  tone?: 'neutral' | 'warning' | 'danger'
  onSelect: (event: ReactMouseEvent<HTMLElement>) => void
  children: ReactNode
}) {
  const toneClassName =
    tone === 'warning'
      ? 'text-amber-300 hover:bg-amber-500/10 hover:text-amber-200'
      : tone === 'danger'
        ? 'text-rose-300 hover:bg-rose-500/10 hover:text-rose-200'
        : active
          ? 'bg-cyan-500/15 text-cyan-200'
          : 'text-slate-200 hover:bg-slate-800 hover:text-slate-100'

  return (
    <button
      type="button"
      onClick={(event) => {
        closeEnclosingDropdown(event)
        onSelect(event)
      }}
      className={`block w-full rounded px-2 py-1 text-left text-xs transition-colors ${toneClassName}`}
    >
      {children}
    </button>
  )
}

/**
 * A small on/off switch rendered as a sliding pill. `checked` always means
 * "on" and always renders cyan, so callers whose underlying flag reads
 * backwards (a lock, say) pass the negation rather than inverting the colours.
 */
export function ToggleSwitch({
  checked,
  onToggle,
  label,
  title,
  size = 'sm',
}: {
  checked: boolean
  onToggle: () => void
  label?: string
  title?: string
  size?: 'sm' | 'md'
}) {
  const isMedium = size === 'md'
  const track = isMedium ? 'h-5 w-9 border' : 'h-4 w-7'
  const knob = isMedium ? 'h-3.5 w-3.5' : 'h-3 w-3'
  const onOffset = isMedium ? 'translate-x-[18px]' : 'translate-x-3.5'
  const trackTone = checked
    ? isMedium
      ? 'border-cyan-500/40 bg-cyan-500/20'
      : 'bg-cyan-500/40'
    : isMedium
      ? 'border-slate-600 bg-slate-700'
      : 'bg-slate-600'

  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      title={title}
      onClick={onToggle}
      className={`relative inline-flex shrink-0 cursor-pointer items-center rounded-full transition-colors ${track} ${trackTone}`}
    >
      <span
        className={`inline-block rounded-full transition-transform ${knob} ${
          checked ? `${onOffset} bg-cyan-400` : 'translate-x-0.5 bg-slate-400'
        }`}
      />
    </button>
  )
}
