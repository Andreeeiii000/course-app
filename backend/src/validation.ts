import { HttpError } from './errors.js'
import type { SummaryTask } from './summary.js'

export const MAX_ITEMS = 500

const statuses: ReadonlySet<unknown> = new Set(['todo', 'in_progress', 'done'])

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

export function isSummaryTask(value: unknown): value is SummaryTask {
  if (!isRecord(value)) return false
  return (
    statuses.has(value.status) &&
    (value.dueDate === null || isCalendarDate(value.dueDate))
  )
}

// Проверяет JSON из сети во время выполнения: TypeScript этого не делает.
// Возвращает новые объекты только с нужными полями — всё лишнее, в том числе
// готовые «счётчики» от браузера, отбрасывается.
export function parseSummaryBody(value: unknown): SummaryTask[] {
  if (!isRecord(value)) {
    throw new HttpError(400, 'VALIDATION_ERROR', 'Ожидается JSON-объект')
  }
  const items = value.items
  if (!Array.isArray(items) || items.length > MAX_ITEMS) {
    throw new HttpError(
      400,
      'VALIDATION_ERROR',
      `items должен быть массивом до ${MAX_ITEMS} элементов`,
    )
  }
  const parsed: SummaryTask[] = []
  for (const item of items) {
    if (!isSummaryTask(item)) {
      throw new HttpError(400, 'VALIDATION_ERROR', 'Проверьте поля элементов')
    }
    parsed.push({ status: item.status, dueDate: item.dueDate })
  }
  return parsed
}
