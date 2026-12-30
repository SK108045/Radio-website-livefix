import { NextRequest, NextResponse } from 'next/server'
import { hasBoomGangSession } from '@/lib/boomgang-auth'
import { radioBackendFetch } from '@/lib/radio-backend'

export const runtime = 'nodejs'

const AUDIO_KEY = /^boomgang\/test\/audio\/([0-9a-f-]{36})\.mp3$/
const UUID = /^[0-9a-f-]{36}$/

export async function POST(req: NextRequest) {
  if (!await hasBoomGangSession()) {
    return NextResponse.json({ error: 'Sign in to the private BoomGang test page.' }, { status: 401 })
  }
  const body = await req.json().catch(() => null)
  const title = typeof body?.title === 'string' ? body.title.trim() : ''
  const audioKey = typeof body?.audioKey === 'string' ? body.audioKey : ''
  const testId = typeof body?.testId === 'string' ? body.testId : ''
  const match = AUDIO_KEY.exec(audioKey)

  if (!title || title.length > 120 || !match || !UUID.test(testId) || match[1] !== testId) {
    return NextResponse.json({ error: 'Enter a song title and upload a valid test MP3.' }, { status: 400 })
  }

  try {
    const response = await radioBackendFetch('/boomgang/test/publish', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ title, audioKey, testId }),
    })
    const data = await response.json().catch(() => ({ error: 'Could not publish the test release.' }))
    return NextResponse.json(data, {
      status: response.status,
      headers: { 'Cache-Control': 'no-store, private' },
    })
  } catch {
    return NextResponse.json({ error: 'Cloudflare test publishing is unavailable.' }, { status: 503 })
  }
}
