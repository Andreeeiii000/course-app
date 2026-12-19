import test from 'node:test'
import assert from 'node:assert/strict'
import { ConfigError, isExactOrigin, loadConfig } from './config.js'

const base = {
  SUPABASE_URL: 'https://example.supabase.co',
  SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_abc123',
  FRONTEND_ORIGIN: 'https://tracker.example.com',
}

function jwtWithRole(role: string): string {
  const part = (value: object) => Buffer.from(JSON.stringify(value)).toString('base64url')
  return `${part({ alg: 'HS256' })}.${part({ role })}.signature`
}

function problems(env: NodeJS.ProcessEnv): string {
  try {
    loadConfig(env)
  } catch (error) {
    assert.ok(error instanceof ConfigError)
    return error.message
  }
  assert.fail('ожидалась ConfigError')
}

test('valid environment with defaults', () => {
  assert.deepEqual(loadConfig(base), {
    port: 3000,
    host: '0.0.0.0',
    frontendOrigins: ['https://tracker.example.com'],
    supabaseUrl: 'https://example.supabase.co',
    publishableKey: 'sb_publishable_abc123',
  })
})

test('PORT and several origins are parsed; trailing slash of the URL is removed', () => {
  const config = loadConfig({
    ...base,
    SUPABASE_URL: 'https://example.supabase.co/',
    PORT: '4000',
    FRONTEND_ORIGIN: 'http://localhost:5173, http://localhost:4173',
  })
  assert.equal(config.port, 4000)
  assert.equal(config.supabaseUrl, 'https://example.supabase.co')
  assert.deepEqual(config.frontendOrigins, ['http://localhost:5173', 'http://localhost:4173'])
})

test('PORT must be a positive integer: 0, negative, fractional and text are rejected', () => {
  for (const port of ['0', '-1', '3000.5', 'abc', '70000']) {
    assert.match(problems({ ...base, PORT: port }), /PORT/, `PORT=${port}`)
  }
  // Render выдаёт, например, 10000.
  assert.equal(loadConfig({ ...base, PORT: '10000' }).port, 10000)
})

test('HOST defaults to 0.0.0.0 and can be overridden', () => {
  assert.equal(loadConfig(base).host, '0.0.0.0')
  assert.equal(loadConfig({ ...base, HOST: '127.0.0.1' }).host, '127.0.0.1')
})

test('FRONTEND_ORIGIN is required and must be an exact origin', () => {
  const { FRONTEND_ORIGIN: _omitted, ...withoutOrigin } = base
  assert.match(problems(withoutOrigin), /FRONTEND_ORIGIN/)
  assert.match(problems({ ...base, FRONTEND_ORIGIN: '  ' }), /FRONTEND_ORIGIN/)

  const wrong = [
    'https://tracker.example.com/', // слэш в конце
    'https://tracker.example.com/app', // путь
    'https://Tracker.Example.com', // регистр: браузер шлёт хост в нижнем регистре
    'tracker.example.com', // нет схемы
    '*', // любой origin
    'ftp://tracker.example.com', // не http(s)
    'https://tracker.example.com, https://other.example.com/', // одно из значений неверно
  ]
  for (const origin of wrong) {
    assert.match(problems({ ...base, FRONTEND_ORIGIN: origin }), /FRONTEND_ORIGIN/, origin)
  }
  // Значение не попадает в сообщение об ошибке.
  assert.equal(problems({ ...base, FRONTEND_ORIGIN: 'https://x.example/secret-path' }).includes('secret-path'), false)
})

test('isExactOrigin accepts only scheme://host[:port]', () => {
  assert.equal(isExactOrigin('https://tracker.example.com'), true)
  assert.equal(isExactOrigin('http://localhost:5173'), true)
  assert.equal(isExactOrigin('https://tracker.example.com/'), false)
  assert.equal(isExactOrigin('https://tracker.example.com?x=1'), false)
})

test('missing variables are reported by name, all at once', () => {
  const message = problems({})
  assert.match(message, /SUPABASE_URL/)
  assert.match(message, /SUPABASE_PUBLISHABLE_KEY/)
  assert.match(problems({ SUPABASE_URL: ' ', SUPABASE_PUBLISHABLE_KEY: base.SUPABASE_PUBLISHABLE_KEY }), /SUPABASE_URL/)
})

test('malformed URL and port are rejected without echoing the value', () => {
  const message = problems({ ...base, SUPABASE_URL: 'not a url', PORT: '99999' })
  assert.match(message, /SUPABASE_URL/)
  assert.match(message, /PORT/)
  assert.equal(message.includes('not a url'), false)
  assert.match(problems({ ...base, SUPABASE_URL: 'ftp://example.com' }), /SUPABASE_URL/)
})

test('secret and service_role keys are refused, anon JWT is allowed', () => {
  assert.match(problems({ ...base, SUPABASE_PUBLISHABLE_KEY: 'sb_secret_abc' }), /service_role/)
  const serviceKey = jwtWithRole('service_role')
  const message = problems({ ...base, SUPABASE_PUBLISHABLE_KEY: serviceKey })
  assert.match(message, /SUPABASE_PUBLISHABLE_KEY/)
  assert.equal(message.includes(serviceKey), false)
  // Старый формат anon-ключа допустим: это тоже публичный ключ.
  assert.equal(loadConfig({ ...base, SUPABASE_PUBLISHABLE_KEY: jwtWithRole('anon') }).port, 3000)
})
