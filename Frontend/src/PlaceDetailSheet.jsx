import { useEffect, useState } from 'react'
import {
  Accessibility,
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  CloudSun,
  Coins,
  Compass,
  Flag,
  MapPin,
  ShieldCheck,
  Sparkles,
  Stamp,
  X,
} from 'lucide-react'
import { accessibilityLabels, categories, cuisineLabel, menuLabels, serviceLabels } from './utils/catalog-filters'
import { api } from './services/api'
import WeatherCard from './WeatherCard'
import ExchangeRate from './ExchangeRate'
import Action from './Action'
import PlaceReviews from './PlaceReviews'
import PlaceMedia from './PlaceMedia'
import { isEmblematicPlace } from './utils/emblematic'
import { triggerDropletBurst } from './utils/burst'

function DetailMiniMap({ latitude, longitude, name }) {
  const [open, setOpen] = useState(false)
  const bounds = [longitude - 0.008, latitude - 0.004, longitude + 0.008, latitude + 0.004]
  const query = new URLSearchParams({ bbox: bounds.join(','), layer: 'mapnik', marker: [latitude, longitude].join(',') })
  return (
    <div>
      <Action aria-expanded={open} onClick={() => setOpen((value) => !value)}>
        {open ? 'Ocultar mapa de zona' : 'Ver mini mapa cartográfico'}
      </Action>
      {open && (
        <iframe
          className="place-map"
          title={`Mapa de ${name}`}
          loading="lazy"
          src={`https://www.openstreetmap.org/export/embed.html?${query}`}
        />
      )}
    </div>
  )
}

