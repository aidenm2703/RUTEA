import { useCallback, useEffect, useMemo, useState } from 'react'
import { Activity, BookOpen, CalendarDays, Camera, Check, ChevronDown, ClipboardCheck, ClipboardList, Database, Download, FileText, MapPin, Pencil, Plus, RefreshCw, Route, Search, ShieldCheck, Trash2, Users, X } from 'lucide-react'
import { api } from './services/api'
import './AdminPanel.css'

const sections = [
  { id: 'overview', label: 'Resumen', icon: Activity },
  { id: 'users', label: 'Usuarios', icon: Users },
  { id: 'places', label: 'Lugares', icon: MapPin },
  { id: 'glossary', label: 'Glosario', icon: BookOpen },
  { id: 'badges', label: 'Insignias', icon: ShieldCheck },
  { id: 'stamps', label: 'Sellos', icon: ShieldCheck },
  { id: 'events', label: 'Eventos', icon: CalendarDays },
  { id: 'reviews', label: 'Reseñas', icon: FileText },
  { id: 'integrations', label: 'Integraciones', icon: Database },
  { id: 'actions', label: 'Bitácora admin', icon: ClipboardList },
  { id: 'trips', label: 'Viajes', icon: Route },
  { id: 'quality', label: 'Calidad del catálogo', icon: ClipboardCheck },
  { id: 'exports', label: 'Exportar datos', icon: Download },
  { id: 'community', label: 'Comunidad', icon: Camera },
]

const labels = { users: 'Usuarios', places: 'Lugares', glossary: 'Glosario', badges: 'Insignias', stamps: 'Sellos coleccionables', events: 'Eventos culturales' }
const fields = {
  places: [
    ['slug', 'Identificador', 'text', true], ['name', 'Nombre', 'text', true], ['province_slug', 'Provincia (slug)', 'text', true],
    ['canton_code', 'Código de cantón', 'number'], ['category', 'Categoría', 'select:nature,culture,restaurant,lodging'],
    ['subtype', 'Tipo de lugar', 'text'], ['address', 'Dirección', 'text'], ['visit_notes', 'Descripción y notas', 'textarea', true],
    ['latitude', 'Latitud', 'number'], ['longitude', 'Longitud', 'number'], ['hours', 'Horario', 'text'],
    ['services', 'Servicios (separados por coma)', 'text'], ['evidence_kind', 'Tipo de registro', 'select:editorial,openstreetmap'],
    ['reviewed_on', 'Revisado el', 'date'],
  ],
  glossary: [['slug', 'Identificador', 'text', true], ['expression', 'Término', 'text', true], ['language', 'Idioma', 'text', true],
    ['province_slug', 'Provincia (slug, opcional)', 'text'], ['usage_notes', 'Definición y uso', 'textarea', true],
    ['source_url', 'URL de fuente', 'url', true], ['reviewed_on', 'Revisado el', 'date']],
  badges: [['slug', 'Identificador', 'text', true], ['name', 'Nombre', 'text', true], ['metric', 'Métrica', 'select:places,cantons,provinces', true], ['threshold', 'Meta', 'number', true]],
  stamps: [['slug', 'Identificador', 'text', true], ['title', 'Título del sello', 'text', true], ['description', 'Descripción', 'textarea', true],
    ['collection', 'Colección', 'select:emblematicos,exploracion,naturaleza,clima,movimiento,fauna,compania,gastronomia,cultura,transporte,especiales,secretos,sostenibilidad', true],
    ['rarity', 'Rareza', 'select:common,uncommon,rare,legendary', true], ['shape', 'Forma', 'select:circle,scalloped,postage,customs,triangle'],
    ['tone', 'Tono', 'select:forest,moss,lagoon,terracotta,earth,night'], ['condition_type', 'Tipo de condición', 'text', true],
    ['condition_key', 'Clave de condición', 'text'], ['threshold', 'Umbral', 'number', true], ['is_secret', 'Sello secreto', 'checkbox']],
  events: [['slug', 'Identificador', 'text', true], ['title', 'Nombre del evento', 'text', true], ['category', 'Categoría', 'select:concert,festival,fair,exhibition,culture,family,nature,community', true],
    ['province_slug', 'Provincia (slug)', 'text'], ['canton_code', 'Código de cantón', 'number'], ['venue', 'Lugar', 'text', true],
    ['address', 'Dirección', 'text'], ['start_date', 'Fecha de inicio', 'date', true], ['end_date', 'Fecha de cierre', 'date', true],
    ['is_free', 'Entrada gratuita', 'checkbox'], ['price_notes', 'Precio / notas', 'text'], ['family_friendly', 'Apto para familias', 'checkbox'],
    ['description', 'Descripción', 'textarea', true], ['source_name', 'Fuente', 'text', true], ['source_url', 'URL de fuente', 'url', true],
    ['reviewed_on', 'Revisado el', 'date']],
}

