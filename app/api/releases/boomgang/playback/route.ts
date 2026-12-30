import { NextRequest } from 'next/server'
import {
  BOOMGANG_BROWSER_COOKIE,
  hashBoomGangSessionToken,
  isBoomGangSessionToken,
} from '@/lib/boomgang-access'
import { createPlaybackToken } from '@/lib/boomgang-auth'
import { adminDb } from '@/lib/supabase-admin'
import { radioBackendFetch } from '@/lib/radio-backend'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const ORDER_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

async function playback(request: NextRequest) {
  const orderId = request.nextUrl.searchParams.get('order') || ''
  const browserToken = request.cookies.get(BOOMGANG_BROWSER_COOKIE)?.value || ''
  if (!ORDER_ID.test(orderId) || !isBoomGangSessionToken(browserToken)) {
    return new Response('This browser does not have access to this MP3.', {
      status: 403,
      headers: { 'cache-control': 'private, no-store', 'referrer-policy': 'no-referrer' },
    })
  }

  const browserSessionHash = hashBoomGangSessionToken(browserToken)
  const { data: order, error } = await adminDb()
    .from('boomgang_song_orders')
    .select('payment_status,access_expires_at,audio_key')
    .eq('id', orderId)
    .eq('browser_session_hash', browserSessionHash)
    .maybeSingle()

  if (error) {
    return new Response('Playback access could not be checked.', {
      status: 503,
      headers: { 'cache-control': 'private, no-store', vary: 'Cookie' },
    })
  }
  if (!order || order.payment_status !== 'paid') {
    return new Response('Payment has not been confirmed for this browser.', {
      status: 403,
      headers: { 'cache-control': 'private, no-store', vary: 'Cookie' },
    })
  }

  const expiresAt = order.access_expires_at ? new Date(order.access_expires_at).getTime() : 0
  if (!Number.isFinite(expiresAt) || expiresAt <= Date.now()) {
    return new Response('Your 24-hour listening access has expired.', {
      status: 410,
      headers: { 'cache-control': 'private, no-store', vary: 'Cookie' },
    })
  }

  try {
    const headers = new Headers({ authorization: 'Bearer ' + createPlaybackToken(order.audio_key) })
    const range = request.headers.get('range')
    if (range) headers.set('range', range)
    const upstream = await radioBackendFetch('/boomgang/playback', { method: request.method, headers })
    const responseHeaders = new Headers({
      'content-type': 'audio/mpeg',
      'cache-control': 'private, no-store, max-age=0',
      'x-content-type-options': 'nosniff',
      'accept-ranges': 'bytes',
      vary: 'Cookie',
    })
    for (const name of ['content-length', 'content-range', 'etag', 'last-modified']) {
      const value = upstream.headers.get(name)
      if (value) responseHeaders.set(name, value)
    }
    if (!upstream.ok && upstream.status !== 206) {
      const message = await upstream.text().catch(() => 'The MP3 could not be streamed.')
      return new Response(message, { status: upstream.status, headers: responseHeaders })
    }
    return new Response(upstream.body, { status: upstream.status, headers: responseHeaders })
  } catch {
    return new Response('The MP3 player is temporarily unavailable.', {
      status: 503,
      headers: { 'cache-control': 'private, no-store', vary: 'Cookie' },
    })
  }
}

export async function GET(request: NextRequest) {
  return playback(request)
}

export async function HEAD(request: NextRequest) {
  return playback(request)
}
