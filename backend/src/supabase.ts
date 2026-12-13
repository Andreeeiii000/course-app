import { createClient, isAuthRetryableFetchError } from '@supabase/supabase-js'
import type { SupabaseClient } from '@supabase/supabase-js'
import type { Config } from './config.js'
import type { Logger } from './logger.js'

// Сервер не хранит ни сессию, ни токены пользователей: ничего не обновляет,
// не сохраняет и не читает из URL.
const statelessAuth = {
  autoRefreshToken: false,
  persistSession: false,
  detectSessionInUrl: false,
} as const

type SupabaseSettings = Pick<Config, 'supabaseUrl' | 'publishableKey'>

// Результат проверки токена: id пользователя или null для недействительного.
// Исключение означает сбой самой проверки (Supabase Auth недоступен).
export type TokenVerifier = (token: string) => Promise<string | null>

// Auth-клиент нужен только для getUser(token): он без сессии и общий для всех
// запросов, потому что не хранит данных пользователей. Токен передаётся
// аргументом, а не устанавливается в клиент.
export function createSupabaseVerifier(
  settings: SupabaseSettings,
  logger: Logger,
): TokenVerifier {
  const authClient = createClient(settings.supabaseUrl, settings.publishableKey, {
    auth: statelessAuth,
  })

  return async (token) => {
    // getUser ходит в Supabase Auth: подпись, срок действия и существование
    // пользователя проверяются там, а не декодированием payload.
    const { data, error } = await authClient.auth.getUser(token)

    if (error) {
      if (isAuthRetryableFetchError(error)) {
        // Сеть или 5xx со стороны Auth: это не вина клиента, а значит не 401.
        logger.error('Supabase Auth недоступен', { status: error.status })
        throw new Error('Supabase Auth недоступен')
      }
      // Истёк, подделан, пользователь удалён — клиент получит один и тот же 401.
      // В журнал идёт техническая причина без токена.
      logger.warn('Токен отклонён Supabase Auth', {
        name: error.name,
        status: error.status,
        code: error.code,
      })
      return null
    }
    return data.user?.id ?? null
  }
}

// Клиент для данных ОДНОГО запроса. Опция accessToken возвращает JWT этого
// запроса, поэтому PostgreSQL видит роль authenticated и auth.uid() этого
// пользователя, а RLS из ЛР 6 продолжает работать. Клиент создаётся внутри
// обработчика и не сохраняется: общего изменяемого клиента с чужим токеном нет.
export function createUserClient(
  settings: SupabaseSettings,
  token: string,
): SupabaseClient {
  return createClient(settings.supabaseUrl, settings.publishableKey, {
    accessToken: async () => token,
    auth: statelessAuth,
  })
}
