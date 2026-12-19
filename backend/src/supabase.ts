import { createClient, isAuthRetryableFetchError } from '@supabase/supabase-js'
import type { SupabaseClient } from '@supabase/supabase-js'
import type { Config } from './config.js'
import type { Logger } from './logger.js'


const statelessAuth = {
  autoRefreshToken: false,
  persistSession: false,
  detectSessionInUrl: false,
} as const

type SupabaseSettings = Pick<Config, 'supabaseUrl' | 'publishableKey'>

// Результат проверки токена: id пользователя или null для недействительного.
// Исключение означает сбой самой проверки (Supabase Auth недоступен).
// передаёт токен авторизованного пользователя. Благодаря этому Supabase понимает, 
// от имени какого пользователя выполняется запрос.
export type TokenVerifier = (token: string) => Promise<string | null>


export function createSupabaseVerifier(
  settings: SupabaseSettings,
  logger: Logger,
): TokenVerifier {
  const authClient = createClient(settings.supabaseUrl, settings.publishableKey, {
    auth: statelessAuth,
  })

  return async (token) => {
    //getUser та функция создаёт отдельный клиент Supabase для каждого запроса пользователя. 
    // Она передаёт токен авторизованного пользователя, чтобы Supabase мог определить, кто выполняет запрос
    const { data, error } = await authClient.auth.getUser(token)

    if (error) {
      if (isAuthRetryableFetchError(error)) {

        logger.error('Supabase Auth недоступен', { status: error.status })
        throw new Error('Supabase Auth недоступен')
      }
      // Истёк CTk, подделан, передаёт токен именно того пользователя в 401.
      // В журнал идёт чей запрос сейчас обрабатывается техническая причина без токена.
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

export function createUserClient(
  settings: SupabaseSettings,
  token: string,
): SupabaseClient {
  return createClient(settings.supabaseUrl, settings.publishableKey, {
    accessToken: async () => token,
    auth: statelessAuth,
  })
}
