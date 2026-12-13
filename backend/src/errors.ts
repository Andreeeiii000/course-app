// Ошибки полей: ключ — имя поля контракта API (tagId, title, dueDate, …),
// значение — безопасное сообщение для пользователя.
export type FieldErrors = Record<string, string>

// Ошибка с HTTP-статусом и машинным кодом. Её сообщение безопасно показывать
// клиенту: общий обработчик ошибок отправляет именно status, code, message и,
// если они есть, fields.
export class HttpError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
    public fields?: FieldErrors,
  ) {
    super(message)
  }
}
