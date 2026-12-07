import test from 'node:test'
import assert from 'node:assert/strict'
import type { AddressInfo } from 'node:net'
import { createApp } from './app.js'

const origin = 'http://localhost:5173'

// Сервер запускается на свободном порту; «сегодня» зафиксировано.
const server = createApp({
  frontendOrigin: origin,
  now: () => new Date('2026-09-22T12:00:00Z'),
}).listen(0)

await new Promise<void>((resolve) => server.once('listening', () => resolve()))
const baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`

test.after(() => {
  server.close()
})

async function postJson(path: string, body: string, headers: Record<string, string> = {}) {
  return fetch(`${baseUrl}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...headers },
    body,
  })
}

test('GET /api/health returns only status', async () => {
  const response = await fetch(`${baseUrl}/api/health`)
  assert.equal(response.status, 200)
  assert.deepEqual(await response.json(), { status: 'ok' })
})

test('POST /api/summary/tasks with a valid body returns 200 and data', async () => {
  const response = await postJson(
    '/api/summary/tasks',
    JSON.stringify({
      items: [
        { status: 'todo', dueDate: '2026-09-22' },
        { status: 'done', dueDate: '2026-09-20' },
        { status: 'in_progress', dueDate: '2026-09-21' },
      ],
    }),
  )
  assert.equal(response.status, 200)
  assert.deepEqual(await response.json(), {
    data: { active: 2, completed: 1, overdue: 1 },
  })
})

test('empty items array returns zero counters', async () => {
  const response = await postJson('/api/summary/tasks', '{"items":[]}')
  assert.equal(response.status, 200)
  assert.deepEqual(await response.json(), {
    data: { active: 0, completed: 0, overdue: 0 },
  })
})

test('invalid fields return 400 in the common envelope', async () => {
  const response = await postJson(
    '/api/summary/tasks',
    JSON.stringify({ items: [{ status: 'finished', dueDate: null }] }),
  )
  assert.equal(response.status, 400)
  const payload = await response.json()
  assert.equal(payload.error.code, 'VALIDATION_ERROR')
  assert.equal(typeof payload.error.message, 'string')
})

test('malformed JSON returns 400 JSON, not HTML', async () => {
  const response = await postJson('/api/summary/tasks', '{"items": [')
  assert.equal(response.status, 400)
  assert.match(response.headers.get('content-type') ?? '', /application\/json/)
  const payload = await response.json()
  assert.equal(payload.error.code, 'VALIDATION_ERROR')
  assert.equal('stack' in payload.error, false) // нет stack trace
  assert.equal(JSON.stringify(payload).includes('node_modules'), false)
})

test('body without JSON content type returns 400', async () => {
  const response = await fetch(`${baseUrl}/api/summary/tasks`, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain' },
    body: '{"items":[]}',
  })
  assert.equal(response.status, 400)
  assert.equal((await response.json()).error.code, 'VALIDATION_ERROR')
})

test('body over the limit returns 413 in the common envelope', async () => {
  const response = await postJson(
    '/api/summary/tasks',
    JSON.stringify({ items: [], padding: 'x'.repeat(200_000) }),
  )
  assert.equal(response.status, 413)
  assert.equal((await response.json()).error.code, 'PAYLOAD_TOO_LARGE')
})

test('unknown summary kind returns 404', async () => {
  const response = await postJson('/api/summary/unknown', '{"items":[]}')
  assert.equal(response.status, 404)
  assert.equal((await response.json()).error.code, 'NOT_FOUND')
})

test('unknown route and wrong method return 404', async () => {
  const unknown = await fetch(`${baseUrl}/api/unknown`)
  assert.equal(unknown.status, 404)
  assert.equal((await unknown.json()).error.code, 'NOT_FOUND')

  const wrongMethod = await fetch(`${baseUrl}/api/summary/tasks`)
  assert.equal(wrongMethod.status, 404)
})

test('CORS allows only the configured frontend origin', async () => {
  const allowed = await fetch(`${baseUrl}/api/health`, {
    headers: { Origin: origin },
  })
  assert.equal(allowed.headers.get('access-control-allow-origin'), origin)

  const foreign = await fetch(`${baseUrl}/api/health`, {
    headers: { Origin: 'http://evil.example' },
  })
  assert.notEqual(
    foreign.headers.get('access-control-allow-origin'),
    'http://evil.example',
  )

  const preflight = await fetch(`${baseUrl}/api/summary/tasks`, {
    method: 'OPTIONS',
    headers: {
      Origin: origin,
      'Access-Control-Request-Method': 'POST',
      'Access-Control-Request-Headers': 'content-type',
    },
  })
  assert.equal(preflight.status, 204)
  assert.equal(preflight.headers.get('access-control-allow-origin'), origin)
})

test('error responses keep CORS headers so the browser can read them', async () => {
  const response = await postJson('/api/summary/tasks', '{', { Origin: origin })
  assert.equal(response.status, 400)
  assert.equal(response.headers.get('access-control-allow-origin'), origin)
})
