import test from 'node:test'
import assert from 'node:assert/strict'
import { calculateTaskSummary, todayIsoDate } from './summary.js'

test('empty task list', () => {
  assert.deepEqual(calculateTaskSummary([], '2026-09-22'), {
    active: 0,
    completed: 0,
    overdue: 0,
  })
})

test('today is not overdue and completed is excluded', () => {
  const result = calculateTaskSummary(
    [
      { status: 'todo', dueDate: '2026-09-22' },
      { status: 'done', dueDate: '2026-09-20' },
      { status: 'in_progress', dueDate: '2026-09-21' },
    ],
    '2026-09-22',
  )

  assert.deepEqual(result, { active: 2, completed: 1, overdue: 1 })
})

test('task without due date is never overdue', () => {
  const result = calculateTaskSummary(
    [{ status: 'todo', dueDate: null }],
    '2026-09-22',
  )
  assert.deepEqual(result, { active: 1, completed: 0, overdue: 0 })
})

test('day after the due date is overdue, day before is not', () => {
  const items = [{ status: 'todo' as const, dueDate: '2026-09-22' }]
  assert.equal(calculateTaskSummary(items, '2026-09-23').overdue, 1)
  assert.equal(calculateTaskSummary(items, '2026-09-22').overdue, 0)
  assert.equal(calculateTaskSummary(items, '2026-09-21').overdue, 0)
})

test('month and year boundary compares as calendar dates', () => {
  const items = [{ status: 'in_progress' as const, dueDate: '2026-12-31' }]
  assert.equal(calculateTaskSummary(items, '2027-01-01').overdue, 1)
})

test('todayIsoDate returns the UTC calendar date', () => {
  assert.equal(todayIsoDate(new Date('2026-09-22T23:59:59Z')), '2026-09-22')
  assert.equal(todayIsoDate(new Date('2026-09-23T00:00:00Z')), '2026-09-23')
})
