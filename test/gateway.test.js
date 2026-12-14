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

function validToken() {
  const now = Math.floor(Date.now() / 1000)
  return createToken('admin', config.secret, now)
}

function fakeResponse(data, status) {
  return new Response(JSON.stringify(data), { status: status })
}

test('POST /auth returns token for correct credentials', async () => {
  const app = buildApp(config)
  const res = await app.inject({
    method: 'POST',
    url: '/auth',
    payload: { login: 'admin', password: 'secret' }
  })
  assert.equal(res.statusCode, 200)
  assert.ok(res.json().token)
})

test('POST /auth returns 401 for wrong password', async () => {
  const app = buildApp(config)
  const res = await app.inject({
    method: 'POST',
    url: '/auth',
    payload: { login: 'admin', password: 'wrong' }
  })
  assert.equal(res.statusCode, 401)
})

test('GET /api/products returns 401 without token and does not call fetch', async (t) => {
  const fetchMock = t.mock.method(globalThis, 'fetch')
  const app = buildApp(config)
  const res = await app.inject({ url: '/api/products' })
  assert.equal(res.statusCode, 401)
  assert.equal(fetchMock.mock.callCount(), 0)
})

test('GET /api/products returns 401 for invalid token', async () => {
  const app = buildApp(config)
  const res = await app.inject({
    url: '/api/products',
    headers: { authorization: 'Bearer abc' }
  })
  assert.equal(res.statusCode, 401)
})

test('GET /api/products returns 401 when scheme is not Bearer', async () => {
  const app = buildApp(config)
  const res = await app.inject({
    url: '/api/products',
    headers: { authorization: 'Basic ' + validToken() }
  })
  assert.equal(res.statusCode, 401)
})

test('unknown /api route returns 401 without token and 404 with token', async () => {
  const app = buildApp(config)
  const withoutToken = await app.inject({ url: '/api/abc' })
  const withToken = await app.inject({
    url: '/api/abc',
    headers: { authorization: 'Bearer ' + validToken() }
  })
  assert.equal(withoutToken.statusCode, 401)
  assert.equal(withToken.statusCode, 404)
})

test('GET /api/products forwards page, limit and search to external API', async (t) => {
  const apiData = { data: [{ id: 1, name: 'Phone' }], pagination: { page: 3, total: 1 } }
  const fetchMock = t.mock.method(globalThis, 'fetch', async () => {
    return fakeResponse(apiData, 200)
  })
  const app = buildApp(config)
  const res = await app.inject({
    url: '/api/products?page=3&limit=5&search=phone',
    headers: { authorization: 'Bearer ' + validToken() }
  })

  const calledUrl = fetchMock.mock.calls[0].arguments[0]
  assert.equal(res.statusCode, 200)
  assert.deepEqual(res.json(), apiData)
  assert.equal(calledUrl, 'https://api.test/products?page=3&limit=5&search=phone')
})

test('GET /api/products returns 502 when external API responds with error', async (t) => {
  t.mock.method(globalThis, 'fetch', async () => {
    return fakeResponse({}, 500)
  })
  const app = buildApp(config)
  const res = await app.inject({
    url: '/api/products',
    headers: { authorization: 'Bearer ' + validToken() }
  })
  assert.equal(res.statusCode, 502)
})

test('GET /api/products returns 502 when external API is unavailable', async (t) => {
  t.mock.method(globalThis, 'fetch', async () => {
    throw new Error('network down')
  })
  const app = buildApp(config)
  const res = await app.inject({
    url: '/api/products',
    headers: { authorization: 'Bearer ' + validToken() }
  })
  assert.equal(res.statusCode, 502)
})
