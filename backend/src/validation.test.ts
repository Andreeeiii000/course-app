import test from 'node:test'
import assert from 'node:assert/strict'
import { HttpError } from './errors.js'
import { MAX_ITEMS, isCalendarDate, parseSummaryBody } from './validation.js'

function assertValidationError(value: unknown) {
  assert.throws(
    () => parseSummaryBody(value),
    (error: unknown) =>
      error instanceof HttpError &&
      error.status === 400 &&
      error.code === 'VALIDATION_ERROR',
  )
}

test('accepts a valid body and keeps only known fields', () => {
  const result = parseSummaryBody({
    items: [
      { status: 'todo', dueDate: '2026-09-30', title: 'лишнее', active: 99 },
      { status: 'done', dueDate: null },
    ],
  })
  assert.deepEqual(result, [
    { status: 'todo', dueDate: '2026-09-30' },
    { status: 'done', dueDate: null },
  ])
})

test('accepts an empty items array', () => {
  assert.deepEqual(parseSummaryBody({ items: [] }), [])
})

test('rejects body that is not an object', () => {
  for (const value of [undefined, null, 'text', 42, true, []]) {
    assertValidationError(value)
  }
})

test('rejects missing or non-array items', () => {
  for (const value of [{}, { items: 'x' }, { items: {} }, { items: null }]) {
    assertValidationError(value)
  }
})

test('rejects more than MAX_ITEMS items', () => {
  const item = { status: 'todo', dueDate: null }
  assert.equal(
    parseSummaryBody({ items: Array.from({ length: MAX_ITEMS }, () => item) })
      .length,
    MAX_ITEMS,
  )
  assertValidationError({
    items: Array.from({ length: MAX_ITEMS + 1 }, () => item),
  })
})

test('rejects wrong item fields', () => {
  const bad = [
    null,
    'todo',
    [],
    {},
    { status: 'finished', dueDate: null },
    { status: 'todo' },
    { status: 'todo', dueDate: undefined },
    { status: 'todo', dueDate: 20260930 },
    { status: 'todo', dueDate: '30.09.2026' },
    { status: 'todo', dueDate: '2026-02-30' },
    { status: 'todo', dueDate: '2026-13-01' },
    { status: 'todo', dueDate: '2026-09-30T10:00:00Z' },
    { status: 'todo', dueDate: 'x'.repeat(10_000) },
  ]
  for (const item of bad) {
    assertValidationError({ items: [item] })
  }
})

test('isCalendarDate checks real calendar dates', () => {
  assert.equal(isCalendarDate('2026-09-22'), true)
  assert.equal(isCalendarDate('2028-02-29'), true) // високосный год
  assert.equal(isCalendarDate('2026-02-29'), false)
  assert.equal(isCalendarDate('2026-04-31'), false)
  assert.equal(isCalendarDate('2026-9-22'), false)
  assert.equal(isCalendarDate(null), false)
})
