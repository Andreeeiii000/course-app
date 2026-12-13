import type { RequestHandler, Response } from 'express'
import { HttpError } from './errors.js'
import type { TokenVerifier } from './supabase.js'

// Результат проверки: живёт только в res.locals текущего запроса.
export type AuthContext = { token: string; userId: string }

declare module 'express-serve-static-core' {
  interface Locals {
    auth?: AuthContext
  }
}

// Форма значения: «Bearer » и непустой токен из символов token68. Заголовок
// Authorization длиннее 4 КБ не принимается: настоящий JWT заметно короче.
const bearerPattern = /^Bearer ([A-Za-z0-9\-._~+/]+=*)$/
const MAX_HEADER_LENGTH = 4096

export function extractBearerToken(header: string | undefined): string | null {
  if (header === undefined || header.length > MAX_HEADER_LENGTH) return null
  const match = bearerPattern.exec(header)
  return match ? match[1] : null
}

// Middleware requireUser (ЛР 9, шаг 3). Сначала проверяется форма заголовка,
// затем токен проверяет Supabase Auth. Отказ — всегда 401 без подробностей;
// сбой самой проверки уходит в общий обработчик как 500.
export function createRequireUser(verify: TokenVerifier): RequestHandler {
  return async (request, response, next) => {
    const token = extractBearerToken(request.get('authorization'))
    if (token === null) {
      next(new HttpError(401, 'UNAUTHORIZED', 'Требуется вход'))
      return
    }
    try {
      const userId = await verify(token)
      if (userId === null) {
        next(new HttpError(401, 'UNAUTHORIZED', 'Сессия недействительна'))
        return
      }
      response.locals.auth = { token, userId }
      next()
    } catch (error) {
      next(error)
    }
  }
}

// Обработчики защищённых маршрутов получают контекст только через эту функцию.
export function getAuth(response: Response): AuthContext {
  const auth = response.locals.auth
  if (!auth) throw new HttpError(401, 'UNAUTHORIZED', 'Требуется вход')
  return auth
}
