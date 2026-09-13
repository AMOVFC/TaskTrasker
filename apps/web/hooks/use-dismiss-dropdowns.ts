'use client'

import { useEffect } from 'react'

/**
 * Close every open `<details>` dropdown when a click lands outside one.
 *
 * The workspace uses native `<details>` elements for its split-button menus;
 * they have no built-in outside-click behaviour, so one document listener
 * handles the lot. Dropdowns opt in with `data-ui-dropdown="true"`.
 */
export function useDismissDropdowns() {
  useEffect(() => {
    const onMouseDown = (event: MouseEvent) => {
      const target = event.target as Element | null
      if (target?.closest('[data-ui-dropdown="true"]')) return

      document.querySelectorAll<HTMLDetailsElement>('[data-ui-dropdown="true"] details[open]').forEach((details) => {
        details.open = false
      })
    }

    document.addEventListener('mousedown', onMouseDown)
    return () => document.removeEventListener('mousedown', onMouseDown)
  }, [])
}