const integrationLabels = {
  nagerDate: 'Feriados · Nager.Date', nasaEonet: 'Eventos naturales · NASA EONET', wikimedia: 'Guías · Wikivoyage / Wikipedia',
  unsplash: 'Fotos · Unsplash', pexels: 'Fotos · Pexels', webPush: 'Notificaciones · VAPID', googleOAuth: 'Acceso · Google',
  iucn: 'Conservación · IUCN', protectedPlanet: 'Áreas protegidas · Protected Planet', xenoCanto: 'Cantos · Xeno-canto',
}
const exportCollections = [
  ['places', 'Lugares', 'Fichas, ubicación y fuentes'], ['events', 'Eventos', 'Agenda cultural y fechas'],
  ['glossary', 'Glosario', 'Términos y definiciones'], ['badges', 'Insignias', 'Metas y condiciones'], ['stamps', 'Sellos', 'Colecciones y rarezas'],
]

export default function AdminPanel({ token, onNavigate }) {
  const [section, setSection] = useState('overview')
  const [overview, setOverview] = useState(null)
  const [analytics, setAnalytics] = useState(null)
  const [quality, setQuality] = useState(null)
  const [communityQueue, setCommunityQueue] = useState(null)
  const [items, setItems] = useState([])
  const [integrations, setIntegrations] = useState(null)
  const [query, setQuery] = useState('')
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [editing, setEditing] = useState(null)
  const [tripEditing, setTripEditing] = useState(null)

  const load = useCallback(async () => {
    setBusy(true); setError('')
    try {
      if (section === 'overview') {
        const [summary, metrics] = await Promise.all([api('admin/overview', { token }), api('admin/analytics', { token })])
        setOverview(summary); setAnalytics(metrics)
      } else if (section === 'quality') {
        setQuality(await api('admin/quality', { token })); setItems([])
      } else if (section === 'trips') {
        const suffix = query.trim() ? `?q=${encodeURIComponent(query.trim())}` : ''
        setItems(await api(`admin/trips${suffix}`, { token }))
      } else if (section === 'exports') {
        setItems([])
      } else if (section === 'community') {
        setCommunityQueue(await api('admin/community', { token })); setItems([])
      } else if (section === 'integrations') {
        const [status, logs] = await Promise.all([api('explore/status', { token }), api('admin/integrations', { token })])
        setIntegrations({ status, logs }); setItems(logs)
      } else {
        const path = section === 'users' ? 'admin/users' : section === 'reviews' ? 'admin/reviews' : section === 'actions' ? 'admin/actions' : `admin/${section}`
        const suffix = query.trim() && ['users', 'places', 'glossary', 'badges', 'stamps', 'events'].includes(section) ? `?q=${encodeURIComponent(query.trim())}` : ''
        setItems(await api(`${path}${suffix}`, { token }))
      }
    } catch (failure) { setError(failure.message) }
    finally { setBusy(false) }
  }, [section, token, query])

  useEffect(() => {
    const timer = window.setTimeout(() => { void load() }, 0)
    return () => window.clearTimeout(timer)
  }, [load])

  async function mutate(path, method, body, success) {
    setBusy(true); setError(''); setNotice('')
    try { await api(path, { token, method, body }); setNotice(success); setEditing(null); await load() }
    catch (failure) { setError(failure.message) }
    finally { setBusy(false) }
  }

  function submitForm(event) {
    event.preventDefault()
    const data = Object.fromEntries(new FormData(event.currentTarget))
    for (const [key, , type] of fields[section] ?? []) {
      if (type === 'checkbox') data[key] = event.currentTarget.elements[key].checked
      else if (type === 'number' && data[key] !== '') data[key] = Number(data[key])
      else if (type === 'date' && !data[key]) delete data[key]
    }
    const method = editing?.slug ? 'PATCH' : 'POST'
    const path = editing?.slug ? `admin/${section}/${encodeURIComponent(editing.slug)}` : `admin/${section}`
    void mutate(path, method, data, `${labels[section]} ${method === 'POST' ? 'creado' : 'actualizado'}.`)
  }

  function remove(item, entity = section) {
    const label = item.name || item.title || item.expression || item.display_name || item.email || item.place_name || item.id
    if (!window.confirm(`¿Eliminar «${label}»? Esta acción no se puede deshacer.`)) return
    const path = entity === 'users' ? `admin/users/${item.id}` : entity === 'reviews' ? `admin/reviews/${item.id}` : `admin/${entity}/${encodeURIComponent(item.slug)}`
    void mutate(path, 'DELETE', undefined, 'Registro eliminado.')
  }

  function moderate(review, status) {
    void mutate(`admin/reviews/${review.id}`, 'PATCH', { status, moderationNote: review.moderation_note || '' }, `Reseña marcada como ${status}.`)
  }

  async function exportCsv(collection) {
    setBusy(true); setError('')
    try {
      const response = await fetch(`/api/admin/export/${collection}.csv`, { headers: { Authorization: `Bearer ${token}` } })
      if (!response.ok) throw new Error((await response.json().catch(() => null))?.error || 'No se pudo descargar el CSV.')
      const url = URL.createObjectURL(await response.blob())
      const link = document.createElement('a'); link.href = url; link.download = `rutea-${collection}.csv`; link.click(); URL.revokeObjectURL(url)
      setNotice(`Archivo de ${labels[collection]} descargado.`)
    } catch (failure) { setError(failure.message) }
    finally { setBusy(false) }
  }

  async function saveTrip(event) {
    event.preventDefault()
    const data = Object.fromEntries(new FormData(event.currentTarget))
    await mutate(`admin/trips/${tripEditing.id}`, 'PATCH', data, 'Viaje actualizado.')
    setTripEditing(null)
  }

  function deleteTrip(trip) {
    if (!window.confirm(`¿Eliminar el viaje «${trip.title}» y sus paradas, gastos y equipaje? Esta acción no se puede deshacer.`)) return
    void mutate(`admin/trips/${trip.id}`, 'DELETE', undefined, 'Viaje eliminado.')
  }

  function moderateCommunity(kind, item, status) {
    void mutate(`admin/community/${kind}/${item.id}`, 'PATCH', { status }, `Contenido actualizado: ${status}.`)
  }

  const counts = useMemo(() => overview ? [
    ['Usuarios', overview.users, Users], ['Lugares', overview.places, MapPin], ['Términos', overview.glossary, BookOpen],
    ['Eventos', overview.events, CalendarDays], ['Insignias y sellos', overview.badges + overview.stamps, ShieldCheck], ['Viajes', overview.trips, CalendarDays], ['Reportes de reseñas', overview.reports, FileText],
  ] : [], [overview])

  return <section className="admin-console" aria-labelledby="admin-title">
    <header className="admin-console-head">
      <div><p className="eyebrow"><ShieldCheck size={16} /> Consola privada · rol administrador</p><h1 id="admin-title">Administración de RUTEA</h1><p>Gestiona el contenido y las cuentas. Cada cambio queda registrado en la bitácora administrativa.</p></div>
      <button type="button" className="secondary" onClick={() => load()} disabled={busy}><RefreshCw size={16} /> Actualizar</button>
    </header>

    <div className="admin-console-layout">
      <nav className="admin-sidebar" aria-label="Secciones de administración">
        {sections.map(({ id, label, icon: Icon }) => <button type="button" key={id} className={section === id ? 'is-active' : ''} aria-current={section === id ? 'page' : undefined} onClick={() => { setSection(id); setQuery(''); setEditing(null); setNotice('') }}><Icon size={17} />{label}<ChevronDown size={13} className="admin-sidebar-arrow" /></button>)}
        <hr />
        <button type="button" onClick={() => onNavigate('moderacion')}><FileText size={17} />Cola de moderación</button>
        <button type="button" onClick={() => onNavigate('auditoria')}><Activity size={17} />Auditoría de agentes</button>
      </nav>

      <div className="admin-main">
        {error && <p className="admin-alert" role="alert">{error}</p>}
        {notice && <p className="admin-success" role="status"><Check size={16} />{notice}</p>}
        {busy && <p className="admin-loading" role="status">Guardando o cargando información…</p>}

        {section === 'overview' && <>
          <div className="admin-section-title"><div><span>Panel general</span><h2>Resumen del sistema</h2><p>Indicadores reales de uso, cuentas y catálogo.</p></div></div>
          <div className="admin-stat-grid">{counts.map(([label, value, Icon]) => <article className="admin-stat-card" key={label}><span><Icon size={18} />{label}</span><strong>{value ?? '—'}</strong></article>)}</div>
          <div className="admin-analytics-grid">
            <AnalyticsBars title="Fichas de lugares más consultadas" subtitle="Aperturas de fichas y coincidencias de búsqueda registradas desde esta versión." items={(analytics?.popularPlaces ?? []).map((item) => ({ label: item.name, value: item.activity, note: `${item.views} fichas · ${item.search_hits} resultados` }))} />
            <AnalyticsBars title="Búsquedas frecuentes" subtitle="Consultas de catálogo; se excluyen correos y números que parecen datos personales." items={(analytics?.searches ?? []).map((item) => ({ label: item.search_term, value: item.searches }))} />
            <AnalyticsBars title="Visitas registradas por mes" subtitle="Visitas guardadas en los pasaportes de la comunidad." items={(analytics?.visitsByMonth ?? []).map((item) => ({ label: new Date(`${item.month}-01T12:00:00`).toLocaleDateString('es-CR', { month: 'short', year: '2-digit' }), value: item.visits }))} />
            <AnalyticsBars title="Cuentas por rol" subtitle="Distribución actual de usuarios." items={(analytics?.usersByRole ?? []).map((item) => ({ label: item.role, value: item.total }))} />
          </div>
          <div className="admin-quick-grid"><button onClick={() => setSection('users')}><Users />Administrar cuentas<span>Roles, datos visibles y bajas</span></button><button onClick={() => setSection('places')}><MapPin />Editar catálogo<span>Altas, cambios y bajas de lugares</span></button><button onClick={() => setSection('reviews')}><FileText />Revisar contenido<span>Resolver reportes de reseñas</span></button></div>
          <div className="admin-section-title"><div><span>Actividad del equipo</span><h2>Atajos de administración</h2></div></div>
          <div className="admin-action-row"><button className="secondary" onClick={() => onNavigate('moderacion')}>Abrir moderación</button><button className="secondary" onClick={() => onNavigate('auditoria')}>Abrir bitácora de agentes</button><button className="secondary" onClick={() => setSection('integrations')}>Ver estado y llamadas de APIs</button></div>
        </>}

        {section === 'quality' && <>
          <SectionTitle title="Calidad del catálogo" subtitle="Detecta fichas sin coordenadas, pendientes de revisión o sin fuente verificable." />
          <div className="admin-stat-grid admin-quality-stats">{[
            ['Fichas totales', quality?.summary?.total, Database], ['Sin coordenadas', quality?.summary?.missing_coordinates, MapPin],
            ['Sin revisión reciente', quality?.summary?.pending_review, ClipboardCheck], ['Sin fuente', quality?.summary?.missing_sources, FileText],
          ].map(([label, value, Icon]) => <article className="admin-stat-card" key={label}><span><Icon size={18} />{label}</span><strong>{value ?? '—'}</strong></article>)}</div>
          <div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Lugar</th><th>Provincia</th><th>Coordenadas</th><th>Revisión</th><th>Fuente</th><th>Acción</th></tr></thead><tbody>
            {(quality?.places ?? []).map((place) => <tr key={place.slug}><td>{place.name}</td><td>{place.province_slug}</td><td>{place.latitude != null && place.longitude != null ? 'Completo' : 'Faltan'}</td><td>{place.reviewed_on || 'Pendiente'}</td><td>{place.missing_source ? 'Falta' : 'Registrada'}</td><td><button type="button" className="secondary" onClick={() => { setSection('places'); setQuery(place.slug) }}><Pencil size={14} />Abrir ficha</button></td></tr>)}
          </tbody></table></div>{!quality?.places?.length && !busy && <Empty text="No se detectan fichas pendientes." />}
        </>}

        {section === 'trips' && <>
          <SectionTitle title="Viajes de la comunidad" subtitle="Revisa título, propietario, fechas y paradas. Puedes corregir fechas/título o eliminar viajes; los cambios quedan auditados." />
          <SearchBox query={query} setQuery={setQuery} placeholder="Buscar por viaje o correo del propietario" />
          <div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Viaje</th><th>Propietario</th><th>Fechas</th><th>Paradas</th><th>Acciones</th></tr></thead><tbody>
            {items.map((trip) => <tr key={trip.id}><td>{tripEditing?.id === trip.id ? <form id={`trip-${trip.id}`} onSubmit={saveTrip} className="admin-trip-edit"><input name="title" defaultValue={trip.title} minLength={2} maxLength={120} required aria-label="Título del viaje" /><input name="startDate" type="date" defaultValue={String(trip.start_date).slice(0,10)} required aria-label="Fecha inicial" /><input name="endDate" type="date" defaultValue={String(trip.end_date).slice(0,10)} required aria-label="Fecha final" /></form> : trip.title}</td><td>{trip.display_name}<small className="admin-trip-owner">{trip.email}</small></td><td>{String(trip.start_date).slice(0,10)} — {String(trip.end_date).slice(0,10)}</td><td>{trip.stops}</td><td><div className="admin-table-actions">{tripEditing?.id === trip.id ? <><button type="submit" form={`trip-${trip.id}`} disabled={busy}><Check size={14} />Guardar</button><button type="button" className="secondary" onClick={() => setTripEditing(null)}>Cancelar</button></> : <button type="button" className="secondary" onClick={() => setTripEditing(trip)}><Pencil size={14} />Editar</button>}<button type="button" className="admin-delete" onClick={() => deleteTrip(trip)}><Trash2 size={14} />Eliminar</button></div></td></tr>)}
          </tbody></table></div>{!items.length && !busy && <Empty text="No hay viajes para mostrar." />}
        </>}

        {section === 'exports' && <>
          <SectionTitle title="Exportar datos del catálogo" subtitle="Descarga registros administrativos en CSV compatible con Excel. Los archivos no contienen credenciales." />
          <div className="admin-export-grid">{exportCollections.map(([id, title, description]) => <article className="admin-export-card" key={id}><Database size={22} /><h3>{title}</h3><p>{description}</p><button type="button" disabled={busy} onClick={() => void exportCsv(id)}><Download size={15} />Descargar CSV</button></article>)}</div>
        </>}

        {section === 'community' && <>
          <SectionTitle title="Moderación de la comunidad" subtitle="Revisa rutas, fotos públicas, correcciones factuales y reclamos de negocios. Los documentos se auditan; la identificación comercial aparece parcialmente oculta." />
          <CommunityQueue title="Rutas compartidas" kind="route" items={communityQueue?.routes} onModerate={moderateCommunity} />
          <CommunityQueue title="Fotos públicas" kind="photo" items={communityQueue?.photos} onModerate={moderateCommunity} />
          <CommunityQueue title="Correcciones de fichas" kind="correction" items={communityQueue?.corrections} onModerate={moderateCommunity} />
          <CommunityQueue title="Reclamos de negocios" kind="claim" items={communityQueue?.claims} onModerate={moderateCommunity} />
          {communityQueue && !Object.values(communityQueue).some((rows) => rows.length) && <Empty text="La cola de moderación está al día." />}
        </>}

        {section === 'users' && <>
          <SectionTitle title="Cuentas de usuario" subtitle="Busca cuentas, asigna roles o elimina una cuenta. La contraseña y los tokens nunca se muestran." />
          <SearchBox query={query} setQuery={setQuery} placeholder="Buscar por nombre o correo" />
          <div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Persona</th><th>Correo</th><th>Verificación</th><th>Rol</th><th>Acciones</th></tr></thead><tbody>
            {items.map((user) => <UserRow key={user.id} user={user} busy={busy} onSave={(role, displayName) => void mutate(`admin/users/${user.id}`, 'PATCH', { role, displayName }, 'Cuenta actualizada.')} onDelete={() => remove(user, 'users')} />)}
          </tbody></table></div>
          {!items.length && !busy && <Empty text="No hay cuentas para esta búsqueda." />}
        </>}

        {fields[section] && <>
          <SectionTitle title={`Administrar ${labels[section].toLowerCase()}`} subtitle={collectionSubtitle(section)} action={<button type="button" onClick={() => setEditing({})}><Plus size={16} />Nuevo registro</button>} />
          <SearchBox query={query} setQuery={setQuery} placeholder={`Buscar en ${labels[section].toLowerCase()}`} />
          {editing && <Editor section={section} item={editing} busy={busy} onCancel={() => setEditing(null)} onSubmit={submitForm} />}
          <div className="admin-record-grid">{items.map((item) => <article className="admin-record" key={item.slug}>
            <div><p className="admin-record-kicker">{item.slug}</p><h3>{item.name || item.title || item.expression}</h3><p>{item.visit_notes || item.usage_notes || item.description || item.metric || item.collection || item.start_date || 'Registro del catálogo'}</p></div>
            <div className="admin-record-actions"><button className="secondary" onClick={() => setEditing(item)}><Pencil size={15} />Editar</button><button className="admin-delete" onClick={() => remove(item)} aria-label={`Eliminar ${item.name || item.title || item.expression}`}><Trash2 size={15} />Eliminar</button></div>
          </article>)}</div>
          {!items.length && !busy && <Empty text="Aún no hay registros en esta sección." />}
        </>}

        {section === 'reviews' && <>
          <SectionTitle title="Reseñas y reportes" subtitle="Aprueba, oculta o elimina reseñas reportadas por la comunidad." />
          <div className="admin-record-grid">{items.map((review) => <article className="admin-record" key={review.id}>
            <div><p className="admin-record-kicker">{review.place_name} · {review.rating}/5 · {review.reports} reportes</p><h3>{review.display_name} <small>({review.status})</small></h3><p>{review.comment}</p><small>{review.email}</small></div>
            <div className="admin-record-actions"><button className="secondary" onClick={() => moderate(review, 'aprobada')}><Check size={15} />Aprobar</button><button className="secondary" onClick={() => moderate(review, 'oculta')}>Ocultar</button><button className="admin-delete" onClick={() => remove(review, 'reviews')}><Trash2 size={15} />Eliminar</button></div>
          </article>)}</div>{!items.length && !busy && <Empty text="No hay reseñas que mostrar." />}
        </>}

        {section === 'integrations' && <>
          <SectionTitle title="Integraciones y servicios" subtitle="La configuración indica variables presentes; la actividad depende de que el proveedor responda." />
          <div className="admin-integration-grid">{Object.entries(integrationLabels).map(([key, label]) => {
            const item = integrations?.status?.apis?.[key]
            if (!item) return null
            return <article className="admin-integration" key={key}><span className={`admin-status-dot ${item.configured && item.active ? 'is-on' : ''}`} /><div><strong>{label}</strong><p>{item.configured ? 'Configurada' : 'Faltan variables'} · {item.active ? 'Módulo activo' : 'Inactiva'}{item.missing?.length ? ` · Falta ${item.missing.join(', ')}` : ''}</p></div></article>
          })}</div>
          <SectionTitle title="Llamadas recientes" subtitle="Últimas solicitudes registradas por el backend." />
          <LogTable items={items} />
        </>}

        {section === 'actions' && <><SectionTitle title="Bitácora administrativa" subtitle="Historial reciente de operaciones con actor, tipo de cambio y registro afectado." /><div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Fecha</th><th>Administrador</th><th>Acción</th><th>Sección</th><th>Registro</th></tr></thead><tbody>{items.map((row) => <tr key={row.id}><td>{new Date(row.created_at).toLocaleString('es-CR')}</td><td>{row.actor_name || row.actor_email || 'Cuenta eliminada'}</td><td>{row.action}</td><td>{row.entity}</td><td>{row.entity_id}</td></tr>)}</tbody></table></div>{!items.length && !busy && <Empty text="Aún no hay acciones registradas." />}</>}
      </div>
    </div>
  </section>
}

