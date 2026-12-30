'use client'

import { useEffect, useState } from 'react'
import styles from './BoomGangPoster.module.css'

type PosterImages = { first: string; second: string }

export default function BoomGangPoster() {
  const [images, setImages] = useState<PosterImages | null>(null)

  useEffect(() => {
    let active = true
    fetch('/api/boomgang/poster-assets', { cache: 'no-store' })
      .then(response => response.ok ? response.json() as Promise<PosterImages> : null)
      .then(data => {
        if (active && data?.first && data?.second) setImages(data)
      })
      .catch(() => {})
    return () => { active = false }
  }, [])

  return (
    <div className={styles.poster} role="img" aria-label="Alternating BoomGang Crew release artwork">
      {images ? (
        <>
          <img src={images.first} alt="" aria-hidden="true" fetchPriority="high" decoding="async" className={`${styles.image} ${styles.first}`} />
          <img src={images.second} alt="" aria-hidden="true" decoding="async" className={`${styles.image} ${styles.second}`} />
        </>
      ) : (
        <div className={styles.fallback}>
          <span>BOOMGANG</span>
          <span>CREW.</span>
        </div>
      )}
      <span className={styles.pulse} aria-hidden="true" />
    </div>
  )
}
