import Fastify from 'fastify'
import fastifyStatic from '@fastify/static'
import path from 'node:path'
import { createToken, verifyToken } from './jwt.js'

function now() {
  return Math.floor(Date.now() / 1000)
}

export function buildApp(config) {
  const app = Fastify()

  const publicFolder = path.resolve('public')
  app.register(fastifyStatic, { root: publicFolder })

  async function checkToken(request, reply) {
    if (!request.url.startsWith('/api/')) {
      return
    }

    const header = request.headers.authorization
    if (!header) {
      return reply.code(401).send({ error: 'Unauthorized' })
    }

    const parts = header.split(' ')
    const scheme = parts[0]
    const token = parts[1]

    if (scheme !== 'Bearer') {
      return reply.code(401).send({ error: 'Unauthorized' })
    }

    const payload = verifyToken(token, config.secret, now())
    if (!payload) {
      return reply.code(401).send({ error: 'Unauthorized' })
    }
  }

  app.addHook('onRequest', checkToken)

  app.post('/auth', async (request, reply) => {
    if (!request.body) {
      return reply.code(401).send({ error: 'Invalid login or password' })
    }

    const login = request.body.login
    const password = request.body.password

    if (login !== config.login || password !== config.password) {
      return reply.code(401).send({ error: 'Invalid login or password' })
    }

    const token = createToken(login, config.secret, now())
    return { token: token }
  })

  app.get('/api/products', async (request, reply) => {
    const page = request.query.page
    const limit = request.query.limit
    const search = request.query.search

    let url = config.apiUrl + '/products?page=' + page + '&limit=' + limit
    if (search) {
      url += '&search=' + search
    }

    try {
      const response = await fetch(url)
      if (!response.ok) {
        return reply.code(502).send({ error: 'External API error' })
      }
      const data = await response.json()
      return data
    } catch (error) {
      return reply.code(502).send({ error: 'External API unavailable' })
    }
  })

  return app
}
