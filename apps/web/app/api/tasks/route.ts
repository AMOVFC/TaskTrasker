import { NextResponse } from 'next/server'

import { errorResponse, extractError, extractStatus, logCause, requireUser } from '../../../lib/api/http'
import {
  createTaskForUser,
  fetchTasksForUser,
  parseRequestJson,
  validateCreateTaskPayload,
} from '../../../lib/api/tasks-api.mjs'

export const runtime = 'nodejs'

export async function GET() {
  const auth = await requireUser('[api/tasks][GET]')
  if (!auth.ok) return auth.response

  const result = await fetchTasksForUser(auth.supabase, auth.userId)

  if (!result.ok) {
    logCause('[api/tasks][GET] fetch failed', result)
    return errorResponse(extractStatus(result, 500), extractError(result, 'Unable to fetch tasks.'))
  }

  return NextResponse.json({ tasks: result.tasks })
}

export async function POST(request: Request) {
  const auth = await requireUser('[api/tasks][POST]')
  if (!auth.ok) return auth.response

  const parsedBody = await parseRequestJson(request)
  if (!parsedBody.ok) {
    return errorResponse(extractStatus(parsedBody, 400), extractError(parsedBody, 'Request body must be valid JSON.'))
  }

  const payload = validateCreateTaskPayload(parsedBody.data)
  if (!payload.ok) {
    return errorResponse(extractStatus(payload, 400), extractError(payload, 'Invalid request payload.'))
  }

  const createResult = await createTaskForUser(auth.supabase, auth.userId, payload.value, new Date().toISOString())

  if (!createResult.ok) {
    logCause('[api/tasks][POST] create failed', createResult)
    return errorResponse(extractStatus(createResult, 500), extractError(createResult, 'Unable to create task.'))
  }

  return NextResponse.json({ task: createResult.task }, { status: 201 })
}
