import type { Task } from '../types/task'

// Ответ собственного Node API (ЛР 8): POST /api/summary/tasks.
export type TaskSummary = {
  active: number
  completed: number
  overdue: number
}

// Адрес API берётся из окружения, а не из исходного кода (frontend/.env.local).
const apiBaseUrl = import.meta.env.VITE_API_BASE_URL

// JSON из сети не проверяется TypeScript, поэтому форму ответа проверяем сами.
function isTaskSummary(value: unknown): value is TaskSummary {
  if (typeof value !== 'object' || value === null) return false
  return (
    'active' in value && Number.isInteger(value.active) &&
    'completed' in value && Number.isInteger(value.completed) &&
    'overdue' in value && Number.isInteger(value.overdue)
  )
}

// Сообщение из конверта { error: { message } }, если ответ его содержит.
function apiErrorMessage(payload: unknown): string | null {
  if (typeof payload !== 'object' || payload === null) return null
  if (!('error' in payload)) return null
  const error = payload.error
  if (typeof error !== 'object' || error === null) return null
  if (!('message' in error)) return null
  return typeof error.message === 'string' ? error.message : null
}

// Отправляет API только то, что нужно расчёту: status и dueDate. Без id, title,
// owner_id, email и токенов. Сервер сам считает показатели и ничего не хранит.
export async function getTaskSummary(
  items: Task[],
  signal?: AbortSignal,
): Promise<TaskSummary> {
  if (!apiBaseUrl) {
    throw new Error(
      'Адрес API не задан: добавьте VITE_API_BASE_URL в frontend/.env.local ' +
        'и перезапустите Vite.',
    )
  }

  let response: Response
  try {
    response = await fetch(`${apiBaseUrl.replace(/\/+$/, '')}/api/summary/tasks`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        items: items.map(({ status, dueDate }) => ({ status, dueDate })),
      }),
      signal,
    })
  } catch (error: unknown) {
    // Отмена запроса — не ошибка для пользователя: пусть решает вызывающий код.
    if (error instanceof DOMException && error.name === 'AbortError') throw error
    throw new Error(
      'API сводки недоступен: проверьте, что backend запущен ' +
        '(npm run dev в папке backend) и адрес в VITE_API_BASE_URL верный. ' +
        'Задачи в Supabase доступны, список и формы работают.',
      { cause: error },
    )
  }

  const payload: unknown = await response.json().catch(() => null)

  if (!response.ok) {
    throw new Error(
      apiErrorMessage(payload) ?? `Ошибка API: ${response.status}`,
    )
  }

  const data =
    typeof payload === 'object' && payload !== null && 'data' in payload
      ? payload.data
      : null
  if (!isTaskSummary(data)) {
    throw new Error('API вернул ответ в неожиданном формате.')
  }
  return { active: data.active, completed: data.completed, overdue: data.overdue }
}
