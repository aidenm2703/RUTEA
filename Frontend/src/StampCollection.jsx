import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Award, Calendar, CheckCircle2, Compass, Download, Info, Lock, MapPin, Stamp, X } from 'lucide-react'
import { api } from './services/api'
import { photos } from './media'
import PassportStamp from './PassportStamp'
import RuteaLoader from './RuteaLoader'
import Pagination from './Pagination'
import { useGridPageSize } from './utils/useGridPageSize'
import { CUSTOM_STAMPS, STAMP_COLLECTIONS, resolveStampImage } from './data/sellosManifest'
import ProactiveNudge from './ProactiveNudge'
import AgentCard from './AgentCard'
import { triggerDropletBurst } from './utils/burst'

const MAX_STAMPS_PER_PAGE = 10

const STATUS_TABS = [
  { id: 'todos', label: 'Todos' },
  { id: 'conseguidos', label: 'Conseguidos' },
  { id: 'por-lograr', label: 'Por lograr' },
]

const TILTS = [-2.6, 2.1, -1.6, 2.5, -2.1, 1.8]

const COLLECTION_STORIES = {
  'destinos-territorio': 'Este sello conmemora un ícono geográfico o patrimonial de Costa Rica dentro de tu pasaporte oficial de expedición.',
  'territorio-viaje': 'Reconoce tu recorrido a lo largo de las provincias, cantones y rutas clave del país en tu bitácora viajera.',
  filatelicos: 'Edición filatélica especial inspirada en las estampillas clásicas de viaje y distintas formas de recorrer Costa Rica.',
  'exploracion-fauna': 'Celebra tu espíritu explorador, tus caminatas y tu respeto por la biodiversidad y los centros de conservación ticos.',
  'gastronomia-cultura': 'Homenajea la identidad costarricense a través de su cocina tradicional, mercados, museos, arte y expresiones culturales.',
  'retos-secretos': 'Premia experiencias memorables, viajes en compañía y retos especiales que enriquecen tu historia en ruta.',
  'clima-transporte': 'Destaca tus travesías bajo distintos microclimas de Costa Rica y el uso consciente de medios de transporte.',
  'exploracion-ecosistemas': 'Documenta tus visitas a distintos ecosistemas, miradores y horarios mágicos desde el amanecer hasta el anochecer.',
  'clima-movimiento': 'Registra tu constancia en movimiento, explorando paisajes entre sol, bruma de montaña y aguaceros tropicales.',
  'fauna-gastronomia': 'Une el avistamiento responsable de fauna local con los sabores auténticos de cada región visitada.',
  'cultura-sostenibilidad': 'Reconoce prácticas de turismo sostenible, apoyo a comunidades locales y preservación cultural en Costa Rica.',
}

const CATEGORY_LABELS = {
  lugar: 'Destino emblemático',
  territorio: 'Territorio nacional',
  actividad: 'Exploración y naturaleza',
  gastronomia: 'Gastronomía y cultura',
  viaje: 'Bitácora de viaje',
  comunidad: 'Comunidad y retos',
}

