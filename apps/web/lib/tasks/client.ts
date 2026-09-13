/**
 * Transport layer for the task API.
 *
 * The only module in the client bundle that knows the /api/tasks URLs and
 * request shapes. Callers get a discriminated result and never see `fetch`,
 * so swapping transport (or pointing a surface at Supabase directly) is a
 * change here alone.
 */

import type { TaskRecord } from './types'

export type TaskResult = { ok: true; task: TaskRecord } | { ok: false }

const JSON_HEADERS = { 'Content-Type': 'application/json' }

async function readTask(response: Response): Promise<TaskResult> {
  if (!response.ok) return { ok: false }
  const payload = (await response.json()) as { task: TaskRecord }
  return { ok: true, task: payload.task }
}

/** Create a task. `parent_id` omitted creates a root-level task. */
export async function createTaskRequest(payload: {
  title: string
  parent_id?: string | null
  sort_order: number
}): Promise<TaskResult> {
  return readTask(
    await fetch('/api/tasks', {
      method: 'POST',
      headers: JSON_HEADERS,
      body: JSON.stringify(payload),
    }),
  )
}

/** Patch any subset of a task's updatable fields. */
export async function patchTaskRequest(taskId: string, payload: Record<string, unknown>): Promise<TaskResult> {
  return readTask(
    await fetch(`/api/tasks/${taskId}`, {
      method: 'PATCH',
      headers: JSON_HEADERS,
      body: JSON.stringify(payload),
    }),
  )
}

/** Delete a task. Subtasks cascade server-side. */
export async function deleteTaskRequest(taskId: string): Promise<{ ok: boolean }> {
  const response = await fetch(`/api/tasks/${taskId}`, { method: 'DELETE' })
  return { ok: response.ok }
}
