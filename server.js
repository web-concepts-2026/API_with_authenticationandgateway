import { buildApp } from './src/app.js'

const app = buildApp({
  login: process.env.AUTH_LOGIN,
  password: process.env.AUTH_PASSWORD,
  secret: process.env.JWT_SECRET,
  apiUrl: process.env.API_URL
})

await app.listen({ port: 3000 })
console.log('Server: http://localhost:3000')
