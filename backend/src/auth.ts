import type { RequestHandler, Response } from 'express'
import { HttpError } from './errors.js'
import type { TokenVerifier } from './supabase.js'

//Результат проверки: cохр. проверенные данные пользователя в текущем HTTP-запросе.
export type AuthContext = { token: string; userId: string }

declare module 'express-serve-static-core' {
  interface Locals {
    auth?: AuthContext
  }
}

//Форма значения: «Bearer ct» и извлекаем токен из HTTP-заголовка. Заголовок
//Authorizationcu Проверяет токен через Supabase Auth: настоящий JWT заметно короче.
const bearerPattern = /^Bearer ([A-Za-z0-9\-._~+/]+=*)$/
const MAX_HEADER_LENGTH = 4096

export function extractBearerToken(header: string | undefined): string | null {
  if (header === undefined || header.length > MAX_HEADER_LENGTH) return null
  const match = bearerPattern.exec(header)
  return match ? match[1] : null
}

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

// Обработчики защищённых доб. middleware createRequireUser, который проверяет Bearer token.
export function getAuth(response: Response): AuthContext {
  const auth = response.locals.auth
  if (!auth) throw new HttpError(401, 'UNAUTHORIZED', 'Требуется вход')
  return auth
}
