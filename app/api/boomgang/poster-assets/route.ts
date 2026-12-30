import { NextResponse } from 'next/server'
import { adminDb } from '@/lib/supabase-admin'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function GET() {
  try {
    const storage = adminDb().storage.from('Mp3')
    const [first, second] = await Promise.all([
      storage.createSignedUrl('BG1.jpg', 60 * 60 * 24 * 7),
      storage.createSignedUrl('BG2.jpg', 60 * 60 * 24 * 7),
    ])
    if (first.error || second.error || !first.data?.signedUrl || !second.data?.signedUrl) {
      throw new Error('The BoomGang poster images could not be signed.')
    }
    return NextResponse.json(
      { first: first.data.signedUrl, second: second.data.signedUrl },
      { headers: { 'Cache-Control': 'private, no-store, max-age=0' } },
    )
  } catch {
    return NextResponse.json({ error: 'Poster images are temporarily unavailable.' }, { status: 503, headers: { 'Cache-Control': 'no-store' } })
  }
}
