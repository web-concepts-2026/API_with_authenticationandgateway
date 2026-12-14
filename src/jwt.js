import crypto from 'node:crypto'

const FIFTEEN_MINUTES = 15 * 60

function toBase64(object) {
  const json = JSON.stringify(object)
  return Buffer.from(json).toString('base64url')
}

function fromBase64(text) {
  const json = Buffer.from(text, 'base64url').toString()
  return JSON.parse(json)
}

function makeSignature(text, secret) {
  const hmac = crypto.createHmac('sha256', secret)
  hmac.update(text)
  return hmac.digest('base64url')
}

export function signToken(payload, secret) {
  const header = toBase64({ alg: 'HS256', typ: 'JWT' })
  const body = toBase64(payload)
  const signature = makeSignature(header + '.' + body, secret)
  return header + '.' + body + '.' + signature
}

export function createToken(login, secret, nowInSeconds) {
  const payload = {
    login: login,
    iat: nowInSeconds,
    exp: nowInSeconds + FIFTEEN_MINUTES
  }
  return signToken(payload, secret)
}

export function verifyToken(token, secret, nowInSeconds) {
  if (!token) {
    return null
  }

  const parts = token.split('.')
  if (parts.length !== 3) {
    return null
  }

  const header = parts[0]
  const body = parts[1]
  const signature = parts[2]

  const correctSignature = makeSignature(header + '.' + body, secret)
  if (signature !== correctSignature) {
    return null
  }

  const payload = fromBase64(body)
  if (payload.exp <= nowInSeconds) {
    return null
  }

  return payload
}
