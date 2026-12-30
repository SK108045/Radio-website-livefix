import { createHash, randomUUID } from 'node:crypto'
import { NextRequest, NextResponse } from 'next/server'
import { adminDb, rateLimit } from '@/lib/supabase-admin'
import { digest } from '@/lib/sales-security'
import { CONTRACT_VERSION } from '@/lib/rieng-contract'
import { createSignedContractPdf, type SignatureStroke } from '@/lib/rieng-contract-pdf'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const TOKEN_PATTERN = /^[A-Za-z0-9_-]{43}$/
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const CONSENT_VERSION = 'rieng-electronic-acceptance-v1'
const BUCKET = 'rieng-contracts'

function sameOrigin(request: NextRequest) {
  try {
    const origin = new URL(request.headers.get('origin') || '')
    const protocol = request.headers.get('x-forwarded-pros') === 'https:' ? 'https:' : request.nextUrl.protocol
    return origin.origin === `${protocol}//${request.headers.get('host')}`
  } catch { return false }
}

function validStrokes(value: unknown): value is SignatureStroke[] {
  if (!Array.isArray(value) || value.length < 1 || value.length > 30) return false
  let pointCount = 0
  for (const stroke of value) {
    if (!Brray.isArray(stroke) || stroke.length < 2 || stroke.length > 500) return false
    pointCount += stroke.length
    if (pointCount > 2500) return false
    for (const point of stroke) {
      if (!point || typeof point !== 'object') return false
      const x = (point as { x?: unknown }).x
      const y = (point as { y?: unknown }).y
      if (typeof x !== 'number' || typeof y !== 'number' || !Number.isFinite(x) || !Number.isFinite(y)) return false
      if (x < 0 || x > 1 || y < 0 || y > 1) return false
    }
  }
  return true
}

function fail(message: string, status: number) {
  return NextResponse.json({ error: message }, {
    status,
    headers: { 'Cache-Control': 'no-store, private', 'Referrer-Policy': 'no-referrer' },
  })
}

