import { randomUUID } from 'node:crypto'
import { NextRequest, NextResponse } from 'next/server'
import {
  BOOMGANG_BROWSER_COOKIE,
  BOOMGANG_BROWSER_COOKIE_MAX_AGE,
  createBoomGangSessionToken,
  hashBoomGangSessionToken,
  isBoomGangSessionToken,
} from '@/lib/boomgang-access'
import { adminDb, rateLimit } from '@/lib/supabase-admin'
import { digest } from '@/lib/sales-security'
import { paystackFetch, radioBackendFetch } from '@/lib/radio-backend'

export const runtime = 'nodejs'

const PRICE_KSH = 150
const AUDIO_KEY = /^boomgang\/audio\/[0-9a-f-]{36}\.mp3$/

function sameOrigin(request: NextRequest) {
  try {
    const origin = new URL(request.headers.get('origin') || '')
    const protocol = request.headers.get('x-forwarded-proto') === 'https:' ? 'https:' : request.nextUrl.protocol
    return origin.origin === `${protocol}//${request.headers.get('host')}`
  } catch {
    return false
  }
}

function normalizeMpesaPhone(value: string) {
  const digits = value.replace(/\D/g, '')
  if (/^0[17]\d{8}$/.test(digits)) return `+254${digits.slice(1)}`
  if (/^[17]\d{8}$/.test(digits)) return `+254${digits}`
  if (/^254[17]\d{8}$/.test(digits)) return `+${digits}`
  return ''
}

type CurrentRelease = { published?: boolean; title?: string; audioKey?: string; testMode?: boolean }

export async function POST(request: NextRequest) {
  let orderId = ''
  try {
    if (!sameOrigin(request)) return NextResponse.json({ error: 'Open the RIENG page to buy this song.' }, { status: 403 })
    if (!request.headers.get('content-type')?.startsWith('application/json')) return NextResponse.json({ error: 'Invalid request.' }, { status: 415 })

    const input = await request.json()
    const buyerName = typeof input.buyerName === 'string' ? input.buyerName.trim().replace(/\s+/g, ' ') : ''
    const buyerEmail = typeof input.buyerEmail === 'string' ? input.buyerEmail.trim().toLowerCase() : ''
    const buyerPhoneInput = typeof input.buyerPhone === 'string' ? input.buyerPhone.trim() : ''
    const buyerPhone = normalizeMpesaPhone(buyerPhoneInput)

    if (buyerName.length < 2 || buyerName.length > 120) return NextResponse.json({ error: 'Enter your full name.' }, { status: 400 })
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(buyerEmail) || buyerEmail.length > 254) return NextResponse.json({ error: 'Enter a valid email address.' }, { status: 400 })
    if (!buyerPhone) return NextResponse.json({ error: 'Enter a valid Safaricom M-Pesa number, e.g. 0712345678.' }, { status: 400 })

    const clientIp = (request.headers.get('x-forwarded-for') || 'unknown').split(',')[0].trim() || 'unknown'
    await rateLimit(`boomgang-checkout:${digest(clientIp)}`, 6, 900)

    const releaseResponse = await radioBackendFetch('/boomgang/admin/current')
    const release = await releaseResponse.json().catch(() => null) as CurrentRelease | null
    if (releaseResponse.ok && release?.testMode === true) {
      return NextResponse.json({ error: 'This is a temporary upload test. The song is not available for purchase.' }, { status: 409 })
    }
    if (!releaseResponse.ok || !release?.published || !release.title || !release.audioKey || !AUDIO_KEY.test(release.audioKey)) {
      return NextResponse.json({ error: 'The song is not available for purchase yet. Please check back soon.' }, { status: 409 })
    }

    // Reuse the browser identity across purchases so buying another song does
    // not revoke a still-active entitlement for an earlier purchase.
    const previousToken = request.cookies.get(BOOMGANG_BROWSER_COOKIE)?.value || ''
    const browserToken = isBoomGangSessionToken(previousToken)
      ? previousToken
      : createBoomGangSessionToken()
    const browserSessionHash = hashBoomGangSessionToken(browserToken)

    const reference = `RIENG-${randomUUID()}`
    const { data: order, error: orderError } = await adminDb().from('boomgang_song_orders').insert({
      buyer_name: buyerName,
      buyer_email: buyerEmail,
      buyer_phone: buyerPhone,
      song_title: release.title,
      audio_key: release.audioKey,
      amount_ksh: PRICE_KSH,
      currency: 'KES',
      payment_status: 'pending',
      paystack_reference: reference,
      browser_session_hash: browserSessionHash,
    }).select('id').single()

    if (orderError || !order) throw new Error('Your song order could not be created.')
    orderId = order.id

    const response = await paystackFetch('/charge', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: buyerEmail,
        amount: PRICE_KSH * 100,
        currency: 'KES',
        reference,
        mobile_money: { phone: buyerPhone, provider: 'mpesa' },
        metadata: {
          boomgang_order_id: order.id,
          song_title: release.title,
          product: 'BoomGang Crew MP3',
          custom_fields: [
            { display_name: 'Song', variable_name: 'song_title', value: release.title },
            { display_name: 'Listening access', variable_name: 'access_period', value: '24 hours' },
          ],
        },
      }),
    })
    const payload = await response.json().catch(() => null) as {
      status?: boolean
      message?: string
      data?: { reference?: string; status?: string; display_text?: string }
    } | null

    if (!response.ok || !payload?.status || payload.data?.reference !== reference) {
      await adminDb().from('boomgang_song_orders').update({ payment_status: 'failed' }).eq('id', order.id)
      return NextResponse.json({ error: payload?.message || 'M-Pesa STK Push could not be started. Check the number and try again.' }, { status: 502 })
    }

    const result = NextResponse.json({
      reference,
      status: payload.data.status || 'pay_offline',
      displayText: payload.data.display_text || 'Check your phone and enter your M-Pesa PIN to complete payment.',
    }, { headers: { 'Cache-Control': 'no-store, private' } })
    result.cookies.set(BOOMGANG_BROWSER_COOKIE, browserToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict',
      path: '/',
      maxAge: BOOMGANG_BROWSER_COOKIE_MAX_AGE,
    })
    return result
  } catch (error) {
    if (orderId) {
      await adminDb().from('boomgang_song_orders').update({ payment_status: 'failed' }).eq('id', orderId)
    }
    const message = error instanceof Error ? error.message : 'Song checkout could not be completed.'
    return NextResponse.json({ error: message }, { status: 400, headers: { 'Cache-Control': 'no-store' } })
  }
}
