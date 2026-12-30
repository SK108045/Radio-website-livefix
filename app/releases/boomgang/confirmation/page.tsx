import Link from 'next/link'
import { adminDb } from '@/lib/supabase-admin'
import { paystackFetch } from '@/lib/radio-backend'
import BoomGangPlayback from '@/components/BoomGangPlayback'
import { CheckCircle2, CircleAlert, LoaderCircle } from 'lucide-react'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

type PageProps = {
  searchParams: Promise<{ reference?: string }>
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

export default async function BoomGangConfirmationPage({ searchParams }: PageProps) {
  const { reference = '' } = await searchParams
  let state: 'invalid' | 'pending' | 'failed' | 'paid' | 'expired' = 'invalid'
  let message = 'The payment reference is missing or invalid.'
  let songTitle = ''
  let buyerName = ''
  let expiresAt = ''

  if (/^RIENG-[A-Za-z0-9-]{20,100}$/.test(reference)) {
    try {
      const db = adminDb()
      const { data: order, error: orderError } = await db
        .from('boomgang_song_orders')
        .select('id,buyer_name,song_title,amount_ksh,payment_status,paystack_reference,access_expires_at')
        .eq('paystack_reference', reference)
        .maybeSingle()

      if (orderError) throw new Error('Your song order could not be loaded. Please refresh this page.')
      if (!order) throw new Error('No song order matches this payment reference.')

      const response = await paystackFetch(`/transaction/verify/${encodeURIComponent(reference)}`)
      const paymentPayload = await response.json().catch(() => null) as VerifyPayload | null
      const payment = paymentPayload?.data

      if (!response.ok || !paymentPayload?.status || !payment) {
        throw new Error(paymentPayload?.message || 'Paystack verification is temporarily unavailable.')
      }

      const metadataOrderId = String(payment.metadata?.boomgang_order_id || '')
      if (
        payment.reference !== order.paystack_reference ||
        payment.currency !== 'KES' ||
        payment.amount !== order.amount_ksh * 100 ||
        (metadataOrderId && metadataOrderId !== order.id)
      ) {
        throw new Error('The payment details do not match this song order. Please contact RIENG support.')
      }

      if (payment.status !== 'success') {
        if (payment.status === 'failed' || payment.status === 'abandoned') {
          await db.from('boomgang_song_orders').update({ payment_status: 'failed' }).eq('id', order.id).eq('payment_status', 'pending')
          state = 'failed'
          message = 'Paystack reports that this payment did not complete. No MP3 access has been issued.'
        } else {
          state = 'pending'
          message = 'M-Pesa has not confirmed the payment yet. Approve the STK prompt on your phone; this page checks again automatically.'
        }
      } else {
        const { data: confirmedData, error: confirmError } = await db.rpc('boomgang_song_confirm_order', {
          p_order_id: order.id,
          p_reference: reference,
          p_amount_ksh: 150,
        })
        if (confirmError || !confirmedData) {
          throw new Error('Payment is verified, but MP3 access could not yet be unlocked. Refresh this page or contact RIENG support.')
        }
        const confirmed = (Array.isArray(confirmedData) ? confirmedData[0] : confirmedData) as {
          access_expires_at?: string
          payment_status?: string
        }
        songTitle = order.song_title
        buyerName = order.buyer_name
        expiresAt = confirmed.access_expires_at || ''
        if (confirmed.payment_status !== 'paid' || !expiresAt) {
          throw new Error('Payment was confirmed, but the listening entitlement is incomplete. Contact RIENG support.')
        }
        state = new Date(expiresAt).getTime() > Date.now() ? 'paid' : 'expired'
        message = state === 'paid'
          ? 'Payment confirmed. Your 24-hour listening access is active.'
          : 'Your 24-hour listening access for this purchase has ended.'
      }
    } catch (error) {
      message = error instanceof Error ? error.message : 'Your payment could not be verified.'
      state = 'invalid'
    }
  }

  return (
    <>
      {state === 'pending' && <meta httpEquiv="refresh" content="5" />}
      <main className="min-h-screen bg-[#050505] px-4 py-12 text-white">
        <div className="mx-auto max-w-3xl">
          <Link href="/" className="text-xs font-bold uppercase tracking-[0.2em] text-white/40 hover:text-white">← RIENG RADIO</Link>
          <div className="mt-8 rounded-3xl border border-white/10 bg-[#101010] p-6 sm:p-10">
            <div className={`flex h-14 w-14 items-center justify-center rounded-2xl ${state === 'paid' ? 'bg-emerald-500/10 text-emerald-400' : state === 'pending' ? 'bg-amber-500/10 text-amber-400' : 'bg-red-500/10 text-red-400'}`}>
              {state === 'paid' ? <CheckCircle2 className="h-7 w-7" /> : state === 'pending' ? <LoaderCircle className="h-7 w-7 animate-spin" /> : <CircleAlert className="h-7 w-7" />}
            </div>
            <p className="mt-6 text-xs font-black uppercase tracking-[0.22em] text-orange-400">BoomGang Crew · KSh 150</p>
            <h1 className="mt-2 text-3xl font-black uppercase sm:text-4xl">
              {state === 'paid' ? 'Your song is unlocked.' : state === 'pending' ? 'Waiting for M-Pesa' : state === 'expired' ? 'Access expired' : state === 'failed' ? 'Payment not completed' : 'We couldn’t unlock the song'}
            </h1>
            <p className="mt-4 max-w-2xl text-sm leading-relaxed text-white/55">{message}</p>

            {state === 'paid' && (
              <>
                <div className="mt-7 grid gap-3 rounded-2xl border border-white/10 bg-black/40 p-5 sm:grid-cols-2">
                  <div><p className="text-xs uppercase tracking-wider text-white/35">Song</p><p className="mt-1 font-semibold">{songTitle}</p></div>
                  <div><p className="text-xs uppercase tracking-wider text-white/35">Name</p><p className="mt-1 font-semibold">{buyerName}</p></div>
                  <div><p className="text-xs uppercase tracking-wider text-white/35">Amount paid</p><p className="mt-1 font-semibold">KSh 150</p></div>
                  <div><p className="text-xs uppercase tracking-wider text-white/35">Payment reference</p><p className="mt-1 break-all font-mono text-xs">{reference}</p></div>
                </div>
                <BoomGangPlayback reference={reference} songTitle={songTitle} expiresAt={expiresAt} />
              </>
            )}

            {state === 'expired' && <p className="mt-7 rounded-xl border border-amber-500/25 bg-amber-500/10 p-4 text-sm text-amber-100">This reference remains linked to the original payment. A refresh does not restart or extend the 24-hour period.</p>}
            {state !== 'paid' && <Link href="/" className="mt-7 inline-flex rounded-xl bg-orange-500 px-5 py-3 text-sm font-bold text-black hover:bg-orange-400">Back to RIENG</Link>}
          </div>
        </div>
      </main>
    </>
  )
}
