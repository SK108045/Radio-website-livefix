'use client'

import { useEffect, useState } from 'react'
import { Disc3, Sparkles, Ticket } from 'lucide-react'
import BoBPreorderDialog from './BoBPreorderDialog'
import styles from './BoBReleaseSpotlight.module.css'

type Release = { published?: boolean; title?: string; crew?: string; coverUrl?: string; audioUrl?: string }

export default function BoBReleaseSpotlight() {
  const [preorderOpen, setPreorderOpen] = useState(false)
  const [release, setRelease] = useState<Release | null>(null)

  useEffect(() => {
    let active = true
    fetch('https://rieng-event-tickets.johnwakaba146.workers.dev/boomgang/current', { cache: 'no-store' })
      .then(r => r.ok ? r.json() : null)
      .then(data => { if (active && data?.published) setRelease(data) })
      .catch(() => {})
    return () => { active = false }
  }, [])

  return (
    <section id="upcoming-release" aria-labelledby="bob-release-title" className={styles.section}>
      <div className={styles.inner}>
        <div className={styles.topline}>
          <span className={styles.toplineLabel}><span className={styles.liveDot} aria-hidden="true" /> The next RIENG drop</span>
          <span className={styles.issue}>01 / New music alert</span>
        </div>

        <div className={styles.grid}>
          <div className={styles.copy}>
            <p className={styles.eyebrow}><Sparkles size={15} aria-hidden="true" /> Exclusive first look</p>
            <h2 id="bob-release-title" className={styles.heading}>
              SOMETHING<br />
              <span>LOUD</span> IS<br />
              COMING.
            </h2>

            <div className={styles.trackBlock}>
              <span className={styles.smallLabel}>Upcoming release</span>
              <p className={styles.trackName}>{release?.title || 'BoB'}<span className={styles.trackPeriod}>.</span></p>
              <p className={styles.artists}>BOOMGANG <span>×</span> CREW</p>
            </div>

            <p className={styles.description}>
              BoomGang Crew is bringing the next RIENG drop. Pre-order now for KSh 150 and receive your unique confirmation code by SMS after payment.
            </p>

            <div className={styles.actions}>
              <button type="button" onClick={() => setPreorderOpen(true)} className={styles.button}>
                <Ticket size={19} aria-hidden="true" /> Pre-Order Now
              </button>
              <span className={styles.preorderPrice}>KSh 150 · M-Pesa</span>
            </div>

            {release?.audioUrl && <div className="mt-6 max-w-xl"><p className="mb-2 text-xs font-bold uppercase tracking-[.16em] text-orange-300">Listen to the track</p><audio controls preload="metadata" src={release.audioUrl} className="w-full" aria-label={release.title ? `Listen to ${release.title}` : 'Listen to BoomGang Crew release'} /></div>}
            <p className={styles.broughtToYou}><Disc3 size={15} aria-hidden="true" /> Music. Culture. Kenya.</p>
          </div>

          <div className={styles.visual}>
            <div className={styles.orangeGlow} aria-hidden="true" />
            <div className={styles.frame}>
              {release?.coverUrl
                ? <img src={release.coverUrl} alt={release.title ? `${release.title} cover art by BoomGang Crew` : 'BoomGang Crew release cover art'} className={styles.poster} />
                : <div className={styles.poster} role="img" aria-label="BoomGang Crew release artwork is coming soon"><span className="flex h-full min-h-72 items-center justify-center text-center text-5xl font-black uppercase tracking-tight text-orange-500">BoomGang<br/>Crew.</span></div>}
            </div>
            <div className={styles.cornerTag}>COMING SOON <span>↗</span></div>
          </div>
        </div>

        <div className={styles.bottomline}>
          <span>RIENG254.COM PRESENTS</span>
          <span className={styles.bottomDot} aria-hidden="true">✳</span>
          <span>BOOMGANG CREW</span>
          <span className={styles.bottomDot} aria-hidden="true">✳</span>
          <span>{release?.title || 'BoB'} — COMING SOON</span>
        </div>
      </div>
      <BoBPreorderDialog open={preorderOpen} onOpenChange={setPreorderOpen} />
    </section>
  )
}
