import ContractSigningForm from '@/components/contract-signing-form'
import { adminDb } from '@/lib/supabase-admin'
import { CONTRACT_VERSION } from '@/lib/rieng-contract'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'
export const metadata = {
  title: 'RiengRadio & BoomGang Agreement | Private Signing',
  robots: { index: false, follow: false, noarchive: true },
}

type PageProps = {
  searchParams: Promise<{ token?: string }>
}

const TOKEN_PATTERN = /^[A-Za-z0-9_-]{43}$/

export default async function ContractPage({ searchParams }: PageProps) {
  const { token = '' } = await searchParams
  if (!TOKEN_PATTERN.test(token)) {
    return <ContractSigningForm token="" status="invalid" />
  }

  const { createHash } = await import('node:crypto')
  const tokenHash = createHash('sha256').update(token, 'utf8').digest('hex')
  const { data: invite, error } = await adminDb()
    .from('rieng_contract_invitations')
    .select('status,expires_at,agreement_version')
    .eq('token_hash', tokenHash)
    .maybeSingle()

  if (error || !invite || invite.agreement_version !== CONTRACT_VERSION || invite.status === 'revoked') {
    return <ContractSigningForm token={token} status="invalid" />
  }

  if (invite.status === 'signed') {
    return <ContractSigningForm token={token} status="signed" expiresAt={invite.expires_at} />
  }

  const expired = new Date(invite.expires_at).getTime() <= Date.now()
  return <>
    <meta name="referrer" content="no-referrer" />
    <ContractSigningForm token={token} status={expired ? 'expired' : 'issued'} expiresAt={invite.expires_at} />
  </>
}
