'use client'

import { useEffect, useState } from 'react'
import { Disc3, Sparkles, Ticket } from 'lucide-react'
import BoomGangPurchaseDialog from './BoomGangPurchaseDialog'
import BoomGangPoster from './BoomGangPoster'
import styles from './BoBReleaseSpotlight.module.css'

type Release = { published?: boolean; title?: string; crew?: string; testMode?: boolean }

export default function BoBReleaseSpotlight() {
  const [purchaseOpen, setPurchaseOpen] = useState(false)
  const [release, setRelease] = useState<Release | null>(null)

  useEffect(() => {
    let active = true
    fetch('https://rieng-event-tickets.johnwakaba146.workers.dev/boomgang/current', { cache: 'no-store' })
      .then(r => r.ok ? r.json() as Promise<Release> : null)
      .then(data => { if (active && data?.published) setRelease(data) })
      .catch(() => {})
    return () => { active = false }
  }, [])

  const available = Boolean(release?.published && release.title && !release.testMode)

  return (
    <section id="upcoming-release" aria-labelledby="boomgang-release-heading" className={styles.section}>
      <div className={styles.inner}>
        <div className={styles.topline}>
          <span className={styles.toplineLabel}><span className={styles.liveDot} aria-hidden="true" /> The next RIENG drop</span>
          <span className={styles.issue}>01 / New music alert</span>
        </div>

        <div className={styles.grid}>
          <div className={styles.copy}>
            <p className={styles.eyebrow}><Sparkles size={15} aria-hidden="true" /> Exclusive first look</p>
            <h2 id="boomgang-release-heading" className={styles.heading}>
              SOMETHING<br />
              <span>LOUD</span> IS<br />
              COMING.
            </h2>

            <div className={styles.trackBlock}>
              <span className={styles.smallLabel}>{release?.testMode ? 'TEST UPLOAD · NOT FOR SALE' : 'Upcoming release'}</span>
              <p className={styles.trackName}>{release?.title || 'Song title coming soon'}<span className={styles.trackPeriod}>.</span></p>
              <p className={styles.artists}>BoomGang Crew</p>
            </div>

            <p className={styles.description}>
              {release?.testMode
                ? 'This is a temporary RIENG upload test. The song title is being checked on the public frontend; purchases are disabled until the official release is published.'
                : 'Get the official BoomGang Crew MP3 for KSh 150. Pay with M-Pesa and unlock 24-hour listening access once Paystack confirms your payment.'}
            </p>

            <div className={styles.actions}>
              <button type="button" onClick={() => setPurchaseOpen(true)} disabled={!available} className={styles.button}>
                <Ticket size={19} aria-hidden="true" /> {release?.testMode ? 'Test upload · Not for sale' : available ? 'Buy MP3 · KSh 150' : 'Song coming soon'}
              </button>
              <span className={styles.preorderPrice}>24-hour access · M-Pesa</span>
            </div>

            <p className={styles.broughtToYou}><Disc3 size={15} aria-hidden="true" /> Music. Culture. Kenya.</p>
          </div>

          <div className={styles.visual}>
            <div className={styles.orangeGlow} aria-hidden="true" />
            <div className={styles.frame}>
              <BoomGangPoster />
            </div>
            <div className={styles.cornerTag}>COMING SOON <span>↗</span></div>
          </div>
        </div>

        <div className={styles.bottomline}>
          <span>RIENG254.COM PRESENTS</span>
          <span className={styles.bottomDot} aria-hidden="true">✳</span>
          <span>BOOMGANG CREW</span>
          <span className={styles.bottomDot} aria-hidden="true">✳</span>
          <span>{release?.title ? `${release.title} — KSH 150` : 'SONG TITLE TO BE ANNOUNCED'}</span>
        </div>
      </div>
      <BoomGangPurchaseDialog open={purchaseOpen} onOpenChange={setPurchaseOpen} />
    </section>
  )
}
