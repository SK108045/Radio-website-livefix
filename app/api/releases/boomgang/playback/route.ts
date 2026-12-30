import { NextRequest } from 'next/server'
import { createPlaybackToken } from '@/lib/boomgang-auth'
import { adminDb } from '@/lib/supabase-admin'
import { radioBackendFetch } from '@/lib/radio-backend'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const REFERENCE = /^RIENG-[A-Za-z0-9-]{20,100}$/

async function playback(request: NextRequest) {
  const reference = request.nextUrl.searchParams.get('reference') || ''
  if (!REFERENCE.test(reference)) return new Response('Invalid playback reference.', { status: 400 })

  const { data: order, error } = await adminDb()
    .from('boomgang_song_orders')
    .select('payment_status,access_expires_at,audio_key')
    .eq('paystack_reference', reference)
    .maybeSingle()

  if (error) return new Response('Playback access could not be checked.', { status: 503 })
  if (!order || order.payment_status !== 'paid') return new Response('Payment has not been confirmed.', { status: 403 })
  const expiresAt = order.access_expires_at ? new Date(order.access_expires_at).getTime() : 0
  if (!Number.isFinite(expiresAt) || expiresAt <= Date.now()) return new Response('Your 24-hour listening access has expired.', { status: 410 })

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
    })
    for (const name of ['content-length', 'content-range', 'etag', 'last-modified']) {
      const value = upstream.headers.get(name)
      if (value) responseHeaders.set(name, value)
    }
    if (!upstream.ok && upstream.status !== 206) {
      const message = await upstream.text().catch(() => 'The MP3 could not be streamed.')
      return new Response(message, { status: upstream.status, headers: { 'cache-control': 'private, no-store' } })
    }
    return new Response(upstream.body, { status: upstream.status, headers: responseHeaders })
  } catch {
    return new Response('The MP3 player is temporarily unavailable.', { status: 503 })
  }
}

export async function GET(request: NextRequest) {
  return playback(request)
}

export async function HEAD(request: NextRequest) {
  return playback(request)
}
