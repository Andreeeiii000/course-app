import express from 'express'
import type { ErrorRequestHandler } from 'express'
import cors from 'cors'
import { HttpError } from './errors.js'
import { calculateTaskSummary, todayIsoDate } from './summary.js'
import { parseSummaryBody } from './validation.js'

export type AppOptions = {
  // Разрешённые origin(ы) frontend для CORS.
  frontendOrigin: string | string[]
  // Источник текущего времени; в тестах подменяется.
  now?: () => Date
}

// Ошибки express.json (body-parser) приходят до маршрута и несут поле type.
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

const errorHandler: ErrorRequestHandler = (error, _request, response, next) => {
  // Ответ уже начат: дальше разбирается стандартный обработчик Express.
  if (response.headersSent) {
    next(error)
    return
  }

  if (error instanceof HttpError) {
    response.status(error.status).json({
      error: { code: error.code, message: error.message },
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
  console.error(error)
  response.status(500).json({
    error: { code: 'INTERNAL_ERROR', message: 'Ошибка сервера' },
  })
}

export function createApp(options: AppOptions) {
  const now = options.now ?? (() => new Date())
  const app = express()

  // CORS — до маршрутов, чтобы заголовки были и у ответов с ошибками.
  app.use(
    cors({
      origin: options.frontendOrigin,
      methods: ['GET', 'POST'],
      allowedHeaders: ['Content-Type'],
    }),
  )

  // Разбор JSON с ограничением размера тела — до POST-маршрутов.
  app.use(express.json({ limit: '100kb' }))

  app.get('/api/health', (_request, response) => {
    response.status(200).json({ status: 'ok' })
  })

  app.post('/api/summary/:kind', (request, response) => {
    if (request.params.kind !== 'tasks') {
      throw new HttpError(404, 'NOT_FOUND', 'Вид сводки не найден')
    }
    const items = parseSummaryBody(request.body)
    const data = calculateTaskSummary(items, todayIsoDate(now()))
    response.status(200).json({ data })
  })

  // 404 — после известных маршрутов и до обработчика ошибок.
  app.use((_request, response) => {
    response.status(404).json({
      error: { code: 'NOT_FOUND', message: 'Маршрут не найден' },
    })
  })

  // Общий обработчик ошибок — последним (четыре аргумента).
  app.use(errorHandler)

  return app
}
