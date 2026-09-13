'use client'

import { useEffect } from 'react'

import type { createClient } from '../lib/supabase/client'
import { orderTasks } from '../lib/tasks/ordering.mjs'
import type { TaskRecord } from '../lib/tasks/types'

type SupabaseBrowserClient = Awaited<ReturnType<typeof createClient>>

/**
 * Keep the local task list in step with Supabase row changes for this user.
 *
 * Updates keep whichever version has the newer `updated_at`, so an in-flight
 * optimistic change is not clobbered by the echo of the request that caused
 * it. Isolated from the store so transport-level changes (a different
 * channel, a new event type) do not touch mutation logic.
 */
export function useTaskRealtime({
  supabase,
  userId,
  enabled,
  setTasks,
}: {
  supabase: SupabaseBrowserClient | null
  userId: string
  enabled: boolean
  setTasks: (updater: (previous: TaskRecord[]) => TaskRecord[]) => void
}) {
  useEffect(() => {
    if (!supabase || !enabled) return

    const channel = supabase
      .channel('tasks-sync')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'tasks', filter: `user_id=eq.${userId}` },
        (payload: { eventType: string; new: unknown; old: unknown }) => {
          if (payload.eventType === 'INSERT') {
            const incoming = payload.new as TaskRecord
            setTasks((prev) => (prev.some((task) => task.id === incoming.id) ? prev : orderTasks([...prev, incoming])))
          }

          if (payload.eventType === 'UPDATE') {
            const incoming = payload.new as TaskRecord
            setTasks((prev) =>
              orderTasks(
                prev.map((task) => {
                  if (task.id !== incoming.id) return task
                  return new Date(incoming.updated_at) >= new Date(task.updated_at) ? incoming : task
                }),
              ),
            )
          }

          if (payload.eventType === 'DELETE') {
            const outgoing = payload.old as { id: string }
            setTasks((prev) => prev.filter((task) => task.id !== outgoing.id))
          }
        },
      )
      .subscribe()

    return () => {
      supabase.removeChannel(channel)
    }
  }, [enabled, setTasks, supabase, userId])
}
