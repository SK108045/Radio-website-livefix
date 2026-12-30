import 'server-only'
import { createHmac, timingSafeEqual } from 'node:crypto'
import { cookies } from 'next/headers'

const COOKIE = 'boomgang_upload_session'
const TTL = 8 * 60 * 60 * 1000

function secret() {
  const value = process.env.BOOMGANG_PAGE_PASSWORD || ''
  return value.length >= 16 ? value : null
}

function sign(value: string, key: string) {
  return createHmac('sha256', key).update(value).digest('base64url')
}

export function createUploadToken(kind: 'cover' | 'audio' | 'publish') {
  const key = process.env.BOOMGANG_UPLOAD_SECRET
  if (!key || key.length < 32) throw new Error('BoomGang media upload is not configured.')
  const payload = Buffer.from(JSON.stringify({ kind, exp: Date.now() + 5 * 60 * 1000 })).toString('base64url')
  return payload + '.' + sign(payload, key)
}

export async function startBoomGangSession(password: string) {
  const key = secret()
  if (!key || typeof password !== 'string') return false
  const supplied = Buffer.from(sign(password, key))
  const expected = Buffer.from(sign(key, key))
  if (supplied.length !== expected.length || !timingSafeEqual(supplied, expected)) return false
  const expires = String(Date.now() + TTL)
  const payload = expires + '.' + sign(expires, key)
  ;(await cookies()).set(COOKIE, payload, { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'strict', path: '/', maxAge: TTL / 1000 })
  return true
}

export async function hasBoomGangSession() {
  const key = secret()
  if (!key) return false
  const token = (await cookies()).get(COOKIE)?.value || ''
  const [expires, signature, extra] = token.split('.')
  if (extra || !/^\d{13}$/.test(expires || '') || !signature) return false
  const expected = Buffer.from(sign(expires, key)), actual = Buffer.from(signature)
  return Number(expires) > Date.now() && Number(expires) < Date.now() + TTL + 60_000 && actual.length === expected.length && timingSafeEqual(actual, expected)
}

export async function endBoomGangSession() {
  ;(await cookies()).delete({ name: COOKIE, path: '/' })
}
