'use client'

import { useCallback, useEffect, useState } from 'react'

/**
 * `useState` backed by localStorage, safe to call during SSR.
 *
 * The stored value is read once on mount (not during render, so server and
 * first client render agree) and written back on every change. `parse`
 * validates the stored string; returning undefined keeps the default, which
 * is how a stale or hand-edited value is ignored.
 *
 * Replaces the read-effect/write-effect pair that every workspace preference
 * used to spell out by hand.
 */
export function usePersistedState<T>(
  storageKey: string,
  defaultValue: T,
  parse: (stored: string) => T | undefined,
  serialize: (value: T) => string = String,
) {
  const [value, setValue] = useState<T>(defaultValue)

  useEffect(() => {
    if (typeof window === 'undefined') return

    try {
      const stored = window.localStorage.getItem(storageKey)
      if (stored === null) return
      const parsed = parse(stored)
      if (parsed !== undefined) setValue(parsed)
    } catch {
      // Private mode or a disabled store: keep the default.
    }
    // `parse` is expected to be stable; re-reading on every render would
    // clobber in-session changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [storageKey])

  useEffect(() => {
    if (typeof window === 'undefined') return

    try {
      window.localStorage.setItem(storageKey, serialize(value))
    } catch {
      // Storage full or unavailable: the preference just does not persist.
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [storageKey, value])

  return [value, setValue] as const
}

/** `usePersistedState` for an on/off preference stored as 'true'/'false'. */
export function usePersistedBoolean(storageKey: string, defaultValue = false) {
  const parse = useCallback((stored: string) => (stored === 'true' ? true : stored === 'false' ? false : undefined), [])
  return usePersistedState<boolean>(storageKey, defaultValue, parse)
}
