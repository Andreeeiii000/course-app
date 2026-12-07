// Ошибка с HTTP-статусом и машинным кодом. Её сообщение безопасно показывать
// клиенту: общий обработчик ошибок отправляет именно status, code и message.
export class HttpError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
  ) {
    super(message)
  }
}
