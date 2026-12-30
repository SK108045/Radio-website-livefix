import { createHash } from 'node:crypto'
import { NextRequest, NextResponse } from 'next/server'
import { adminDb } from '@/lib/supabase-admin'
import { digest } from '@/lib/sales-security'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const TOKEN = /^[A-Za-z0-9_-]{43}$/
const BUCKET = 'rieng-contracts'

function unavailable() {
  return NextResponse.json(
    { error: 'The signed agreement is not available from this link.' },
    {
      status: 404,
      headers: {
        'Cache-Control': 'private, no-store, max-age=0',
        'Referrer-Policy': 'no-referrer',
      },
    },
  )
}

export async function GET(request: NextRequest) {
  const token = request.nextUrl.searchParams.get('token') || ''
  if (!TOKEN.test(token)) return unavailable()

  const db = adminDb()
  const { data: invitation, error } = await db
    .from('rieng_contract_invitations')
    .select('signed_pdf_path,signed_pdf_sha256,status')
    .eq('token_hash', digest(token))
    .eq('status', 'signed')
    .maybeSingle()

  if (error || !invitation?.signed_pdf_path || !invitation.signed_pdf_sha256) {
    return unavailable()
  }

  // Only paths created by the signing service may be downloaded.
  if (!/^signed\/[0-9a-f-]{36}\/[0-9a-f-]{36}\.pdf$/i.test(invitation.signed_pdf_path)) {
    return unavailable()
  }

  const { data: file, error: downloadError } = await db.storage
    .from(BUCKET)
    .download(invitation.signed_pdf_path)

  if (downloadError || !file) {
    return NextResponse.json(
      { error: 'The signed PDF could not be retrieved. Contact RiengRadio.' },
      { status: 503, headers: { 'Cache-Control': 'private, no-store' } },
    )
  }

  const pdf = Buffer.from(await file.arrayBuffer())
  const sha256 = createHash('sha256').update(pdf).digest('hex')
  if (sha256 !== invitation.signed_pdf_sha256) {
    return NextResponse.json(
      { error: 'The stored agreement failed its integrity check. Contact RiengRadio.' },
      { status: 500, headers: { 'Cache-Control': 'private, no-store' } },
    )
  }

  return new NextResponse(pdf, {
    status: 200,
    headers: {
      'Content-Type': 'application/pdf',
      'Content-Length': String(pdf.byteLength),
      'Content-Disposition': 'attachment; filename="RIENGRADIO-BoomGang-Agreement-Signed.pdf"',
      'Cache-Control': 'private, no-store, max-age=0',
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'no-referrer',
      'X-Contract-SHA256': sha256,
    },
  })
}
