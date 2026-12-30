import 'server-only'

import { createHash, randomBytes } from 'node:crypto'

export const BOOMGANG_BROWSER_COOKIE = 'boomgang_browser_session'
export const BOOMGANG_BROWSER_COOKIE_MAX_AGE = 60 * 60 * 24 * 30

export function createBoomGangSessionToken() {
  return randomBytes(32).toString('base64url')
}

export function isBoomGangSessionToken(value: string) {
  return /^[A-Za-z0-9_-]{43}$/.test(value)
}

export function hashBoomGangSessionToken(value: string) {
  return createHash('sha256').update(value, 'utf8').digest('hex')
}
