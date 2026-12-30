import { NextResponse } from 'next/server'
import { hasBoomGangSession } from '@/lib/boomgang-auth'
import { radioBackendFetch } from '@/lib/radio-backend'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function GET() {
  if (!await hasBoomGangSession()) {
    return NextResponse.json({ error: 'Sign in to the private BoomGang test page.' }, { status: 401 })
  }
  try {
    const response = await radioBackendFetch('/boomgang/test/status')
    const data = await response.json().catch(() => ({ error: 'Could not read test status.' }))
    return NextResponse.json(data, {
      status: response.status,
      headers: { 'Cache-Control': 'no-store, private' },
    })
  } catch {
    return NextResponse.json({ error: 'Cloudflare test service is unavailable.' }, { status: 503 })
  }
}
