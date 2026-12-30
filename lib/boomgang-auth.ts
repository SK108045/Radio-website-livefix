import 'server-only'
import { createHmac, timingSafeEqual } from 'node:crypto'
import { cookies } from 'next/headers'

const COOKIE = 'boomgang_upload_session'
const TTL = 8 * 60 * 60 * 1000
const AUDIO_KEY = /^boomgang\/audio\/[0-9a-f-]{36}\.mp3$/

function secret() {
  const value = process.env.BOOMGANG_PAGE_PASSWORD || ''
  return value.length >= 16 ? value : null
}

function signingSecret() {
  const value = process.env.RADIO_BACKEND_TOKEN || ''
  if (value.length < 32) throw new Error('BoomGang media service is not configured.')
  return value
}

function sign(value: string, key: string) {
  return createHmac('sha256', key).update(value).digest('base64url')
}

function signedPayload(data: Record<string, unknown>, ttlMs: number) {
  const key = signingSecret()
  const payload = Buffer.from(JSON.stringify({ ...data, exp: Date.now() + ttlMs })).toString('base64url')
  return payload + '.' + sign(payload, key)
}

export function createUploadToken(kind: 'audio' | 'publish' | 'test-audio') {
  return signedPayload({ kind }, 5 * 60 * 1000)
}

export function createPlaybackToken(audioKey: string) {
  if (!AUDIO_KEY.test(audioKey)) throw new Error('Invalid release audio key.')
  return signedPayload({ kind: 'playback', key: audioKey }, 90 * 1000)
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
