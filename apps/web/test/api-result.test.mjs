import assert from 'node:assert/strict'
import test from 'node:test'

import { extractError, extractStatus, getCause, sanitizeError } from '../lib/api/result.mjs'

function withNodeEnv(value, run) {
  const previous = process.env.NODE_ENV
  if (value === undefined) {
    delete process.env.NODE_ENV
  } else {
    process.env.NODE_ENV = value
  }

  try {
    run()
  } finally {
    if (previous === undefined) {
      delete process.env.NODE_ENV
    } else {
      process.env.NODE_ENV = previous
    }
  }
}

test('extractStatus reads a numeric status and falls back otherwise', () => {
  assert.equal(extractStatus({ ok: false, status: 404 }, 500), 404)
  assert.equal(extractStatus({ ok: false }, 500), 500)
  assert.equal(extractStatus({ ok: false, status: 'nope' }, 500), 500)
  assert.equal(extractStatus(null, 401), 401)
  assert.equal(extractStatus('not an object', 400), 400)
})

test('extractError normalises a well-formed error and keeps details', () => {
  const result = extractError(
    { error: { code: 'unknown_fields', message: 'Nope.', details: { unknown_fields: ['x'] } } },
    'fallback',
  )

  assert.deepEqual(result, {
    code: 'unknown_fields',
    message: 'Nope.',
    details: { unknown_fields: ['x'] },
  })
})

test('extractError drops non-object details and falls back on bad shapes', () => {
  assert.deepEqual(extractError({ error: { code: 'a', message: 'b', details: ['not-an-object'] } }, 'fallback'), {
    code: 'a',
    message: 'b',
  })

  const fallback = { code: 'internal_error', message: 'fallback' }
  assert.deepEqual(extractError({ error: { code: 1, message: 'b' } }, 'fallback'), fallback)
  assert.deepEqual(extractError({ error: null }, 'fallback'), fallback)
  assert.deepEqual(extractError({}, 'fallback'), fallback)
  assert.deepEqual(extractError(undefined, 'fallback'), fallback)
})

test('getCause returns string causes only', () => {
  assert.equal(getCause({ cause: 'db exploded' }), 'db exploded')
  assert.equal(getCause({ cause: new Error('nope') }), null)
  assert.equal(getCause({}), null)
  assert.equal(getCause(null), null)
})

test('sanitizeError passes errors through outside production', () => {
  withNodeEnv('development', () => {
    const error = { code: 'invalid_title', message: 'title must be a non-empty string.' }
    assert.deepEqual(sanitizeError(error), error)
  })
})

test('sanitizeError hides internal messages in production', () => {
  withNodeEnv('production', () => {
    assert.deepEqual(sanitizeError({ code: 'task_update_failed', message: 'relation "tasks" does not exist' }), {
      code: 'task_update_failed',
      message: 'Something went wrong. Please try again.',
    })

    assert.deepEqual(sanitizeError({ code: 'unauthorized', message: 'jwt expired' }), {
      code: 'unauthorized',
      message: 'Authentication is required.',
    })
  })
})

test('sanitizeError drops details in production', () => {
  withNodeEnv('production', () => {
    const sanitized = sanitizeError({
      code: 'unknown_fields',
      message: 'Payload includes unsupported fields.',
      details: { unknown_fields: ['secret_column'] },
    })

    assert.equal('details' in sanitized, false)
  })
})
