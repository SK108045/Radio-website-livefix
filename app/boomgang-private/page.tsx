import { BoomGangUploadPortal } from '@/components/boomgang-upload-portal'
import { hasBoomGangSession } from '@/lib/boomgang-auth'

export const dynamic = 'force-dynamic'
export default async function BoomGangPrivatePage() {
  return <BoomGangUploadPortal authenticated={await hasBoomGangSession()} />
}
