import test from 'node:test'
import assert from 'node:assert/strict'
import { ConfigError, loadConfig } from './config.js'

const base = {
  SUPABASE_URL: 'https://example.supabase.co',
  SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_abc123',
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
    frontendOrigins: ['http://localhost:5173'],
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
