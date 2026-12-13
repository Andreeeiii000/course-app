import express from 'express'
import type { ErrorRequestHandler } from 'express'
import cors from 'cors'
import { createRequireUser, getAuth } from './auth.js'
import { HttpError } from './errors.js'
import type { Logger } from './logger.js'
import { loadAllTasksForSummary } from './summaryData.js'
import { calculateTaskSummary, todayIsoDate } from './summary.js'
import { createSupabaseVerifier, createUserClient } from './supabase.js'
import { insertTask } from './tasks.js'
import { parseCreateTask, parseDateRange } from './validation.js'

export type AppOptions = {
  // Разрешённые origin(ы) frontend для CORS.
  frontendOrigin: string | string[]
  // Адрес проекта Supabase и publishable key. Secret key и service_role
  // сюда не передаются: приложение работает только в контексте пользователя.
  supabaseUrl: string
  publishableKey: string
  // Источник текущего времени; в тестах подменяется.
  now?: () => Date
  // Журнал сервера; в тестах подменяется.
  logger?: Logger
}

// Ошибки express.json (body-parser) приходят до обработчика и несут поле type.
function bodyParserErrorType(error: unknown): string | null {
  if (typeof error === 'object' && error !== null && 'type' in error) {
    return typeof error.type === 'string' ? error.type : null
  }
  return null
}

function clientErrorStatus(error: unknown): number | null {
  if (typeof error === 'object' && error !== null && 'status' in error) {
    const status = error.status
    if (typeof status === 'number' && status >= 400 && status < 500) {
      return status
    }
  }
  return null
}

function createErrorHandler(logger: Logger): ErrorRequestHandler {
  return (error, _request, response, next) => {
    // Ответ уже начат: дальше разбирается стандартный обработчик Express.
    if (response.headersSent) {
      next(error)
      return
    }

    if (error instanceof HttpError) {
      response.status(error.status).json({
        error: {
          code: error.code,
          message: error.message,
          ...(error.fields ? { fields: error.fields } : {}),
        },
      })
      return
    }

    const type = bodyParserErrorType(error)
    if (type === 'entity.parse.failed') {
      response.status(400).json({
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Тело запроса не является корректным JSON',
        },
      })
      return
    }
    if (type === 'entity.too.large') {
      response.status(413).json({
        error: {
          code: 'PAYLOAD_TOO_LARGE',
          message: 'Тело запроса слишком большое (лимит 100 КБ)',
        },
      })
      return
    }
    if (clientErrorStatus(error) !== null) {
      response.status(400).json({
        error: { code: 'BAD_REQUEST', message: 'Некорректный запрос' },
      })
      return
    }

    // Причина остаётся в журнале сервера; клиенту уходит безопасный ответ без
    // stack trace, путей к файлам и внутренних объектов библиотек.
    logger.error('Необработанная ошибка', error)
    response.status(500).json({
      error: { code: 'INTERNAL_ERROR', message: 'Ошибка сервера' },
    })
  }
}

export function createApp(options: AppOptions) {
  const now = options.now ?? (() => new Date())
  const logger = options.logger ?? console
  const settings = {
    supabaseUrl: options.supabaseUrl,
    publishableKey: options.publishableKey,
  }
  const requireUser = createRequireUser(createSupabaseVerifier(settings, logger))
  // Тело разбирается в маршруте ПОСЛЕ requireUser: запрос без токена получает
  // 401, не заставляя сервер разбирать чужой JSON.
  const jsonBody = express.json({ limit: '100kb' })

  const app = express()

  // CORS — до маршрутов, чтобы заголовки были и у ответов с ошибками.
  app.use(
    cors({
      origin: options.frontendOrigin,
      methods: ['GET', 'POST'],
      allowedHeaders: ['Content-Type', 'Authorization'],
    }),
  )

  // Публичный маршрут: без токена и без обращения к Supabase.
  app.get('/api/health', (_request, response) => {
    response.status(200).json({ status: 'ok' })
  })

  // Создание основной сущности: React → Node → Supabase.
  app.post('/api/tasks', requireUser, jsonBody, async (request, response) => {
    const input = parseCreateTask(request.body)
    const { token, userId } = getAuth(response)
    // Клиент создаётся на каждый запрос и нигде не сохраняется.
    const supabase = createUserClient(settings, token)
    const data = await insertTask(supabase, userId, input, logger)
    response.status(201).json({ data })
  })

  // Личная сводка: строки читает сам сервер, показатели считает сервер.
  // Браузер присылает только границы периода.
  app.get('/api/summary', requireUser, async (request, response) => {
    const range = parseDateRange(request.query, todayIsoDate(now()))
    const { token } = getAuth(response)
    const supabase = createUserClient(settings, token)
    const items = await loadAllTasksForSummary(supabase, range, logger)
    const data = calculateTaskSummary(items, range.today)
    response.status(200).json({ data })
  })

  // 404 — после известных маршрутов и до обработчика ошибок.
  app.use((_request, response) => {
    response.status(404).json({
      error: { code: 'NOT_FOUND', message: 'Маршрут не найден' },
    })
  })

  // Общий обработчик ошибок — последним (четыре аргумента).
  app.use(createErrorHandler(logger))

  return app
}
