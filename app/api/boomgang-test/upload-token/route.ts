import { NextResponse } from 'next/server'
import { createUploadToken, hasBoomGangSession } from '@/lib/boomgang-auth'

export const runtime = 'nodejs'

export async function POST() {
  if (!await hasBoomGangSession()) {
    return NextResponse.json({ error: 'Sign in to the private BoomGang test page.' }, { status: 401 })
  }
  try {
    return NextResponse.json(
      { token: createUploadToken('test-audio') },
      { headers: { 'Cache-Control': 'no-store, private' } },
    )
  } catch {
    return NextResponse.json({ error: 'Test upload service is not configured.' }, { status: 503 })
  }
}
