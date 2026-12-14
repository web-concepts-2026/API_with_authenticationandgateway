import { test } from 'node:test'
import assert from 'node:assert/strict'
import { signToken, verifyToken, createToken } from '../src/jwt.js'

const secret = 'test-secret'
const now = 1700000000

test('createToken puts login, iat and exp (15 minutes) into payload', () => {
  const payload = verifyToken(createToken('admin', secret, now), secret, now)
  assert.deepEqual(payload, { login: 'admin', iat: now, exp: now + 900 })
})

test('verifyToken returns payload for a valid token', () => {
  const token = signToken({ login: 'admin', exp: now + 10 }, secret)
  assert.equal(verifyToken(token, secret, now).login, 'admin')
})

test('verifyToken returns null for an expired token', () => {
  const token = signToken({ login: 'admin', exp: now }, secret)
  assert.equal(verifyToken(token, secret, now), null)
})

test('verifyToken returns null for a wrong secret', () => {
  const token = signToken({ login: 'admin', exp: now + 10 }, secret)
  assert.equal(verifyToken(token, 'other-secret', now), null)
})

test('verifyToken returns null for a tampered payload', () => {
  const [header, , signature] = signToken({ login: 'user', exp: now + 10 }, secret).split('.')
  const body = Buffer.from(JSON.stringify({ login: 'admin', exp: now + 10 })).toString('base64url')
  assert.equal(verifyToken(`${header}.${body}.${signature}`, secret, now), null)
})

test('verifyToken returns null for a malformed token', () => {
  assert.equal(verifyToken('not-a-token', secret, now), null)
  assert.equal(verifyToken(undefined, secret, now), null)
})
