import { createHmac } from 'node:crypto'

const TOKEN_LIFETIME = 15 * 60

function encode(data) {
  return Buffer.from(JSON.stringify(data)).toString('base64url')
}

function sign(data, secret) {
  return createHmac('sha256', secret).update(data).digest('base64url')
}

export function signToken(payload, secret) {
  const data = encode({ alg: 'HS256', typ: 'JWT' }) + '.' + encode(payload)
  return data + '.' + sign(data, secret)
}

export function createToken(login, secret, nowInSeconds) {
  return signToken({ login, iat: nowInSeconds, exp: nowInSeconds + TOKEN_LIFETIME }, secret)
}

export function verifyToken(token, secret, nowInSeconds) {
  const parts = String(token).split('.')
  if (parts.length !== 3) return null

  const [header, body, signature] = parts
  if (sign(header + '.' + body, secret) !== signature) return null

  const payload = JSON.parse(Buffer.from(body, 'base64url').toString())
  if (payload.exp <= nowInSeconds) return null

  return payload
}