function formatStampDate(rawDate) {
  if (!rawDate) return ''
  const parsed = new Date(rawDate.length <= 10 ? `${rawDate}T12:00:00` : rawDate)
  if (Number.isNaN(parsed.getTime())) return String(rawDate)
  return new Intl.DateTimeFormat('es-CR', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(parsed)
}

function buildStampAbout(stamp) {
  const baseStory = COLLECTION_STORIES[stamp.collection]
    || 'Sello oficial coleccionable de tu Pasaporte Digital RUTEA en Costa Rica.'
  return `${stamp.title} (${stamp.subtitle}). ${baseStory}`
}

function buildStampTip(stamp) {
  if (stamp.category === 'viaje') {
    return 'Tip: registrá tus días y rutas en «Mis viajes» para que el pasaporte sume tu avance automáticamente.'
  }
  if (stamp.category === 'gastronomia') {
    return 'Tip: explorá sodas, mercados y restaurantes locales en «Explorar» y registrá tu visita en Mi pasaporte.'
  }
  if (stamp.category === 'comunidad') {
    return 'Tip: compartí fotos o reseñas reales de tus visitas para acreditar este logro comunitario.'
  }
  return 'Tip: cuando visités el destino o completés la actividad, registrala en «Registrar visita» dentro de Mi pasaporte para sellarlo a color.'
}

function downloadImageFile(src, filename) {
  const link = document.createElement('a')
  link.href = src
  link.download = `${filename}.png`
  document.body.appendChild(link)
  link.click()
  link.remove()
}

function normalizeText(value) {
  return String(value || '')
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

const STAMP_LANDMARK_KEYWORDS = [
  ['fortin', ['fortin', 'heredia']],
  ['manuel antonio', ['manuel-antonio', 'manuel antonio']],
  ['teatro nacional', ['teatro-nacional', 'teatro nacional']],
  ['poas', ['volcan-poas', 'poas']],
  ['guayabo', ['guayabo']],
  ['tortuguero', ['tortuguero']],
  ['rincon de la vieja', ['rincon-de-la-vieja', 'rincon de la vieja']],
  ['lankester', ['lankester']],
  ['arenal', ['volcan-arenal', 'arenal']],
  ['irazu', ['volcan-irazu', 'irazu']],
  ['monteverde', ['monteverde']],
  ['corcovado', ['corcovado']],
  ['chirripo', ['chirripo']],
  ['cahuita', ['cahuita']],
  ['museo del jade', ['museo-del-jade', 'jade']],
  ['museo nacional', ['museo-nacional', 'museo nacional']],
]

const PROVINCE_SLUGS = [
  ['alajuela', 'alajuela'],
  ['cartago', 'cartago'],
  ['guanacaste', 'guanacaste'],
  ['heredia', 'heredia'],
  ['limon', 'limon'],
  ['puntarenas', 'puntarenas'],
  ['san jose', 'san-jose'],
]

function findPlaceForStamp(stamp, places) {
  if (!Array.isArray(places) || places.length === 0) return null
  const text = normalizeText(`${stamp.id} ${stamp.title} ${stamp.subtitle} ${stamp.howToEarn}`)

  // 1. Coincidencia directa por nombre o hito emblemático
  const titleNorm = normalizeText(stamp.title).replace(/^p n /, '').trim()
  const exact = places.find((p) => {
    const slug = normalizeText(p.slug)
    const name = normalizeText(p.name)
    return (titleNorm.length >= 4 && (name.includes(titleNorm) || slug.includes(titleNorm)))
  })
  if (exact) return exact

  for (const [needle, targets] of STAMP_LANDMARK_KEYWORDS) {
    if (text.includes(needle)) {
      const match = places.find((p) => {
        const hay = normalizeText(`${p.slug} ${p.name}`)
        return targets.some((t) => hay.includes(normalizeText(t)))
      })
      if (match) return match
    }
  }

  // 2. Coincidencia por accesibilidad Ley 7600
  if (text.includes('7600') || text.includes('accesib')) {
    const accessible = places.find((p) => p.accessibility && Object.values(p.accessibility).includes('yes'))
    if (accessible) return accessible
  }

  // 3. Coincidencia por provincia mencionada en el sello
  for (const [provNeedle, provSlug] of PROVINCE_SLUGS) {
    if (text.includes(provNeedle)) {
      const inProv = places.find((p) => p.province_slug === provSlug && p.editorial)
        || places.find((p) => p.province_slug === provSlug)
      if (inProv) return inProv
    }
  }

  // 4. Coincidencia por categoría temática
  const desiredCategory = (stamp.category === 'gastronomia' || /soda|cafe|restaurante|comida|sabor|feria|mercado|gastronom/.test(text))
    ? 'restaurant'
    : (/museo|teatro|historia|cultura|patrimonio|arte|musica|memoria/.test(text))
      ? 'culture'
      : (/hotel|cabina|hospedaje|alojamiento/.test(text))
        ? 'lodging'
        : 'nature'

  return places.find((p) => p.category === desiredCategory && p.editorial)
    || places.find((p) => p.category === desiredCategory)
    || places.find((p) => p.editorial)
    || places[0]
}

export default function StampCollection({
  token,
  onNavigate,
  places = [],
  onOpenPlace = null,
  embedded = false,
  initialPassport = null,
  onRegisterVisit = null,
}) {
  const [fetchedPassport, setFetchedPassport] = useState(null)
  const [fetching, setFetching] = useState(Boolean(token) && !initialPassport)
  const [statusFilter, setStatusFilter] = useState('todos')
  const [selectedCollection, setSelectedCollection] = useState('todos')
  const [stampPage, setStampPage] = useState(1)
  const [detailStamp, setDetailStamp] = useState(null)
  const [error, setError] = useState('')
  const gridTopRef = useRef(null)
  const stampsGridRef = useRef(null)
  const stampsPageSize = useGridPageSize(stampsGridRef, MAX_STAMPS_PER_PAGE, 8, `${loading}-${statusFilter}-${selectedCollection}`)

  const passport = initialPassport ?? fetchedPassport
  const loading = !initialPassport && fetching

  useEffect(() => {
    if (!token || initialPassport) return
    const controller = new AbortController()
    api('me/passport', { token, signal: controller.signal })
      .then((res) => {
        if (!controller.signal.aborted) {
          setFetchedPassport(res)
          setFetching(false)
        }
      })
      .catch((err) => {
        if (!controller.signal.aborted) {
          setError(err.message)
          setFetching(false)
        }
      })
    return () => controller.abort()
  }, [token, initialPassport])

  useEffect(() => {
    if (!detailStamp) return undefined
    function handleKeyDown(event) {
      if (event.key === 'Escape') setDetailStamp(null)
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [detailStamp])

  // Index passport earnedStamps and badges by resolved PNG src so every catalog stamp knows its real status
  const passportBySrc = new Map()
  for (const s of passport?.earnedStamps ?? []) {
    const src = resolveStampImage({
      stampId: s.id,
      category: s.category,
      title: s.title,
      actionText: s.actionText,
    })
    const prev = passportBySrc.get(src)
    if (!prev || (s.earned && !prev.earned)) {
      passportBySrc.set(src, s)
    }
  }
  for (const b of passport?.badges ?? []) {
    const src = resolveStampImage({
      stampId: b.slug,
      category: 'territorio',
      title: b.name,
      actionText: b.description || '',
    })
    if (!passportBySrc.get(src)?.earned) {
      passportBySrc.set(src, {
        id: b.slug,
        title: b.name,
        actionText: b.description || b.name,
        howToEarn: b.description || `Sello territorial: ${b.name}.`,
        category: 'territorio',
        earned: true,
        current: b.threshold || 1,
        threshold: b.threshold || 1,
      })
    }
  }

  // Deduplicate CUSTOM_STAMPS by src (e.g. avoid showing duplicate "De feria en feria")
  const seenSrc = new Set()
  const unifiedStamps = []
  for (const item of CUSTOM_STAMPS) {
    if (seenSrc.has(item.src)) continue
    seenSrc.add(item.src)
    const match = passportBySrc.get(item.src)
    unifiedStamps.push({
      id: match?.id || item.id,
      catalogNumber: String(unifiedStamps.length + 1).padStart(3, '0'),
      src: item.src,
      collection: item.collection,
      collectionLabel: item.collectionLabel,
      category: match?.category || item.group || 'actividad',
      title: item.title,
      subtitle: item.subtitle,
      howToEarn: match?.howToEarn || `Completa el reto «${item.subtitle}» y registra tu experiencia en Costa Rica para desbloquear este sello en tu pasaporte.`,
      earned: Boolean(match?.earned),
      date: match?.date || match?.awarded_at || match?.created_at || null,
      current: match?.current ?? (match?.earned ? 1 : 0),
      threshold: match?.threshold ?? 1,
    })
  }

  const earnedCount = unifiedStamps.filter((s) => s.earned).length

  const filteredStamps = unifiedStamps.filter((stamp) => {
    if (selectedCollection !== 'todos' && stamp.collection !== selectedCollection) return false
    if (statusFilter === 'conseguidos') return stamp.earned
    if (statusFilter === 'por-lograr') return !stamp.earned
    return true
  })

  const totalStampPages = Math.max(1, Math.ceil(filteredStamps.length / stampsPageSize))
  const safeStampPage = Math.min(stampPage, totalStampPages)
  const visibleStamps = filteredStamps.slice(
    (safeStampPage - 1) * stampsPageSize,
    safeStampPage * stampsPageSize,
  )

  function handleUnlockRoute(stamp) {
    setDetailStamp(null)
    const text = normalizeText(`${stamp.id} ${stamp.title} ${stamp.subtitle}`)
    if (/dias de viaje|dias pura vida/.test(text) && onNavigate) {
      onNavigate('viajes')
      return
    }
    if (onOpenPlace && places.length > 0) {
      const targetPlace = findPlaceForStamp(stamp, places)
      if (targetPlace) {
        onOpenPlace(targetPlace)
        return
      }
    }
    if (onRegisterVisit && !onNavigate) {
      onRegisterVisit(stamp)
      return
    }
    if (!onNavigate) return
    if (stamp.category === 'viaje') onNavigate('viajes')
    else onNavigate('pasaporte')
  }

  return (
    <section
      className={embedded ? 'stamps-embedded-section' : undefined}
      aria-labelledby={embedded ? 'stamps-embedded-title' : 'stamps-page-title'}
    >
      <ProactiveNudge surface="sellos" token={token} />
      <AgentCard agentId="sellos" token={token} compact />
      {embedded ? (
        <div className="sp-section-head">
          <div>
            <span className="sp-eyebrow">Colección oficial · Pasaporte digital</span>
            <h2 id="stamps-embedded-title">Todos tus sellos ({earnedCount} / {unifiedStamps.length})</h2>
          </div>
          <span className="sp-pill-badge">{earnedCount} sellados</span>
        </div>
      ) : (
        <header className="rutea-page-hero rutea-page-hero--stamps">
          <img className="rutea-page-hero-bg" src={photos.beach.src} alt="" aria-hidden="true" />
          <div className="rutea-page-hero-scrim" aria-hidden="true" />
          <div className="rutea-page-hero-inner">
            <div className="rutea-page-hero-top">
              <span className="rutea-page-hero-kicker">
                <Stamp size={13} aria-hidden="true" /> Colección Oficial · Pasaporte Digital
              </span>
              <span className="rutea-page-hero-pill">
                {earnedCount} / {unifiedStamps.length} sellos desbloqueados
              </span>
            </div>

            <div className="rutea-page-hero-grid">
              <div className="rutea-page-hero-copy">
                <p className="rutea-page-hero-script">Cada ruta deja su marca a color</p>
                <h1 id="stamps-page-title">Sellos de tu bitácora</h1>
                <p>
                  Todos los sellos comienzan en gris con candado hasta que completés su misión en Costa Rica. Tocá
                  <strong> «Cómo conseguirlo»</strong> para ver la ficha y el sello a color.
                </p>

                {passport && (
                  <div className="rutea-page-hero-metrics" aria-label="Progreso de sellos">
                    <span className="rutea-hero-chip rutea-hero-chip--gold">
                      <Award size={14} aria-hidden="true" />
                      <strong>{earnedCount} / {unifiedStamps.length}</strong> sellos
                    </span>
                    <span className="rutea-hero-chip rutea-hero-chip--emerald">
                      <MapPin size={14} aria-hidden="true" />
                      <strong>{passport.progress?.provinces ?? 0} / 7</strong> provincias
                    </span>
                    <span className="rutea-hero-chip rutea-hero-chip--sky">
                      <Compass size={14} aria-hidden="true" />
                      <strong>{passport.progress?.cantons ?? 0} / 84</strong> cantones
                    </span>
                    <span className="rutea-hero-chip rutea-hero-chip--coral">
                      <Calendar size={14} aria-hidden="true" />
                      <strong>{passport.travelStats?.tripDays ?? 0}</strong> días de viaje
                    </span>
                  </div>
                )}

                <div className="rutea-page-hero-actions">
                  <button
                    type="button"
                    className="rutea-hero-btn rutea-hero-btn--primary"
                    onClick={() => onNavigate?.('pasaporte')}
                  >
                    <Stamp size={16} aria-hidden="true" /> Registrar nueva visita
                  </button>
                </div>
              </div>

              <div className="rutea-page-hero-polaroids" aria-hidden="true">
                <figure className="rutea-hero-polaroid rutea-hero-polaroid--back">
                  <img src={photos.volcano.src} alt="" loading="lazy" />
                  <figcaption>Volcanes</figcaption>
                </figure>
                <figure className="rutea-hero-polaroid rutea-hero-polaroid--front">
                  <img src={photos.sphere.src} alt="" loading="lazy" />
                  <figcaption>Patrimonio CR</figcaption>
                </figure>
              </div>
            </div>
          </div>
        </header>
      )}

      {error && <p className="panel" role="alert">{error}</p>}
      {loading && (
        <RuteaLoader
          title="Abriendo tu colección de sellos…"
          subtitle="Sincronizando sellos desbloqueados y misiones de Costa Rica"
        />
      )}

      {/* Una única barra limpia: pestañas de estado + pestaña desplegable de categorías */}
      <div className="stamps-unified-toolbar">
        <div className="stamps-filter-bar" role="tablist" aria-label="Filtrar por estado">
          {STATUS_TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={statusFilter === tab.id}
              className={`stamps-filter-pill ${statusFilter === tab.id ? 'is-active' : ''}`}
              onClick={() => {
                setStatusFilter(tab.id)
                setStampPage(1)
              }}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <label className="stamps-collection-select-wrap">
          <span>Categoría:</span>
          <select
            aria-label="Filtrar sellos por categoría"
            value={selectedCollection}
            onChange={(event) => {
              setSelectedCollection(event.target.value)
              setStampPage(1)
            }}
          >
            <option value="todos">Todas las categorías ({unifiedStamps.length})</option>
            {STAMP_COLLECTIONS.map((col) => (
              <option key={col.slug} value={col.slug}>
                {col.label} ({col.count})
              </option>
            ))}
          </select>
        </label>
      </div>

      <div ref={gridTopRef} />

      {filteredStamps.length === 0 ? (
        <div className="panel" style={{ textAlign: 'center', padding: '28px' }}>
          <p style={{ margin: 0 }}>No hay sellos en esta combinación de filtros todavía.</p>
        </div>
      ) : (
        <div ref={stampsGridRef} className="stamps-album-grid">
          {visibleStamps.map((stamp, index) => {
            const pctTarget = Math.max(1, stamp.threshold || 1)
            const pctVal = Math.min(pctTarget, stamp.current || 0)
            return (
              <article key={stamp.id} className={`stamp-card ${stamp.earned ? 'is-earned' : 'is-locked'}`}>
                <span className={`stamp-status-chip ${stamp.earned ? 'stamp-status-chip--earned' : 'stamp-status-chip--locked'}`}>
                  {stamp.earned ? <><CheckCircle2 size={11} /> Sellado</> : <><Lock size={11} /> Por lograr</>}
                </span>

                <button
                  type="button"
                  className="stamp-visual-wrap stamp-visual-btn"
                  onClick={() => setDetailStamp(stamp)}
                  aria-label={`Ver ficha del sello ${stamp.title}`}
                >
                  <PassportStamp
                    imageSrc={stamp.src}
                    stampId={stamp.id}
                    category={stamp.category}
                    title={stamp.title}
                    actionText={stamp.subtitle}
                    earned={stamp.earned}
                    tilt={TILTS[index % TILTS.length]}
                  />
                  {!stamp.earned && (
                    <span className="stamp-lock-overlay" aria-hidden="true">
                      <Lock size={22} />
                    </span>
                  )}
                </button>

                <div className="stamp-card-info">
                  <span className="stamp-card-cat">{stamp.collectionLabel}</span>
                  <h3>{stamp.title}</h3>
                  <p>{stamp.earned ? (stamp.date ? `Conseguido el ${formatStampDate(stamp.date)}` : stamp.subtitle) : stamp.subtitle}</p>

                  {!stamp.earned && pctTarget > 1 && (
                    <div className="stamp-progress-wrap">
                      <progress max={pctTarget} value={pctVal} />
                      <small>{pctVal}/{pctTarget}</small>
                    </div>
                  )}

                  <div className="stamp-card-actions">
                    {stamp.earned ? (
                      <>
                        <button
                          type="button"
                          className="stamp-action-btn"
                          onClick={() => setDetailStamp(stamp)}
                        >
                          <Info size={14} aria-hidden="true" /> Ver ficha
                        </button>
                        <button
                          type="button"
                          className="stamp-action-btn stamp-action-btn--primary"
                          onClick={(event) => {
                            triggerDropletBurst(event, 'stamp', { count: 16, radius: 58 })
                            downloadImageFile(stamp.src, `sello-${stamp.id}`)
                          }}
                        >
                          <Download size={14} aria-hidden="true" /> PNG
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        className="stamp-action-btn stamp-action-btn--primary"
                        onClick={() => setDetailStamp(stamp)}
                      >
                        Cómo conseguirlo
                      </button>
                    )}
                  </div>
                </div>
              </article>
            )
          })}
        </div>
      )}

      <Pagination
        currentPage={safeStampPage}
        totalItems={filteredStamps.length}
        pageSize={stampsPageSize}
        onPageChange={setStampPage}
        itemLabel="sellos"
        ariaLabel="Paginación del catálogo de sellos"
        scrollTargetRef={gridTopRef}
      />

      {/* Ficha oficial del sello (renderizada en document.body vía portal para centrarse siempre sobre toda la pantalla) */}
      {detailStamp && typeof document !== 'undefined' && createPortal(
        <div
          className="stamp-detail-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="stamp-detail-title"
          onClick={() => setDetailStamp(null)}
        >
          <article className="stamp-detail-modal" onClick={(event) => event.stopPropagation()}>
            <button
              type="button"
              className="stamp-detail-close"
              aria-label="Cerrar ficha del sello"
              onClick={() => setDetailStamp(null)}
            >
              <X size={18} />
            </button>

            <div className="stamp-detail-visual">
              <span className="stamp-detail-code">PASAPORTE CR · #{detailStamp.catalogNumber}</span>
              <div className="stamp-detail-art-frame">
                <PassportStamp
                  imageSrc={detailStamp.src}
                  stampId={detailStamp.id}
                  category={detailStamp.category}
                  title={detailStamp.title}
                  actionText={detailStamp.subtitle}
                  earned
                  tilt={-2}
                />
              </div>
              {detailStamp.earned && (
                <span className="stamp-detail-color-tag is-earned">
                  <CheckCircle2 size={13} aria-hidden="true" /> Sello obtenido
                </span>
              )}
              {detailStamp.earned && (
                <p className="stamp-detail-earned-date">
                  <Calendar size={13} aria-hidden="true" />
                  <span>
                    {detailStamp.date
                      ? `Conseguido el ${formatStampDate(detailStamp.date)}`
                      : 'Registrado en tu pasaporte'}
                  </span>
                </p>
              )}
            </div>

            <div className="stamp-detail-body">
              <div className="stamp-detail-eyebrow-row">
                <span className="stamp-card-cat">{detailStamp.collectionLabel}</span>
                <span className={`stamp-detail-pill ${detailStamp.earned ? 'is-earned' : 'is-locked'}`}>
                  {detailStamp.earned ? 'Sellado' : 'Por lograr'}
                </span>
              </div>

              <h2 id="stamp-detail-title">{detailStamp.title}</h2>
              <p className="stamp-detail-sub">{detailStamp.subtitle}</p>

              <div className="stamp-detail-card-block">
                <strong><Info size={14} aria-hidden="true" /> ¿De qué trata este sello?</strong>
                <p>{buildStampAbout(detailStamp)}</p>
              </div>

              <div className="stamp-detail-how">
                <strong><Compass size={14} aria-hidden="true" /> ¿Cómo conseguirlo?</strong>
                <p>{detailStamp.howToEarn}</p>
                <small className="stamp-detail-tip">{buildStampTip(detailStamp)}</small>
              </div>

              <dl className="stamp-detail-meta-grid">
                <div>
                  <dt><Award size={13} aria-hidden="true" /> Categoría</dt>
                  <dd>{CATEGORY_LABELS[detailStamp.category] || 'Colección RUTEA'}</dd>
                </div>
                <div>
                  <dt><Calendar size={13} aria-hidden="true" /> Fecha de logro</dt>
                  <dd>
                    {detailStamp.earned
                      ? (detailStamp.date ? formatStampDate(detailStamp.date) : 'Sellado en tu bitácora')
                      : 'Aún pendiente'}
                  </dd>
                </div>
              </dl>

              {(() => {
                const target = Math.max(1, detailStamp.threshold || 1)
                const current = detailStamp.earned ? target : Math.min(target, detailStamp.current || 0)
                const pct = Math.round((current / target) * 100)
                return (
                  <div className="stamp-detail-progress-box">
                    <div className="stamp-detail-progress-head">
                      <span>Progreso de misión</span>
                      <strong>{current} / {target} ({pct}%)</strong>
                    </div>
                    <progress max={target} value={current} />
                  </div>
                )
              })()}

              <div className="stamp-detail-actions">
                {detailStamp.earned ? (
                  <button
                    type="button"
                    className="stamp-action-btn stamp-action-btn--primary"
                    onClick={(event) => {
                      triggerDropletBurst(event, 'stamp', { count: 16, radius: 58 })
                      downloadImageFile(detailStamp.src, `sello-${detailStamp.id}`)
                    }}
                  >
                    <Download size={14} aria-hidden="true" /> Descargar sello PNG
                  </button>
                ) : (
                  <button
                    type="button"
                    className="stamp-action-btn stamp-action-btn--primary"
                    onClick={() => handleUnlockRoute(detailStamp)}
                  >
                    <MapPin size={14} aria-hidden="true" /> Ir a completarlo
                  </button>
                )}
                <button
                  type="button"
                  className="stamp-action-btn"
                  onClick={() => setDetailStamp(null)}
                >
                  Cerrar
                </button>
              </div>
            </div>
          </article>
        </div>,
        document.body,
      )}
    </section>
  )
}
