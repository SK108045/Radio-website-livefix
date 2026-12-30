'use client'
import { useState } from 'react'

const MEDIA = 'https://rieng-event-tickets.johnwakaba146.workers.dev/boomgang'

async function token(kind: 'cover' | 'audio') {
  const response = await fetch('/api/boomgang/upload-token', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ kind }) })
  const data = await response.json()
  if (!response.ok) throw new Error(data.error || 'Could not authorize upload.')
  return data.token as string
}

export function BoomGangUploadPortal({ authenticated }: { authenticated: boolean }) {
  const [signedIn, setSignedIn] = useState(authenticated)
  const [password, setPassword] = useState('')
  const [title, setTitle] = useState('')
  const [cover, setCover] = useState<File | null>(null)
  const [audio, setAudio] = useState<File | null>(null)
  const [coverKey, setCoverKey] = useState('')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')

  async function login(e: React.FormEvent) {
    e.preventDefault(); setBusy(true); setError('')
    try {
      const r = await fetch('/api/boomgang/auth', { method: 'POST', headers: {'content-type':'application/json'}, body: JSON.stringify({ password }) })
      const d = await r.json(); if (!r.ok) throw new Error(d.error || 'Sign-in failed.')
      setSignedIn(true); setPassword(''); setMessage('Private upload access granted.')
    } catch (e) { setError(e instanceof Error ? e.message : 'Sign-in failed.') }
    finally { setBusy(false) }
  }

  async function upload(kind: 'cover' | 'audio', file: File) {
    const bearer = await token(kind)
    const response = await fetch(MEDIA + '/upload?kind=' + kind, { method: 'POST', headers: { authorization: 'Bearer ' + bearer, 'content-type': file.type }, body: file })
    const data = await response.json()
    if (!response.ok) throw new Error(data.error || 'Cloudflare upload failed.')
    return data.key as string
  }

  async function publish(e: React.FormEvent) {
    e.preventDefault()
    if (!title.trim() || !cover || !audio) { setError('Add the song name, cover photo and MP3 file.'); return }
    if (!['image/jpeg','image/png','image/webp'].includes(cover.type) || cover.size > 10*1024*1024) { setError('Cover must be JPG, PNG or WebP and no larger than 10 MB.'); return }
    if (audio.type !== 'audio/mpeg' || audio.size > 100*1024*1024) { setError('Audio must be an MP3 and no larger than 100 MB.'); return }
    setBusy(true); setError(''); setMessage('Uploading cover photo directly to Cloudflare R2…')
    try {
      const newCoverKey = await upload('cover', cover); setCoverKey(newCoverKey)
      setMessage('Cover uploaded. Uploading MP3 directly to Cloudflare R2…')
      await upload('audio', audio)
      setMessage('Both files uploaded. Publishing to the RIENG frontend…')
      const r = await fetch('/api/boomgang/publish', { method: 'POST', headers: {'content-type':'application/json'}, body: JSON.stringify({ title, coverKey: newCoverKey }) })
      const d = await r.json(); if (!r.ok) throw new Error(d.error || 'Could not publish.')
      setMessage('Published! The BoomGang release is now live on the RIENG frontend.')
      setTitle(''); setCover(null); setAudio(null); setCoverKey('')
    } catch (e) { setError(e instanceof Error ? e.message : 'Upload failed. Try again.') }
    finally { setBusy(false) }
  }

  async function logout() {
    await fetch('/api/boomgang/auth', { method: 'DELETE' })
    setSignedIn(false); setMessage('Signed out.')
  }

  return <main className="min-h-screen bg-[#080808] px-5 py-12 text-white">
    <div className="mx-auto w-full max-w-2xl">
      <p className="text-xs font-bold uppercase tracking-[.28em] text-orange-400">RIENG RADIO · PRIVATE RELEASE PORTAL</p>
      <h1 className="mt-3 text-4xl font-black tracking-tight sm:text-5xl">BoomGang Crew<span className="text-orange-500">.</span></h1>
      <p className="mt-3 max-w-xl text-sm leading-6 text-neutral-400">Upload the song title, official cover artwork and MP3. Once published, the new release replaces the current BoB/SWAT artwork on the public RIENG page.</p>
      {!signedIn ? <form onSubmit={login} className="mt-10 space-y-4 rounded-2xl border border-white/10 bg-white/[.04] p-6">
        <label className="block text-sm font-semibold" htmlFor="boomgang-password">Private access password</label>
        <input id="boomgang-password" type="password" autoComplete="current-password" value={password} onChange={e=>setPassword(e.target.value)} className="w-full rounded-lg border border-white/15 bg-black px-4 py-3 outline-none focus:border-orange-500" required />
        <button disabled={busy} className="w-full rounded-lg bg-orange-500 px-5 py-3 font-bold text-black disabled:opacity-50">{busy ? 'Checking…' : 'Unlock upload page'}</button>
      </form> : <form onSubmit={publish} className="mt-10 space-y-6 rounded-2xl border border-white/10 bg-white/[.04] p-6">
        <div className="flex items-center justify-between"><span className="text-xs font-bold uppercase tracking-widest text-emerald-400">Private session active</span><button type="button" onClick={logout} className="text-xs text-neutral-400 underline">Sign out</button></div>
        <div><label htmlFor="song-title" className="mb-2 block text-sm font-semibold">Song name</label><input id="song-title" value={title} onChange={e=>setTitle(e.target.value)} maxLength={120} required placeholder="Enter the official song title" className="w-full rounded-lg border border-white/15 bg-black px-4 py-3 outline-none focus:border-orange-500" /></div>
        <div><label htmlFor="song-cover" className="mb-2 block text-sm font-semibold">Cover photo <span className="text-neutral-500">(JPG, PNG or WebP · max 10 MB)</span></label><input id="song-cover" type="file" accept="image/jpeg,image/png,image/webp" onChange={e=>setCover(e.target.files?.[0]||null)} required className="block w-full text-sm text-neutral-300 file:mr-4 file:rounded-md file:border-0 file:bg-orange-500 file:px-4 file:py-2 file:font-bold file:text-black" />{cover && <p className="mt-2 text-xs text-neutral-400">{cover.name}</p>}</div>
        <div><label htmlFor="song-audio" className="mb-2 block text-sm font-semibold">Song MP3 <span className="text-neutral-500">(max 100 MB)</span></label><input id="song-audio" type="file" accept=".mp3,audio/mpeg" onChange={e=>setAudio(e.target.files?.[0]||null)} required className="block w-full text-sm text-neutral-300 file:mr-4 file:rounded-md file:border-0 file:bg-orange-500 file:px-4 file:py-2 file:font-bold file:text-black" />{audio && <p className="mt-2 text-xs text-neutral-400">{audio.name}</p>}</div>
        <button disabled={busy} className="w-full rounded-lg bg-orange-500 px-5 py-4 font-black text-black disabled:opacity-50">{busy ? 'Uploading and publishing…' : 'Upload & publish release'}</button>
      </form>}
      {message && <p role="status" className="mt-5 text-sm text-emerald-300">{message}</p>}
      {error && <p role="alert" className="mt-5 text-sm text-red-400">{error}</p>}
      <p className="mt-10 text-xs text-neutral-600">Files upload directly to Cloudflare R2. This page is not linked in the public site navigation.</p>
    </div>
  </main>
}
