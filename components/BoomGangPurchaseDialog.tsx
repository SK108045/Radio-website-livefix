'use client'

import { useState } from 'react'
import { LoaderCircle, Smartphone, Ticket } from 'lucide-react'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from './ui/dialog'

export default function BoomGangPurchaseDialog({ open, onOpenChange }: {
  open: boolean
  onOpenChange: (next: boolean) => void
}) {
  const [buyerName, setBuyerName] = useState('')
  const [buyerEmail, setBuyerEmail] = useState('')
  const [buyerPhone, setBuyerPhone] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (submitting) return
    setSubmitting(true)
    setError('')
    try {
      const response = await fetch('/api/releases/boomgang/checkout', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ buyerName, buyerEmail, buyerPhone }),
      })
      const data = await response.json() as { reference?: string; error?: string }
      if (!response.ok || !data.reference) throw new Error(data.error || 'Could not start M-Pesa payment.')
      window.location.assign('/releases/boomgang/confirmation?reference=' + encodeURIComponent(data.reference))
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Payment could not be started. Please try again.')
      setSubmitting(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto border-orange-500/25 bg-[#100b09] px-5 py-6 text-white shadow-[0_20px_100px_rgba(255,100,0,.15)] sm:max-w-md sm:p-8">
        <div className="flex items-center gap-3 border-b border-white/10 pb-5 pr-6">
          <div className="flex h-14 w-12 shrink-0 items-center justify-center rounded-md bg-orange-500/10 text-orange-400">
            <Ticket aria-hidden="true" />
          </div>
          <div>
            <p className="mb-1 text-[10px] font-bold uppercase tracking-[.22em] text-orange-400">BoomGang Crew · Official MP3</p>
            <DialogTitle className="text-2xl font-black tracking-tight">Get the song · KSh 150</DialogTitle>
          </div>
        </div>
        <DialogDescription className="text-sm leading-6 text-neutral-300">
          Pay securely with M-Pesa. Once Paystack confirms your KSh 150 payment, you’ll get a player for this MP3 with 24-hour listening access.
        </DialogDescription>
        <form className="space-y-5" onSubmit={submit}>
          <div>
            <label htmlFor="boomgang-buyer-name" className="mb-2 block text-xs font-bold uppercase tracking-[.15em] text-neutral-300">Full name</label>
            <input id="boomgang-buyer-name" autoComplete="name" value={buyerName} onChange={e => setBuyerName(e.target.value)} required maxLength={120} placeholder="Your name" disabled={submitting} className="w-full rounded-lg border border-white/20 bg-white/5 px-4 py-3 text-white outline-none placeholder:text-neutral-500 focus:border-orange-400 disabled:opacity-50" />
          </div>
          <div>
            <label htmlFor="boomgang-buyer-email" className="mb-2 block text-xs font-bold uppercase tracking-[.15em] text-neutral-300">Email address</label>
            <input id="boomgang-buyer-email" type="email" autoComplete="email" value={buyerEmail} onChange={e => setBuyerEmail(e.target.value)} required maxLength={254} placeholder="you@example.com" disabled={submitting} className="w-full rounded-lg border border-white/20 bg-white/5 px-4 py-3 text-white outline-none placeholder:text-neutral-500 focus:border-orange-400 disabled:opacity-50" />
          </div>
          <div>
            <label htmlFor="boomgang-buyer-phone" className="mb-2 block text-xs font-bold uppercase tracking-[.15em] text-neutral-300">M-Pesa phone number</label>
            <div className="relative">
              <Smartphone size={18} aria-hidden="true" className="absolute left-3 top-1/2 -translate-y-1/2 text-orange-400" />
              <input id="boomgang-buyer-phone" type="tel" autoComplete="tel" inputMode="tel" value={buyerPhone} onChange={e => setBuyerPhone(e.target.value)} placeholder="0712 345 678" required maxLength={25} disabled={submitting} className="w-full rounded-lg border border-white/20 bg-white/5 py-3 pl-10 pr-3 text-white outline-none placeholder:text-neutral-500 focus:border-orange-400 disabled:opacity-50" />
            </div>
          </div>
          <button type="submit" disabled={submitting} className="flex w-full items-center justify-center gap-2 rounded-lg bg-orange-500 px-5 py-4 font-black text-black transition hover:bg-orange-400 disabled:cursor-not-allowed disabled:opacity-60">
            {submitting ? <LoaderCircle size={18} className="animate-spin" aria-hidden="true" /> : <Ticket size={18} aria-hidden="true" />}
            {submitting ? 'Sending M-Pesa prompt…' : 'Pay KSh 150 via M-Pesa'}
          </button>
          <p className="text-center text-xs leading-5 text-neutral-400">A payment prompt will appear on your phone. Enter your M-Pesa PIN there; never on this website.</p>
          {error && <p role="alert" className="rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-200">{error}</p>}
        </form>
      </DialogContent>
    </Dialog>
  )
}
