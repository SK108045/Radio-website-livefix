import Link from 'next/link'
import { redirect } from 'next/navigation'
import { cookies } from 'next/headers'
import { adminDb } from '@/lib/supabase-admin'
import {
  BOOMGANG_BROWSER_COOKIE,
  hashBoomGangSessionToken,
  isBoomGangSessionToken,
} from '@/lib/boomgang-access'
import BoomGangPlayback from '@/components/BoomGangPlayback'
import { CheckCircle2, CircleAlert, LoaderCircle } from 'lucide-react'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

type PageProps = {
  searchParams: Promise<{ order?: string; reference?: string; status?: string }>
}

const ORDER_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
const REFERENCE = /^RIENG-[A-Za-z0-9-]{20,100}$/

export default async function BoomGangConfirmationPage({ searchParams }: PageProps) {
  const { order = '', reference = '', status = '' } = await searchParams

  // Old confirmation links still work, but immediately pass through the
  // browser-bound claim endpoint before showing a playback page.
  if (!order && reference && REFERENCE.test(reference) && !['pending', 'verify-error'].includes(status)) {
    redirect(`/api/releases/boomgang/claim?reference=${encodeURIComponent(reference)}`)
  }

  let state: 'invalid' | 'pending' | 'failed' | 'paid' | 'expired' = 'invalid'
  let message = 'This purchase is tied to the browser that started checkout. Open the payment confirmation on that same browser.'
  let songTitle = ''
  let buyerName = ''
  let expiresAt = ''

  if (status === 'pending' && REFERENCE.test(reference)) {
    state = 'pending'
    message = 'M-Pesa has not confirmed the payment yet. Approve the STK prompt on your phone. This page will check again automatically.'
  } else if (status === 'verify-error' && REFERENCE.test(reference)) {
    state = 'pending'
    message = 'Paystack verification is temporarily unavailable. We are checking again; do not start a second payment.'
  } else if (status === 'failed') {
    state = 'failed'
    message = 'Paystack reports that this payment did not complete. No MP3 access has been issued.'
  } else if (status === 'expired') {
    state = 'expired'
    message = 'Your 24-hour listening window for this purchase has ended.'
  } else if (status === 'session') {
    state = 'invalid'
    message = 'This payment was started in a different browser profile, or its browser session was cleared. Use the same browser that started checkout. Contact RIENG support if you were charged but cannot access the song.'
  } else if (status === 'invalid') {
    state = 'invalid'
    message = 'The payment could not be matched to this browser session. Contact RIENG support if your M-Pesa payment was successful.'
  } else if (ORDER_ID.test(order)) {
    const browserToken = (await cookies()).get(BOOMGANG_BROWSER_COOKIE)?.value || ''
    if (isBoomGangSessionToken(browserToken)) {
      try {
        const { data: purchase, error } = await adminDb()
          .from('boomgang_song_orders')
          .select('id,buyer_name,song_title,amount_ksh,payment_status,access_expires_at')
          .eq('id', order)
          .eq('browser_session_hash', hashBoomGangSessionToken(browserToken))
          .maybeSingle()

        if (error) {
          message = 'Your purchase could not be loaded. Refresh this page to try again.'
        } else if (!purchase || purchase.payment_status !== 'paid') {
          message = 'This order is not available to the current browser session.'
        } else {
          songTitle = purchase.song_title
          buyerName = purchase.buyer_name
          expiresAt = purchase.access_expires_at || ''
          const expiry = new Date(expiresAt).getTime()
          if (!Number.isFinite(expiry) || expiry <= Date.now()) {
            state = 'expired'
            message = 'Your 24-hour listening window for this purchase has ended. A refresh does not restart or extend it.'
          } else {
            state = 'paid'
            message = 'Payment confirmed. Your 24-hour listening access is active in this browser.'
          }
        }
      } catch {
        message = 'Your purchase could not be loaded. Refresh this page to try again.'
      }
    }
  }

  const retryUrl = REFERENCE.test(reference)
    ? `/api/releases/boomgang/claim?reference=${encodeURIComponent(reference)}`
    : ''

  return (
    <>
      {state === 'pending' && retryUrl && <meta httpEquiv="refresh" content={`5;url=${retryUrl}`} />}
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
                  <div><p className="text-xs uppercase tracking-wider text-white/35">Listening period</p><p className="mt-1 font-semibold">24 hours from payment confirmation</p></div>
                </div>
                <BoomGangPlayback orderId={order} songTitle={songTitle} expiresAt={expiresAt} />
              </>
            )}

            {state === 'expired' && <p className="mt-7 rounded-xl border border-amber-500/25 bg-amber-500/10 p-4 text-sm text-amber-100">Your access has expired. Paying again is a separate purchase and will start a new 24-hour window.</p>}
            {state !== 'paid' && <Link href="/" className="mt-7 inline-flex rounded-xl bg-orange-500 px-5 py-3 text-sm font-bold text-black hover:bg-orange-400">Back to RIENG</Link>}
          </div>
        </div>
      </main>
    </>
  )
}
