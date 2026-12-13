import test from 'node:test'
import assert from 'node:assert/strict'
import { HttpError } from './errors.js'
import {
  MAX_RANGE_DAYS,
  isCalendarDate,
  isSummaryTask,
  parseCreateTask,
  parseDateRange,
} from './validation.js'

const valid = {
  tagId: 'study',
  title: 'Сдать ЛР',
  description: 'Описание',
  status: 'todo',
  dueDate: '2026-12-20',
  priority: 'medium',
}

function fieldsOf(action: () => unknown): Record<string, string> {
  try {
    action()
  } catch (error) {
    assert.ok(error instanceof HttpError)
    assert.equal(error.status, 400)
    assert.equal(error.code, 'VALIDATION_ERROR')
    return error.fields ?? {}
  }
  assert.fail('ожидалась ошибка валидации')
}

test('isCalendarDate checks real calendar dates', () => {
  assert.equal(isCalendarDate('2026-09-22'), true)
  assert.equal(isCalendarDate('2028-02-29'), true) // високосный год
  assert.equal(isCalendarDate('2026-02-29'), false)
  assert.equal(isCalendarDate('2026-04-31'), false)
  assert.equal(isCalendarDate('2026-9-22'), false)
  assert.equal(isCalendarDate('2026-09-22T10:00:00Z'), false)
  assert.equal(isCalendarDate(null), false)
})

test('isSummaryTask validates rows coming from the database', () => {
  assert.equal(isSummaryTask({ status: 'todo', dueDate: '2026-12-01' }), true)
  assert.equal(isSummaryTask({ status: 'todo', dueDate: null }), true)
  assert.equal(isSummaryTask({ status: 'finished', dueDate: null }), false)
  assert.equal(isSummaryTask({ status: 'todo', dueDate: '2026-02-30' }), false)
  assert.equal(isSummaryTask(null), false)
})

test('parseCreateTask returns a normalized object with known fields only', () => {
  const result = parseCreateTask({
    ...valid,
    tagId: '  study ',
    title: '  Сдать ЛР  ',
    description: '  ',
  })
  assert.deepEqual(result, {
    tagId: 'study',
    title: 'Сдать ЛР',
    description: '',
    status: 'todo',
    dueDate: '2026-12-20',
    priority: 'medium',
  })
})

test('description is optional and defaults to an empty string', () => {
  const { description: _omitted, ...withoutDescription } = valid
  assert.equal(parseCreateTask(withoutDescription).description, '')
})

test('owner_id, id and created_at are not part of the contract', () => {
  for (const key of ['owner_id', 'ownerId', 'id', 'created_at', 'tags']) {
    const fields = fieldsOf(() => parseCreateTask({ ...valid, [key]: 'x' }))
    assert.ok(fields[key], key)
  }
  assert.match(
    fieldsOf(() => parseCreateTask({ ...valid, owner_id: 'x' })).owner_id,
    /токену/,
  )
})

test('a __proto__ key in the JSON is reported and does not pollute anything', () => {
  const body: unknown = JSON.parse(`{"__proto__": {"polluted": true}, "tagId": "study",
    "title": "Задача", "status": "todo", "dueDate": "2026-12-20", "priority": "low"}`)
  const fields = fieldsOf(() => parseCreateTask(body))
  assert.ok(fields['__proto__'])
  assert.equal(({} as Record<string, unknown>).polluted, undefined)
})

test('title length is counted in characters, bounds 3 and 100 are inclusive', () => {
  assert.equal(parseCreateTask({ ...valid, title: 'abc' }).title, 'abc')
  assert.equal(parseCreateTask({ ...valid, title: 'a'.repeat(100) }).title.length, 100)
  assert.ok(fieldsOf(() => parseCreateTask({ ...valid, title: 'ab' })).title)
  assert.ok(fieldsOf(() => parseCreateTask({ ...valid, title: ' a ' })).title) // после trim — 1
  assert.ok(fieldsOf(() => parseCreateTask({ ...valid, title: 'a'.repeat(101) })).title)
  // 100 эмодзи — 100 символов (200 UTF-16-единиц): должны пройти.
  assert.equal([...parseCreateTask({ ...valid, title: '😀'.repeat(100) }).title].length, 100)
})

test('enum fields, date and tag are checked', () => {
  assert.ok(fieldsOf(() => parseCreateTask({ ...valid, status: 'finished' })).status)
  assert.ok(fieldsOf(() => parseCreateTask({ ...valid, priority: 'urgent' })).priority)
  assert.ok(fieldsOf(() => parseCreateTask({ ...valid, dueDate: '2026-02-30' })).dueDate)
  assert.ok(fieldsOf(() => parseCreateTask({ ...valid, dueDate: null })).dueDate)
  assert.ok(fieldsOf(() => parseCreateTask({ ...valid, tagId: '   ' })).tagId)
  assert.ok(fieldsOf(() => parseCreateTask({ ...valid, tagId: 'x'.repeat(65) })).tagId)
  assert.ok(fieldsOf(() => parseCreateTask({ ...valid, tagId: 5 })).tagId)
})

test('a done task requires a description (the same rule as CHECK in the database)', () => {
  assert.ok(fieldsOf(() => parseCreateTask({ ...valid, status: 'done', description: '' })).description)
  assert.equal(parseCreateTask({ ...valid, status: 'done', description: 'готово' }).status, 'done')
})

test('non-object bodies are rejected', () => {
  for (const value of [undefined, null, 'text', 42, true, []]) {
    assert.throws(
      () => parseCreateTask(value),
      (error: unknown) => error instanceof HttpError && error.status === 400,
    )
  }
})

test('parseDateRange accepts a valid period and passes today through', () => {
  assert.deepEqual(
    parseDateRange({ from: '2026-12-01', to: '2026-12-31' }, '2026-12-12'),
    { from: '2026-12-01', to: '2026-12-31', today: '2026-12-12' },
  )
  // from = to: период из одного дня допустим
  assert.equal(parseDateRange({ from: '2026-12-01', to: '2026-12-01' }, '2026-12-12').to, '2026-12-01')
})

test('parseDateRange rejects missing, malformed and reversed bounds', () => {
  const today = '2026-12-12'
  assert.ok(fieldsOf(() => parseDateRange({}, today)).from)
  assert.ok(fieldsOf(() => parseDateRange({ from: '2026-12-01' }, today)).to)
  assert.ok(fieldsOf(() => parseDateRange({ from: '2026-12-02', to: '2026-12-01' }, today)).from)
  assert.ok(fieldsOf(() => parseDateRange({ from: '2026-13-01', to: '2026-12-01' }, today)).from)
  assert.ok(fieldsOf(() => parseDateRange({ from: ['2026-12-01', '2026-12-02'], to: '2026-12-31' }, today)).from)
  assert.ok(fieldsOf(() => parseDateRange({ from: '2026-12-01', to: '2026-12-31', userId: 'x' }, today)).userId)
  assert.throws(() => parseDateRange(null, today), HttpError)
})

test(`parseDateRange limits the period to ${MAX_RANGE_DAYS} days`, () => {
  const today = '2026-12-12'
  // 2026-01-01 … 2027-01-01 включительно — ровно 366 дней
  assert.equal(parseDateRange({ from: '2026-01-01', to: '2027-01-01' }, today).to, '2027-01-01')
  assert.ok(fieldsOf(() => parseDateRange({ from: '2026-01-01', to: '2027-01-02' }, today)).to)
})
