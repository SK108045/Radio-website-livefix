import { NextRequest, NextResponse } from 'next/server'
import { createUploadToken, hasBoomGangSession } from '@/lib/boomgang-auth'

export const runtime = 'nodejs'
export async function POST(req: NextRequest) {
  if (!await hasBoomGangSession()) return NextResponse.json({ error: 'Sign in to the private upload page.' }, { status: 401 })
  const body = await req.json().catch(() => null)
  const kind = body?.kind
  if (!['cover', 'audio'].includes(kind)) return NextResponse.json({ error: 'Invalid upload type.' }, { status: 400 })
  try { return NextResponse.json({ token: createUploadToken(kind) }) }
  catch { return NextResponse.json({ error: 'Upload service is not configured.' }, { status: 503 }) }
}
