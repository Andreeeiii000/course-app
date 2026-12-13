// Общий helper для запросов к собственному Node API (ЛР 9, шаг 2).
// Access token передаётся аргументом из актуальной Session: он не кэшируется
// здесь, не попадает в URL, localStorage, журнал или текст ошибки.

// Адрес API берётся из окружения, а не из исходного кода (frontend/.env.local).
const apiBaseUrl = import.meta.env.VITE_API_BASE_URL

// Ошибка API. message безопасно показывать пользователю: в нём нет токена,
// SQL и внутренних кодов базы. status === 0 — до сервера запрос не дошёл.
export class ApiError extends Error {
  readonly status: number
  readonly code: string
  // Ошибки отдельных полей (400): ключ — имя поля контракта (title, dueDate…).
  readonly fields: Record<string, string> | null

  constructor(
    status: number,
    code: string,
    message: string,
    fields: Record<string, string> | null = null,
    options?: ErrorOptions,
  ) {
    super(message, options)
    this.name = 'ApiError'
    this.status = status
    this.code = code
    this.fields = fields
  }
}

export const sessionExpiredMessage = 'Сессия истекла. Войдите заново.'

type ErrorBody = {
  code: string
  message: string | null
  fields: Record<string, string> | null
}

// JSON из сети не проверяется TypeScript: разбираем конверт ошибки вручную.
function readErrorBody(payload: unknown): ErrorBody {
  const empty: ErrorBody = { code: 'UNKNOWN', message: null, fields: null }
  if (typeof payload !== 'object' || payload === null) return empty
  if (!('error' in payload)) return empty
  const error = payload.error
  if (typeof error !== 'object' || error === null) return empty

  const code = 'code' in error && typeof error.code === 'string' ? error.code : 'UNKNOWN'
  const message =
    'message' in error && typeof error.message === 'string' ? error.message : null

  let fields: Record<string, string> | null = null
  if ('fields' in error && typeof error.fields === 'object' && error.fields !== null) {
    const entries = Object.entries(error.fields).filter(
      (entry): entry is [string, string] => typeof entry[1] === 'string',
    )
    if (entries.length > 0) fields = Object.fromEntries(entries)
  }
  return { code, message, fields }
}

// Запрос к защищённому маршруту: Authorization: Bearer <access token>.
// Возвращает payload.data; при ответе не 2xx бросает ApiError.
export async function apiFetch<T>(
  path: string,
  accessToken: string,
  init: RequestInit = {},
): Promise<T> {
  if (!apiBaseUrl) {
    throw new ApiError(
      0,
      'NOT_CONFIGURED',
      'Адрес API не задан: добавьте VITE_API_BASE_URL в frontend/.env.local ' +
        'и перезапустите Vite.',
    )
  }

  // Authorization выставляется последним: вызывающий код не может его подменить.
  const headers = new Headers(init.headers)
  if (init.body !== undefined && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json')
  }
  headers.set('Authorization', `Bearer ${accessToken}`)

  let response: Response
  try {
    response = await fetch(`${apiBaseUrl.replace(/\/+$/, '')}${path}`, {
      ...init,
      headers,
    })
  } catch (error: unknown) {
    // Отмена запроса — не ошибка для пользователя: пусть решает вызывающий код.
    if (error instanceof DOMException && error.name === 'AbortError') throw error
    throw new ApiError(
      0,
      'NETWORK_ERROR',
      'API недоступен: проверьте, что backend запущен (npm run dev в папке ' +
        'backend) и адрес в VITE_API_BASE_URL верный.',
      null,
      { cause: error },
    )
  }

  const payload: unknown = await response.json().catch(() => null)

  if (!response.ok) {
    const body = readErrorBody(payload)
    // 401: единый понятный текст; токен нигде не показывается.
    const message =
      response.status === 401
        ? sessionExpiredMessage
        : (body.message ?? `Ошибка API: ${response.status}`)
    throw new ApiError(response.status, body.code, message, body.fields)
  }

  if (typeof payload !== 'object' || payload === null || !('data' in payload)) {
    throw new ApiError(
      response.status,
      'BAD_RESPONSE',
      'API вернул ответ в неожиданном формате.',
    )
  }
  // Форму data проверяет вызывающий сервис: TypeScript её не видит.
  return payload.data as T
}
