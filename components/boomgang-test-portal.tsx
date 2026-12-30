'use client'

import { useCallback, useEffect, useState } from 'react'

const MEDIA = 'https://rieng-event-tickets.johnwakaba146.workers.dev/boomgang'

type TestUpload = {
  testId: string
  audioKey: string
  title?: string
  active: boolean
  createdAt?: string
}

type ApiError = { error?: string }

async function readJson(response: Response) {
  return response.json().catch(() => ({} as ApiError))
}

export function BoomGangTestPortal({ authenticated }: { authenticated: boolean }) {
  const [signedIn, setSignedIn] = useState(authenticated)
  const [password, setPassword] = useState('')
  const [title, setTitle] = useState('')
  const [audio, setAudio] = useState<File | null>(null)
  const [upload, setUpload] = useState<TestUpload | null>(null)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [loadingStatus, setLoadingStatus] = useState(authenticated)

  const loadStatus = useCallback(async () => {
    setLoadingStatus(true)
    try {
      const response = await fetch('/api/boomgang-test/status', { cache: 'no-store' })
      const data = await readJson(response)
      if (!response.ok) throw new Error(data.error || 'Could not read test release status.')
      if (data.active && data.testId && data.audioKey) {
        setUpload({
          testId: data.testId,
          audioKey: data.audioKey,
          title: data.title || '',
          active: true,
          createdAt: data.createdAt,
        })
        setTitle(data.title || '')
        setAudio(null)
      } else {
        setUpload(current => current?.active ? null : current)
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not read test release status.')
    } finally {
      setLoadingStatus(false)
    }
  }, [])

  useEffect(() => {
    if (signedIn) void loadStatus()
  }, [signedIn, loadStatus])

  async function login(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setBusy(true)
    setError('')
    try {
      const response = await fetch('/api/boomgang/auth', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ password }),
      })
      const data = await readJson(response)
      if (!response.ok) throw new Error(data.error || 'Sign-in failed.')
      setSignedIn(true)
      setPassword('')
      setMessage('Private test access granted.')
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Sign-in failed.')
    } finally {
      setBusy(false)
    }
  }

  async function uploadMp3(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy) return
    if (!title.trim() || !audio) {
      setError('Enter a test song title and choose an MP3 file.')
      return
    }
    if (!audio.name.toLowerCase().endsWith('.mp3') || audio.type !== 'audio/mpeg' || audio.size <= 0 || audio.size > 100 * 1024 * 1024) {
      setError('Choose a valid MP3 file no larger than 100 MB.')
      return
    }
    if (upload) {
      setError('Delete the current test upload before starting another one.')
      return
    }

    setBusy(true)
    setError('')
    setMessage('Preparing a secure, temporary upload token…')
    try {
      const tokenResponse = await fetch('/api/boomgang-test/upload-token', {
        method: 'POST',
        cache: 'no-store',
      })
      const tokenData = await readJson(tokenResponse)
      if (!tokenResponse.ok || typeof tokenData.token !== 'string') {
        throw new Error(tokenData.error || 'Could not authorize the test upload.')
      }

      setMessage('Uploading MP3 directly to Cloudflare R2…')
      const uploadResponse = await fetch(MEDIA + '/upload?kind=test-audio', {
        method: 'POST',
        headers: {
          authorization: 'Bearer ' + tokenData.token,
          'content-type': 'audio/mpeg',
        },
        body: audio,
      })
      const uploadData = await readJson(uploadResponse)
      if (!uploadResponse.ok || typeof uploadData.key !== 'string' || typeof uploadData.testId !== 'string') {
        throw new Error(uploadData.error || 'Cloudflare MP3 upload failed.')
      }

      setUpload({
        testId: uploadData.testId,
        audioKey: uploadData.key,
        title: title.trim(),
        active: false,
      })
      setAudio(null)
      setMessage('MP3 uploaded to Cloudflare R2. Publish it to display the test title on the public RIENG frontend.')
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Upload failed. Please try again.')
    } finally {
      setBusy(false)
    }
  }

  async function publishTest() {
    if (!upload || upload.active || !title.trim() || busy) return
    setBusy(true)
    setError('')
    setMessage('Temporarily publishing the test release to the public RIENG page…')
    try {
      const response = await fetch('/api/boomgang-test/publish', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        cache: 'no-store',
        body: JSON.stringify({ title, audioKey: upload.audioKey, testId: upload.testId }),
      })
      const data = await readJson(response)
      if (!response.ok) throw new Error(data.error || 'Could not publish the test release.')
      setUpload({ ...upload, title: data.release?.title || title.trim(), active: true })
      setMessage('Test release is live on the frontend. Checkout is disabled while test mode is active.')
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not publish test release.')
    } finally {
      setBusy(false)
    }
  }

  async function deleteTest() {
    if (!upload || busy) return
    const confirmation = window.confirm(
      upload.active
        ? 'Delete this test MP3 from Cloudflare R2 and restore the previous public release?'
        : 'Delete this unpublished test MP3 from Cloudflare R2?',
    )
    if (!confirmation) return

    setBusy(true)
    setError('')
    setMessage('Removing the test upload and restoring the previous release…')
    try {
      const response = await fetch('/api/boomgang-test/delete', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        cache: 'no-store',
        body: JSON.stringify({ audioKey: upload.audioKey, testId: upload.testId }),
      })
      const data = await readJson(response)
      if (!response.ok) throw new Error(data.error || 'Could not delete the test upload.')
      setUpload(null)
      setTitle('')
      setAudio(null)
      setMessage(
        data.restoredPrevious
          ? 'Test deleted. The previous live release has been restored.'
          : 'Test MP3 deleted from Cloudflare R2. The current frontend release was left unchanged.',
      )
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not delete the test upload.')
    } finally {
      setBusy(false)
    }
  }

  async function logout() {
    await fetch('/api/boomgang/auth', { method: 'DELETE' })
    setSignedIn(false)
    setUpload(null)
    setMessage('Signed out.')
  }

  return (
    <main className="min-h-screen bg-[#f4f5f7] px-4 py-8 text-slate-900 sm:px-6 sm:py-12">
      <div className="mx-auto max-w-3xl">
        <header className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-5">
          <div>
            <p className="text-xs font-black uppercase tracking-[.22em] text-orange-700">RIENG RADIO · PRIVATE TOOL</p>
            <p className="mt-1 text-sm text-slate-500">BoomGang upload test</p>
          </div>
          <span className="rounded-full border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-bold uppercase tracking-wider text-amber-800">Test environment</span>
        </header>

        <div className="mt-8">
          <h1 className="text-3xl font-black tracking-tight sm:text-4xl">Test a music upload<span className="text-orange-600">.</span></h1>
          <p className="mt-3 max-w-2xl text-sm leading-6 text-slate-600">
            This page uses the same private session, direct Cloudflare R2 MP3 upload and release-manifest flow as the BoomGang uploader. Publishing temporarily replaces the current public release so you can confirm that the frontend updates.
          </p>
        </div>

        {!signedIn ? (
          <form onSubmit={login} className="mt-8 space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <label htmlFor="boomgang-test-password" className="block text-sm font-semibold text-slate-700">Private upload password</label>
            <input id="boomgang-test-password" type="password" autoComplete="current-password" value={password} onChange={event => setPassword(event.target.value)} required className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-slate-900 outline-none focus:border-orange-500" />
            <button type="submit" disabled={busy} className="w-full rounded-xl bg-orange-500 px-5 py-3 font-bold text-white hover:bg-orange-600 disabled:opacity-50">{busy ? 'Checking…' : 'Unlock test page'}</button>
          </form>
        ) : (
          <section className="mt-8 space-y-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="text-xs font-bold uppercase tracking-widest text-emerald-700">Private session active</span>
              <button type="button" onClick={logout} disabled={busy} className="text-xs font-semibold text-slate-500 underline hover:text-slate-900">Sign out</button>
            </div>

            {loadingStatus ? (
              <p className="text-sm text-slate-500">Checking Cloudflare test status…</p>
            ) : upload ? (
              <div className="rounded-xl border border-amber-200 bg-amber-50 p-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <span className="text-xs font-black uppercase tracking-widest text-amber-800">{upload.active ? 'Test release is live' : 'MP3 uploaded · not published'}</span>
                  <span className="rounded-full bg-white px-2.5 py-1 text-[10px] font-bold uppercase text-amber-800">{upload.active ? 'Visible on frontend' : 'Stored in R2'}</span>
                </div>
                <p className="mt-3 text-lg font-black text-slate-900">{upload.title || title || 'Test song'}</p>
                <p className="mt-1 break-all text-xs text-slate-500">{upload.audioKey}</p>
                <div className="mt-5 flex flex-wrap gap-3">
                  {!upload.active && (
                    <button type="button" onClick={publishTest} disabled={busy || !title.trim()} className="rounded-xl bg-orange-500 px-5 py-3 text-sm font-bold text-white hover:bg-orange-600 disabled:opacity-50">
                      {busy ? 'Publishing…' : 'Publish test to frontend'}
                    </button>
                  )}
                  <button type="button" onClick={deleteTest} disabled={busy} className="rounded-xl border border-red-200 bg-white px-5 py-3 text-sm font-bold text-red-700 hover:bg-red-50 disabled:opacity-50">
                    {busy ? 'Working…' : 'Delete test upload'}
                  </button>
                  {upload.active && <a href="/bob" target="_blank" rel="noreferrer" className="rounded-xl border border-slate-300 bg-white px-5 py-3 text-sm font-bold text-slate-700 hover:bg-slate-50">View public page ↗</a>}
                </div>
              </div>
            ) : (
              <form onSubmit={uploadMp3} className="space-y-5">
                <div>
                  <label htmlFor="test-song-title" className="mb-2 block text-sm font-semibold text-slate-700">Test song title</label>
                  <input id="test-song-title" value={title} onChange={event => setTitle(event.target.value)} maxLength={120} required placeholder="e.g. RIENG Upload Test" className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-slate-900 outline-none placeholder:text-slate-400 focus:border-orange-500" />
                </div>
                <div>
                  <label htmlFor="test-song-mp3" className="mb-2 block text-sm font-semibold text-slate-700">MP3 file <span className="font-normal text-slate-500">(max 100 MB)</span></label>
                  <input id="test-song-mp3" type="file" accept=".mp3,audio/mpeg" onChange={event => setAudio(event.target.files?.[0] || null)} required className="block w-full rounded-xl border border-slate-300 bg-white p-3 text-sm text-slate-600 file:mr-4 file:rounded-lg file:border-0 file:bg-orange-100 file:px-4 file:py-2 file:font-bold file:text-orange-800" />
                  {audio && <p className="mt-2 text-xs text-slate-500">{audio.name} · {(audio.size / 1024 / 1024).toFixed(1)} MB</p>}
                </div>
                <button type="submit" disabled={busy || !audio || !title.trim()} className="w-full rounded-xl bg-orange-500 px-5 py-4 font-black text-white hover:bg-orange-600 disabled:cursor-not-allowed disabled:opacity-50">
                  {busy ? 'Uploading to Cloudflare…' : 'Upload test MP3 to Cloudflare R2'}
                </button>
              </form>
            )}

            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
              <p className="text-xs font-black uppercase tracking-wider text-slate-700">What this test does</p>
              <ol className="mt-2 list-decimal space-y-1 pl-5 text-xs leading-5 text-slate-600">
                <li>Uploads the MP3 directly to the existing Cloudflare R2 bucket using the BoomGang token mechanism.</li>
                <li>Publishes a temporary test manifest read by the actual public RIENG release components.</li>
                <li>Marks the public release as TEST and disables KSh 150 checkout while the test is active.</li>
                <li>Delete restores the previous release and removes only the test MP3 and its temporary backup.</li>
              </ol>
              <p className="mt-3 text-xs leading-5 text-slate-500">The current BoomGang flow publishes a title and MP3. The existing animated poster artwork is unchanged by this test.</p>
            </div>
          </section>
        )}

        {message && <p role="status" className="mt-5 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800">{message}</p>}
        {error && <p role="alert" className="mt-5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">{error}</p>}
        <p className="mt-8 text-center text-xs text-slate-400">Private test page · not linked in public navigation · no payment is processed here</p>
      </div>
    </main>
  )
}
