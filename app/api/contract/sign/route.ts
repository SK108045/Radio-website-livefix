import { createHash, randomUUID } from 'node:crypto'
import { NextRequest, NextResponse } from 'next/server'
import { adminDb, rateLimit } from '@/lib/supabase-admin'
import { digest } from '@/lib/sales-security'
import { CONTRACT_VERSION } from '@/lib/rieng-contract'
import { createSignedContractPdf, type SignatureStroke } from '@/lib/rieng-contract-pdf'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'
const TOKEN = /^[A-Za-z0-9_-]{43}$/
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const BUCKET = 'rieng-contracts'

function fail(error: string, status: number) {
  return NextResponse.json({ error }, { status, headers: { 'Cache-Control': 'no-store, private', 'Referrer-Policy': 'no-referrer' } })
}

function validStrokes(value: unknown): value is SignatureStroke[] {
  if (!Array.isArray(value) || value.length < 1 || value.length > 30) return false
  let total = 0
  for (const stroke of value) {
    if (!Array.isArray(stroke) || stroke.length < 2 || stroke.length > 500) return false
    total += stroke.length
    if (total > 2500) return false
    for (const p of stroke) if (!p || typeof p.x !== 'number' || typeof p.y !== 'number' || !Number.isFinite(p.x) || !Number.isFinite(p.y) || p.x < 0 || p.x > 1 || p.y < 0 || p.y > 1) return false
  }
  return true
}

export async function POST(request: NextRequest) {
  if ((request.headers.get('origin') || '') !== request.nextUrl.origin) return fail('Open the signing link from the RIENGRADIO website.', 403)
  if (!request.headers.get('content-type')?.startsWith('application/json')) return fail('Invalid signing request.', 415)
  if (Number(request.headers.get('content-length') || 0) > 512_000) return fail('Signing submission is too large.', 413)

  const ip = (request.headers.get('x-forwarded-for') || 'unknown').split(',')[0].trim() || 'unknown'
  try { await rateLimit(`rieng-contract-sign:${digest(ip)}`, 5, 900) } catch { return fail('Too many signing attempts. Try again later.', 429) }

  let body: Record<string, unknown>
  try { body = await request.json() as Record<string, unknown> } catch { return fail('Signing details could not be read.', 400) }
  const token = typeof body.token === 'string' ? body.token : ''
  const fullName = typeof body.signerFullName === 'string' ? body.signerFullName.trim().replace(/\s+/g, ' ') : ''
  const capacity = typeof body.signerCapacity === 'string' ? body.signerCapacity.trim().replace(/\s+/g, ' ') : ''
  const entity = typeof body.signerEntity === 'string' ? body.signerEntity.trim().replace(/\s+/g, ' ') : 'BoomGang'
  const email = typeof body.signerEmail === 'string' ? body.signerEmail.trim().toLowerCase() : ''
  const strokes = body.signatureStrokes
  if (!TOKEN.test(token)) return fail('This signing link is invalid.', 403)
  if (fullName.length < 2 || fullName.length > 120) return fail('Enter your full legal name.', 400)
  if (capacity.length < 2 || capacity.length > 120) return fail('Enter your role or authority at BoomGang.', 400)
  if (entity.length < 2 || entity.length > 160) return fail('Enter the entity or act you represent.', 400)
  if (!EMAIL.test(email) || email.length > 254) return fail('Enter a valid email address.', 400)
  if (body.accepted !== true || !validStrokes(strokes)) return fail('Accept the terms and draw your signature before submitting.', 400)

  const db = adminDb()
  const { data: invite, error } = await db.from('rieng_contract_invitations').select('id,status,created_at,expires_at,agreement_version').eq('token_hash', digest(token)).maybeSingle()
  if (error) return fail('The signing invitation could not be checked.', 503)
  if (!invite || invite.status !== 'issued' || invite.agreement_version !== CONTRACT_VERSION) return fail('This signing invitation is no longer valid.', 409)
  const signedAtDate = new Date()
  if (new Date(invite.expires_at).getTime() <= signedAtDate.getTime()) return fail('This signing invitation has expired.', 410)

  const signedAt = signedAtDate.toLocaleString('en-KE', { timeZone: 'Africa/Nairobi', dateStyle: 'long', timeStyle: 'medium' }) + ' EAT'
  const { pdf, sha256 } = createSignedContractPdf({
    invitationId: invite.id, signerFullName: fullName, signerCapacity: capacity, signerEntity: entity,
    signerEmail: email, signatureStrokes: strokes, signedAt,
    hostIssuedAt: new Date(invite.created_at).toLocaleDateString('en-KE', { timeZone: 'Africa/Nairobi', dateStyle: 'long' }) + ' EAT',
  })
  const path = `signed/${invite.id}/${randomUUID()}.pdf`
  const { error: uploadError } = await db.storage.from(BUCKET).upload(path, Buffer.from(pdf), { contentType: 'application/pdf', cacheControl: '0', upsert: false })
  if (uploadError) return fail('The signed PDF could not be securely stored. Please retry.', 503)

  const secret = process.env.RADIO_BACKEND_TOKEN || process.env.SUPABASE_SERVICE_ROLE_KEY || ''
  const ipHash = secret && ip !== 'unknown' ? createHash('sha256').update(`${secret}:${ip}`).digest('hex') : null
  const { data: updated, error: updateError } = await db.from('rieng_contract_invitations').update({
    status: 'signed', signed_at: signedAtDate.toISOString(), signer_full_name: fullName, signer_capacity: capacity,
    signer_entity: entity, signer_email: email, signature_strokes: strokes,
    consent_text_version: 'rieng-electronic-acceptance-v1', signing_ip_hash: ipHash,
    signing_user_agent: (request.headers.get('user-agent') || '').slice(0, 500),
    signed_pdf_path: path, signed_pdf_sha256: sha256,
  }).eq('id', invite.id).eq('status', 'issued').gt('expires_at', signedAtDate.toISOString()).select('id').maybeSingle()

  if (updateError || !updated) {
    await db.storage.from(BUCKET).remove([path])
    return fail('This invitation was signed in another request or has expired. Reload to check its status.', 409)
  }

  return new NextResponse(Buffer.from(pdf), { status: 200, headers: {
    'Content-Type': 'application/pdf', 'Content-Length': String(pdf.byteLength),
    'Content-Disposition': 'attachment; filename="RIENGRADIO-BoomGang-Agreement-Signed.pdf"',
    'Cache-Control': 'private, no-store, max-age=0', 'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'no-referrer', 'X-Contract-SHA256': sha256,
  } })
}