export default function PlaceDetailSheet({ place, token, canton, onClose, onVisit, onAgent, onCompare, compared }) {
  const [correctionStatus, setCorrectionStatus] = useState('')

  useEffect(() => {
    if (!place) return undefined
    const handleKey = (event) => {
      if (event.key === 'Escape') onClose()
    }
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    window.addEventListener('keydown', handleKey)
    return () => {
      document.body.style.overflow = previousOverflow
      window.removeEventListener('keydown', handleKey)
    }
  }, [place, onClose])

  if (!place) return null

  const hasCoordinates = place.latitude != null && place.longitude != null
    && Number.isFinite(Number(place.latitude)) && Number.isFinite(Number(place.longitude))
  const destination = hasCoordinates
    ? `${place.latitude},${place.longitude}`
    : [...new Set([place.name, place.address, canton, place.province, 'Costa Rica'].filter(Boolean))].join(', ')
  const imported = place.evidence_kind === 'openstreetmap'
  const documentedAccess = new Set(place.accessibility_features ?? [])
  const services = place.services?.map((key) => serviceLabels[key]).filter(Boolean) ?? []
  const isFree = place.services?.includes('free')
  const isPaid = place.services?.includes('paid')
  const entranceText = isFree ? 'Entrada gratuita' : isPaid ? 'Entrada de pago' : 'Tarifa sin dato registrado'
  const folioCode = `CR-${String(place.slug || 'BITACORA').slice(0, 6).toUpperCase()}`
  const emblematic = isEmblematicPlace(place)

  return (
    <div
      className="p04-sheet-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="p04-sheet-title"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <article className="p04-sheet">
        <header className="p04-sheet-topbar">
          <button type="button" className="p04-sheet-back" onClick={onClose}>
            <ArrowLeft size={16} aria-hidden="true" /> Volver al catálogo
          </button>
          <span className="p04-sheet-folio">
            <span>Bitácora Viva › Ficha de Lugar</span>
            <strong>FOLIO · {folioCode}</strong>
          </span>
          <button type="button" className="p04-sheet-close" aria-label="Cerrar ficha" onClick={onClose}>
            <X size={18} />
          </button>
        </header>

        <div className="p04-sheet-content">
          {/* Hero Polaroid Frame */}
          <div className="p04-hero-frame">
            <div className="p04-hero-media">
              <PlaceMedia key={place.slug} place={place} token={token} variant="hero" />
              <div className="p04-hero-overlay">
                <div className="p04-hero-top-stamps">
                  <span className="p04-verified-badge">
                    <ShieldCheck size={14} aria-hidden="true" />
                    {imported ? 'Extracto OpenStreetMap' : 'Destino Documentado RUTEA'}
                  </span>
                  <span className="p04-cr-badge">Costa Rica · {place.province || 'C.R.'}</span>
                </div>
                <div className="p04-hero-bottom">
                  <p className="p04-hero-quote">
                    &ldquo;{place.subtype || categories[place.category] || 'Rincón vivo de Costa Rica'}&rdquo;
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Title + 4-column Metadata Grid */}
          <div className="p04-title-block">
            <div>
              <p className="p04-card-eyebrow">
                <MapPin size={14} aria-hidden="true" />
                {[place.province, canton, place.subtype || categories[place.category]].filter(Boolean).join(' · ')}
              </p>
              <h2 id="p04-sheet-title">{place.name}</h2>
              {place.address && <p className="p04-card-address">{place.address}</p>}
            </div>

            <div className="p04-meta-grid">
              <div className="p04-meta-cell">
                <span>Categoría</span>
                <strong>{place.subtype || categories[place.category] || 'Destino'}</strong>
              </div>
              <div className="p04-meta-cell">
                <span>Provincia y cantón</span>
                <strong>{[place.province, canton].filter(Boolean).join(' · ') || 'Costa Rica'}</strong>
              </div>
              <div className="p04-meta-cell">
                <span>Entrada / Acceso</span>
                <strong>{entranceText}</strong>
              </div>
              <div className="p04-meta-cell">
                <span>Horario registrado</span>
                <strong>{place.hours || 'Desconocido (consultar fuente)'}</strong>
              </div>
            </div>
          </div>

          {/* 2-Column Editorial Body */}
          <div className="p04-sheet-grid">
            {/* Left Column: Verifiable Info, Accessibility Ley 7600, Weather, Exchange Rate, Corrections */}
            <div className="p04-sheet-col">
              <section className="p04-card">
                <h3><BookOpen size={18} aria-hidden="true" /> Información verificable (Auditoría RUTEA)</h3>
                {place.visit_notes && place.visit_notes !== place.subtype && <p style={{ margin: 0 }}>{place.visit_notes}</p>}

                <div className="p04-chip-row">
                  {place.vegan_menu && <span className="p04-pill p04-pill--diet">{menuLabels[place.vegan_menu]}</span>}
                  {place.vegetarian_options && !place.vegan_menu && <span className="p04-pill p04-pill--diet">Opciones vegetarianas</span>}
                  {place.meat_options && (place.vegan_menu === 'vegan_options' || place.vegetarian_options) && (
                    <span className="p04-pill">Menú mixto</span>
                  )}
                  {Boolean(place.cuisine_codes?.length) && (
                    <span className="p04-pill">Cocina: {place.cuisine_codes.map(cuisineLabel).join(', ')}</span>
                  )}
                  {services.map((svc) => (
                    <span key={svc} className="p04-pill">{svc}</span>
                  ))}
                </div>

                {place.reviewed_on && (
                  <p className="place-access" style={{ margin: 0 }}>
                    {imported ? 'Datos comunitarios de OpenStreetMap · Extracto del ' : 'Revisión del catálogo editorial · '}
                    <time dateTime={String(place.reviewed_on).slice(0, 10)}>{String(place.reviewed_on).slice(0, 10)}</time>
                  </p>
                )}
                {hasCoordinates && (
                  <p className="place-access" style={{ margin: 0 }}>
                    Coordenadas registradas: {Number(place.latitude).toFixed(4)}° N, {Math.abs(Number(place.longitude)).toFixed(4)}° W.
                    Punto cartográfico aproximado; verifica el acceso exacto con el lugar.
                  </p>
                )}

                {place.menu_url && (
                  <details className="menu-preview" open>
                    <summary>Menú oficial registrado</summary>
                    {Boolean(place.menu_preview?.length) && (
                      <ul>
                        {place.menu_preview.map(({ dish, type }) => (
                          <li key={dish}>{dish} <small>· {type}</small></li>
                        ))}
                      </ul>
                    )}
                    <Action kind="website" href={place.menu_url}>Abrir menú oficial</Action>
                  </details>
                )}

                {Boolean(place.links?.length) && (
                  <div className="place-actions">
                    {place.links.map((link) => (
                      <Action key={link.kind + link.url} kind="external" href={link.url}>{link.label}</Action>
                    ))}
                  </div>
                )}

                {hasCoordinates && (
                  <DetailMiniMap latitude={Number(place.latitude)} longitude={Number(place.longitude)} name={place.name} />
                )}
              </section>

              <section className="p04-card">
                <h3><Accessibility size={18} aria-hidden="true" /> Accesibilidad y movilidad consciente (Ley 7600)</h3>
                <div className="p04-golden-rule">
                  <strong>Regla Dorada RUTEA:</strong> Nunca inventamos ni asumimos condiciones de accesibilidad.
                  Cada elemento aparece como <strong>Confirmado</strong> solo si cuenta con respaldo documentado; de lo contrario,
                  lo declaramos honestamente como <strong>Desconocido</strong>.
                </div>
                <div className="p04-access-grid">
                  {Object.entries(accessibilityLabels).map(([key, label]) => {
                    const ok = documentedAccess.has(key)
                    return (
                      <div key={key} className={`p04-access-item ${ok ? 'p04-access-item--confirmed' : ''}`}>
                        <span>{label}</span>
                        <span className={`p04-status-tag ${ok ? 'p04-status-tag--ok' : 'p04-status-tag--unknown'}`}>
                          {ok ? 'Confirmado' : 'Desconocido'}
                        </span>
                      </div>
                    )
                  })}
                </div>
              </section>

              <section className="p04-card">
                <h3><CloudSun size={18} aria-hidden="true" /> Clima y calidad del aire del cantón</h3>
                <WeatherCard canton={place.canton_code} token={token} />
              </section>

              <section className="p04-card">
                <h3><Coins size={18} aria-hidden="true" /> Tipo de cambio de referencia (Hacienda CR)</h3>
                <ExchangeRate token={token} />
              </section>

              <section className="p04-card">
                <details>
                  <summary><Flag size={15} aria-hidden="true" /> Reportar corrección o dato verificable de accesibilidad</summary>
                  <form
                    style={{ marginTop: '12px' }}
                    onSubmit={async (event) => {
                      event.preventDefault()
                      const form = event.currentTarget
                      const fd = new FormData(form)
                      setCorrectionStatus('Enviando…')
                      try {
                        await api('community/corrections', {
                          token,
                          method: 'POST',
                          body: {
                            placeSlug: place.slug,
                            fieldArea: fd.get('fieldArea'),
                            details: fd.get('details'),
                            sourceUrl: fd.get('sourceUrl') || null,
                          },
                        })
                        setCorrectionStatus('Reporte enviado para revisión humana.')
                        form.reset()
                      } catch (err) {
                        setCorrectionStatus(err.message)
                      }
                    }}
                  >
                    <label>Área
                      <select name="fieldArea">
                        <option value="accessibility">Accesibilidad (rampas, baños, parqueo)</option>
                        <option value="hours">Horario</option>
                        <option value="prices">Entradas o precios</option>
                        <option value="menu">Menú / alimentación</option>
                        <option value="rural_community">Turismo rural comunitario</option>
                        <option value="other">Otro</option>
                      </select>
                    </label>
                    <label>Detalle verificable <textarea name="details" required minLength={5} maxLength={1000} rows={2} /></label>
                    <label>Enlace oficial opcional (https://) <input name="sourceUrl" type="url" placeholder="https://..." /></label>
                    <button className="secondary" type="submit">Enviar corrección</button>
                    {correctionStatus && <p role="status">{correctionStatus}</p>}
                  </form>
                </details>
              </section>
            </div>

            {/* Right Sidebar: Bitácora Actions, Agents, Reviews, Collectible Stamp */}
            <aside className="p04-sheet-col">
              <section className="p04-card">
                <h3><Compass size={18} aria-hidden="true" /> Acciones de bitácora</h3>
                <button type="button" className="p04-open-btn" onClick={(event) => {
                  triggerDropletBurst(event, 'stamp', { count: 16, radius: 60 })
                  onClose()
                  onVisit()
                }}>
                  <Stamp size={16} aria-hidden="true" /> Registrar visita en mi pasaporte
                </button>
                <div className="place-actions">
                  <Action kind="directions" destination={destination} placeId={place.google_place_id}>Cómo llegar</Action>
                  <button type="button" className="secondary" aria-pressed={compared} onClick={(event) => {
                    if (!compared) triggerDropletBurst(event, 'compare', { count: 10, radius: 44 })
                    onCompare()
                  }}>
                    {compared ? 'Quitar de comparación' : 'Comparar lugar'}
                  </button>
                </div>

                <div style={{ marginTop: '6px' }}>
                  <p className="p03-ledger-eyebrow" style={{ marginBottom: '8px' }}>
                    <Sparkles size={12} aria-hidden="true" /> Preparar mi visita con agentes RUTEA
                  </p>
                  <div className="p04-agent-grid">
                    <button
                      type="button"
                      className="p04-agent-btn"
                      onClick={() => { onClose(); onAgent('preguntale', `¿Qué puedo conocer en ${place.name} y qué debería verificar antes de ir?`) }}
                    >
                      Conocer lugar
                    </button>
                    <button
                      type="button"
                      className="p04-agent-btn"
                      onClick={() => { onClose(); onAgent('accesibilidad', `¿Qué condiciones de acceso están documentadas para ${place.name}?`) }}
                    >
                      Accesibilidad
                    </button>
                    <button
                      type="button"
                      className="p04-agent-btn"
                      onClick={() => { onClose(); onAgent('maleta', `¿Qué debería llevar para visitar ${place.name}?`) }}
                    >
                      Maleta y clima
                    </button>
                    <button
                      type="button"
                      className="p04-agent-btn"
                      onClick={() => { onClose(); onAgent('presupuesto', `Ayúdame a preparar un presupuesto para visitar ${place.name}. Pídeme los precios que hagan falta.`) }}
                    >
                      Presupuesto
                    </button>
                  </div>
                </div>
              </section>

              <section className="p04-card">
                <PlaceReviews place={place} token={token} onVisit={() => { onClose(); onVisit() }} />
              </section>

              {emblematic && (
                <section className="p04-stamp-card">
                  <div className="p04-wax-seal" aria-hidden="true">
                    <span>¡Pura<br />Vida!</span>
                  </div>
                  <div className="p04-stamp-copy">
                    <h4>Sello emblemático disponible</h4>
                    <p>Este es un destino icónico de Costa Rica. Al registrar tu visita en {place.name}, desbloqueás su sello oficial en tu Pasaporte Digital.</p>
                    <button type="button" onClick={(event) => {
                      triggerDropletBurst(event, 'stamp', { count: 18, radius: 66 })
                      onClose()
                      onVisit()
                    }}>
                      <CheckCircle2 size={14} aria-hidden="true" style={{ verticalAlign: '-2px', marginRight: '5px' }} />
                      Sellar en pasaporte
                    </button>
                  </div>
                </section>
              )}
            </aside>
          </div>
        </div>
      </article>
    </div>
  )
}
