#!/usr/bin/env node
// Smoke-проверка опубликованной системы (ЛР 10, шаги 4, 6, 9–11).
// Не требует входа и не создаёт данных: проверяет то, что видно любому посетителю.
//
//   node scripts/smoke.mjs --frontend https://task-tracker-web.onrender.com \
//                          --api      https://task-tracker-api.onrender.com \
//                          [--route /tasks/123] [--allow-http]
//
// --allow-http разрешает http:// ТОЛЬКО для репетиции на своём компьютере.
// Сценарий с регистрацией, созданием записи и двумя аккаунтами проходится вручную (шаг 10).
import { findBundleProblems } from './bundle-checks.mjs'

const argv = process.argv.slice(2)
const opt = (name) => {
  const i = argv.indexOf(`--${name}`)
  return i >= 0 ? argv[i + 1] : undefined
}
const frontend = opt('frontend')?.replace(/\/+$/, '')
const api = opt('api')?.replace(/\/+$/, '')
const route = opt('route') ?? '/tasks/123'
const allowHttp = argv.includes('--allow-http')

if (!frontend || !api) {
  console.error('Использование: node scripts/smoke.mjs --frontend <URL> --api <URL> [--route /tasks/123] [--allow-http]')
  process.exit(2)
}

// Бесплатные тарифы «засыпают»: первый запрос может идти около минуты.
const TIMEOUT_MS = 70_000
const results = []

async function check(title, fn) {
  try {
    const detail = await fn()
    results.push({ ok: true, title, detail })
    console.log(`✓ ${title}${detail ? ` — ${detail}` : ''}`)
  } catch (error) {
    results.push({ ok: false, title, detail: error.message })
    console.log(`✗ ${title}\n    ${error.message}`)
  }
}

function ensure(condition, message) {
  if (!condition) throw new Error(message)
}

function request(url, init = {}) {
  return fetch(url, { ...init, signal: AbortSignal.timeout(TIMEOUT_MS) })
}

console.log(`Frontend: ${frontend}\nAPI:      ${api}\n`)

await check('Оба адреса работают по HTTPS', () => {
  if (allowHttp) return 'пропущено (--allow-http)'
  ensure(frontend.startsWith('https://'), `frontend не HTTPS: ${frontend}`)
  ensure(api.startsWith('https://'), `API не HTTPS: ${api}`)
})

await check('GET /api/health → 200 и только { status: "ok" }', async () => {
  const response = await request(`${api}/api/health`)
  ensure(response.status === 200, `ожидался 200, получен ${response.status}`)
  const body = await response.json()
  ensure(
    JSON.stringify(body) === '{"status":"ok"}',
    `health раскрывает лишнее или меняет формат (ключи: ${Object.keys(body).join(', ')})`,
  )
})

await check('Защищённые маршруты без токена → 401', async () => {
  const summary = await request(`${api}/api/summary?from=2026-01-01&to=2026-01-31`)
  ensure(summary.status === 401, `GET /api/summary без токена: ${summary.status}, ожидался 401`)
  const create = await request(`${api}/api/tasks`, { method: 'POST' })
  ensure(create.status === 401, `POST /api/tasks без токена: ${create.status}, ожидался 401`)
  const fake = await request(`${api}/api/summary?from=2026-01-01&to=2026-01-31`, {
    headers: { Authorization: 'Bearer not-a-real-token' },
  })
  ensure(
    fake.status === 401,
    fake.status === 500
      ? 'выдуманный токен: 500 вместо 401. API не смог обратиться к Supabase Auth: ' +
          'проверьте SUPABASE_URL и SUPABASE_PUBLISHABLE_KEY сервиса и журнал процесса'
      : `выдуманный токен: ${fake.status}, ожидался 401`,
  )
})

const preflight = (origin) =>
  request(`${api}/api/tasks`, {
    method: 'OPTIONS',
    headers: {
      Origin: origin,
      'Access-Control-Request-Method': 'POST',
      'Access-Control-Request-Headers': 'authorization,content-type',
    },
  })

await check('CORS: preflight с origin frontend проходит', async () => {
  const origin = new URL(frontend).origin
  const response = await preflight(origin)
  ensure(response.status < 300, `preflight вернул ${response.status}`)
  ensure(
    response.headers.get('access-control-allow-origin') === origin,
    `Access-Control-Allow-Origin = «${response.headers.get('access-control-allow-origin')}», ожидался «${origin}». Проверьте FRONTEND_ORIGIN`,
  )
  const headers = (response.headers.get('access-control-allow-headers') ?? '').toLowerCase()
  ensure(headers.includes('authorization'), 'preflight не разрешает заголовок Authorization')
  ensure(headers.includes('content-type'), 'preflight не разрешает заголовок Content-Type')
})

await check('CORS: чужой origin не разрешён', async () => {
  const response = await preflight('https://evil.example.com')
  const allowed = response.headers.get('access-control-allow-origin')
  ensure(allowed === null, `чужой origin получил Access-Control-Allow-Origin: ${allowed}`)
})

let indexHtml = ''
await check('Frontend: главная страница отдаёт приложение', async () => {
  const response = await request(`${frontend}/`)
  ensure(response.status === 200, `ожидался 200, получен ${response.status}`)
  indexHtml = await response.text()
  ensure(indexHtml.includes('id="root"'), 'в ответе нет <div id="root">: это не страница приложения')
})

await check(`SPA fallback: прямой переход на ${route} → index.html`, async () => {
  const response = await request(`${frontend}${route}`)
  ensure(
    response.status === 200,
    `ожидался 200, получен ${response.status}: правило rewrite /* → /index.html не применено`,
  )
  const html = await response.text()
  ensure(html.includes('id="root"'), 'вместо index.html пришла другая страница (404 хостинга?)')
})

await check('Сборка frontend: нет секретов и адресов разработки, адрес API на месте', async () => {
  const sources = [...indexHtml.matchAll(/(?:src|href)="([^"]+\.(?:js|css))"/g)].map((m) => m[1])
  ensure(sources.length > 0, 'в index.html не найдены файлы сборки')
  const files = [{ name: 'index.html', text: indexHtml }]
  for (const source of sources) {
    const url = new URL(source, `${frontend}/`).href
    const response = await request(url)
    ensure(response.ok, `не загрузился ${source}: ${response.status}`)
    files.push({ name: source, text: await response.text() })
  }
  const problems = findBundleProblems(files, { apiUrl: api })
  ensure(problems.length === 0, problems.join('\n    '))
  return `${files.length} файлов`
})

const failed = results.filter((item) => !item.ok)
console.log(`\n${failed.length === 0 ? '✓ Все проверки пройдены' : `✗ Не пройдено проверок: ${failed.length} из ${results.length}`}`)
console.log('Дальше вручную (шаг 10): регистрация, создание записи (POST к Node), второй аккаунт, телефон.')
process.exit(failed.length === 0 ? 0 : 1)
