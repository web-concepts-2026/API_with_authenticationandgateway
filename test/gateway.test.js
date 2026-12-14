import { test } from 'node:test'
import assert from 'node:assert/strict'
import { buildApp } from '../src/app.js'
import { createToken } from '../src/jwt.js'

const config = {
  login: 'admin',
  password: 'secret',
  secret: 'test-secret',
  apiUrl: 'https://api.test'
}

function authHeaders() {
  const token = createToken('admin', config.secret, Math.floor(Date.now() / 1000))
  return { authorization: `Bearer ${token}` }
}

function jsonResponse(data, status = 200) {
  return new Response(JSON.stringify(data), { status })
}

test('POST /auth returns token for correct credentials', async () => {
  const app = buildApp(config)
  const res = await app.inject({ method: 'POST', url: '/auth', payload: { login: 'admin', password: 'secret' } })
  assert.equal(res.statusCode, 200)
  assert.ok(res.json().token)
})

test('POST /auth returns 401 for wrong password', async () => {
  const app = buildApp(config)
  const res = await app.inject({ method: 'POST', url: '/auth', payload: { login: 'admin', password: 'wrong' } })
  assert.equal(res.statusCode, 401)
})

test('GET /api/items returns 401 without token and does not call fetch', async (t) => {
  const fetchMock = t.mock.method(globalThis, 'fetch')
  const app = buildApp(config)
  const res = await app.inject({ url: '/api/items' })
  assert.equal(res.statusCode, 401)
  assert.equal(fetchMock.mock.callCount(), 0)
})

test('GET /api/items returns 401 for invalid token or wrong scheme', async (t) => {
  t.mock.method(globalThis, 'fetch')
  const app = buildApp(config)
  const bad = await app.inject({ url: '/api/items', headers: { authorization: 'Bearer abc' } })
  const basic = await app.inject({ url: '/api/items', headers: { authorization: authHeaders().authorization.replace('Bearer', 'Basic') } })
  assert.equal(bad.statusCode, 401)
  assert.equal(basic.statusCode, 401)
})

test('GET /api/items forwards page, limit and search to external API', async (t) => {
  const fetchMock = t.mock.method(globalThis, 'fetch', async () =>
    jsonResponse({ products: [{ id: 1, title: 'Phone' }], total: 1 })
  )
  const app = buildApp(config)
  const res = await app.inject({ url: '/api/items?page=3&limit=5&search=phone', headers: authHeaders() })

  assert.equal(res.statusCode, 200)
  assert.deepEqual(res.json(), { items: [{ id: 1, title: 'Phone' }], total: 1, page: 3, limit: 5 })
  assert.equal(fetchMock.mock.calls[0].arguments[0], 'https://api.test/products/search?limit=5&skip=10&q=phone')
})

test('GET /api/items returns 502 when external API responds with error', async (t) => {
  t.mock.method(globalThis, 'fetch', async () => jsonResponse({}, 500))
  const app = buildApp(config)
  const res = await app.inject({ url: '/api/items', headers: authHeaders() })
  assert.equal(res.statusCode, 502)
})

test('GET /api/items returns 502 when external API is unavailable', async (t) => {
  t.mock.method(globalThis, 'fetch', async () => {
    throw new Error('network down')
  })
  const app = buildApp(config)
  const res = await app.inject({ url: '/api/items', headers: authHeaders() })
  assert.equal(res.statusCode, 502)
})
