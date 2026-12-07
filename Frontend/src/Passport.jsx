import { useEffect, useRef, useState } from 'react'
import {
  Award,
  BookOpen,
  Compass,
  Download,
  Eye,
  LockKeyhole,
  MapPin,
  ShieldCheck,
  Sparkles,
  Stamp,
  Users,
} from 'lucide-react'
import { downloadPostcard } from './postcard'
import PassportStamp from './PassportStamp'
import ProvinceMap from './ProvinceMap'
import { catalogPhoto } from './media'
import { api } from './services/api'
import { playSound, prepareSound } from './services/sounds'
import { triggerDropletBurst } from './utils/burst'
import { resizePhoto } from './utils/resizePhoto'

const today = () => new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Costa_Rica' }).format(new Date())

export default function Passport(props) {
  return <PersonalPassport key={props.token} {...props} />
}

function PersonalPassport({ token, updateSession, catalog, catalogStatus, places, destination, clearDestination }) {
  const [data, setData] = useState(null)
  const [prefs, setPrefs] = useState(null)
  const [recommendations, setRecommendations] = useState(null)
  const [status, setStatus] = useState('')
  const [error, setError] = useState('')
  const [retry, setRetry] = useState(0)
  const [busy, setBusy] = useState(false)
  const [homeProvince, setHomeProvince] = useState('')
  const [homeCanton, setHomeCanton] = useState('')
  const [visitType, setVisitType] = useState('placeSlug')
  const [newStamp, setNewStamp] = useState('')
  const [newBadges, setNewBadges] = useState([])
  const [target, setTarget] = useState(destination)
  const [proofPhoto, setProofPhoto] = useState(null)
  const [proofCaption, setProofCaption] = useState('')
  const [proofVisibility, setProofVisibility] = useState('friends')
  const [photoError, setPhotoError] = useState('')
  const prefsSectionRef = useRef(null)

  useEffect(() => {
    const controller = new AbortController()
    const options = { token, signal: controller.signal }
    Promise.all([
      api('me/profile', options),
      api('me/passport', options),
      api('me/preferences', options).catch(() => ({ preferences: null })),
      api('me/recommendations', options).catch(() => ({ enabled: false, places: [] })),
    ]).then(([profile, passport, prefRes, recRes]) => {
      if (controller.signal.aborted) return
      setHomeProvince(profile.home_province_slug ?? '')
      setHomeCanton(profile.home_canton_code ?? '')
      setPrefs(prefRes.preferences)
      setRecommendations(recRes)
      setData({ profile, passport })
    }).catch((failure) => {
      if (!controller.signal.aborted) setError(failure.status === 401 ? 'La sesión venció. Inicia sesión de nuevo.' : failure.message)
    })
    return () => controller.abort()
  }, [token, retry])

  async function save(event, path, method, body, onSuccess) {
    event.preventDefault()
    setBusy(true)
    setError('')
    setStatus('')
    try {
      onSuccess(await api(path, { token, method, body }))
    } catch (failure) {
      setError(failure.status === 401 ? 'La sesión venció. Inicia sesión de nuevo.' : failure.message)
    } finally {
      setBusy(false)
    }
  }

  async function quickUpdateVisibility(nextVisibility, event) {
    if (!prefs && busy) return
    const origin = { clientX: event.clientX, clientY: event.clientY, currentTarget: event.currentTarget }
    setBusy(true)
    setError('')
    try {
      const updated = await api('me/preferences', {
        token,
        method: 'PUT',
        body: {
          interests: prefs?.interests ?? [],
          dietaryPrefs: prefs?.dietary_prefs ?? [],
          accessibilityNeeds: prefs?.accessibility_needs ?? [],
          travelStyle: prefs?.travel_style ?? 'balanced',
          allowPersonalization: prefs?.allow_personalization ?? true,
          passportVisibility: nextVisibility,
        },
      })
      setPrefs(updated.preferences)
      triggerDropletBurst(origin, 'nature', { count: 10, radius: 42 })
      setStatus(`Visibilidad del pasaporte actualizada a: ${nextVisibility === 'private' ? 'Privado' : nextVisibility === 'friends' ? 'Solo amistades' : 'Público'}.`)
    } catch (failure) {
      setError(failure.message)
    } finally {
      setBusy(false)
    }
  }

  if (!data) return error ? (
    <div className="panel">
      <p role="alert">{error}</p>
      <button onClick={() => { setError(''); setRetry((value) => value + 1) }}>Reintentar</button>{' '}
      <button className="secondary" onClick={() => updateSession('')}>Volver al inicio de sesión</button>
    </div>
  ) : <p role="status">Cargando tu pasaporte digital…</p>

  const { profile, passport } = data
  const provinces = catalog.provinces
  const cantonNames = new Map(catalog.cantons.map((canton) => [canton.code, canton.name]))
  const provinceNames = new Map(provinces.map((province) => [province.slug, province.name]))
  const placeNames = new Map(places.map((place) => [place.slug, place.name]))
  const visitOptions = visitType === 'placeSlug'
    ? places.map((place) => [place.slug, place.name])
    : visitType === 'cantonCode'
      ? catalog.cantons.map((canton) => [canton.code, `${canton.name} · ${provinceNames.get(canton.province_slug)}`])
      : provinces.map((province) => [province.slug, province.name])
  const visitLabel = (visit) => placeNames.get(visit.place_slug) ?? cantonNames.get(visit.canton_code)
    ?? provinceNames.get(visit.province_slug) ?? visit.province_slug
  const visitedProvinces = new Set(passport.visits.map((visit) => visit.province_slug).filter(Boolean))
  const totalProvinces = provinces.length || 7
  const coveragePct = Math.round((visitedProvinces.size / totalProvinces) * 100)
  const pendingProvinces = provinces.filter((p) => !visitedProvinces.has(p.slug)).map((p) => p.name)
  const earnedStamps = passport.earnedStamps ?? []
  const earnedCount = earnedStamps.filter((s) => s.earned).length
  const completedChallenges = (passport.challenges ?? []).filter((c) => c.completed).length
  const visibility = prefs?.passport_visibility ?? 'private'
  const avatarInitial = String(profile.display_name || 'R').slice(0, 1).toUpperCase()
  const originText = [cantonNames.get(profile.home_canton_code), provinceNames.get(profile.home_province_slug)].filter(Boolean).join(' · ') || 'Origen sin indicar'

  return (
    <div className="p05-passport">
      {/* 1. P05 Traveler Header + Custody & Privacy Card */}
      <section className="p05-top-grid">
        <article className="p05-doc-card">
          <div className="p05-doc-meta">
            <span className="p05-doc-badge">
              <ShieldCheck size={13} aria-hidden="true" /> Documento oficial de campo · Pasaporte digital
            </span>
            <span className="p05-coords-mono">9.9281° N, 84.0907° W</span>
          </div>
          <h1>Mi pasaporte</h1>
          <p className="p05-handwriting-sub">&ldquo;Cada lugar deja una historia, cada sendero una huella viva&rdquo;</p>

          <div className="p05-traveler-strip">
            <span className="p05-avatar-badge" aria-hidden="true">{avatarInitial}</span>
            <div className="p05-traveler-identity">
              <strong>{profile.display_name}</strong>
              <small>{originText}</small>
            </div>
            <div className="p05-traveler-metrics">
              <div className="p05-mini-stat">
                <span>Sellados</span>
                <strong>{passport.progress.places} lugares</strong>
              </div>
              <div className="p05-mini-stat">
                <span>Provincias</span>
                <strong>{passport.progress.provinces} / {totalProvinces}</strong>
              </div>
              <div className="p05-mini-stat">
                <span>Sellos</span>
                <strong>{earnedCount} activos</strong>
              </div>
            </div>
          </div>
        </article>

        <aside className="p05-custody-card" aria-label="Custodia y privacidad">
          <div className="p05-custody-head">
            <LockKeyhole size={15} aria-hidden="true" /> Custodia y privacidad (Ley 8968)
          </div>
          <p>
            Tu ubicación satelital en tiempo real nunca se expone públicamente. Tú decidís quién puede consultar tu pasaporte y si activás recomendaciones.
          </p>
          <div>
            <span className="p05-visibility-label">Visibilidad del pasaporte</span>
            <div className="p05-visibility-pills">
              {[
                ['private', 'Privado', LockKeyhole],
                ['friends', 'Amistades', Users],
                ['public', 'Público', Eye],
              ].map(([val, lbl, Icon]) => (
                <button
                  key={val}
                  type="button"
                  disabled={busy}
                  className={`p05-vis-btn ${visibility === val ? 'is-active' : ''}`}
                  aria-pressed={visibility === val}
                  onClick={(event) => quickUpdateVisibility(val, event)}
                >
                  <Icon size={12} aria-hidden="true" /> {lbl}
                </button>
              ))}
            </div>
          </div>
          <div className="p05-custody-foot">
            <span>Personalización: <strong>{prefs?.allow_personalization === false ? 'Pausada' : 'Activa'}</strong></span>
            <button
              type="button"
              className="p05-custody-link"
              onClick={() => prefsSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
            >
              Ajustes
            </button>
          </div>
        </aside>
      </section>

      {newStamp && (
        <div className="passport-new-stamp" role="status" key={newStamp}>
          <Award size={26} aria-hidden="true" />
          <strong>¡Sello nuevo desbloqueado!</strong>
          <span>{placeNames.get(newStamp) ?? newStamp}</span>
        </div>
      )}
      {newBadges.length > 0 && (
        <section className="passport-new-badges" role="status" aria-label="Insignias recién desbloqueadas">
          <div><p className="p03-ledger-eyebrow">¡Nuevo logro!</p><h2>Insignia desbloqueada</h2><p>Se añadió un sello único a tu pasaporte.</p></div>
          <div className="passport-earned-seals">
            {newBadges.map((badge, index) => (
              <PassportStamp key={badge.slug} shape="scalloped" tone={['forest', 'lagoon', 'terracotta', 'moss'][index % 4]}
                title={badge.name} actionText={badge.description || 'Logro completado'} bottomLabel="INSIGNIA RUTEA" earned />
            ))}
          </div>
        </section>
      )}
      {error && <p className="field-note" role="alert">{error}</p>}
      {status && <p className="field-note" role="status">{status}</p>}

      {/* 2. Physical Dark Passport Cover + Territorial Coverage Spread */}
      <section className="p05-spread-grid">
        <aside className="p05-physical-cover" aria-label="Cubierta oficial del pasaporte RUTEA">
          <div className="p05-cover-top">
            <span>República de Costa Rica · Bitácora</span>
            <Compass size={16} aria-hidden="true" />
          </div>
          <div className="p05-cover-emblem">
            <div className="p05-emblem-ring">
              <BookOpen size={34} strokeWidth={1.5} aria-hidden="true" />
            </div>
            <h2>PASAPORTE</h2>
            <span>Costa Rica · Bitácora Viva</span>
          </div>
          <div className="p05-cover-bottom">
            <div className="p05-cover-serial">
              <small>Titular · Expedición 2026</small>
              <strong>{profile.display_name.toUpperCase().slice(0, 22)}</strong>
            </div>
            <span className="p05-cover-official-pill">OFICIAL C.R.</span>
          </div>
        </aside>

        <article className="p05-coverage-card">
          <div className="p05-coverage-head">
            <div>
              <p className="p03-ledger-eyebrow" style={{ margin: '0 0 2px' }}>Travesía nacional consolidada</p>
              <h2>Cobertura Territorial: {coveragePct}%</h2>
            </div>
            <span className="p05-prov-pill-counter">{visitedProvinces.size} de {totalProvinces} Provincias</span>
          </div>

          <div className="p05-segments-wrap">
            <div className="p05-segments-bar" aria-label="Progreso por provincia">
              {provinces.map((prov) => (
                <div key={prov.slug} className={`p05-segment-item ${visitedProvinces.has(prov.slug) ? 'is-visited' : ''}`}>
                  <div className="p05-segment-track" />
                  <span>{prov.name}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="p05-kpi-grid">
            <div className="p05-kpi-tile">
              <span className="p05-kpi-icon"><MapPin size={17} aria-hidden="true" /></span>
              <div>
                <strong>{passport.progress.provinces} / {totalProvinces}</strong>
                <span>Provincias visitadas</span>
                <small>{passport.progress.cantons} cantones recorridos</small>
              </div>
            </div>
            <div className="p05-kpi-tile">
              <span className="p05-kpi-icon"><Stamp size={17} aria-hidden="true" /></span>
              <div>
                <strong>{passport.progress.places} hitos</strong>
                <span>Lugares sellados</span>
                <small>{passport.stamps.length} con fecha registrada</small>
              </div>
            </div>
            <div className="p05-kpi-tile">
              <span className="p05-kpi-icon"><Award size={17} aria-hidden="true" /></span>
              <div>
                <strong>{earnedCount} sellos</strong>
                <span>Emblemáticos y logros</span>
                <small>{passport.badges.length} insignias activas</small>
              </div>
            </div>
            <div className="p05-kpi-tile">
              <span className="p05-kpi-icon"><Sparkles size={17} aria-hidden="true" /></span>
              <div>
                <strong>{completedChallenges} de {passport.challenges?.length ?? 6}</strong>
                <span>Colecciones conscientes</span>
                <small>{passport.travelStats?.tripDays ?? 0} días de viaje acumulados</small>
              </div>
            </div>
          </div>

          <div className="p05-ranger-note">
            <strong>Nota de bitácora:</strong>{' '}
            {pendingProvinces.length === 0
              ? '¡Completaste las 7 provincias de Costa Rica! Tu pasaporte nacional tiene cobertura completa.'
              : `Te faltan ${pendingProvinces.join(', ')} para completar el mapa nacional de las ${totalProvinces} provincias.`}
          </div>
        </article>
      </section>

      {/* 3. Interactive Province Canvas Map */}
      <ProvinceMap provinces={provinces} visits={passport.visits} formatVisit={visitLabel} />

      {/* 4. Register Visit + Home Origin Forms */}
      {catalogStatus ?? (
        <section className="p05-ledger-two-col">
          <article className="p05-ledger-card">
            <h2><Stamp size={20} aria-hidden="true" /> Registrar visita</h2>
            <form
              onSubmit={(event) => {
                prepareSound()
                const submitBtn = event.currentTarget.querySelector('button')
                const visitedOn = new FormData(event.currentTarget).get('visitedOn')
                save(
                  event,
                  'me/passport/visits',
                  'POST',
                  { visitedOn, [visitType]: visitType === 'cantonCode' ? Number(target) : target,
                    ...(proofPhoto ? { proofPhoto: { imageUrl: proofPhoto, caption: proofCaption || 'Foto de prueba de mi visita', visibility: proofVisibility } } : {}) },
                  (updated) => {
                    const previous = new Set(passport.badges.map(({ slug }) => slug))
                    const unlocked = updated.badges.filter(({ slug }) => !previous.has(slug))
                    const previousStamps = new Set(passport.stamps.map(({ place_slug }) => place_slug))
                    const stamp = updated.stamps.find(({ place_slug }) => !previousStamps.has(place_slug))
                    if (unlocked.length > 0) playSound('badge')
                    else if (stamp) playSound('stamp')
                    triggerDropletBurst(submitBtn, 'stamp', { count: 20, radius: 70 })
                    setNewStamp(stamp?.place_slug ?? '')
                    setNewBadges(unlocked)
                    setData({ profile, passport: updated })
                    clearDestination()
                    setTarget('')
                    setProofPhoto(null)
                    setProofCaption('')
                    setStatus(updated.proofPhoto?.visibility === 'public'
                      ? 'Visita guardada. La foto pública quedó pendiente de revisión.'
                      : updated.proofPhoto
                        ? 'Visita guardada con foto visible según la privacidad elegida.'
                        : unlocked.length
                        ? `Insignia desbloqueada · ${unlocked.map(({ name }) => name).join(', ')}`
                        : 'Visita guardada en tu pasaporte.',
                    )
                  },
                )
              }}
            >
              <label>Tipo de destino
                <select value={visitType} onChange={(event) => { setVisitType(event.target.value); setTarget('') }}>
                  <option value="placeSlug">Lugar</option>
                  <option value="cantonCode">Cantón</option>
                  <option value="provinceSlug">Provincia</option>
                </select>
              </label>
              <label>Destino
                <select required value={target} onChange={(event) => setTarget(event.target.value)}>
                  <option value="">Selecciona un destino</option>
                  {visitOptions.map(([key, name]) => <option key={key} value={key}>{name}</option>)}
                </select>
              </label>
              <label>Fecha
                <input name="visitedOn" type="date" required min="1900-01-01" max={today()} defaultValue={today()} />
              </label>
              {visitType === 'placeSlug' && target && <fieldset className="p05-proof-photo">
                <legend>Foto de prueba (opcional)</legend>
                <label>Sube una foto del lugar
                  <input type="file" accept="image/jpeg,image/png,image/webp" onChange={async (event) => {
                    setPhotoError('')
                    const input = event.currentTarget
                    const file = event.target.files?.[0]
                    if (!file) { setProofPhoto(null); return }
                    try { setProofPhoto(await resizePhoto(file)) } catch (failure) { setProofPhoto(null); setPhotoError(failure.message) } finally { input.value = '' }
                  }} />
                </label>
                <label>Privacidad
                  <select value={proofVisibility} onChange={(event) => setProofVisibility(event.target.value)}>
                    <option value="private">Solo yo</option><option value="friends">Solo mis amigos</option><option value="public">Todos (requiere revisión)</option>
                  </select>
                </label>
                <label>Descripción de la foto
                  <input maxLength={240} value={proofCaption} onChange={(event) => setProofCaption(event.target.value)} placeholder="Ej. Llegada al mirador" />
                </label>
                {proofPhoto && <img className="p05-proof-preview" src={proofPhoto} alt="Vista previa de la foto de prueba" />}
                {photoError && <small role="alert">{photoError}</small>}
              </fieldset>}
              <button disabled={busy}>Guardar visita y sellar</button>
            </form>
          </article>

          <article className="p05-ledger-card">
            <h2><MapPin size={20} aria-hidden="true" /> Mi lugar de origen</h2>
            <p style={{ margin: 0, fontSize: '0.84rem', color: 'rgba(23, 63, 74, 0.78)' }}>
              Indica tu provincia y cantón de partida para personalizar recomendaciones y detectar turismo local.
            </p>
            <form
              onSubmit={(event) => save(
                event,
                'me/profile',
                'PATCH',
                { homeProvinceSlug: homeProvince || null, homeCantonCode: homeCanton ? Number(homeCanton) : null },
                (updated) => { setData({ profile: updated, passport }); setStatus('Origen actualizado.') },
              )}
            >
              <label>Provincia
                <select value={homeProvince} onChange={(event) => { setHomeProvince(event.target.value); setHomeCanton('') }}>
                  <option value="">Sin indicar</option>
                  {provinces.map((province) => <option key={province.slug} value={province.slug}>{province.name}</option>)}
                </select>
              </label>
              <label>Cantón
                <select value={homeCanton} disabled={!homeProvince} onChange={(event) => setHomeCanton(event.target.value)}>
                  <option value="">Sin indicar</option>
                  {catalog.cantons.filter((canton) => canton.province_slug === homeProvince).map((canton) => (
                    <option key={canton.code} value={canton.code}>{canton.name}</option>
                  ))}
                </select>
              </label>
              <button className="secondary" disabled={busy}>Guardar origen</button>
            </form>
          </article>
        </section>
      )}

      {/* 5. Provincial Expedition Stamps (7 Provinces + Collectible Stamps) */}
      <section>
        <div className="p05-sec-head">
          <div>
            <p className="p03-ledger-eyebrow" style={{ margin: '0 0 2px' }}>Filatelia de montaña y costa</p>
            <h2>Sellos Provinciales de Expedición</h2>
          </div>
          <span className="p03-coords-mono">Tinta estampada sobre papel marfil</span>
        </div>

        <div className="p05-prov-stamps-grid">
          {provinces.map((prov, idx) => {
            const provVisits = passport.visits.filter((v) => v.province_slug === prov.slug)
            const isVisited = provVisits.length > 0
            const shapes = ['circle', 'postage', 'scalloped', 'customs', 'triangle', 'circle', 'scalloped']
            const tones = ['forest', 'terracotta', 'lagoon', 'moss', 'earth', 'night', 'forest']
            const sampleNames = [...new Set(provVisits.map((v) => visitLabel(v)))].slice(0, 2).join(', ')
            return (
              <article key={prov.slug} className={`p05-prov-stamp-card ${isVisited ? 'is-earned' : 'is-pending'}`}>
                <div className="stamp-visual-wrap">
                  <PassportStamp
                    shape={shapes[idx % shapes.length]}
                    tone={tones[idx % tones.length]}
                    topLabel="COSTA RICA"
                    title={prov.name.toUpperCase()}
                    actionText={isVisited ? `${provVisits.length} ${provVisits.length === 1 ? 'visita' : 'visitas'} · ${sampleNames}` : 'Expedición por sellar'}
                    bottomLabel={isVisited ? provVisits[0].visited_on : 'PENDIENTE'}
                    earned={isVisited}
                    tilt={idx % 2 === 0 ? -2.4 : 2.1}
                  />
                </div>
                <div className="p05-prov-stamp-tag">
                  {isVisited ? 'Estampa oficial sellada' : 'Sello pendiente'}
                </div>
              </article>
            )
          })}
        </div>
      </section>

      {/* 6. Earned Emblematic & Achievement Stamps Shelf */}
      {earnedCount > 0 && (
        <section className="p05-ledger-card">
          <div className="p05-sec-head" style={{ marginBottom: 0 }}>
            <div>
              <p className="p03-ledger-eyebrow" style={{ margin: '0 0 2px' }}>Destinos emblemáticos y metas</p>
              <h2>Sellos desbloqueados ({earnedCount})</h2>
            </div>
          </div>
          <div className="passport-stamps-grid">
            {earnedStamps.filter((s) => s.earned).map((stamp, idx) => (
              <div key={stamp.id} className="stamp-card is-earned" style={{ padding: '12px 10px' }}>
                <div className="stamp-visual-wrap">
                  <PassportStamp
                    shape={stamp.shape}
                    tone={stamp.tone}
                    topLabel={stamp.topLabel}
                    title={stamp.title}
                    actionText={stamp.actionText}
                    bottomLabel={stamp.bottomLabel}
                    earned
                    tilt={idx % 2 === 0 ? -2.5 : 2.2}
                  />
                </div>
                <small style={{ fontWeight: 700, color: '#173F4A' }}>{stamp.actionText}</small>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* 7. Challenges & Badges */}
      {(Boolean(passport.challenges?.length) || Boolean(passport.badges?.length)) && (
        <section>
          <div className="p05-sec-head">
            <div>
              <p className="p03-ledger-eyebrow" style={{ margin: '0 0 2px' }}>Méritos de campo</p>
              <h2>Logros de Expedición Consciente</h2>
            </div>
            <span className="p05-prov-pill-counter">{completedChallenges} de {passport.challenges?.length ?? 0} completados</span>
          </div>

          {Boolean(passport.badges?.length) && (
            <div className="passport-earned-seals">
              {passport.badges.map((badge, index) => (
                <article className="passport-earned-seal" key={badge.slug}>
                  <PassportStamp shape="scalloped" tone={['forest', 'lagoon', 'terracotta', 'moss'][index % 4]}
                    title={badge.name} actionText={badge.description || 'Logro completado'} bottomLabel="INSIGNIA RUTEA" earned />
                  <strong>{badge.name}</strong>
                </article>
              ))}
            </div>
          )}

          {Boolean(passport.challenges?.length) && (
            <div className="card-grid place-results-grid">
              {passport.challenges.map((ch) => (
                <article key={ch.slug} className={`panel ${ch.completed ? 'visited-challenge' : ''}`}>
                  <p className="eyebrow">{ch.collection} · {ch.completed ? 'Completado' : 'En progreso'}</p>
                  <h3>{ch.title}</h3>
                  <p>{ch.description}</p>
                  <progress max={ch.threshold} value={Math.min(ch.current_value, ch.threshold)} />
                  <small>{ch.current_value} / {ch.threshold}</small>
                </article>
              ))}
            </div>
          )}
        </section>
      )}

      {/* 8. Visited Postcards Gallery & PNG Download */}
      <section>
        <div className="p05-sec-head">
          <div>
            <p className="p03-ledger-eyebrow" style={{ margin: '0 0 2px' }}>Galería de hitos confirmados</p>
            <h2>Historial y Postales Selladas ({passport.visits.length})</h2>
          </div>
        </div>

        {passport.visits.length === 0 ? (
          <div className="p05-ledger-card">
            <p style={{ margin: 0 }}>Todavía no tenés visitas registradas. Registrá tu primer destino arriba para estrenar tus postales descargables.</p>
          </div>
        ) : (
          <div className="p05-postcards-grid">
            {passport.visits.map((visit) => {
              const photo = visit.place_slug ? catalogPhoto(visit.place_slug) : null
              const title = visitLabel(visit)
              return (
                <article key={visit.id} className="p05-visit-postcard">
                  <div className="p05-visit-media">
                    {photo && <img src={photo.src} alt={title} loading="lazy" />}
                    <span className="p05-visit-badge">
                      {provinceNames.get(visit.province_slug) || 'Costa Rica'}
                    </span>
                  </div>
                  <div className="p05-visit-body">
                    <h3>{title}</h3>
                    <time className="p05-visit-date" dateTime={visit.visited_on}>Sellado el {visit.visited_on}</time>
                    <button
                      type="button"
                      className="secondary"
                      onClick={(event) => {
                        triggerDropletBurst(event, 'nature', { count: 12, radius: 48 })
                        downloadPostcard({
                          label: title, date: visit.visited_on, slug: visit.place_slug,
                        }).catch((failure) => setError(failure.message))
                      }}
                    >
                      <Download size={14} aria-hidden="true" /> Descargar postal PNG
                    </button>
                  </div>
                </article>
              )
            })}
          </div>
        )}
      </section>

      {/* 9. Preferences, Privacy & Personalized Recommendations */}
      <section ref={prefsSectionRef} className="p05-ledger-two-col">
        <article className="p05-ledger-card">
          <h2>Preferencias y privacidad</h2>
          <form
            key={prefs?.updated_at || 'init'}
            onSubmit={(event) => {
              const fd = new FormData(event.currentTarget)
              const btn = event.currentTarget.querySelector('button')
              save(
                event,
                'me/preferences',
                'PUT',
                {
                  interests: fd.getAll('interests'),
                  dietaryPrefs: fd.getAll('dietaryPrefs'),
                  accessibilityNeeds: fd.getAll('accessibilityNeeds'),
                  travelStyle: fd.get('travelStyle'),
                  passportVisibility: fd.get('passportVisibility'),
                  allowPersonalization: fd.has('allowPersonalization'),
                },
                (updated) => {
                  setPrefs(updated.preferences)
                  triggerDropletBurst(btn, 'nature', { count: 12, radius: 48 })
                  setStatus('Preferencias y privacidad actualizadas.')
                  api('me/recommendations', { token }).then(setRecommendations).catch(() => {})
                },
              )
            }}
          >
            <fieldset className="access-filters"><legend>Intereses</legend>
              {[['nature', 'Naturaleza'], ['culture', 'Cultura'], ['restaurant', 'Gastronomía'], ['free', 'Gratuitos']].map(([val, label]) => (
                <label key={val}><input type="checkbox" name="interests" value={val} defaultChecked={prefs?.interests?.includes(val)} /> {label}</label>
              ))}
            </fieldset>
            <fieldset className="access-filters"><legend>Accesibilidad y dieta</legend>
              {[['ramp', 'Rampa'], ['wheelchair', 'Silla de ruedas'], ['accessible_toilet', 'Baño adaptado']].map(([val, label]) => (
                <label key={val}><input type="checkbox" name="accessibilityNeeds" value={val} defaultChecked={prefs?.accessibility_needs?.includes(val)} /> {label}</label>
              ))}
              {[['vegetarian', 'Vegetariano'], ['fully_vegan', 'Vegano'], ['pet_friendly', 'Mascotas']].map(([val, label]) => (
                <label key={val}><input type="checkbox" name="dietaryPrefs" value={val} defaultChecked={prefs?.dietary_prefs?.includes(val)} /> {label}</label>
              ))}
            </fieldset>
            <div className="place-actions">
              <label>Estilo de viaje
                <select name="travelStyle" defaultValue={prefs?.travel_style ?? 'balanced'}>
                  <option value="balanced">Equilibrado</option>
                  <option value="relaxed">Tranquilo</option>
                  <option value="active">Aventura</option>
                  <option value="family">Familiar</option>
                  <option value="accessible">Accesible</option>
                </select>
              </label>
              <label>Visibilidad del pasaporte
                <select name="passportVisibility" defaultValue={prefs?.passport_visibility ?? 'private'}>
                  <option value="private">Privado</option>
                  <option value="friends">Solo amistades</option>
                  <option value="public">Público</option>
                </select>
              </label>
            </div>
            <label>
              <input type="checkbox" name="allowPersonalization" defaultChecked={prefs?.allow_personalization !== false} />
              {' '}Usar mis preferencias e historial para recomendarme destinos
            </label>
            <button className="secondary" disabled={busy}>Guardar preferencias</button>
          </form>
        </article>

        <article className="p05-ledger-card">
          <h2><Sparkles size={20} aria-hidden="true" /> Recomendaciones personalizadas</h2>
          {!recommendations?.enabled ? (
            <p>{recommendations?.message || 'Activá la personalización en tus preferencias para recibir sugerencias.'}</p>
          ) : recommendations.places.length === 0 ? (
            <p>No hay nuevas recomendaciones por ahora.</p>
          ) : (
            <ul style={{ margin: 0, paddingLeft: '18px', display: 'grid', gap: '8px' }}>
              {recommendations.places.map((p) => (
                <li key={p.slug}>
                  <strong>{p.name}</strong> ({provinceNames.get(p.province_slug) || p.province_slug}) · {p.reasons.join(', ')}
                </li>
              ))}
            </ul>
          )}
        </article>
      </section>
    </div>
  )
}
