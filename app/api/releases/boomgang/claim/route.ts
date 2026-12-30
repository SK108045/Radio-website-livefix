import { NextRequest, NextResponse } from 'next/server'
import {
  BOOMGANG_BROWSER_COOKIE,
  BOOMGANG_BROWSER_COOKIE_MAX_AGE,
  hashBoomGangSessionToken,
  isBoomGangSessionToken,
} from '@/lib/boomgang-access'
import { adminDb } from '@/lib/supabase-admin'
import { paystackFetch } from '@/lib/radio-backend'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const REFERENCE = /^RIENG-[A-Za-z0-9-]{20,100}$/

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

function orderConfirmationPath(orderId: string) {
  return `/releases/boomgang/confirmation?order=${encodeURIComponent(orderId)}`
}

export async function GET(request: NextRequest) {
  const reference = request.nextUrl.searchParams.get('reference') || ''
  if (!REFERENCE.test(reference)) return redirect(request, confirmationPath('invalid'))

  const browserToken = request.cookies.get(BOOMGANG_BROWSER_COOKIE)?.value || ''
  if (!isBoomGangSessionToken(browserToken)) {
    return redirect(request, confirmationPath('session'))
  }
  const browserSessionHash = hashBoomGangSessionToken(browserToken)

  try {
    const db = adminDb()
    const { data: order, error: orderError } = await db
      .from('boomgang_song_orders')
      .select('id,amount_ksh,payment_status,paystack_reference,access_expires_at,browser_session_hash')
      .eq('paystack_reference', reference)
      .maybeSingle()

    if (orderError || !order || order.browser_session_hash !== browserSessionHash) {
      return redirect(request, confirmationPath('session'))
    }

    if (order.payment_status === 'paid') {
      const expiresAt = order.access_expires_at ? new Date(order.access_expires_at).getTime() : 0
      if (Number.isFinite(expiresAt) && expiresAt > Date.now()) {
        return redirect(request, orderConfirmationPath(order.id))
      }
      return redirect(request, confirmationPath('expired'))
    }

    if (order.payment_status !== 'pending') {
      return redirect(request, confirmationPath('failed'))
    }

    const verificationResponse = await paystackFetch(
      `/transaction/verify/${encodeURIComponent(reference)}`,
    )
    const verificationPayload = await verificationResponse.json().catch(() => null) as VerifyPayload | null
    const payment = verificationPayload?.data

    if (!verificationResponse.ok || !verificationPayload?.status || !payment) {
      return redirect(
        request,
        `/releases/boomgang/confirmation?status=verify-error&reference=${encodeURIComponent(reference)}`,
      )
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
      return redirect(request, confirmationPath('failed'))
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
      return redirect(
        request,
        `/releases/boomgang/confirmation?status=verify-error&reference=${encodeURIComponent(reference)}`,
      )
    }

    const confirmed = (Array.isArray(confirmedData) ? confirmedData[0] : confirmedData) as {
      access_expires_at?: string
      payment_status?: string
    }
    const expiresAt = confirmed.access_expires_at ? new Date(confirmed.access_expires_at).getTime() : 0
    if (
      confirmed.payment_status !== 'paid'
      || !Number.isFinite(expiresAt)
      || expiresAt <= Date.now()
    ) {
      return redirect(request, confirmationPath('expired'))
    }

    const response = redirect(request, orderConfirmationPath(order.id))
    response.cookies.set(BOOMGANG_BROWSER_COOKIE, browserToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict',
      path: '/',
      maxAge: BOOMGANG_BROWSER_COOKIE_MAX_AGE,
    })
    return response
  } catch {
    return redirect(
      request,
      `/releases/boomgang/confirmation?status=verify-error&reference=${encodeURIComponent(reference)}`,
    )
  }
}
