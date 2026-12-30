import { NextRequest, NextResponse } from 'next/server'
import {
  BOOMGANG_ACCESS_COOKIE,
  BOOMGANG_CHECKOUT_COOKIE,
  createBoomGangSessionToken,
  hashBoomGangSessionToken,
  isBoomGangSessionToken,
} from '@/lib/boomgang-access'
import { adminDb } from '@/lib/supabase-admin'
import { paystackFetch } from '@/lib/radio-backend'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const REFERENCE = /^RIENG-[A-Za-z0-9-]{20,100}$/
const COOKIE_OPTIONS = {
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  sameSite: 'strict' as const,
  path: '/',
}

type VerifyPayload = {
  status?: boolean
  message?: string
  data?: {
    status?: string
    reference?: string
    currency?: string
    amount?: number
    metadata?: { boomgang_order_id?: string }
  }
}

function redirect(request: NextRequest, path: string) {
  const response = NextResponse.redirect(new URL(path, request.url), 303)
  response.headers.set('Cache-Control', 'no-store, private')
  response.headers.set('Referrer-Policy', 'no-referrer')
  response.headers.set('Vary', 'Cookie')
  return response
}

function confirmationPath(status: string) {
  return `/releases/boomgang/confirmation?status=${encodeURIComponent(status)}`
}

export async function GET(request: NextRequest) {
  const reference = request.nextUrl.searchParams.get('reference') || ''
  if (!REFERENCE.test(reference)) return redirect(request, confirmationPath('invalid'))

  const checkoutToken = request.cookies.get(BOOMGANG_CHECKOUT_COOKIE)?.value || ''
  const accessToken = request.cookies.get(BOOMGANG_ACCESS_COOKIE)?.value || ''
  const checkoutHash = isBoomGangSessionToken(checkoutToken) ? hashBoomGangSessionToken(checkoutToken) : ''
  const accessHash = isBoomGangSessionToken(accessToken) ? hashBoomGangSessionToken(accessToken) : ''

  try {
    const db = adminDb()
    const { data: order, error: orderError } = await db
      .from('boomgang_song_orders')
      .select('id,amount_ksh,payment_status,paystack_reference,access_expires_at,checkout_session_hash,access_session_hash')
      .eq('paystack_reference', reference)
      .maybeSingle()

    if (orderError || !order) return redirect(request, confirmationPath('invalid'))

    const accessExpiresAt = order.access_expires_at ? new Date(order.access_expires_at).getTime() : 0
    const accessIsActive = order.payment_status === 'paid'
      && Number.isFinite(accessExpiresAt)
      && accessExpiresAt > Date.now()

    // A completed claim can be safely revisited from the already-authorized browser.
    if (accessIsActive && accessHash && accessHash === order.access_session_hash) {
      return redirect(request, '/releases/boomgang/confirmation')
    }
    if (order.payment_status === 'paid' && accessHash && accessHash === order.access_session_hash) {
      return redirect(request, confirmationPath('expired'))
    }

    // The short-lived cookie is created by checkout. A payment reference alone
    // cannot be used to claim access from a different browser.
    if (!checkoutHash || checkoutHash !== order.checkout_session_hash) {
      return redirect(request, confirmationPath('session'))
    }

    const verificationResponse = await paystackFetch(
      `/transaction/verify/${encodeURIComponent(reference)}`,
    )
    const verificationPayload = await verificationResponse.json().catch(() => null) as VerifyPayload | null
    const payment = verificationPayload?.data

    if (!verificationResponse.ok || !verificationPayload?.status || !payment) {
      return redirect(request, confirmationPath('verify-error'))
    }

    const metadataOrderId = String(payment.metadata?.boomgang_order_id || '')
    if (
      payment.reference !== order.paystack_reference
      || payment.currency !== 'KES'
      || payment.amount !== order.amount_ksh * 100
      || (metadataOrderId && metadataOrderId !== order.id)
    ) {
      return redirect(request, confirmationPath('invalid'))
    }

    if (payment.status === 'failed' || payment.status === 'abandoned') {
      await db.from('boomgang_song_orders')
        .update({ payment_status: 'failed' })
        .eq('id', order.id)
        .eq('payment_status', 'pending')

      const response = redirect(request, confirmationPath('failed'))
      response.cookies.set(BOOMGANG_CHECKOUT_COOKIE, '', { ...COOKIE_OPTIONS, maxAge: 0 })
      return response
    }

    if (payment.status !== 'success') {
      return redirect(
        request,
        `/releases/boomgang/confirmation?status=pending&reference=${encodeURIComponent(reference)}`,
      )
    }

    const { data: confirmedData, error: confirmError } = await db.rpc('boomgang_song_confirm_order', {
      p_order_id: order.id,
      p_reference: reference,
      p_amount_ksh: order.amount_ksh,
    })

    if (confirmError || !confirmedData) {
      return redirect(request, confirmationPath('verify-error'))
    }

    const confirmed = (Array.isArray(confirmedData) ? confirmedData[0] : confirmedData) as {
      access_expires_at?: string
      payment_status?: string
    }
    const expiresAt = confirmed.access_expires_at ? new Date(confirmed.access_expires_at) : null
    if (
      confirmed.payment_status !== 'paid'
      || !expiresAt
      || !Number.isFinite(expiresAt.getTime())
      || expiresAt.getTime() <= Date.now()
    ) {
      const response = redirect(request, confirmationPath('expired'))
      response.cookies.set(BOOMGANG_CHECKOUT_COOKIE, '', { ...COOKIE_OPTIONS, maxAge: 0 })
      return response
    }

    const accessSessionToken = createBoomGangSessionToken()
    const accessSessionHash = hashBoomGangSessionToken(accessSessionToken)
    const { data: boundOrder, error: bindError } = await db
      .from('boomgang_song_orders')
      .update({
        access_session_hash: accessSessionHash,
        checkout_session_hash: null,
      })
      .eq('id', order.id)
      .eq('checkout_session_hash', checkoutHash)
      .select('id')
      .maybeSingle()

    if (bindError || !boundOrder) {
      return redirect(request, confirmationPath('session'))
    }

    const maxAge = Math.max(1, Math.floor((expiresAt.getTime() - Date.now()) / 1000))
    const response = redirect(request, '/releases/boomgang/confirmation')
    response.cookies.set(BOOMGANG_ACCESS_COOKIE, accessSessionToken, {
      ...COOKIE_OPTIONS,
      expires: expiresAt,
      maxAge,
    })
    response.cookies.set(BOOMGANG_CHECKOUT_COOKIE, '', { ...COOKIE_OPTIONS, maxAge: 0 })
    return response
  } catch {
    return redirect(request, confirmationPath('verify-error'))
  }
}
