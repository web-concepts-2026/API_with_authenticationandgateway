import { test } from 'node:test'
import assert from 'node:assert/strict'
import { signToken, verifyToken, createToken } from '../src/jwt.js'

const secret = 'test-secret'
const now = 1700000000

test('createToken puts login, iat and exp (15 minutes) into payload', () => {
  const token = createToken('admin', secret, now)
  const payload = verifyToken(token, secret, now)
  assert.deepEqual(payload, { login: 'admin', iat: now, exp: now + 900 })
})

test('verifyToken returns payload for a valid token', () => {
  const token = signToken({ login: 'admin', exp: now + 10 }, secret)
  const payload = verifyToken(token, secret, now)
  assert.equal(payload.login, 'admin')
})

test('verifyToken returns null for an expired token', () => {
  const token = signToken({ login: 'admin', exp: now }, secret)
  assert.equal(verifyToken(token, secret, now), null)
})

test('verifyToken returns null for a wrong secret', () => {
  const token = signToken({ login: 'admin', exp: now + 10 }, secret)
  assert.equal(verifyToken(token, 'other-secret', now), null)
})

test('verifyToken returns null for a changed payload', () => {
  const userToken = signToken({ login: 'user', exp: now + 10 }, secret)
  const adminToken = signToken({ login: 'admin', exp: now + 10 }, 'other-secret')

  const userParts = userToken.split('.')
  const adminParts = adminToken.split('.')
  const fakeToken = userParts[0] + '.' + adminParts[1] + '.' + userParts[2]

  assert.equal(verifyToken(fakeToken, secret, now), null)
})

test('verifyToken returns null for a malformed token', () => {
  assert.equal(verifyToken('not-a-token', secret, now), null)
  assert.equal(verifyToken(undefined, secret, now), null)
})
