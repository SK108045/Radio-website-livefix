import 'server-only'

import { createHash, randomBytes } from 'node:crypto'

export const BOOMGANG_CHECKOUT_COOKIE = 'boomgang_checkout_session'
export const BOOMGANG_ACCESS_COOKIE = 'boomgang_access_session'

export function createBoomGangSessionToken() {
  return randomBytes(32).toString('base64url')
}

export function isBoomGangSessionToken(value: string) {
  return /^[A-Za-z0-9_-]{43}$/.test(value)
}

export function hashBoomGangSessionToken(value: string) {
  return createHash('sha256').update(value, 'utf8').digest('hex')
}
