// Чтение и проверка переменных окружения при старте (ЛР 9, шаг 1).
// Сообщения об ошибках называют переменную, но никогда не содержат её значение.

export type Config = {
  port: number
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

export function loadConfig(env: NodeJS.ProcessEnv): Config {
  const problems: string[] = []

  const portText = env.PORT?.trim() || '3000'
  const port = Number(portText)
  if (!Number.isInteger(port) || port < 0 || port > 65535) {
    problems.push('PORT должен быть целым числом от 0 до 65535')
  }

  // Один или несколько origin через запятую: Vite dev (5173), preview (4173).
  const frontendOrigins = (env.FRONTEND_ORIGIN?.trim() || 'http://localhost:5173')
    .split(',')
    .map((origin) => origin.trim())
    .filter((origin) => origin !== '')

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
  return { port, frontendOrigins, supabaseUrl, publishableKey }
}
