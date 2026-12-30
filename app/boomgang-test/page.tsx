import { BoomGangTestPortal } from '@/components/boomgang-test-portal'
import { hasBoomGangSession } from '@/lib/boomgang-auth'

export const dynamic = 'force-dynamic'
export const metadata = {
  title: 'RIENG Music Upload Test',
  robots: { index: false, follow: false, noarchive: true },
}

export default async function BoomGangTestPage() {
  return <BoomGangTestPortal authenticated={await hasBoomGangSession()} />
}
