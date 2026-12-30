import { NextRequest, NextResponse } from 'next/server'
import { createUploadToken, hasBoomGangSession } from '@/lib/boomgang-auth'

export const runtime = 'nodejs'

export async function POST(req: NextRequest) {
  if (!await hasBoomGangSession()) return NextResponse.json({ error: 'Sign in to the private upload page.' }, { status: 401 })
  const body = await req.json().catch(() => null)
  if (body?.kind !== 'audio') return NextResponse.json({ error: 'Only MP3 uploads are accepted here.' }, { status: 400 })
  try {
    return NextResponse.json({ token: createUploadToken('audio') }, { headers: { 'Cache-Control': 'no-store' } })
  } catch {
    return NextResponse.json({ error: 'Upload service is not configured.' }, { status: 503 })
  }
}
