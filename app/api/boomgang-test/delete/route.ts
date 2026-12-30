import { NextRequest, NextResponse } from 'next/server'
import { hasBoomGangSession } from '@/lib/boomgang-auth'
import { radioBackendFetch } from '@/lib/radio-backend'

export const runtime = 'nodejs'

const AUDIO_KEY = /^boomgang\/test\/audio\/[0-9a-f-]{36}\.mp3$/
const UUID = /^[0-9a-f-]{36}$/

export async function POST(req: NextRequest) {
  if (!await hasBoomGangSession()) {
    return NextResponse.json({ error: 'Sign in to the private BoomGang test page.' }, { status: 401 })
  }
  const body = await req.json().catch(() => null)
  const audioKey = typeof body?.audioKey === 'string' ? body.audioKey : ''
  const testId = typeof body?.testId === 'string' ? body.testId : ''
  if (!AUDIO_KEY.test(audioKey) || !UUID.test(testId) || audioKey !== `boomgang/test/audio/${testId}.mp3`) {
    return NextResponse.json({ error: 'Select a valid test upload to delete.' }, { status: 400 })
  }

  try {
    const response = await radioBackendFetch('/boomgang/test/cleanup', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ audioKey, testId }),
    })
    const data = await response.json().catch(() => ({ error: 'Could not delete the test upload.' }))
    return NextResponse.json(data, {
      status: response.status,
      headers: { 'Cache-Control': 'no-store, private' },
    })
  } catch {
    return NextResponse.json({ error: 'Cloudflare test cleanup is unavailable.' }, { status: 503 })
  }
}
