import { HttpError } from './errors.js'
import type { FieldErrors } from './errors.js'
import type { SummaryTask } from './summary.js'

export const TITLE_MIN = 3
export const TITLE_MAX = 100
export const DESCRIPTION_MAX = 2000
export const TAG_ID_MAX = 64
// Самый длинный период сводки, включая обе границы.
export const MAX_RANGE_DAYS = 366

const statuses = ['todo', 'in_progress', 'done'] as const
const priorities = ['low', 'medium', 'high'] as const

export type TaskStatus = (typeof statuses)[number]
export type TaskPriority = (typeof priorities)[number]

// Формат YYYY-MM-DD и реальная календарная дата: «2026-02-30» не проходит.
// Длина строки ограничена самим форматом (10 символов).
export function isCalendarDate(value: unknown): value is string {
  if (typeof value !== 'string') return false
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value)
  if (match === null) return false
  const year = Number(match[1])
  const month = Number(match[2])
  const day = Number(match[3])
  const date = new Date(Date.UTC(year, month - 1, day))
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  )
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isStatus(value: unknown): value is TaskStatus {
  return statuses.some((item) => item === value)
}

function isPriority(value: unknown): value is TaskPriority {
  return priorities.some((item) => item === value)
}

// Строка из строки БД проверяется так же, как JSON из сети: TypeScript не
// видит содержимое ответа, поэтому форма проверяется во время выполнения.
export function isSummaryTask(value: unknown): value is SummaryTask {
  if (!isRecord(value)) return false
  return (
    isStatus(value.status) &&
    (value.dueDate === null || isCalendarDate(value.dueDate))
  )
}

// Длина в символах, как char_length в PostgreSQL (а не в UTF-16-единицах).
function length(text: string): number {
  return [...text].length
}

// Ошибки собираются в Map, а не в объект: ключом может оказаться «__proto__».
function validationError(
  message: string,
  fields: Map<string, string>,
): HttpError {
  const body: FieldErrors = Object.fromEntries(fields)
  return new HttpError(
    400,
    'VALIDATION_ERROR',
    message,
    fields.size > 0 ? body : undefined,
  )
}

// Имя неизвестного поля попадает в ответ: ограничиваем длину.
function shortKey(key: string): string {
  return key.length > 40 ? `${key.slice(0, 40)}…` : key
}

// ---------------------------------------------------------------------------
// POST /api/tasks
// ---------------------------------------------------------------------------

// Редактируемые предметные поля. id, owner_id и created_at сюда не входят:
// первые два назначает сервер/БД, последнее — БД.
export type CreateTaskInput = {
  tagId: string
  title: string
  description: string
  status: TaskStatus
  dueDate: string
  priority: TaskPriority
}

const createFields: ReadonlySet<string> = new Set([
  'tagId',
  'title',
  'description',
  'status',
  'dueDate',
  'priority',
])