function SectionTitle({ title, subtitle, action }) { return <div className="admin-section-title"><div><span>Administración de RUTEA</span><h2>{title}</h2><p>{subtitle}</p></div>{action}</div> }
function AnalyticsBars({ title, subtitle, items }) {
  const max = Math.max(1, ...items.map((item) => Number(item.value) || 0))
  return <section className="admin-chart"><header><h3>{title}</h3><p>{subtitle}</p></header>{items.length ? <ol>{items.map((item, index) => <li key={`${item.label}-${index}`}><div className="admin-chart-label"><span title={item.label}>{item.label}</span><strong>{item.value}{item.note ? <small> · {item.note}</small> : null}</strong></div><div className="admin-chart-track"><span style={{ width: `${Math.max(3, (Number(item.value) / max) * 100)}%` }} /></div></li>)}</ol> : <p className="admin-chart-empty">Aún no hay datos registrados.</p>}</section>
}
function CommunityQueue({ title, kind, items = [], onModerate }) {
  const decisions = kind === 'route' || kind === 'photo' ? [['aprobada','Aprobar'],['oculta','Ocultar']] : [['aprobada','Aprobar'],['rechazada','Rechazar']]
  if (!items.length) return null
  const description = (item) => ({
    route: `${item.theme} · ${item.duration_days} días · ${item.summary}`,
    photo: `${item.caption} · ${item.place_name}`,
    correction: `${item.field_area} · ${item.details}`,
    claim: `${item.place_name} · ${item.contact_note} · identificación termina en ${item.legal_id_last4}`,
  })[kind](item)
  return <section className="admin-community-group"><h3>{title}<span>{items.length}</span></h3><div className="admin-record-grid">{items.map((item) => <article className="admin-record" key={item.id}>
    {kind === 'photo' && <img className="admin-community-photo" src={item.image_url} alt={`Foto propuesta para ${item.place_name}`} loading="lazy" />}
    <div><p className="admin-record-kicker">{item.place_name || item.province_slug || kind} · {item.author_name || item.requester_name || 'Comunidad'}</p><h4>{item.title || item.place_name || 'Aporte comunitario'}</h4><p>{description(item)}</p>{item.source_url && <a href={item.source_url} target="_blank" rel="noreferrer">Consultar fuente aportada</a>}{item.proposed_website && <a href={item.proposed_website} target="_blank" rel="noreferrer">Sitio del negocio</a>}</div>
    <div className="admin-record-actions">{decisions.map(([status,label]) => <button type="button" className={status === 'oculta' || status === 'rechazada' ? 'secondary' : ''} key={status} onClick={() => onModerate(kind,item,status)}>{label}</button>)}</div>
  </article>)}</div></section>
}
function SearchBox({ query, setQuery, placeholder }) { return <label className="admin-search"><Search size={16} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder={placeholder} /><span>Hasta 300 registros</span></label> }
function Empty({ text }) { return <div className="admin-empty"><Database size={22} /><p>{text}</p></div> }
function collectionSubtitle(section) { return ({ places: 'Edita la ficha editorial, ubicación y metadatos del catálogo.', glossary: 'Mantén las definiciones y su fuente enlazada.', badges: 'Administra logros calculados por visitas, cantones o provincias.', stamps: 'Configura sellos visuales, rareza, colección y requisitos.', events: 'Gestiona la agenda cultural y sus fuentes.' })[section] }

