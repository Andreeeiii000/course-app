// Поля ошибки Supabase/PostgREST, которых достаточно для объяснения пользователю.
// Такую же структуру postgrest-js собирает и для сбоя сети (там status = 0).
export type DbError = {
  message: string
  code?: string
  details?: string | null
  hint?: string | null
}

// Имя нарушенного ограничения из текста ошибки PostgreSQL:
// «... violates check constraint "tasks_title_length"».
function constraintName(error: DbError): string {
  const match = /constraint "([^"]+)"/.exec(error.message)
  return match ? match[1] : ''
}

// Предметное объяснение вместо «что-то пошло не так». Сообщение не содержит ни
// токенов, ни данных запроса: только причину и действие, которое поможет.
//
// action  — что пытались сделать («Не удалось сохранить задачу»);
// error   — поле error из ответа supabase-js;
// status  — HTTP-статус ответа; 0 означает, что запрос не дошёл до сервера
//           (нет сети, сервер недоступен, запрос отменён).
export function explainError(
  action: string,
  error: DbError,
  status: number,
): string {
  if (status === 0) {
    if (error.message.startsWith('AbortError')) {
      return `${action}: запрос отменён.`
    }
    return (
      `${action}: нет связи с сервером. ` +
      'Проверьте подключение к сети и повторите попытку.'
    )
  }

  const code = error.code ?? ''

  // Просроченный или недействительный токен сессии.
  if (status === 401 || code === 'PGRST301' || code === 'PGRST303') {
    return `${action}: сессия истекла. Войдите заново.`
  }

  switch (code) {
    case '23503': {
      // Нарушен внешний ключ. При записи задачи это почти всегда тег,
      // которого уже нет в справочнике (его удалил администратор).
      const text = `${error.message} ${error.details ?? ''}`
      if (text.includes('tasks_tag_id_fkey')) {
        return (
          `${action}: выбранный тег не найден в справочнике. ` +
          'Нажмите «Обновить справочник» и выберите тег заново.'
        )
      }
      return `${action}: связанная запись не найдена.`
    }
    case '23514': {
      // Ограничение CHECK, которое не поймала проверка формы.
      switch (constraintName(error)) {
        case 'tasks_title_length':
          return `${action}: название должно содержать от 3 до 100 символов.`
        case 'tasks_done_requires_description':
          return (
            `${action}: у завершённой задачи должно быть описание результата.`
          )
        default:
          return `${action}: данные не прошли проверку в базе.`
      }
    }
    case '42501':
      // Политика RLS или отсутствие права. Не раскрываем, существует ли строка.
      return `${action}: у текущего аккаунта нет доступа к этой записи.`
    case 'PGRST200':
      // Запрос просит связанную таблицу, а ключа между таблицами в схеме нет.
      return (
        `${action}: в схеме БД не найдена связь задач с тегами. ` +
        'Проверьте, что применена миграция ЛР 7 (tasks_tag_id_fkey).'
      )
  }

  return `${action}: ${error.message}`
}
