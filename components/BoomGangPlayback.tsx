'use client'

import { useEffect, useRef, useState } from 'react'
import { Headphones, LoaderCircle, Play } from 'lucide-react'

export default function BoomGangPlayback({ reference, songTitle, expiresAt }: {
  reference: string
  songTitle: string
  expiresAt: string
}) {
  const audioRef = useRef<HTMLAudioElement>(null)
  const [showPlayer, setShowPlayer] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!showPlayer) return
    const player = audioRef.current
    if (!player) return
    void player.play().catch(() => setError('Press play in the audio controls to start listening.'))
  }, [showPlayer])

  const expiryLabel = new Date(expiresAt).toLocaleString('en-KE', {
    timeZone: 'Africa/Nairobi',
    dateStyle: 'medium',
    timeStyle: 'short',
  })

  return (
    <div className="mt-7 rounded-2xl border border-emerald-500/25 bg-emerald-500/[.07] p-5">
      <div className="flex items-center gap-3">
        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-300">
          <Headphones aria-hidden="true" />
        </div>
        <div className="min-w-0">
          <p className="text-xs font-black uppercase tracking-[.18em] text-emerald-300">Your MP3 is unlocked</p>
          <p className="mt-1 truncate font-semibold text-white">{songTitle}</p>
        </div>
      </div>
      {!showPlayer ? (
        <button type="button" onClick={() => { setError(''); setShowPlayer(true) }} className="mt-5 inline-flex min-h-12 w-full items-center justify-center gap-3 rounded-xl bg-orange-500 px-5 py-3 font-black text-black transition hover:bg-orange-400">
          <Play size={18} fill="currentColor" aria-hidden="true" /> Play MP3
        </button>
      ) : (
        <audio
          ref={audioRef}
          controls
          preload="none"
          src={`/api/releases/boomgang/playback?reference=${encodeURIComponent(reference)}`}
          className="mt-5 w-full"
          aria-label={`Play ${songTitle}`}
          onError={() => setError('Playback failed or your 24-hour access has expired. Refresh this page to check your access status.')}
        />
      )}
      {error && <p role="status" className="mt-3 text-xs text-amber-200">{error}</p>}
      <p className="mt-4 text-xs leading-5 text-emerald-100/70">Listening access ends: <strong className="text-white">{expiryLabel} (Nairobi time)</strong>. The server checks the expiry on every stream request.</p>
    </div>
  )
}
