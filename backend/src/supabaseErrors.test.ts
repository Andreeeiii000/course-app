import test from 'node:test'
import assert from 'node:assert/strict'
import { mapSupabaseError } from './supabaseErrors.js'

const logged: unknown[][] = []
const logger = {
  warn: (...args: unknown[]) => void logged.push(args),
  error: (...args: unknown[]) => void logged.push(args),
}

function map(code: string | undefined, message: string) {
  logged.length = 0
  return mapSupabaseError({ code, message, details: 'SECRET DETAILS', hint: null }, logger)
}

test('check violations become 400 with the matching field', () => {
  const cases: Array<[string, string]> = [
    ['tasks_title_length', 'title'],
    ['tasks_status_allowed', 'status'],
    ['tasks_priority_allowed', 'priority'],
    ['tasks_done_requires_description', 'description'],
  ]
  for (const [constraint, field] of cases) {
    const error = map('23514', `new row violates check constraint "${constraint}"`)
    assert.equal(error.status, 400)
    assert.equal(error.code, 'VALIDATION_ERROR')
    assert.ok(error.fields?.[field], constraint)
    assert.equal(JSON.stringify(error.fields).includes(constraint), false)
  }
  assert.equal(map('23514', 'violates check constraint "other"').status, 400)
})

test('foreign key to tags becomes 400 for tagId', () => {
  const error = map('23503', 'violates foreign key constraint "tasks_tag_id_fkey"')
  assert.equal(error.status, 400)
  assert.ok(error.fields?.tagId)
})

test('unique violation is a real 409', () => {
  const error = map('23505', 'duplicate key value violates unique constraint "x"')
  assert.equal(error.status, 409)
  assert.equal(error.code, 'CONFLICT')
})

test('malformed values become 400', () => {
  for (const code of ['22P02', '22007', '22008', '22001', '22003', '23502']) {
    assert.equal(map(code, 'invalid input').status, 400, code)
  }
})

test('RLS / privilege error becomes 404 and JWT errors become 401', () => {
  assert.equal(map('42501', 'row-level security').status, 404)
  for (const code of ['PGRST301', 'PGRST302', 'PGRST303']) {
    assert.equal(map(code, 'JWT expired').status, 401, code)
  }
})

test('anything unexpected stays 500, is logged without details, and is not shown', () => {
  for (const [code, message] of [
    [undefined, 'TypeError: fetch failed'],
    ['', 'TypeError: fetch failed'],
    ['57P01', 'terminating connection'],
    ['PGRST000', 'Could not connect to the database'],
    ['XX000', 'internal error'],
  ] as const) {
    const error = map(code, message)
    assert.equal(error.status, 500, message)
    assert.equal(error.code, 'INTERNAL_ERROR')
    assert.equal(error.message, 'Ошибка сервера')
    assert.equal(error.fields, undefined)
    assert.equal(logged.length, 1)
    assert.equal(JSON.stringify(logged).includes('SECRET DETAILS'), false)
  }
})
