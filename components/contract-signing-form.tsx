'use client'

import { useRef, useState } from 'react'
import {
  CONTRACT_PARTIES,
  CONTRACT_SECTIONS,
  CONTRACT_TITLE,
  CONTRACT_OPENING,
  ELECTRONIC_ACCEPTANCE_NOTICE,
  REVENUE_SHARES,
  HOST_REPRESENTATIVE,
  HOST_REPRESENTATIVE_TITLE,
} from '@/lib/rieng-contract'

type Point = { x: number; y: number }
type Status = 'issued' | 'signed' | 'expired' | 'invalid'
type Props = { token: string; status: Status; expiresAt?: string }

function savePdf(blob: Blob) {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = 'RIENGRADIO-BoomGang-Agreement-Signed.pdf'
  document.body.appendChild(link)
  link.click()
  link.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 30_000)
}

function SignaturePad({ value, onChange, disabled }: {
  value: Point[][]
  onChange: (next: Point[][]) => void
  disabled: boolean
}) {
  const ref = useRef<HTMLCanvasElement>(null)
  const active = useRef<Point[] | null>(null)
  const paths = useRef<Point[][]>([])

  function point(event: React.PointerEvent<HTMLCanvasElement>): Point {
    const rect = event.currentTarget.getBoundingClientRect()
    return {
      x: Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width)),
      y: Math.max(0, Math.min(1, (event.clientY - rect.top) / rect.height)),
    }
  }

  function draw(from: Point, to: Point) {
    const canvas = ref.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx) return
    ctx.strokeStyle = '#101827'
    ctx.lineWidth = 3.2
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'
    ctx.beginPath()
    ctx.moveTo(from.x * canvas.width, from.y * canvas.height)
    ctx.lineTo(to.x * canvas.width, to.y * canvas.height)
    ctx.stroke()
  }

  function start(event: React.PointerEvent<HTMLCanvasElement>) {
    if (disabled) return
    event.preventDefault()
    event.currentTarget.setPointerCapture(event.pointerId)
    const p = point(event)
    active.current = [p]
    draw(p, { x: p.x + 0.0001, y: p.y + 0.0001 })
  }

  function move(event: React.PointerEvent<HTMLCanvasElement>) {
    if (disabled || !active.current) return
    event.preventDefault()
    const p = point(event)
    const list = active.current
    const previous = list[list.length - 1]
    if (previous) draw(previous, p)
    list.push(p)
  }

  function finish() {
    if (!active.current) return
    const completed = active.current
    active.current = null
    if (completed.length > 1) {
      paths.current = [...paths.current, completed]
      onChange(paths.current)
    }
  }

  function clear() {
    const canvas = ref.current
    canvas?.getContext('2d')?.clearRect(0, 0, canvas.width, canvas.height)
    active.current = null
    paths.current = []
    onChange([])
  }

  return <div>
    <div className="overflow-hidden rounded-xl border border-slate-300 bg-white">
      <canvas ref={ref} width={900} height={240} aria-label="Draw your electronic signature" className="block h-40 w-full touch-none sm:h-44" onPointerDown={start} onPointerMove={move} onPointerUp={finish} onPointerCancel={finish} onLostPointerCapture={finish} />
    </div>
    <div className="mt-2 flex items-center justify-between gap-3">
      <span className="text-xs text-slate-400">{value.length ? 'Signature captured.' : 'Sign with your finger, mouse or stylus.'}</span>
      <button type="button" onClick={clear} disabled={disabled || !value.length} className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-600 disabled:opacity-40">Clear signature</button>
    </div>
  </div>
}

