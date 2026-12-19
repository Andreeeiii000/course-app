// Чтение и проверка переменных окружения при старте (ЛР 9, шаг 1).
// Сообщения об ошибках называют переменную, но никогда не содержат её значение.

export type Config = {
  port: number
  // Сетевой интерфейс: на хостинге нужен 0.0.0.0, иначе платформа не достучится до процесса.
  host: string
  frontendOrigins: string[]
  supabaseUrl: string
  publishableKey: string
}

export class ConfigError extends Error {}

// Ключи, которые в этом приложении запрещены: они обходят RLS.
// Расшифровка payload здесь — только защита от неверной настройки, а не
// проверка пользователя: подлинность токенов пользователей проверяет getUser.
function isPrivilegedKey(key: string): boolean {
  if (key.startsWith('sb_secret_')) return true
  const parts = key.split('.')
  if (parts.length !== 3) return false
  try {
    const payload: unknown = JSON.parse(
      Buffer.from(parts[1], 'base64url').toString('utf8'),
    )
    return (
      typeof payload === 'object' &&
      payload !== null &&
      'role' in payload &&
      payload.role === 'service_role'
    )
  } catch {
    return false
  }
}

// Origin — это схема + хост (+ порт) без пути и без слэша в конце. Браузер шлёт
// заголовок Origin именно в такой форме, а cors сравнивает строки точно: значение
// с путём, слэшем, '*' или заглавными буквами в хосте никогда бы не совпало.
export function isExactOrigin(value: string): boolean {
  try {
    const parsed = new URL(value)
    return (
      (parsed.protocol === 'https:' || parsed.protocol === 'http:') &&
      parsed.origin === value
    )
  } catch {
    return false
  }
}

export function loadConfig(env: NodeJS.ProcessEnv): Config {
  const problems: string[] = []

  // Порт задаёт платформа (PORT), в коде он не зашит. Допустимы 1–65535:
  // порт 0 означал бы «любой свободный», и платформа не нашла бы сервис.
  const portText = env.PORT?.trim() || '3000'
  const port = Number(portText)
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    problems.push('PORT должен быть целым числом от 1 до 65535')
  }

  const host = env.HOST?.trim() || '0.0.0.0'

  // Один или несколько origin через запятую: production SPA и, при желании,
  // localhost для разработки (5173 — Vite dev, 4173 — npm run preview).
  // Значение обязательно: молчаливый запасной localhost в production скрыл бы ошибку настройки.
  const frontendOrigins = (env.FRONTEND_ORIGIN ?? '')
    .split(',')
    .map((origin) => origin.trim())
    .filter((origin) => origin !== '')
  if (frontendOrigins.length === 0) {
    problems.push('Не задана переменная FRONTEND_ORIGIN')
  } else if (!frontendOrigins.every(isExactOrigin)) {
    problems.push(
      'FRONTEND_ORIGIN указан неверно: ожидается origin вида https://<хост> ' +
        'без пути, без слэша в конце и без «*» (несколько значений — через запятую)',
    )
  }

  let supabaseUrl = ''
  const rawUrl = env.SUPABASE_URL?.trim() ?? ''
  if (rawUrl === '') {
    problems.push('Не задана переменная SUPABASE_URL')
  } else {
    try {
      const parsed = new URL(rawUrl)
      if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
        throw new Error('protocol')
      }
      supabaseUrl = rawUrl.replace(/\/+$/, '')
    } catch {
      problems.push(
        'SUPABASE_URL указан неверно: ожидается адрес вида https://<проект>.supabase.co',
      )
    }
  }

  const publishableKey = env.SUPABASE_PUBLISHABLE_KEY?.trim() ?? ''
  if (publishableKey === '') {
    problems.push('Не задана переменная SUPABASE_PUBLISHABLE_KEY')
  } else if (isPrivilegedKey(publishableKey)) {
    problems.push(
      'В SUPABASE_PUBLISHABLE_KEY указан secret key или service_role: ' +
        'они обходят RLS и здесь запрещены. Нужен publishable key.',
    )
  }

  if (problems.length > 0) {
    throw new ConfigError(problems.join('\n'))
  }
  return { port, host, frontendOrigins, supabaseUrl, publishableKey }
}
