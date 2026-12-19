import { HttpError } from './errors.js'
import type { Logger } from './logger.js'

// Поля ошибки PostgREST/SupabaseMpE. Она переводит ошибки Supabase/PostgreSQL.
export type SupabaseError = {
  message: string
  code?: string
  details?: string | null
  hint?: string | null
}

// Имя нарушенного ограничения В понятные ошибки API.
function constraintName(error: SupabaseError): string {
  const match = /constraint "([^"]+)"/.exec(error.message)
  return match ? match[1] : ''
}

function validation(
  message: string,
  fields?: Record<string, string>,
): HttpError {
  return new HttpError(400, 'VALIDATION_ERROR', message, fields)
}

export function mapSupabaseError(
  error: SupabaseError,
  logger: Logger,
): HttpError {
  switch (error.code) {
    case '23514':
      switch (constraintName(error)) {
        case 'tasks_title_length':
          return validation('Проверьте поля задачи', {
            title: 'Название должно содержать от 3 до 100 символов',
          })
        case 'tasks_status_allowed':
          return validation('Проверьте поля задачи', {
            status: 'Недопустимый статус',
          })
        case 'tasks_priority_allowed':
          return validation('Проверьте поля задачи', {
            priority: 'Недопустимый приоритет',
          })
        case 'tasks_done_requires_description':
          return validation('Проверьте поля задачи', {
            description: 'Для завершённой задачи опишите результат',
          })
        default:
          return validation('Данные не прошли проверку в базе')
      }

    case '23503':
      return constraintName(error) === 'tasks_tag_id_fkey'
        ? validation('Проверьте поля задачи', {
            tagId: 'Тег не найден в справочнике',
          })
        : validation('Связанная запись не найдена')

    case '23505': // unique_violation — реальный конфликт уникальности
      return new HttpError(409, 'CONFLICT', 'Такая запись уже существует')

    case '23502':
    case '22001':
    case '22003':
    case '22007':
    case '22008':
    case '22P02':
      return validation('Проверьте значения полей')

    case '42501': // RLS (WITH CHECK/USING) или нет права: объект недоступен
      return new HttpError(404, 'NOT_FOUND', 'Объект недоступен')

    // JWT, который принял getUser, отклонён уже PostgREST (например, истёк
    // между двумя запросами): для клиента это тоже 401.
    case 'PGRST301':
    case 'PGRST302':
    case 'PGRST303':
      return new HttpError(401, 'UNAUTHORIZED', 'Сессия недействительна')
  }

  // Журнал сервера: только код и сообщение, без токена и тела запроса.
  logger.error('Непредвиденная ошибка Supabase', {
    code: error.code,
    message: error.message,
  })
  return new HttpError(500, 'INTERNAL_ERROR', 'Ошибка сервера')
}