export default function ContractSigningForm({ token, status, expiresAt }: Props) {
  const [name, setName] = useState('')
  const [capacity, setCapacity] = useState('')
  const [entity, setEntity] = useState('BoomGang')
  const [email, setEmail] = useState('')
  const [signature, setSignature] = useState<Point[][]>([])
  const [accepted, setAccepted] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [done, setDone] = useState(status === 'signed')

  async function downloadSigned() {
    setBusy(true)
    setError('')
    try {
      const response = await fetch('/api/contract-download?token=' + encodeURIComponent(token), { cache: 'no-store' })
      if (!response.ok) {
        const body = await response.json().catch(() => null) as { error?: string } | null
        throw new Error(body?.error || 'The signed agreement could not be downloaded.')
      }
      savePdf(await response.blob())
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Download failed.')
    } finally { setBusy(false) }
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy || done) return
    if (!signature.length || !accepted) {
      setError('Draw your signature and confirm that you accept the agreement.')
      return
    }
    setBusy(true)
    setError('')
    try {
      const response = await fetch('/api/contract-sign', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        cache: 'no-store',
        body: JSON.stringify({ token, signerFullName: name, signerCapacity: capacity, signerEntity: entity, signerEmail: email, signatureStrokes: signature, accepted }),
      })
      if (!response.ok) {
        const body = await response.json().catch(() => null) as { error?: string } | null
        throw new Error(body?.error || 'The agreement could not be signed.')
      }
      savePdf(await response.blob())
      setDone(true)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'The agreement could not be signed. Please try again.')
    } finally { setBusy(false) }
  }

  const expiry = expiresAt ? new Date(expiresAt).toLocaleString('en-KE', { timeZone: 'Africa/Nairobi', dateStyle: 'medium', timeStyle: 'short' }) : ''

  return <main className="min-h-screen bg-[#f4f5f7] px-4 py-8 text-slate-900 sm:px-6 sm:py-12">
    <div className="mx-auto max-w-5xl">
      <header className="mb-8 border-b border-slate-200 pb-6">
        <p className="text-xs font-black uppercase tracking-[.24em] text-orange-700">RIENG RADIO · CONTRACTS</p>
        <p className="mt-1 text-sm text-slate-600">Digital Music Hosting & Distribution</p>
      </header>

      {status === 'expired' || status === 'invalid' ? <section className="rounded-2xl border border-red-200 bg-white p-7 shadow-sm sm:p-10">
        <h1 className="text-2xl font-black text-slate-900">This signing link is unavailable</h1>
        <p className="mt-3 text-sm leading-6 text-slate-600">The link may have expired, been revoked or already been used. Contact RiengRadio to request a valid signing link.</p>
      </section> : done ? <section className="rounded-2xl border border-emerald-200 bg-white p-7 shadow-sm sm:p-10">
        <p className="text-xs font-black uppercase tracking-[.2em] text-emerald-700">Agreement signed</p>
        <h1 className="mt-3 text-3xl font-black text-slate-900">Your signed agreement is ready.</h1>
        <p className="mt-3 text-sm leading-6 text-slate-600">The final PDF should have downloaded automatically. You can download the signed copy again below.</p>
        <button type="button" onClick={downloadSigned} disabled={busy} className="mt-6 rounded-xl bg-orange-500 px-5 py-3 text-sm font-black text-black disabled:opacity-50">{busy ? 'Preparing PDF...' : 'Download signed PDF'}</button>
        {error && <p role="alert" className="mt-4 text-sm text-red-300">{error}</p>}
      </section> : <div className="space-y-8">
        <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white text-slate-800 shadow-sm">
          <div className="border-b border-slate-200 bg-white px-6 py-7 text-slate-900 sm:px-10">
            <p className="text-xs font-black uppercase tracking-[.22em] text-orange-700">Digital Music Hosting & Distribution</p>
            <h1 className="mt-3 max-w-3xl text-3xl font-black leading-tight sm:text-4xl">{CONTRACT_TITLE}</h1>
            <p className="mt-3 text-sm text-slate-600">Between RiengRadio and BoomGang · Effective when BoomGang signs</p>
          </div>
          <div className="space-y-7 px-6 py-7 sm:px-10 sm:py-10">
            <p className="text-sm leading-7 text-slate-700">{CONTRACT_OPENING}</p>
            <section>
              <h2 className="border-b border-slate-200 pb-2 text-sm font-black uppercase tracking-wider">Parties</h2>
              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                {CONTRACT_PARTIES.map((party, index) => <div key={party.name} className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                  <p className="text-xs font-black uppercase tracking-widest text-orange-600">{index === 0 ? 'Host' : 'Artist / Label'}</p>
                  <p className="mt-2 font-bold">{party.name}</p>
                  <p className="mt-2 text-sm leading-6 text-slate-600">{party.description}</p>
                </div>)}
              </div>
            </section>
            {CONTRACT_SECTIONS.map(section => <section key={section.heading}>
              <h2 className="border-b border-slate-200 pb-2 text-sm font-black uppercase tracking-wider">{section.heading}</h2>
              <div className="mt-4 space-y-4">
                {section.clauses.map(clause => <div key={clause.label}>
                  <h3 className="text-sm font-bold text-slate-900">{clause.label}</h3>
                  <p className="mt-1 text-sm leading-6 text-slate-700">{clause.text}</p>
                  {clause.label === '2.3 Agreed split' && <div className="mt-3 overflow-hidden rounded-lg border border-slate-200">
                    <table className="w-full text-left text-sm">
                      <thead className="bg-slate-100 text-slate-900"><tr><th className="px-3 py-2">Party</th><th className="px-3 py-2">Role</th><th className="px-3 py-2 text-right">Share</th></tr></thead>
                      <tbody>{REVENUE_SHARES.map(row => <tr key={row.party} className="border-t border-slate-200"><td className="px-3 py-3 font-bold">{row.party}</td><td className="px-3 py-3 text-slate-600">{row.role}</td><td className="px-3 py-3 text-right font-black text-orange-700">{row.share}</td></tr>)}</tbody>
                    </table>
                  </div>}
                </div>)}
              </div>
            </section>)}
            <section className="grid gap-4 rounded-xl border border-orange-200 bg-orange-50 p-4 sm:grid-cols-2">
              <div>
                <p className="text-xs font-black uppercase tracking-widest text-orange-700">For RiengRadio · Host</p>
                <p className="mt-3 text-lg font-black">{HOST_REPRESENTATIVE}</p>
                <p className="text-sm text-slate-700">{HOST_REPRESENTATIVE_TITLE}</p>
                <p className="text-sm text-slate-700">RiengRadio</p>
                <p className="mt-3 text-xs leading-5 text-slate-600">Host acceptance is recorded by issuing this Agreement through its official signing link. No separate Host signature field is required.</p>
              </div>
              <div>
                <p className="text-xs font-black uppercase tracking-widest text-orange-700">For BoomGang · Artist / Label</p>
                <p className="mt-3 text-sm leading-6 text-slate-700">The authorised representative's name, capacity, drawn electronic signature and signing date will be inserted into the completed PDF.</p>
              </div>
            </section>
          </div>
        </section>

        <section className="mt-8 rounded-2xl border border-slate-200 bg-white p-6 text-slate-900 shadow-sm sm:p-9">
          <p className="text-xs font-black uppercase tracking-[.2em] text-orange-700">BoomGang signing</p>
          <h2 className="mt-2 text-2xl font-black">Review, sign and download</h2>
          <p className="mt-3 text-sm leading-6 text-slate-600">RiengRadio's representative is already named in the agreement. Only the authorised BoomGang representative needs to sign. After successful submission, the completed PDF downloads automatically.</p>
          {expiry && <p className="mt-3 text-xs text-slate-500">This private signing link expires: {expiry} (Nairobi time).</p>}
          <form onSubmit={submit} className="mt-7 space-y-5">
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block text-sm font-semibold text-slate-700">Full legal name<input required minLength={2} maxLength={120} autoComplete="name" value={name} onChange={e => setName(e.target.value)} disabled={busy} className="mt-2 w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-slate-900 outline-none focus:border-orange-400" /></label>
              <label className="block text-sm font-semibold text-slate-700">Role / authority at BoomGang<input required minLength={2} maxLength={120} value={capacity} onChange={e => setCapacity(e.target.value)} disabled={busy} placeholder="e.g. Artist, Manager, Label Representative" className="mt-2 w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-slate-900 outline-none focus:border-orange-400" /></label>
              <label className="block text-sm font-semibold text-slate-700">Legal entity / act represented<input required minLength={2} maxLength={160} value={entity} onChange={e => setEntity(e.target.value)} disabled={busy} className="mt-2 w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-slate-900 outline-none focus:border-orange-400" /></label>
              <label className="block text-sm font-semibold text-slate-700">Email address<input required type="email" maxLength={254} autoComplete="email" value={email} onChange={e => setEmail(e.target.value)} disabled={busy} className="mt-2 w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-slate-900 outline-none focus:border-orange-400" /></label>
            </div>
            <div>
              <div className="mb-2 flex flex-wrap items-end justify-between gap-2"><label className="text-sm font-semibold text-slate-700">Your electronic signature</label><span className="text-xs text-slate-500">Draw inside the box</span></div>
              <SignaturePad value={signature} onChange={setSignature} disabled={busy} />
            </div>
            <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-orange-200 bg-orange-50 p-4 text-sm leading-6 text-slate-700"><input type="checkbox" checked={accepted} onChange={e => setAccepted(e.target.checked)} disabled={busy} className="mt-1 h-4 w-4 accent-orange-600" /><span>{ELECTRONIC_ACCEPTANCE_NOTICE}</span></label>
            <p className="text-xs leading-5 text-slate-600">Signing record notice: RiengRadio will retain the signatory details, signature strokes, signing time, browser information and a privacy-protective IP verification hash with the final PDF. This records an electronic signature and intent; it does not issue a certificate-based advanced digital signature.</p>
            <button type="submit" disabled={busy || !accepted || !signature.length} className="inline-flex min-h-12 w-full items-center justify-center rounded-xl bg-orange-500 px-6 py-3 text-sm font-black text-black transition hover:bg-orange-400 disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto">{busy ? 'Recording signature and preparing PDF...' : 'Sign Agreement & Download PDF'}</button>
            {error && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</p>}
          </form>
        </section>
        <p className="mt-5 text-center text-xs text-slate-500">Confidential agreement · riengradio.co.ke · Private signing link</p>
      </div>}</div>
  </main>
}
