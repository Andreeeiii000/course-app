// Интеграционные проверки ЛР 9: настоящее приложение createApp и настоящий
// supabase-js ходят в двойник Supabase по сети. Проверяются путь токена,
// изоляция двух пользователей, коды ошибок и полнота сводки.
import test from 'node:test'
import assert from 'node:assert/strict'
import type { AddressInfo } from 'node:net'
import { createApp } from './app.js'
import { FakeSupabase, PUBLISHABLE_KEY } from './test-support/fakeSupabase.js'

const origin = 'http://localhost:5173'
const A = { token: 'token-user-a', id: '11111111-1111-4111-8111-111111111111' }
const B = { token: 'token-user-b', id: '22222222-2222-4222-8222-222222222222' }

const fake = await FakeSupabase.start()
fake.addUser(A.token, A.id)
fake.addUser(B.token, B.id)

const logged: unknown[][] = []
const logger = {
  warn: (...args: unknown[]) => void logged.push(args),
  error: (...args: unknown[]) => void logged.push(args),
}

const server = createApp({
  frontendOrigin: origin,
  supabaseUrl: fake.url,
  publishableKey: PUBLISHABLE_KEY,
  now: () => new Date('2026-12-12T12:00:00Z'),
  logger,
}).listen(0)
await new Promise<void>((resolve) => server.once('listening', () => resolve()))
const baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`

test.after(async () => {
  server.close()
  await fake.close()
})

test.beforeEach(() => {
  // Каждый тест начинается с пустой «базы» и пустого журнала запросов.
  fake.tasks.length = 0
  fake.requests.length = 0
  logged.length = 0
  fake.authDown = false
  fake.restDown = false
  fake.jitterMs = 0
})

const validTask = {
  tagId: 'study',
  title: 'Сдать лабораторную 9',
  description: '',
  status: 'todo',
  dueDate: '2026-12-20',
  priority: 'high',
}

function api(path: string, token?: string, init: RequestInit = {}) {
  return fetch(`${baseUrl}${path}`, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(token === undefined ? {} : { Authorization: `Bearer ${token}` }),
      ...init.headers,
    },
  })
}

function postTask(token: string | undefined, body: unknown) {
  return api('/api/tasks', token, { method: 'POST', body: JSON.stringify(body) })
}

const summaryUrl = (from: string, to: string) => `/api/summary?from=${from}&to=${to}`
const wholeMonth = summaryUrl('2026-12-01', '2026-12-31')

// ---------------------------------------------------------------------------
// 401: нет токена или он недействителен
// ---------------------------------------------------------------------------

test('POST /api/tasks and GET /api/summary without Authorization return 401', async () => {
  const post = await postTask(undefined, validTask)
  const get = await api(wholeMonth)
  for (const response of [post, get]) {
    assert.equal(response.status, 401)
    const payload = await response.json()
    assert.equal(payload.error.code, 'UNAUTHORIZED')
  }
  // Без токена сервер вообще не обращается к Supabase.
  assert.equal(fake.requests.length, 0)
})

test('malformed Authorization headers return 401 without calling Supabase', async () => {
  const headers = ['Basic abc', 'Bearer', 'Bearer ', 'bearer lowercase', 'Bearer a b', 'Bearer ' + 'x'.repeat(5000)]
  for (const value of headers) {
    const response = await fetch(`${baseUrl}/api/summary?from=2026-12-01&to=2026-12-31`, {
      headers: { Authorization: value },
    })
    assert.equal(response.status, 401, value.slice(0, 20))
  }
  assert.equal(fake.requests.length, 0)
})

test('random string instead of a token returns 401 without stack trace or token', async () => {
  const random = 'not-a-real-token-123'
  for (const response of [await postTask(random, validTask), await api(wholeMonth, random)]) {
    assert.equal(response.status, 401)
    const text = await response.text()
    const payload = JSON.parse(text)
    assert.equal(payload.error.code, 'UNAUTHORIZED')
    assert.equal('stack' in payload.error, false)
    assert.equal(text.includes(random), false)
    assert.equal(text.includes('node_modules'), false)
  }
  // Проверка ушла в Supabase Auth, а до данных дело не дошло.
  assert.equal(fake.restRequests().length, 0)
  assert.ok(fake.requests.every((item) => item.path === '/auth/v1/user'))
})

test('token of a deleted/forged user is indistinguishable from an expired one', async () => {
  const forged = await api(wholeMonth, 'eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiJ4In0.forged')
  const missing = await api(wholeMonth, 'unknown-user')
  assert.deepEqual(await forged.json(), await missing.json())
})

// ---------------------------------------------------------------------------
// 201: создание записи и путь токена
// ---------------------------------------------------------------------------

test('POST /api/tasks creates a row for the verified user and returns 201', async () => {
  const response = await postTask(A.token, { ...validTask, title: '  Сдать ЛР  ' })
  assert.equal(response.status, 201)
  const { data } = await response.json()
  assert.equal(data.owner_id, A.id)
  assert.equal(data.title, 'Сдать ЛР') // обрезано
  assert.equal(data.tag_id, 'study')
  assert.deepEqual(data.tags, { id: 'study', name: 'Учёба' })
  assert.equal(typeof data.id, 'string')

  assert.equal(fake.tasks.length, 1)
  assert.equal(fake.tasks[0].owner_id, A.id)
})

test('both the Auth check and the data request carry the same user token and publishable key', async () => {
  await postTask(A.token, validTask)

  const auth = fake.requests.filter((item) => item.path === '/auth/v1/user')
  const rest = fake.restRequests()
  assert.equal(auth.length, 1)
  assert.equal(rest.length, 1)
  assert.equal(auth[0].authorization, `Bearer ${A.token}`)
  // Данные запрашиваются под JWT пользователя, а не под ключом проекта:
  // иначе PostgreSQL увидел бы роль anon, и RLS отказала бы.
  assert.equal(rest[0].authorization, `Bearer ${A.token}`)
  assert.equal(rest[0].apikey, PUBLISHABLE_KEY)
})

test('response and server log never contain the access token', async () => {
  const response = await postTask(A.token, validTask)
  assert.equal((await response.text()).includes(A.token), false)
  await api(wholeMonth, 'nope-token-xyz')
  assert.equal(JSON.stringify(logged).includes(A.token), false)
  assert.equal(JSON.stringify(logged).includes('nope-token-xyz'), false)
})

// ---------------------------------------------------------------------------
// 400: runtime-валидация и owner_id
// ---------------------------------------------------------------------------

test('owner_id in the body is rejected with 400 and nothing is written', async () => {
  const response = await postTask(B.token, { ...validTask, owner_id: A.id })
  assert.equal(response.status, 400)
  const payload = await response.json()
  assert.equal(payload.error.code, 'VALIDATION_ERROR')
  assert.ok(payload.error.fields.owner_id)
  assert.equal(fake.tasks.length, 0)
  assert.equal(fake.restRequests().length, 0) // до БД запрос не дошёл
})

test('invalid fields return 400 with a message per field', async () => {
  const response = await postTask(A.token, {
    tagId: '',
    title: 'ab',
    description: 42,
    status: 'finished',
    dueDate: '2026-02-30',
    priority: 'urgent',
    id: 'forged',
  })
  assert.equal(response.status, 400)
  const { error } = await response.json()
  assert.deepEqual(Object.keys(error.fields).sort(), [
    'description', 'dueDate', 'id', 'priority', 'status', 'tagId', 'title',
  ])
  assert.equal(fake.restRequests().length, 0)
})

test('a done task without a description is rejected before the database', async () => {
  const response = await postTask(A.token, { ...validTask, status: 'done', description: '   ' })
  assert.equal(response.status, 400)
  assert.ok((await response.json()).error.fields.description)
})

test('malformed JSON, wrong content type and non-object bodies return 400 JSON', async () => {
  const broken = await api('/api/tasks', A.token, { method: 'POST', body: '{"title": ' })
  assert.equal(broken.status, 400)
  assert.match(broken.headers.get('content-type') ?? '', /application\/json/)
  assert.equal((await broken.json()).error.code, 'VALIDATION_ERROR')

  const text = await api('/api/tasks', A.token, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain' },
    body: JSON.stringify(validTask),
  })
  assert.equal(text.status, 400)

  for (const body of ['[]', 'null', '"text"', '42']) {
    const response = await api('/api/tasks', A.token, { method: 'POST', body })
    assert.equal(response.status, 400, body)
  }
})

test('database constraints are translated: unknown tag becomes 400, not 500', async () => {
  const response = await postTask(A.token, { ...validTask, tagId: 'no-such-tag' })
  assert.equal(response.status, 400)
  const { error } = await response.json()
  assert.equal(error.code, 'VALIDATION_ERROR')
  assert.ok(error.fields.tagId)
  assert.equal(JSON.stringify(error).includes('tasks_tag_id_fkey'), false) // без внутренних имён БД
})

test('body over the limit: 413 for a signed-in user, 401 without a token', async () => {
  const big = JSON.stringify({ ...validTask, padding: 'x'.repeat(200_000) })
  const withToken = await api('/api/tasks', A.token, { method: 'POST', body: big })
  assert.equal(withToken.status, 413)
  assert.equal((await withToken.json()).error.code, 'PAYLOAD_TOO_LARGE')

  const without = await api('/api/tasks', undefined, { method: 'POST', body: big })
  assert.equal(without.status, 401)
})

// ---------------------------------------------------------------------------
// GET /api/summary
// ---------------------------------------------------------------------------

test('two accounts get different summaries computed on the server', async () => {
  fake.seed(A.id, 1, () => ({ status: 'todo', due_date: '2026-12-11' }))   // просрочена
  fake.seed(A.id, 1, () => ({ status: 'todo', due_date: '2026-12-12' }))   // сегодня — не просрочена
  fake.seed(A.id, 1, () => ({ status: 'done', due_date: '2026-12-01', description: 'готово' }))
  fake.seed(B.id, 2, () => ({ status: 'in_progress', due_date: '2026-12-20' }))

  const a = await (await api(wholeMonth, A.token)).json()
  const b = await (await api(wholeMonth, B.token)).json()
  assert.deepEqual(a, { data: { active: 2, completed: 1, overdue: 1 } })
  assert.deepEqual(b, { data: { active: 2, completed: 0, overdue: 0 } })
})

test('the period includes both boundary dates and excludes the rest', async () => {
  fake.seed(A.id, 1, () => ({ due_date: '2026-11-30' }))
  fake.seed(A.id, 1, () => ({ due_date: '2026-12-01' }))
  fake.seed(A.id, 1, () => ({ due_date: '2026-12-31' }))
  fake.seed(A.id, 1, () => ({ due_date: '2027-01-01' }))
  const { data } = await (await api(wholeMonth, A.token)).json()
  assert.equal(data.active, 2)
})

test('a client cannot ask for another user: userId/owner_id query is rejected', async () => {
  fake.seed(A.id, 3, () => ({}))
  const response = await api(`${wholeMonth}&userId=${A.id}`, B.token)
  assert.equal(response.status, 400)
  assert.ok((await response.json()).error.fields.userId)
  assert.equal(fake.restRequests().length, 0)
})

test('invalid or missing period returns 400', async () => {
  const bad = [
    '/api/summary',
    '/api/summary?from=2026-12-01',
    summaryUrl('2026-12-31', '2026-12-01'),
    summaryUrl('2026-02-30', '2026-12-01'),
    summaryUrl('01.12.2026', '2026-12-31'),
    summaryUrl('2025-01-01', '2026-12-31'), // длиннее 366 дней
    '/api/summary?from=2026-12-01&from=2026-12-02&to=2026-12-31',
  ]
  for (const path of bad) {
    const response = await api(path, A.token)
    assert.equal(response.status, 400, path)
    assert.equal((await response.json()).error.code, 'VALIDATION_ERROR')
  }
  assert.equal(fake.restRequests().length, 0)
})

test('exactly 366 days is allowed', async () => {
  const response = await api(summaryUrl('2026-01-01', '2027-01-01'), A.token)
  assert.equal(response.status, 200)
})

test('summary counts ALL rows across pages (1203 rows = 3 requests)', async () => {
  fake.seed(A.id, 1203, (i) => ({ status: i % 3 === 0 ? 'done' : 'todo', description: 'x', due_date: '2026-12-05' }))
  const { data } = await (await api(wholeMonth, A.token)).json()
  assert.equal(data.completed, 401) // индексы 0, 3, …, 1200
  assert.equal(data.active, 802)
  assert.equal(data.overdue, 802)
  assert.equal(fake.restRequests().length, 3)
})

test('exact page multiple: 1000 rows are all counted, the loop ends on an empty page', async () => {
  fake.seed(A.id, 1000, () => ({}))
  const { data } = await (await api(wholeMonth, A.token)).json()
  assert.equal(data.active, 1000)
  assert.equal(fake.restRequests().length, 3) // 500 + 500 + пустая страница
})

test('pages are ordered by id so that no row is skipped or repeated', async () => {
  fake.seed(A.id, 10, () => ({}))
  await api(wholeMonth, A.token)
  assert.match(fake.restRequests()[0].search, /order=id\.asc/)
})

// ---------------------------------------------------------------------------
// Параллельные контексты
// ---------------------------------------------------------------------------

test('simultaneous requests of A and B never share a context', async () => {
  fake.jitterMs = 15
  const rounds = 20
  const calls: Promise<unknown>[] = []
  for (let i = 0; i < rounds; i += 1) {
    calls.push(postTask(A.token, { ...validTask, title: `A-задача-${i}` }))
    calls.push(postTask(B.token, { ...validTask, title: `B-задача-${i}` }))
    calls.push(api(wholeMonth, A.token))
    calls.push(api(wholeMonth, B.token))
  }
  const responses = (await Promise.all(calls)) as Response[]
  assert.ok(responses.every((response) => response.status === 201 || response.status === 200))

  const own = (owner: string) => fake.tasks.filter((row) => row.owner_id === owner)
  assert.equal(own(A.id).length, rounds)
  assert.equal(own(B.id).length, rounds)
  assert.ok(own(A.id).every((row) => row.title.startsWith('A-')))
  assert.ok(own(B.id).every((row) => row.title.startsWith('B-')))

  // Каждый ответ на POST содержит владельца именно своего запроса.
  for (let index = 0; index < responses.length; index += 4) {
    const a = (await responses[index].json()).data
    const b = (await responses[index + 1].json()).data
    assert.equal(a.owner_id, A.id)
    assert.equal(b.owner_id, B.id)
  }
  // Ни один запрос к данным не ушёл под ключом проекта вместо токена.
  for (const request of fake.restRequests()) {
    assert.ok([`Bearer ${A.token}`, `Bearer ${B.token}`].includes(request.authorization ?? ''))
  }
})

// ---------------------------------------------------------------------------
// 500: недоступность сервисов не маскируется под 400/401
// ---------------------------------------------------------------------------

test('database outage stays 500 and does not leak internals', async () => {
  fake.restDown = true
  const post = await postTask(A.token, validTask)
  const get = await api(wholeMonth, A.token)
  for (const response of [post, get]) {
    assert.equal(response.status, 500)
    const text = await response.text()
    assert.equal(JSON.parse(text).error.code, 'INTERNAL_ERROR')
    assert.equal(text.includes('fetch'), false)
    assert.equal(text.includes(A.token), false)
  }
  assert.equal(JSON.stringify(logged).includes(A.token), false)
})

test('Supabase Auth outage is a 500, not a misleading 401', async () => {
  fake.authDown = true
  const response = await api(wholeMonth, A.token)
  assert.equal(response.status, 500)
  assert.equal((await response.json()).error.code, 'INTERNAL_ERROR')
})

// ---------------------------------------------------------------------------
// Маршруты и CORS
// ---------------------------------------------------------------------------

test('GET /api/health is public and does not touch Supabase', async () => {
  const response = await fetch(`${baseUrl}/api/health`)
  assert.equal(response.status, 200)
  assert.deepEqual(await response.json(), { status: 'ok' })
  assert.equal(fake.requests.length, 0)
})

test('the temporary POST /api/summary/:kind of Lab 8 is gone (404)', async () => {
  for (const path of ['/api/summary/tasks', '/api/summary/unknown']) {
    const response = await api(path, A.token, {
      method: 'POST',
      body: JSON.stringify({ items: [{ status: 'todo', dueDate: null }] }),
    })
    assert.equal(response.status, 404, path)
    assert.equal((await response.json()).error.code, 'NOT_FOUND')
  }
  assert.equal((await api('/api/summary', A.token, { method: 'POST', body: '{}' })).status, 404)
})

test('unknown route and wrong method return 404', async () => {
  assert.equal((await fetch(`${baseUrl}/api/unknown`)).status, 404)
  assert.equal((await api('/api/tasks', A.token)).status, 404) // GET /api/tasks не существует
})

test('CORS allows the configured origin and the Authorization header', async () => {
  const preflight = await fetch(`${baseUrl}/api/tasks`, {
    method: 'OPTIONS',
    headers: {
      Origin: origin,
      'Access-Control-Request-Method': 'POST',
      'Access-Control-Request-Headers': 'authorization,content-type',
    },
  })
  assert.equal(preflight.status, 204)
  assert.equal(preflight.headers.get('access-control-allow-origin'), origin)
  const allowed = (preflight.headers.get('access-control-allow-headers') ?? '').toLowerCase()
  assert.ok(allowed.includes('authorization'))
  assert.ok(allowed.includes('content-type'))

  const foreign = await fetch(`${baseUrl}/api/health`, { headers: { Origin: 'http://evil.example' } })
  assert.notEqual(foreign.headers.get('access-control-allow-origin'), 'http://evil.example')
})

test('error responses (401) keep CORS headers so the browser can read them', async () => {
  const response = await fetch(`${baseUrl}/api/summary?from=2026-12-01&to=2026-12-31`, {
    headers: { Origin: origin },
  })
  assert.equal(response.status, 401)
  assert.equal(response.headers.get('access-control-allow-origin'), origin)
})
