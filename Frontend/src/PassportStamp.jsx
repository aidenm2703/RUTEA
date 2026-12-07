import { resolveStampImage } from './data/sellosManifest'

export default function PassportStamp({
  imageSrc = '',
  stampId = '',
  category = '',
  title = 'SELLO RUTEA',
  actionText = 'Sello de Costa Rica',
  earned = true,
  tilt = 0,
}) {
  const src = resolveStampImage({ imageSrc, stampId, category, title, actionText })

  return (
    <img
      src={src}
      alt={`Sello ${title}: ${actionText}`}
      loading="lazy"
      decoding="async"
      className={`rutea-stamp-img ${earned ? 'is-earned' : 'is-locked'}`}
      style={{ '--stamp-tilt': `${tilt}deg` }}
    />
  )
}
