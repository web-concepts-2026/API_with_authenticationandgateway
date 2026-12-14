import Fastify from 'fastify'
import fastifyStatic from '@fastify/static'
import { join } from 'node:path'
import { createToken, verifyToken } from './jwt.js'

function now() {
  return Math.floor(Date.now() / 1000)
}

export function buildApp(config) {
  const app = Fastify()

  app.register(fastifyStatic, { root: join(import.meta.dirname, '..', 'public') })

  app.post('/auth', async (request, reply) => {
    const { login, password } = request.body ?? {}
    if (login !== config.login || password !== config.password) {
      return reply.code(401).send({ error: 'Invalid login or password' })
    }
    return { token: createToken(login, config.secret, now()) }
  })

  app.register(async (api) => {
    api.addHook('onRequest', async (request, reply) => {
      const [scheme, token] = (request.headers.authorization ?? '').split(' ')
      const payload = scheme === 'Bearer' ? verifyToken(token, config.secret, now()) : null
      if (!payload) return reply.code(401).send({ error: 'Unauthorized' })
      request.user = payload
    })

    api.get('/items', async (request, reply) => {
      const page = Number(request.query.page ?? 1)
      const limit = Number(request.query.limit ?? 10)
      const search = request.query.search ?? ''

      const params = new URLSearchParams({ limit, skip: (page - 1) * limit })
      if (search) params.set('q', search)
      const path = search ? '/products/search' : '/products'

      try {
        const response = await fetch(`${config.apiUrl}${path}?${params}`)
        if (!response.ok) return reply.code(502).send({ error: 'External API error' })
        const data = await response.json()
        return { items: data.products, total: data.total, page, limit }
      } catch {
        return reply.code(502).send({ error: 'External API unavailable' })
      }
    })
  }, { prefix: '/api' })

  return app
}
