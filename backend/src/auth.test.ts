import test from 'node:test'
import assert from 'node:assert/strict'
import { extractBearerToken } from './auth.js'

test('extracts the token from a well-formed Bearer header', () => {
  assert.equal(extractBearerToken('Bearer abc.def-ghi_jkl'), 'abc.def-ghi_jkl')
  assert.equal(extractBearerToken('Bearer eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxIn0.sig=='), 'eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxIn0.sig==')
})

test('rejects every other shape', () => {
  for (const value of [
    undefined, '', 'Bearer', 'Bearer ', 'Bearer  abc', 'Bearer a b',
    'Basic abc', 'bearer abc', 'Token abc', 'abc', 'Bearer abc\n', 'Bearer "abc"',
    `Bearer ${'x'.repeat(5000)}`,
  ]) {
    assert.equal(extractBearerToken(value), null, String(value).slice(0, 20))
  }
})
