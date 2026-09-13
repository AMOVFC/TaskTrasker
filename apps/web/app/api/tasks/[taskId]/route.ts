import { NextResponse } from 'next/server'

import { errorResponse, extractError, extractStatus, logCause, requireUser } from '../../../../lib/api/http'
import {
  deleteTaskForUser,
  parseRequestJson,
  patchTaskForUser,
  validatePatchTaskPayload,
  validateTaskId,
} from '../../../../lib/api/tasks-api.mjs'

export const runtime = 'nodejs'

type RouteContext = { params: Promise<{ taskId: string }> }

export async function PATCH(request: Request, context: RouteContext) {
  const auth = await requireUser('[api/tasks/:taskId][PATCH]')
  if (!auth.ok) return auth.response

  const { taskId } = await context.params
  const taskIdValidation = validateTaskId(taskId)
  if (!taskIdValidation.ok) {
    return errorResponse(
      extractStatus(taskIdValidation, 400),
      extractError(taskIdValidation, 'Task id must be a valid UUID.'),
    )
  }

  const parsedBody = await parseRequestJson(request)
  if (!parsedBody.ok) {
    return errorResponse(extractStatus(parsedBody, 400), extractError(parsedBody, 'Request body must be valid JSON.'))
  }

  const payload = validatePatchTaskPayload(parsedBody.data)
  if (!payload.ok) {
    return errorResponse(extractStatus(payload, 400), extractError(payload, 'Invalid request payload.'))
  }

  const updateResult = await patchTaskForUser(
    auth.supabase,
    auth.userId,
    taskId,
    payload.value,
    new Date().toISOString(),
  )

  if (!updateResult.ok) {
    logCause('[api/tasks/:taskId][PATCH] update failed', updateResult)
    return errorResponse(extractStatus(updateResult, 500), extractError(updateResult, 'Unable to update task.'))
  }

  return NextResponse.json({ task: updateResult.task })
}

export async function DELETE(_request: Request, context: RouteContext) {
  const auth = await requireUser('[api/tasks/:taskId][DELETE]')
  if (!auth.ok) return auth.response

  const { taskId } = await context.params
  const taskIdValidation = validateTaskId(taskId)
  if (!taskIdValidation.ok) {
    return errorResponse(
      extractStatus(taskIdValidation, 400),
      extractError(taskIdValidation, 'Task id must be a valid UUID.'),
    )
  }

  const deleteResult = await deleteTaskForUser(auth.supabase, auth.userId, taskId)

  if (!deleteResult.ok) {
    logCause('[api/tasks/:taskId][DELETE] delete failed', deleteResult)
    return errorResponse(extractStatus(deleteResult, 500), extractError(deleteResult, 'Unable to delete task.'))
  }

  return NextResponse.json({ ok: true })
}
