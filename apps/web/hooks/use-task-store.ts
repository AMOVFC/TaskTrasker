'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'

import { createTaskRequest, deleteTaskRequest, patchTaskRequest } from '../lib/tasks/client'
import { parseDueDateFromDescription } from '../lib/tasks/due-date.mjs'
import {
  canMarkComplete,
  indexById,
  indexByParent,
  isDescendant,
  orderTasks,
  planMove,
  ROOT_KEY,
} from '../lib/tasks/ordering.mjs'
import { createClient } from '../lib/supabase/client'
import { useTaskRealtime } from './use-task-realtime'
import type { DropPosition, TaskRecord, TaskStatus, TasksByParent, TasksById } from '../lib/tasks/types'

/** 'supabase' persists through /api/tasks; 'demo' keeps everything in memory. */
export type WorkspaceMode = 'supabase' | 'demo'

export type TaskStore = ReturnType<typeof useTaskStore>

/**
 * Owns every piece of task state: the list itself, per-task pending flags,
 * the error banner, the derived tree indexes, the realtime subscription and
 * all mutations.
 *
 * Views and components read from here and call its actions; none of them
 * talk to the network or to Supabase directly. A change to how a mutation
 * persists is a change in this file only.
 */
export function useTaskStore({
  userId,
  initialTasks,
  mode,
  showDevDetails,
}: {
  userId: string
  initialTasks: TaskRecord[]
  mode: WorkspaceMode
  /** Surface Supabase-specific wording in error messages outside production. */
  showDevDetails: boolean
}) {
  const [supabase, setSupabase] = useState<Awaited<ReturnType<typeof createClient>> | null>(null)
  const [tasks, setTasks] = useState<TaskRecord[]>(() => orderTasks(initialTasks))
  const [pending, setPending] = useState<Record<string, boolean>>({})
  const [error, setError] = useState('')

  const childrenByParent = useMemo<TasksByParent>(() => indexByParent(tasks), [tasks])
  const taskById = useMemo<TasksById>(() => indexById(tasks), [tasks])

  const setTaskPending = useCallback((taskId: string, isPending: boolean) => {
    setPending((prev) => ({ ...prev, [taskId]: isPending }))
  }, [])

  const replaceTask = useCallback((taskId: string, next: TaskRecord) => {
    setTasks((prev) => orderTasks(prev.map((item) => (item.id === taskId ? next : item))))
  }, [])

  useEffect(() => {
    if (mode !== 'supabase') return
    createClient()
      .then((client) => setSupabase(client))
      .catch((clientError: Error) => setError(clientError.message))
  }, [mode])

  useEffect(() => {
    setTasks(orderTasks(initialTasks))
  }, [initialTasks])

  useTaskRealtime({
    supabase,
    userId,
    enabled: mode === 'supabase',
    setTasks,
  })

  /**
   * Apply an optimistic patch, persist it, and roll back on failure.
   * Every single-task mutation goes through here so the optimistic/rollback
   * pattern exists once instead of per mutation.
   */
  const mutateTask = useCallback(
    async (
      task: TaskRecord,
      optimistic: TaskRecord,
      payload: Record<string, unknown>,
      failureMessage: string,
    ): Promise<TaskRecord | null> => {
      replaceTask(task.id, optimistic)
      setTaskPending(task.id, true)

      if (mode === 'demo') {
        setTaskPending(task.id, false)
        return optimistic
      }

      const result = await patchTaskRequest(task.id, payload)

      if (!result.ok) {
        replaceTask(task.id, task)
        setTaskPending(task.id, false)
        setError(failureMessage)
        return null
      }

      replaceTask(task.id, result.task)
      setTaskPending(task.id, false)
      return result.task
    },
    [mode, replaceTask, setTaskPending],
  )

  /**
   * Show a due date parsed from in-progress typing without persisting it.
   * The blur handler is what commits, so this is local state only.
   */
  const previewDueDate = useCallback(
    (taskId: string, dueAt: string | null) => {
      const task = taskById[taskId]
      if (!task || task.due_at === dueAt) return
      replaceTask(taskId, { ...task, due_at: dueAt, updated_at: new Date().toISOString() })
    },
    [replaceTask, taskById],
  )

  const updateTaskDueAt = useCallback(
    async (taskId: string, dueAt: string | null) => {
      const task = taskById[taskId]
      if (!task || task.due_at === dueAt) return

      await mutateTask(
        task,
        { ...task, due_at: dueAt, updated_at: new Date().toISOString() },
        { due_at: dueAt },
        'Could not update due date.',
      )
    },
    [mutateTask, taskById],
  )

  /**
   * Rename a task. While the due date is locked, the new title is re-scanned
   * for a date (falling back to the description) and any date it yields is
   * persisted as a follow-up patch.
   */
  const updateTaskTitle = useCallback(
    async (taskId: string, newTitle: string, { description = '', dueDateLocked = true } = {}) => {
      const task = taskById[taskId]
      const title = newTitle.trim()
      if (!task || !title || task.title === title) return

      const locked = dueDateLocked
      const parsedDueDate = parseDueDateFromDescription(title) ?? parseDueDateFromDescription(description)
      const dueAt = locked ? (parsedDueDate ?? task.due_at) : task.due_at
      const optimistic = { ...task, title, due_at: dueAt, updated_at: new Date().toISOString() }

      const updated = await mutateTask(task, optimistic, { title }, 'Could not update task title.')
      if (!updated) return

      // The server echoes the old due date; keep the optimistic one until the
      // follow-up patch below lands.
      replaceTask(task.id, { ...updated, due_at: dueAt })

      if (locked && parsedDueDate && updated.due_at !== parsedDueDate) {
        await updateTaskDueAt(task.id, parsedDueDate)
      }
    },
    [mutateTask, replaceTask, taskById, updateTaskDueAt],
  )

  const updateTaskStatus = useCallback(
    async (task: TaskRecord, status: TaskStatus) => {
      setError('')
      await mutateTask(
        task,
        { ...task, status, force_completed: false, updated_at: new Date().toISOString() },
        { status, force_completed: false },
        'Could not update task status.',
      )
    },
    [mutateTask],
  )

  const updateBlocker = useCallback(
    async (task: TaskRecord, blockerId: string) => {
      setError('')
      const blockingTaskId = blockerId || null
      if (task.blocking_task_id === blockingTaskId) return

      await mutateTask(
        task,
        { ...task, blocking_task_id: blockingTaskId, updated_at: new Date().toISOString() },
        { blocking_task_id: blockingTaskId },
        'Could not set task blocker.',
      )
    },
    [mutateTask],
  )

  /**
   * Complete a task. Without `force` the subtask/blocker rule is enforced and
   * a refusal surfaces as the error banner rather than a silent no-op.
   */
  const completeTask = useCallback(
    async (task: TaskRecord, force: boolean) => {
      setError('')

      if (!force) {
        const check = canMarkComplete(task, { childrenByParent, taskById })
        if (!check.ok) {
          setError(check.message ?? 'This task is currently blocked.')
          return
        }
      }

      await mutateTask(
        task,
        { ...task, status: 'done', force_completed: force, updated_at: new Date().toISOString() },
        { status: 'done', force_completed: force },
        force ? 'Could not force complete task.' : 'Could not complete task.',
      )
    },
    [childrenByParent, mutateTask, taskById],
  )

  const createTask = useCallback(
    async (title: string, parentTask: TaskRecord | null): Promise<boolean> => {
      setError('')
      const trimmed = title.trim()

      if (!trimmed) {
        setError(parentTask ? 'Enter a subtask title before adding.' : 'Enter a task title to create a row.')
        return false
      }

      const parentId = parentTask?.id ?? null
      const sortOrder = (childrenByParent[parentId ?? ROOT_KEY] ?? []).length
      const tempId = `temp-${crypto.randomUUID()}`
      const parsedDueDate = parseDueDateFromDescription(trimmed)
      const nowIso = new Date().toISOString()

      const optimistic: TaskRecord = {
        id: tempId,
        user_id: userId,
        parent_id: parentId,
        blocking_task_id: null,
        title: trimmed,
        status: 'todo',
        force_completed: false,
        due_at: parsedDueDate,
        sort_order: sortOrder,
        group_name: null,
        created_at: nowIso,
        updated_at: nowIso,
      }

      setTasks((prev) => orderTasks([...prev, optimistic]))
      setTaskPending(tempId, true)

      if (mode === 'demo') {
        setTaskPending(tempId, false)
        return true
      }

      const result = await createTaskRequest({ title: trimmed, parent_id: parentId, sort_order: sortOrder })

      if (!result.ok) {
        setTasks((prev) => prev.filter((task) => task.id !== tempId))
        setTaskPending(tempId, false)
        setError(
          parentTask
            ? showDevDetails
              ? 'Could not create subtask in Supabase.'
              : 'Could not create subtask right now.'
            : showDevDetails
              ? 'Could not create task in Supabase.'
              : 'Could not create task right now.',
        )
        return false
      }

      replaceTask(tempId, result.task)
      setTaskPending(tempId, false)

      if (parsedDueDate && result.task.due_at !== parsedDueDate) {
        await updateTaskDueAt(result.task.id, parsedDueDate)
      }

      return true
    },
    [childrenByParent, mode, replaceTask, setTaskPending, showDevDetails, updateTaskDueAt, userId],
  )

  const deleteTask = useCallback(
    async (task: TaskRecord) => {
      setError('')
      const previous = tasks
      setTasks((prev) => prev.filter((item) => item.id !== task.id))
      setTaskPending(task.id, true)

      if (mode === 'demo') {
        setTaskPending(task.id, false)
        return
      }

      const result = await deleteTaskRequest(task.id)
      if (!result.ok) {
        setTasks(previous)
        setError('Could not delete task.')
      }

      setTaskPending(task.id, false)
    },
    [mode, setTaskPending, tasks],
  )

  /** Reparent/reorder a task, persisting every sibling whose position shifted. */
  const moveTask = useCallback(
    async (sourceTaskId: string, targetParentId: string | null, targetSortOrder: number) => {
      const task = taskById[sourceTaskId]
      if (!task) return

      setError('')
      const previousTasks = tasks
      const updates = planMove({ task, childrenByParent, taskById, targetParentId, targetSortOrder })
      if (updates.length === 0) return

      const updatedIds = updates.map((updated: TaskRecord) => updated.id)
      setPending((prev) => ({ ...prev, ...Object.fromEntries(updatedIds.map((id: string) => [id, true])) }))
      setTasks((prev) => {
        const byId = indexById(prev) as TasksById
        for (const updated of updates as TaskRecord[]) {
          byId[updated.id] = { ...byId[updated.id], ...updated }
        }
        return orderTasks(Object.values(byId))
      })

      const clearPending = () =>
        setPending((prev) => ({ ...prev, ...Object.fromEntries(updatedIds.map((id: string) => [id, false])) }))

      if (mode === 'demo') {
        clearPending()
        return
      }

      const results = await Promise.all(
        (updates as TaskRecord[]).map((updated) =>
          patchTaskRequest(updated.id, { parent_id: updated.parent_id, sort_order: updated.sort_order }),
        ),
      )

      if (results.some((result) => !result.ok)) {
        setTasks(previousTasks)
        setError('Could not move task.')
      } else {
        const persisted = results.flatMap((result) => (result.ok ? [result.task] : []))
        setTasks((prev) =>
          orderTasks(prev.map((task) => persisted.find((updated) => updated.id === task.id) ?? task)),
        )
      }

      clearPending()
    },
    [childrenByParent, mode, taskById, tasks],
  )

  /** Resolve a drop onto `targetTask` into a concrete move. */
  const dropTask = useCallback(
    (dragTaskId: string | null, targetTask: TaskRecord, position: DropPosition) => {
      if (!dragTaskId || dragTaskId === targetTask.id) return

      if (position === 'inside') {
        if (isDescendant(childrenByParent, targetTask.id, dragTaskId)) {
          setError('Cannot move a task into one of its nested children.')
          return
        }

        void moveTask(dragTaskId, targetTask.id, (childrenByParent[targetTask.id] ?? []).length)
        return
      }

      const siblings = childrenByParent[targetTask.parent_id ?? ROOT_KEY] ?? []
      const targetIndex = siblings.findIndex((task: TaskRecord) => task.id === targetTask.id)
      if (targetIndex === -1) return

      void moveTask(dragTaskId, targetTask.parent_id, targetIndex)
    },
    [childrenByParent, moveTask],
  )

  return {
    tasks,
    taskById,
    childrenByParent,
    pending,
    error,
    setError,
    actions: {
      createTask,
      deleteTask,
      completeTask,
      moveTask,
      dropTask,
      previewDueDate,
      updateBlocker,
      updateTaskDueAt,
      updateTaskStatus,
      updateTaskTitle,
    },
  }
}
