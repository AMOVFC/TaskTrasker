'use client'

import { useEffect } from 'react'

import type { TaskRecord } from '../lib/tasks/types'

const MS_PER_DAY = 24 * 60 * 60 * 1000

/**
 * Delete completed tasks once they are older than the retention window.
 *
 * Runs client-side whenever the list or the window changes; tasks with an
 * in-flight mutation are skipped so a delete is never raced against a patch.
 */
export function useCompletedTaskCleanup({
  tasks,
  pending,
  retentionDays,
  deleteTask,
}: {
  tasks: TaskRecord[]
  pending: Record<string, boolean>
  retentionDays: number
  deleteTask: (task: TaskRecord) => Promise<void>
}) {
  useEffect(() => {
    const now = Date.now()
    const retentionMs = retentionDays * MS_PER_DAY

    const expired = tasks.filter((task) => {
      if (task.status !== 'done') return false
      if (pending[task.id]) return false

      const completedAt = new Date(task.updated_at).getTime()
      if (Number.isNaN(completedAt)) return false
      return now - completedAt >= retentionMs
    })

    for (const task of expired) {
      void deleteTask(task)
    }
  }, [deleteTask, pending, retentionDays, tasks])
}
