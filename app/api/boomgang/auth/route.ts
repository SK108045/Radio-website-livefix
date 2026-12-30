import { NextRequest, NextResponse } from 'next/server'
import { startBoomGangSession, endBoomGangSession } from '@/lib/boomgang-auth'

export const runtime = 'nodejs'
export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => null)
  if (typeof body?.password !== 'string' || body.password.length > 256) return NextResponse.json({ error: 'Enter the upload password.' }, { status: 400 })
  if (!await startBoomGangSession(body.password)) return NextResponse.json({ error: 'Incorrect password.' }, { status: 401 })
  return NextResponse.json({ ok: true })
}
export async function DELETE() {
  await endBoomGangSession()
  return NextResponse.json({ ok: true })
}