// Проверяет JSON из сети и возвращает НОВЫЙ объект только с известными полями.
// Строки обрезаются по краям. Неизвестные поля, в том числе owner_id,
// отклоняются: владелец определяется только по проверенному токену.
export function parseCreateTask(value: unknown): CreateTaskInput {
  if (!isRecord(value)) {
    throw new HttpError(400, 'VALIDATION_ERROR', 'Ожидается JSON-объект')
  }
  const errors = new Map<string, string>()

  for (const key of Object.keys(value)) {
    if (createFields.has(key)) continue
    errors.set(
      shortKey(key),
      key === 'owner_id' || key === 'ownerId'
        ? 'Владелец определяется по токену и не принимается от клиента'
        : 'Неизвестное поле',
    )
  }

  const tagIdRaw = value.tagId
  let tagId = ''
  if (typeof tagIdRaw !== 'string' || tagIdRaw.trim() === '') {
    errors.set('tagId', 'Выберите тег')
  } else if (tagIdRaw.trim().length > TAG_ID_MAX) {
    errors.set('tagId', `Код тега длиннее ${TAG_ID_MAX} символов`)
  } else {
    tagId = tagIdRaw.trim()
  }

  const titleRaw = value.title
  let title = ''
  if (typeof titleRaw !== 'string') {
    errors.set('title', 'Название обязательно')
  } else {
    title = titleRaw.trim()
    if (length(title) < TITLE_MIN || length(title) > TITLE_MAX) {
      errors.set(
        'title',
        `Название должно содержать от ${TITLE_MIN} до ${TITLE_MAX} символов`,
      )
    }
  }

  // Описание необязательно (по умолчанию пустое), но если оно есть — строка.
  const descriptionRaw = value.description
  let description = ''
  if (descriptionRaw !== undefined) {
    if (typeof descriptionRaw !== 'string') {
      errors.set('description', 'Описание должно быть строкой')
    } else {
      description = descriptionRaw.trim()
      if (length(description) > DESCRIPTION_MAX) {
        errors.set(
          'description',
          `Описание длиннее ${DESCRIPTION_MAX} символов`,
        )
      }
    }
  }

  const status = value.status
  if (!isStatus(status)) {
    errors.set('status', 'Допустимо: todo, in_progress или done')
  }

  const priority = value.priority
  if (!isPriority(priority)) {
    errors.set('priority', 'Допустимо: low, medium или high')
  }

  const dueDate = value.dueDate
  if (!isCalendarDate(dueDate)) {
    errors.set('dueDate', 'Ожидается реальная дата в формате YYYY-MM-DD')
  }

  // Предметное правило (оно же CHECK tasks_done_requires_description в БД):
  // у завершённой задачи должно быть описание результата.
  if (status === 'done' && description === '' && !errors.has('description')) {
    errors.set('description', 'Для завершённой задачи опишите результат')
  }

  if (errors.size > 0 || !isStatus(status) || !isPriority(priority) || !isCalendarDate(dueDate)) {
    throw validationError('Проверьте поля задачи', errors)
  }
  return { tagId, title, description, status, dueDate, priority }
}

// ---------------------------------------------------------------------------
// GET /api/summary?from=YYYY-MM-DD&to=YYYY-MM-DD
// ---------------------------------------------------------------------------

export type DateRange = {
  from: string // включительно
  to: string // включительно
  today: string // опорная дата для «просрочено», YYYY-MM-DD по UTC
}

const rangeParams: ReadonlySet<string> = new Set(['from', 'to'])
const DAY_MS = 24 * 60 * 60 * 1000

// Границы периода — календарные даты, обе включаются. userId и любые другие
// параметры не принимаются: пользователя определяет только токен.
export function parseDateRange(query: unknown, today: string): DateRange {
  if (!isRecord(query)) {
    throw new HttpError(400, 'VALIDATION_ERROR', 'Некорректные параметры запроса')
  }
  const errors = new Map<string, string>()

  for (const key of Object.keys(query)) {
    if (!rangeParams.has(key)) errors.set(shortKey(key), 'Неизвестный параметр')
  }

  const from = query.from
  const to = query.to
  if (!isCalendarDate(from)) {
    errors.set('from', 'Нужна дата в формате YYYY-MM-DD')
  }
  if (!isCalendarDate(to)) {
    errors.set('to', 'Нужна дата в формате YYYY-MM-DD')
  }

  if (errors.size === 0 && isCalendarDate(from) && isCalendarDate(to)) {
    if (from > to) {
      errors.set('from', 'Начало периода позже его конца')
    } else {
      const days = (Date.parse(to) - Date.parse(from)) / DAY_MS + 1
      if (days > MAX_RANGE_DAYS) {
        errors.set('to', `Период не может быть длиннее ${MAX_RANGE_DAYS} дней`)
      }
    }
  }

  if (errors.size > 0 || !isCalendarDate(from) || !isCalendarDate(to)) {
    throw validationError('Проверьте параметры периода', errors)
  }
  return { from, to, today }
}
