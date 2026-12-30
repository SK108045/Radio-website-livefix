import { NextRequest, NextResponse } from 'next/server'
import { createUploadToken, hasBoomGangSession } from '@/lib/boomgang-auth'

export const runtime = 'nodejs'

const AUDIO_KEY = /^boomgang\/audio\/[0-9a-f-]{36}\.mp3$/

export async function POST(req: NextRequest) {
  if (!await hasBoomGangSession()) return NextResponse.json({ error: 'Sign in to the private upload page.' }, { status: 401 })
  const body = await req.json().catch(() => null)
  const title = typeof body?.title === 'string' ? body.title.trim() : ''
  const audioKey = typeof body?.audioKey === 'string' ? body.audioKey : ''
  if (!title || title.length > 120 || !AUDIO_KEY.test(audioKey)) {
    return NextResponse.json({ error: 'Enter the song name and upload an MP3.' }, { status: 400 })
  }

  const base = process.env.BOOMGANG_MEDIA_URL || 'https://rieng-event-tickets.johnwakaba146.workers.dev/boomgang'
  try {
    const response = await fetch(base.replace(/\/$/, '') + '/publish', {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: 'Bearer ' + createUploadToken('publish') },
      body: JSON.stringify({ title, audioKey }),
      cache: 'no-store',
    })
    const result = await response.json().catch(() => ({}))
    if (!response.ok) return NextResponse.json({ error: result.error || 'Could not publish this release.' }, { status: response.status })
    return NextResponse.json({ ok: true, title: result.release?.title || title })
  } catch {
    return NextResponse.json({ error: 'Cloudflare media service is unavailable.' }, { status: 503 })
  }
}
