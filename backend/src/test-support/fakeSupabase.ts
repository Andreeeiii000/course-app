// Учебный двойник Supabase для автоматических проверок: маленький HTTP-сервер,
// который отвечает так же, как Supabase Auth (GET /auth/v1/user) и PostgREST
// (/rest/v1/tasks). Настоящий supabase-js ходит в него по сети, поэтому тесты
// проверяют реальные заголовки Authorization/apikey и реальный разбор ответов.
//
// RLS моделируется так же, как в миграциях ЛР 6: строки видны и создаются
// только владельцем (owner_id = пользователь токена); роль anon доступа не имеет.
// Двойник НЕ заменяет проверку на настоящем проекте Supabase: она выполняется
// вручную по сценарию из docs/progress.md.
import { randomUUID } from 'node:crypto'
import { createServer } from 'node:http'
import type { IncomingMessage, Server, ServerResponse } from 'node:http'
import type { AddressInfo } from 'node:net'

export type FakeTaskRow = {
  id: string
  owner_id: string
  tag_id: string
  title: string
  description: string
  status: string
  due_date: string
  priority: string
  created_at: string
}

export type RecordedRequest = {
  method: string
  path: string
  search: string
  authorization: string | undefined
  apikey: string | undefined
}

export const PUBLISHABLE_KEY = 'sb_publishable_test_key'

export class FakeSupabase {
  // токен → id пользователя
  readonly users = new Map<string, string>()
  readonly tags = [
    { id: 'study', name: 'Учёба' },
    { id: 'work', name: 'Работа' },
  ]
  readonly tasks: FakeTaskRow[] = []
  readonly requests: RecordedRequest[] = []
  // Как max_rows в PostgREST: страница не больше этого числа строк.
  maxRows = 1000
  // Случайная задержка 0–N мс: перемешивает параллельные запросы.
  jitterMs = 0
  // Имитация недоступности сервисов: оборванное соединение.
  authDown = false
  restDown = false

  private constructor(
    private readonly server: Server,
    readonly url: string,
  ) {}