function UserRow({ user, busy, onSave, onDelete }) {
  const [role, setRole] = useState(user.role)
  const [name, setName] = useState(user.display_name)
  return <tr><td><input className="admin-inline-input" value={name} onChange={(event) => setName(event.target.value)} aria-label={`Nombre de ${user.email}`} /></td><td>{user.email}</td><td><span className={`admin-chip ${user.email_verified_at ? 'is-verified' : ''}`}>{user.email_verified_at ? 'Verificado' : 'Pendiente'}</span></td><td><select value={role} onChange={(event) => setRole(event.target.value)} aria-label={`Rol de ${user.email}`}><option value="traveler">Viajero</option><option value="business">Negocio</option><option value="moderator">Moderador</option><option value="auditor">Auditor</option><option value="admin">Administrador</option></select></td><td><div className="admin-table-actions"><button className="secondary" disabled={busy} onClick={() => onSave(role, name)} aria-label={`Guardar cambios de ${user.email}`}><Check size={15} />Guardar</button><button className="admin-delete" disabled={busy} onClick={onDelete} aria-label={`Eliminar cuenta ${user.email}`}><Trash2 size={15} /></button></div></td></tr>
}

function Editor({ section, item, busy, onCancel, onSubmit }) {
  return <form className="admin-editor" onSubmit={onSubmit}><header><div><p>{item.slug ? 'Editar ficha' : 'Alta nueva'}</p><h3>{item.name || item.title || item.expression || (item.slug ? item.slug : 'Nuevo registro')}</h3></div><button type="button" className="icon-button" onClick={onCancel} aria-label="Cerrar editor"><X size={17} /></button></header>
    <div className="admin-editor-fields">{fields[section].map(([key, label, type, required]) => {
      const value = item[key]
      if (type === 'checkbox') return <label key={key} className="admin-checkbox"><input name={key} type="checkbox" defaultChecked={Boolean(value)} />{label}</label>
      const [kind, options] = type.startsWith('select:') ? ['select', type.slice(7).split(',')] : [type]
      return <label key={key} className={kind === 'textarea' ? 'is-wide' : ''}>{label}{kind === 'select' ? <select name={key} defaultValue={value ?? options[0]} required={required}>{options.map((option) => <option key={option}>{option}</option>)}</select> : kind === 'textarea' ? <textarea name={key} rows={3} defaultValue={value ?? ''} required={required} /> : <input name={key} type={kind} defaultValue={value == null ? '' : String(value)} required={required} disabled={key === 'slug' && Boolean(item.slug)} />}</label>
    })}</div>
    <footer><button type="button" className="secondary" onClick={onCancel}>Cancelar</button><button disabled={busy}><Check size={15} />{item.slug ? 'Guardar cambios' : 'Crear registro'}</button></footer>
  </form>
}

function LogTable({ items }) { return <div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Hora</th><th>Servicio</th><th>Ruta</th><th>Estado</th><th>ms</th></tr></thead><tbody>{items.map((row) => <tr key={row.id}><td>{row.fecha ? new Date(row.fecha).toLocaleString('es-CR') : '—'}</td><td>{row.api}</td><td>{row.endpoint}</td><td><span className="admin-chip">{row.status}</span></td><td>{row.ms}</td></tr>)}</tbody></table>{!items.length && <Empty text="No hay llamadas registradas." />}</div> }
