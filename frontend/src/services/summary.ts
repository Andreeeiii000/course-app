import { ApiError, apiFetch } from './api'

// Ответ собственного Node API (ЛР 9): GET /api/summary?from=…&to=….
export type TaskSummary = {
  active: number
  completed: number
  overdue: number
}

// Период сводки: календарные даты YYYY-MM-DD, обе границы включаются.
export type SummaryPeriod = { from: string; to: string }

// Те же ограничения, что на сервере (backend/src/validation.ts). Сервер всё
// равно проверяет их сам: эта проверка только ускоряет ответ пользователю.
export const MAX_PERIOD_DAYS = 366

const dayMs = 24 * 60 * 60 * 1000

function isDate(value: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value))
}

// Текст ошибки периода или пустая строка, если период допустим.
export function validatePeriod({ from, to }: SummaryPeriod): string {
  if (!isDate(from) || !isDate(to)) return 'Укажите обе даты периода.'
  if (from > to) return 'Начало периода позже его конца.'
  const days = (Date.parse(to) - Date.parse(from)) / dayMs + 1
  if (days > MAX_PERIOD_DAYS) {
    return `Период не может быть длиннее ${MAX_PERIOD_DAYS} дней.`
  }
  return ''
}

function pad(value: number): string {
  return String(value).padStart(2, '0')
}

// Дата в местном календаре пользователя в формате YYYY-MM-DD.
function toIsoDate(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

// Период по умолчанию: 30 дней назад — 30 дней вперёд.
export function defaultPeriod(now: Date = new Date()): SummaryPeriod {
  const from = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 30)
  const to = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 30)
  return { from: toIsoDate(from), to: toIsoDate(to) }
}

// JSON из сети не проверяется TypeScript, поэтому форму ответа проверяем сами.
function isTaskSummary(value: unknown): value is TaskSummary {
  if (typeof value !== 'object' || value === null) return false
  return (
    'active' in value && Number.isInteger(value.active) &&
    'completed' in value && Number.isInteger(value.completed) &&
    'overdue' in value && Number.isInteger(value.overdue)
  )
}

// Браузер присылает только границы периода и токен. Строки читает сам сервер
// (под RLS этого пользователя), показатели считает сервер: ни массива задач,
// ни готовых чисел, ни userId в запросе нет.
export async function getTaskSummary(
  period: SummaryPeriod,
  accessToken: string,
  signal?: AbortSignal,
): Promise<TaskSummary> {
  const query = new URLSearchParams({ from: period.from, to: period.to })
  const data = await apiFetch<unknown>(`/api/summary?${query}`, accessToken, {
    signal,
  })
  if (!isTaskSummary(data)) {
    throw new ApiError(200, 'BAD_RESPONSE', 'API вернул ответ в неожиданном формате.')
  }
  return { active: data.active, completed: data.completed, overdue: data.overdue }
}
