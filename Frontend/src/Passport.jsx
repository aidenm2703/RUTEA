import { useEffect, useState } from 'react'
import { Award, BookOpen, LockKeyhole, MapPin } from 'lucide-react'
import { downloadPostcard } from './postcard'
import PassportStamp from './PassportStamp'
import ProvinceMap from './ProvinceMap'
import AchievementBadge from './AchievementBadge'
import { api } from './services/api'
import { playSound, prepareSound } from './services/sounds'

const today = () => new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Costa_Rica' }).format(new Date())

export default function Passport(props) {
  return <><div className="page-heading"><p className="eyebrow"><LockKeyhole size={14} /> Bitácora privada</p><h1>Mi pasaporte</h1></div>
    <PersonalPassport key={props.token} {...props} />
  </>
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

  if (!data) return error ? <div className="panel"><p role="alert">{error}</p>
    <button onClick={() => { setError(''); setRetry((value) => value + 1) }}>Reintentar</button>{' '}
    <button className="secondary" onClick={() => updateSession('')}>Volver al inicio de sesión</button>
  </div> : <p role="status">Cargando tu pasaporte…</p>

  const { profile, passport } = data
  const provinces = catalog.provinces
  const cantonNames = new Map(catalog.cantons.map((canton) => [canton.code, canton.name]))
  const provinceNames = new Map(provinces.map((province) => [province.slug, province.name]))
  const placeNames = new Map(places.map((place) => [place.slug, place.name]))
  const visitOptions = visitType === 'placeSlug' ? places.map((place) => [place.slug, place.name])
    : visitType === 'cantonCode' ? catalog.cantons.map((canton) => [canton.code, `${canton.name} · ${provinceNames.get(canton.province_slug)}`])
      : provinces.map((province) => [province.slug, province.name])
  const visitLabel = (visit) => placeNames.get(visit.place_slug) ?? cantonNames.get(visit.canton_code)
    ?? provinceNames.get(visit.province_slug) ?? visit.province_slug
  const visitedProvinces = new Set(passport.visits.map((visit) => visit.province_slug))
  const savedStamp = passport.earnedStamps?.find((stamp) => stamp.placeSlug === newStamp || stamp.place_slug === newStamp)
  const visitedPlace = passport.visits.find((visit) => visit.place_slug === newStamp)
  const newlyEarnedStamp = savedStamp ?? (newStamp ? {
    shape: 'postage', tone: 'lagoon', topLabel: 'COSTA RICA · RUTEA',
    title: (placeNames.get(newStamp) ?? newStamp).toUpperCase().slice(0, 22),
    actionText: `Visita registrada en ${placeNames.get(newStamp) ?? newStamp}`,
    bottomLabel: visitedPlace?.visited_on ?? 'VISITADO',
  } : null)

  return <>
    <div className="passport-top">
      <section className="passport-cover">
        <BookOpen size={44} strokeWidth={1.2} aria-hidden="true" />
        <p className="eyebrow">Pasaporte RUTEA</p><h2>{profile.display_name}</h2>
        <p>{[cantonNames.get(profile.home_canton_code), provinceNames.get(profile.home_province_slug)].filter(Boolean).join(' · ') || 'Origen sin indicar'}</p>
      </section>
      <section className="panel progress-panel">
        <h2>Tu recorrido</h2>
        <dl className="stats">{[['Lugares', passport.progress.places], ['Cantones', passport.progress.cantons],
          ['Provincias', `${passport.progress.provinces} / 7`]].map(([label, count]) => (
          <div key={label}><dt>{label}</dt><dd>{count}</dd></div>
        ))}</dl>
        <progress aria-label="Provincias visitadas" max={7} value={passport.progress.provinces} />
        <ul className="province-list">{provinces.map((province) => (
          <li key={province.slug} className={visitedProvinces.has(province.slug) ? 'visited' : ''}>
            {province.name}<small>{visitedProvinces.has(province.slug) ? 'Visitada' : 'Por visitar'}</small>
          </li>
        ))}</ul>
      </section>
    </div>
    <ProvinceMap provinces={provinces} visits={passport.visits} formatVisit={visitLabel} />
    {newStamp && <div className="passport-new-stamp" role="status" key={newStamp}>
      {newlyEarnedStamp && <div className="passport-new-stamp-visual"><PassportStamp
        shape={newlyEarnedStamp.shape} tone={newlyEarnedStamp.tone} topLabel={newlyEarnedStamp.topLabel}
        title={newlyEarnedStamp.title} actionText={newlyEarnedStamp.actionText}
        bottomLabel={newlyEarnedStamp.bottomLabel} earned
      /></div>}
      <Award size={26} aria-hidden="true" /><strong>Sello nuevo</strong><span>{placeNames.get(newStamp) ?? newStamp}</span>
    </div>}
    {newBadges.length > 0 && <section className="achievement-unlock-notice" role="status" aria-label="Insignias desbloqueadas">
      <div><p className="eyebrow">¡Nuevo logro!</p><h2>Insignia desbloqueada</h2><p>Tu recorrido ahora tiene una marca única.</p></div>
      <div className="achievement-badge-grid">{newBadges.map((badge) => <AchievementBadge key={badge.slug} badge={badge} highlighted />)}</div>
    </section>}
    {error && <p className="field-note" role="alert">{error}</p>}
    {status && <p className="field-note" role="status">{status}</p>}
    {catalogStatus ?? <div className="passport-forms">
      <section className="panel"><h2>Registrar visita</h2>
        <form onSubmit={(event) => {
          prepareSound()
          const visitedOn = new FormData(event.currentTarget).get('visitedOn')
          save(event, 'me/passport/visits', 'POST', { visitedOn, [visitType]: visitType === 'cantonCode' ? Number(target) : target },
            (updated) => {
              const previous = new Set(passport.badges.map(({ slug }) => slug))
              const unlocked = updated.badges.filter(({ slug }) => !previous.has(slug))
              const previousStamps = new Set(passport.stamps.map(({ place_slug }) => place_slug))
              const stamp = updated.stamps.find(({ place_slug }) => !previousStamps.has(place_slug))
              if (unlocked.length > 0 || stamp) playSound('badge')
              setNewBadges(unlocked)
              setNewStamp(stamp?.place_slug ?? '')
              setData({ profile, passport: updated }); clearDestination(); setTarget('')
              setStatus(unlocked.length ? `Insignia desbloqueada · ${unlocked.map(({ name }) => name).join(', ')}`
                : 'Visita guardada en tu pasaporte.')
            })
        }}>
          <label>Tipo de destino<select value={visitType} onChange={(event) => { setVisitType(event.target.value); setTarget('') }}>
            <option value="placeSlug">Lugar</option><option value="cantonCode">Cantón</option><option value="provinceSlug">Provincia</option>
          </select></label>
          <label>Destino<select required value={target} onChange={(event) => setTarget(event.target.value)}>
            <option value="">Selecciona un destino</option>
            {visitOptions.map(([key, name]) => <option key={key} value={key}>{name}</option>)}
          </select></label>
          <label>Fecha<input name="visitedOn" type="date" required min="1900-01-01" max={today()} defaultValue={today()} /></label>
          <button disabled={busy}>Guardar visita</button>
        </form>
      </section>
      <section className="panel"><h2>Mi lugar de origen</h2>
        <form onSubmit={(event) => save(event, 'me/profile', 'PATCH', {
          homeProvinceSlug: homeProvince || null, homeCantonCode: homeCanton ? Number(homeCanton) : null,
        }, (updated) => { setData({ profile: updated, passport }); setStatus('Origen actualizado.') })}>
          <label>Provincia<select value={homeProvince} onChange={(event) => { setHomeProvince(event.target.value); setHomeCanton('') }}>
            <option value="">Sin indicar</option>
            {provinces.map((province) => <option key={province.slug} value={province.slug}>{province.name}</option>)}
          </select></label>
          <label>Cantón<select value={homeCanton} disabled={!homeProvince} onChange={(event) => setHomeCanton(event.target.value)}>
            <option value="">Sin indicar</option>
            {catalog.cantons.filter((canton) => canton.province_slug === homeProvince).map((canton) => (
              <option key={canton.code} value={canton.code}>{canton.name}</option>
            ))}
          </select></label>
          <button className="secondary" disabled={busy}>Guardar origen</button>
        </form>
      </section>
    </div>}
    <div className="passport-forms">
      <section className="panel"><h2><Award size={22} /> Insignias</h2>
        {passport.badges.length ? <div className="achievement-badge-grid">{passport.badges.map((badge) => <AchievementBadge key={badge.slug} badge={badge} />)}</div> : <p>Aún no tienes insignias.</p>}
        <h3>Sellos conseguidos</h3>
        {(passport.earnedStamps?.filter((s) => s.earned).length ?? 0) > 0 ? (
          <div className="passport-stamps-grid">
            {passport.earnedStamps.filter((s) => s.earned).map((stamp, idx) => (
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
        ) : <p>Registra una visita a un lugar o planifica un viaje para obtener tu primer sello.</p>}
      </section>
      <section className="panel"><h2><MapPin size={22} /> Historial</h2>
        {passport.visits.length ? <ul className="history">{passport.visits.map((visit) => (
          <li key={visit.id}><strong>{visitLabel(visit)}</strong><time dateTime={visit.visited_on}>{visit.visited_on}</time>
            <button type="button" className="secondary" onClick={() => downloadPostcard({
              label: visitLabel(visit), date: visit.visited_on, slug: visit.place_slug,
            }).catch((failure) => setError(failure.message))}>Descargar postal</button></li>
        ))}</ul> : <p>Tus visitas aparecerán aquí.</p>}
      </section>
    </div>

    {Boolean(passport.challenges?.length) && (
      <section className="panel" style={{ marginTop: '16px' }}>
        <h2><Award size={22} /> Colecciones y retos por categoría</h2>
        <p>Las colecciones premian tu exploración cultural, natural y comunitaria sin requerir gastos.</p>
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
      </section>
    )}

    <div className="passport-forms" style={{ marginTop: '16px' }}>
      <section className="panel">
        <h2>Preferencias y privacidad</h2>
        <form key={prefs?.updated_at || 'init'} onSubmit={(event) => {
          const fd = new FormData(event.currentTarget)
          save(event, 'me/preferences', 'PUT', {
            interests: fd.getAll('interests'),
            dietaryPrefs: fd.getAll('dietaryPrefs'),
            accessibilityNeeds: fd.getAll('accessibilityNeeds'),
            travelStyle: fd.get('travelStyle'),
            passportVisibility: fd.get('passportVisibility'),
            allowPersonalization: fd.has('allowPersonalization'),
          }, (updated) => {
            setPrefs(updated.preferences)
            setStatus('Preferencias y privacidad actualizadas.')
            api('me/recommendations', { token }).then(setRecommendations).catch(() => {})
          })
        }}>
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
          <label><input type="checkbox" name="allowPersonalization" defaultChecked={prefs?.allow_personalization !== false} /> Usar mis preferencias e historial para recomendarme destinos</label>
          <button className="secondary" disabled={busy}>Guardar preferencias</button>
        </form>
      </section>

      <section className="panel">
        <h2>Recomendaciones personalizadas</h2>
        {!recommendations?.enabled ? (
          <p>{recommendations?.message || 'Activa la personalización en tus preferencias para recibir sugerencias.'}</p>
        ) : recommendations.places.length === 0 ? (
          <p>No hay nuevas recomendaciones por ahora.</p>
        ) : (
          <ul>
            {recommendations.places.map((p) => (
              <li key={p.slug}>
                <strong>{p.name}</strong> ({p.province_slug}) · {p.reasons.join(', ')}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  </>
}