  static async start(): Promise<FakeSupabase> {
    let instance!: FakeSupabase
    const server = createServer((request, response) => {
      void instance.handle(request, response)
    })
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve))
    const port = (server.address() as AddressInfo).port
    instance = new FakeSupabase(server, `http://127.0.0.1:${port}`)
    return instance
  }

  async close(): Promise<void> {
    this.server.closeAllConnections()
    await new Promise<void>((resolve) => this.server.close(() => resolve()))
  }

  addUser(token: string, userId: string): void {
    this.users.set(token, userId)
  }

  // Строки для проверки пагинации: добавляются мимо API, как данные в БД.
  seed(ownerId: string, count: number, make: (index: number) => Partial<FakeTaskRow>) {
    for (let index = 0; index < count; index += 1) {
      this.tasks.push({
        id: randomUUID(),
        owner_id: ownerId,
        tag_id: 'study',
        title: `Задача ${index}`,
        description: '',
        status: 'todo',
        due_date: '2026-12-10',
        priority: 'medium',
        created_at: new Date().toISOString(),
        ...make(index),
      })
    }
  }

  restRequests(): RecordedRequest[] {
    return this.requests.filter((item) => item.path.startsWith('/rest/'))
  }

  // ---------------------------------------------------------------------

  private async handle(request: IncomingMessage, response: ServerResponse) {
    const url = new URL(request.url ?? '/', 'http://fake')
    const header = (name: string) => {
      const value = request.headers[name]
      return Array.isArray(value) ? value[0] : value
    }
    this.requests.push({
      method: request.method ?? '',
      path: url.pathname,
      search: url.search,
      authorization: header('authorization'),
      apikey: header('apikey'),
    })

    if (this.jitterMs > 0) {
      await new Promise((resolve) => setTimeout(resolve, Math.random() * this.jitterMs))
    }

    const down =
      (url.pathname.startsWith('/auth/') && this.authDown) ||
      (url.pathname.startsWith('/rest/') && this.restDown)
    if (down) {
      request.socket.destroy()
      return
    }

    const bearer = /^Bearer (.+)$/.exec(header('authorization') ?? '')?.[1]
    const userId = bearer === undefined ? undefined : this.users.get(bearer)

    if (url.pathname === '/auth/v1/user' && request.method === 'GET') {
      if (userId === undefined) {
        send(response, 401, {
          code: 401,
          error_code: 'bad_jwt',
          msg: 'invalid JWT: unable to parse or verify signature',
        })
        return
      }
      send(response, 200, {
        id: userId,
        aud: 'authenticated',
        role: 'authenticated',
        email: `${userId}@example.test`,
        app_metadata: {},
        user_metadata: {},
        created_at: '2026-01-01T00:00:00Z',
      })
      return
    }

    if (url.pathname === '/rest/v1/tasks') {
      this.handleTasks(request, response, url, bearer, userId)
      return
    }
    send(response, 404, { message: 'not found' })
  }

  private handleTasks(
    request: IncomingMessage,
    response: ServerResponse,
    url: URL,
    bearer: string | undefined,
    userId: string | undefined,
  ) {
    if (bearer === undefined || bearer === PUBLISHABLE_KEY) {
      // Только ключ без токена пользователя — роль anon: прав на tasks нет (ЛР 6).
      send(response, 401, {
        code: '42501',
        message: 'permission denied for table tasks',
        details: null,
        hint: null,
      })
      return
    }
    if (userId === undefined) {
      send(response, 401, {
        code: 'PGRST301',
        message: 'JWT could not be decoded',
        details: null,
        hint: null,
      })
      return
    }

    if (request.method === 'POST') {
      void readBody(request).then((body) => {
        this.insert(response, url, userId, body, request.headers.accept ?? '')
      })
      return
    }

    if (request.method === 'GET') {
      // RLS: видны только свои строки. Условия периода — как в PostgREST.
      let rows = this.tasks.filter((row) => row.owner_id === userId)
      for (const condition of url.searchParams.getAll('due_date')) {
        const [operator, value] = [condition.slice(0, 3), condition.slice(4)]
        rows = rows.filter((row) =>
          operator === 'gte' ? row.due_date >= value : operator === 'lte' ? row.due_date <= value : true,
        )
      }
      if (url.searchParams.get('order') === 'id.asc') {
        rows = [...rows].sort((a, b) => a.id.localeCompare(b.id))
      }
      const offset = Number(url.searchParams.get('offset') ?? 0)
      const limit = Math.min(Number(url.searchParams.get('limit') ?? this.maxRows), this.maxRows)
      const columns = (url.searchParams.get('select') ?? '*').split(',').map((item) => item.trim())
      const page = rows.slice(offset, offset + limit).map((row) => pick(row, columns))
      send(response, 200, page)
      return
    }
    send(response, 405, { message: 'method not allowed' })
  }

  private insert(
    response: ServerResponse,
    url: URL,
    userId: string,
    body: unknown,
    accept: string,
  ) {
    const row = (typeof body === 'object' && body !== null ? body : {}) as Record<string, unknown>
    const text = (value: unknown) => (typeof value === 'string' ? value : '')

    // WITH CHECK: новая строка принадлежит пользователю токена.
    if (row.owner_id !== userId) {
      send(response, 403, {
        code: '42501',
        message: 'new row violates row-level security policy for table "tasks"',
        details: null,
        hint: null,
      })
      return
    }
    const check = (name: string) =>
      send(response, 400, {
        code: '23514',
        message: `new row for relation "tasks" violates check constraint "${name}"`,
        details: 'Failing row contains (...).',
        hint: null,
      })

    if (!this.tags.some((tag) => tag.id === row.tag_id)) {
      send(response, 409, {
        code: '23503',
        message: 'insert or update on table "tasks" violates foreign key constraint "tasks_tag_id_fkey"',
        details: 'Key is not present in table "tags".',
        hint: null,
      })
      return
    }
    const titleLength = [...text(row.title).trim()].length
    if (titleLength < 3 || titleLength > 100) return check('tasks_title_length')
    if (!['todo', 'in_progress', 'done'].includes(text(row.status))) return check('tasks_status_allowed')
    if (!['low', 'medium', 'high'].includes(text(row.priority))) return check('tasks_priority_allowed')
    if (row.status === 'done' && text(row.description).trim() === '') {
      return check('tasks_done_requires_description')
    }

    const saved: FakeTaskRow = {
      id: randomUUID(),
      owner_id: userId,
      tag_id: text(row.tag_id),
      title: text(row.title),
      description: text(row.description),
      status: text(row.status),
      due_date: text(row.due_date),
      priority: text(row.priority),
      created_at: new Date().toISOString(),
    }
    this.tasks.push(saved)

    const tag = this.tags.find((item) => item.id === saved.tag_id) ?? null
    const output = url.searchParams.get('select')?.includes('tags(') ? { ...saved, tags: tag } : saved
    send(response, 201, accept.includes('vnd.pgrst.object') ? output : [output])
  }
}

function pick(row: FakeTaskRow, columns: string[]): Partial<FakeTaskRow> {
  if (columns.includes('*')) return row
  const output: Record<string, unknown> = {}
  for (const column of columns) {
    if (column in row) output[column] = row[column as keyof FakeTaskRow]
  }
  return output
}

function send(response: ServerResponse, status: number, body: unknown) {
  response.writeHead(status, { 'Content-Type': 'application/json' })
  response.end(JSON.stringify(body))
}

function readBody(request: IncomingMessage): Promise<unknown> {
  return new Promise((resolve) => {
    const chunks: Buffer[] = []
    request.on('data', (chunk: Buffer) => chunks.push(chunk))
    request.on('end', () => {
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString('utf8')))
      } catch {
        resolve(null)
      }
    })
  })
}
