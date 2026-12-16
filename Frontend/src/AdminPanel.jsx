import { useCallback, useEffect, useMemo, useState } from 'react'
import { createPortal } from 'react-dom'
import {
  Activity,
  ArrowLeft,
  Award,
  BookOpen,
  CalendarDays,
  Camera,
  Check,
  CheckCircle2,
  ClipboardCheck,
  ClipboardList,
  Compass,
  Database,
  Download,
  FileText,
  Flag,
  MapPin,
  Menu,
  Pencil,
  Plus,
  RefreshCw,
  Route,
  Search,
  ShieldCheck,
  Stamp,
  Trash2,
  Users,
  X,
} from 'lucide-react'
import { api } from './services/api'
import Moderation from './Moderation'
import Audit from './Audit'
import AdminCalendar from './AdminCalendar'
import Pagination from './Pagination'
import { CUSTOM_STAMPS, resolveStampImage } from './data/sellosManifest'
import {
  AnimatedAreaChart,
  AnimatedBarChart,
  AnimatedDonutChart,
  AnimatedNumber,
  AnimatedRadialGauge,
  KpiSparkline,
} from './AdminCharts'
import './AdminPanel.css'

const NAV_GROUPS = [
  {
    title: 'General',
    items: [
      { id: 'overview', label: 'Resumen', icon: Activity },
      { id: 'calendar', label: 'Calendario CR', icon: CalendarDays },
      { id: 'quality', label: 'Calidad del catálogo', icon: ClipboardCheck },
    ],
  },
  {
    title: 'Catálogo',
    items: [
      { id: 'places', label: 'Lugares', icon: MapPin },
      { id: 'stamps', label: 'Sellos', icon: Stamp },
      { id: 'badges', label: 'Insignias', icon: Award },
      { id: 'events', label: 'Eventos', icon: CalendarDays },
      { id: 'glossary', label: 'Glosario', icon: BookOpen },
    ],
  },
  {
    title: 'Comunidad',
    items: [
      { id: 'users', label: 'Usuarios', icon: Users },
      { id: 'reviews', label: 'Reseñas', icon: FileText },
      { id: 'community', label: 'Comunidad', icon: Camera },
      { id: 'trips', label: 'Viajes', icon: Route },
    ],
  },
  {
    title: 'Sistema',
    items: [
      { id: 'moderation', label: 'Moderación', icon: ShieldCheck },
      { id: 'audit', label: 'Auditoría', icon: Activity },
      { id: 'integrations', label: 'Integraciones', icon: Database },
      { id: 'actions', label: 'Bitácora admin', icon: ClipboardList },
      { id: 'exports', label: 'Exportar datos', icon: Download },
    ],
  },
]

const labels = {
  users: 'Usuarios',
  places: 'Lugares',
  glossary: 'Glosario',
  badges: 'Insignias',
  stamps: 'Sellos coleccionables',
  events: 'Eventos culturales',
}

const fields = {
  places: [
    ['slug', 'Identificador', 'text', true],
    ['name', 'Nombre', 'text', true],
    ['province_slug', 'Provincia (slug)', 'text', true],
    ['canton_code', 'Código de cantón', 'number'],
    ['category', 'Categoría', 'select:nature,culture,restaurant,lodging'],
    ['subtype', 'Tipo de lugar', 'text'],
    ['address', 'Dirección', 'text'],
    ['visit_notes', 'Descripción y notas', 'textarea', true],
    ['latitude', 'Latitud', 'number'],
    ['longitude', 'Longitud', 'number'],
    ['hours', 'Horario', 'text'],
    ['services', 'Servicios (separados por coma)', 'text'],
    ['evidence_kind', 'Tipo de registro', 'select:editorial,openstreetmap'],
    ['reviewed_on', 'Revisado el', 'date'],
  ],
  glossary: [
    ['slug', 'Identificador', 'text', true],
    ['expression', 'Término', 'text', true],
    ['language', 'Idioma', 'text', true],
    ['province_slug', 'Provincia (slug, opcional)', 'text'],
    ['usage_notes', 'Definición y uso', 'textarea', true],
    ['source_url', 'URL de fuente', 'url', true],
    ['reviewed_on', 'Revisado el', 'date'],
  ],
  badges: [
    ['slug', 'Identificador', 'text', true],
    ['name', 'Nombre', 'text', true],
    ['metric', 'Métrica', 'select:places,cantons,provinces', true],
    ['threshold', 'Meta', 'number', true],
  ],
  stamps: [
    ['slug', 'Identificador', 'text', true],
    ['title', 'Título del sello', 'text', true],
    ['description', 'Descripción', 'textarea', true],
    ['collection', 'Colección', 'select:emblematicos,exploracion,naturaleza,clima,movimiento,fauna,compania,gastronomia,cultura,transporte,especiales,secretos,sostenibilidad', true],
    ['rarity', 'Rareza', 'select:common,uncommon,rare,legendary', true],
    ['shape', 'Forma', 'select:circle,scalloped,postage,customs,triangle'],
    ['tone', 'Tono', 'select:forest,moss,lagoon,terracotta,earth,night'],
    ['condition_type', 'Tipo de condición', 'text', true],
    ['condition_key', 'Clave de condición', 'text'],
    ['threshold', 'Umbral', 'number', true],
    ['is_secret', 'Sello secreto', 'checkbox'],
  ],
  events: [
    ['slug', 'Identificador', 'text', true],
    ['title', 'Nombre del evento', 'text', true],
    ['category', 'Categoría', 'select:concert,festival,fair,exhibition,culture,family,nature,community', true],
    ['province_slug', 'Provincia (slug)', 'text'],
    ['canton_code', 'Código de cantón', 'number'],
    ['venue', 'Lugar', 'text', true],
    ['address', 'Dirección', 'text'],
    ['start_date', 'Fecha de inicio', 'date', true],
    ['end_date', 'Fecha de cierre', 'date', true],
    ['is_free', 'Entrada gratuita', 'checkbox'],
    ['price_notes', 'Precio / notas', 'text'],
    ['family_friendly', 'Apto para familias', 'checkbox'],
    ['description', 'Descripción', 'textarea', true],
    ['source_name', 'Fuente', 'text', true],
    ['source_url', 'URL de fuente', 'url', true],
    ['reviewed_on', 'Revisado el', 'date'],
  ],
}

const integrationLabels = {
  nagerDate: ['Feriados · Nager.Date', 'Calendario oficial de feriados nacionales de Costa Rica.'],
  nasaEonet: ['Eventos naturales · NASA EONET', 'Monitoreo en vivo de alertas volcánicas y fenómenos naturales.'],
  wikimedia: ['Guías · Wikivoyage / Wikipedia', 'Contexto cultural y referencias abiertas para destinos.'],
  unsplash: ['Fotos · Unsplash', 'Imágenes ilustrativas de respaldo para encabezados.'],
  pexels: ['Fotos · Pexels', 'Galería ilustrativa complementaria con atribución.'],
  webPush: ['Notificaciones · VAPID', 'Alertas push voluntarias de pasaporte y viajes.'],
  googleOAuth: ['Acceso · Google', 'Autenticación OAuth 2.0 verificada con cuentas de Google.'],
  iucn: ['Conservación · IUCN', 'Estado de conservación de especies de flora y fauna.'],
  protectedPlanet: ['Áreas protegidas · Protected Planet', 'Límites y categorías de parques y reservas naturales.'],
  xenoCanto: ['Cantos · Xeno-canto', 'Registros sonoros de aves de Costa Rica.'],
}

const exportCollections = [
  ['places', 'Lugares', 'Fichas, ubicación y fuentes', MapPin],
  ['events', 'Eventos', 'Agenda cultural y fechas', CalendarDays],
  ['glossary', 'Glosario', 'Términos y definiciones', BookOpen],
  ['badges', 'Insignias', 'Metas y condiciones', Award],
  ['stamps', 'Sellos', 'Colecciones y rarezas', Stamp],
]

const CATEGORY_BADGES = {
  nature: { label: 'Naturaleza', cls: 'is-nature' },
  culture: { label: 'Cultura', cls: 'is-culture' },
  restaurant: { label: 'Gastronomía', cls: 'is-food' },
  lodging: { label: 'Hospedaje', cls: 'is-lodging' },
}

const STAMP_RARITY_BADGES = {
  common: { label: 'Común', cls: 'is-neutral' },
  uncommon: { label: 'Poco común', cls: 'is-mint' },
  rare: { label: 'Raro', cls: 'is-culture' },
  legendary: { label: 'Legendario', cls: 'is-food' },
}

const STAMP_COLLECTION_LABELS = {
  emblematicos: 'Emblemáticos',
  exploracion: 'Exploración',
  naturaleza: 'Naturaleza',
  clima: 'Clima',
  movimiento: 'Movimiento',
  fauna: 'Fauna',
  compania: 'Compañía',
  gastronomia: 'Gastronomía',
  cultura: 'Cultura',
  transporte: 'Transporte',
  especiales: 'Especiales',
  secretos: 'Secretos',
  sostenibilidad: 'Sostenibilidad',
}

const STAMP_IMAGE_BY_SLUG = new Map(CUSTOM_STAMPS.map((s) => [s.id, s.src]))
const ADMIN_PAGE_SIZE = 12

const COMMUNITY_TABS = [
  { id: 'photo', key: 'photos', label: 'Fotos comunitarias' },
  { id: 'route', key: 'routes', label: 'Rutas compartidas' },
  { id: 'correction', key: 'corrections', label: 'Correcciones' },
  { id: 'claim', key: 'claims', label: 'Reclamos' },
]

function actionTone(action) {
  const normalized = String(action || '').toLowerCase()
  if (/delete|elimin|remov/.test(normalized)) return 'is-danger'
  if (/create|crea|post|insert/.test(normalized)) return 'is-forest'
  if (/approv|aprob/.test(normalized)) return 'is-mint'
  return 'is-teal'
}

function getInitials(name) {
  const parts = String(name || 'AD').trim().split(/\s+/).filter(Boolean)
  return (parts[0]?.[0] || 'A').toUpperCase() + (parts[1]?.[0] || parts[0]?.[1] || 'D').toUpperCase()
}

export default function AdminPanel({ token, onNavigate }) {
  const [section, setSection] = useState('overview')
  const [overview, setOverview] = useState(null)
  const [analytics, setAnalytics] = useState(null)
  const [quality, setQuality] = useState(null)
  const [communityQueue, setCommunityQueue] = useState(null)
  const [communityTab, setCommunityTab] = useState('photo')
  const [items, setItems] = useState([])
  const [integrations, setIntegrations] = useState(null)
  const [query, setQuery] = useState('')
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [editing, setEditing] = useState(null)
  const [tripEditing, setTripEditing] = useState(null)
  const [navOpen, setNavOpen] = useState(false)
  const [calendarKey, setCalendarKey] = useState(0)
  const [stampCollectionFilter, setStampCollectionFilter] = useState('all')
  const [tablePage, setTablePage] = useState(1)

  const load = useCallback(async () => {
    setBusy(true)
    setError('')
    try {
      if (section === 'overview') {
        const [summary, metrics, qual] = await Promise.all([
          api('admin/overview', { token }),
          api('admin/analytics', { token }),
          api('admin/quality', { token }).catch(() => null),
        ])
        setOverview(summary)
        setAnalytics(metrics)
        if (qual) setQuality(qual)
      } else if (section === 'quality') {
        setQuality(await api('admin/quality', { token }))
        setItems([])
      } else if (section === 'trips') {
        const suffix = query.trim() ? `?q=${encodeURIComponent(query.trim())}` : ''
        setItems(await api(`admin/trips${suffix}`, { token }))
      } else if (section === 'exports' || section === 'calendar') {
        setItems([])
      } else if (section === 'community') {
        setCommunityQueue(await api('admin/community', { token }))
        setItems([])
      } else if (section === 'integrations') {
        const [status, logs] = await Promise.all([
          api('explore/status', { token }),
          api('admin/integrations', { token }),
        ])
        setIntegrations({ status, logs })
        setItems(logs)
      } else {
        const path = section === 'users'
          ? 'admin/users'
          : section === 'reviews'
            ? 'admin/reviews'
            : section === 'actions'
              ? 'admin/actions'
              : `admin/${section}`
        const suffix = query.trim() && ['users', 'places', 'glossary', 'badges', 'stamps', 'events'].includes(section)
          ? `?q=${encodeURIComponent(query.trim())}`
          : ''
        setItems(await api(`${path}${suffix}`, { token }))
      }
    } catch (failure) {
      setError(failure.message)
    } finally {
      setBusy(false)
    }
  }, [section, token, query])

  useEffect(() => {
    const timer = window.setTimeout(() => { void load() }, 0)
    return () => window.clearTimeout(timer)
  }, [load])

  useEffect(() => {
    if (!editing) return undefined
    const onKeyDown = (event) => {
      if (event.key === 'Escape') setEditing(null)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [editing])

  async function mutate(path, method, body, success) {
    setBusy(true)
    setError('')
    setNotice('')
    try {
      await api(path, { token, method, body })
      setNotice(success)
      setEditing(null)
      if (section === 'calendar') setCalendarKey((k) => k + 1)
      await load()
    } catch (failure) {
      setError(failure.message)
    } finally {
      setBusy(false)
    }
  }

  function submitForm(event) {
    event.preventDefault()
    const targetSection = editing?.__targetSection || section
    const data = Object.fromEntries(new FormData(event.currentTarget))
    for (const [key, , type] of fields[targetSection] ?? []) {
      if (type === 'checkbox') data[key] = event.currentTarget.elements[key].checked
      else if (type === 'number' && data[key] !== '') data[key] = Number(data[key])
      else if (type === 'date' && !data[key]) delete data[key]
    }
    const method = editing?.slug ? 'PATCH' : 'POST'
    const path = editing?.slug ? `admin/${targetSection}/${encodeURIComponent(editing.slug)}` : `admin/${targetSection}`
    void mutate(path, method, data, `${labels[targetSection]} ${method === 'POST' ? 'creado' : 'actualizado'}.`)
  }

  function remove(item, entity = section) {
    const label = item.name || item.title || item.expression || item.display_name || item.email || item.place_name || item.id
    if (!window.confirm(`¿Eliminar «${label}»? Esta acción no se puede deshacer.`)) return
    const path = entity === 'users'
      ? `admin/users/${item.id}`
      : entity === 'reviews'
        ? `admin/reviews/${item.id}`
        : `admin/${entity}/${encodeURIComponent(item.slug)}`
    void mutate(path, 'DELETE', undefined, 'Registro eliminado.')
  }

  function moderate(review, status) {
    void mutate(`admin/reviews/${review.id}`, 'PATCH', { status, moderationNote: review.moderation_note || '' }, `Reseña marcada como ${status}.`)
  }

  async function exportCsv(collection) {
    setBusy(true)
    setError('')
    try {
      const response = await fetch(`/api/admin/export/${collection}.csv`, { headers: { Authorization: `Bearer ${token}` } })
      if (!response.ok) throw new Error((await response.json().catch(() => null))?.error || 'No se pudo descargar el CSV.')
      const url = URL.createObjectURL(await response.blob())
      const link = document.createElement('a')
      link.href = url
      link.download = `rutea-${collection}.csv`
      link.click()
      URL.revokeObjectURL(url)
      setNotice(`Archivo de ${labels[collection]} descargado.`)
    } catch (failure) {
      setError(failure.message)
    } finally {
      setBusy(false)
    }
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

  const counts = useMemo(() => (overview ? [
    { label: 'Usuarios', value: overview.users, icon: Users, tone: 'mint', badge: 'Activos' },
    { label: 'Lugares documentados', value: overview.places, icon: MapPin, tone: 'sky', badge: 'Catálogo' },
    { label: 'Sellos e insignias', value: (overview.badges ?? 0) + (overview.stamps ?? 0), icon: Stamp, tone: 'lime', badge: 'Pasaporte' },
    { label: 'Eventos culturales', value: overview.events, icon: CalendarDays, tone: 'sky', badge: 'Agenda' },
    { label: 'Viajes activos', value: overview.trips, icon: Compass, tone: 'mint', badge: 'Rutas' },
    { label: 'Reportes pendientes', value: overview.reports, icon: Flag, tone: 'danger', badge: (overview.reports ?? 0) > 0 ? 'Requiere revisión' : 'Al día' },
  ] : []), [overview])

  const qualityMetrics = useMemo(() => {
    const total = Math.max(1, quality?.summary?.total ?? 0)
    const hasCoords = Math.max(0, total - (quality?.summary?.missing_coordinates ?? 0))
    const reviewed = Math.max(0, total - (quality?.summary?.pending_review ?? 0))
    const hasSources = Math.max(0, total - (quality?.summary?.missing_sources ?? 0))
    const pct = (val) => Math.round((val / total) * 100)
    return {
      total: quality?.summary?.total ?? 0,
      rows: [
        { label: 'Coordenadas verificadas', count: hasCoords, pct: pct(hasCoords), tone: 'forest', note: `${hasCoords} de ${quality?.summary?.total ?? 0} fichas ubicadas en mapa` },
        { label: 'Revisión editorial al día', count: reviewed, pct: pct(reviewed), tone: 'teal', note: `${reviewed} de ${quality?.summary?.total ?? 0} fichas revisadas` },
        { label: 'Fuentes documentadas', count: hasSources, pct: pct(hasSources), tone: 'moss', note: `${hasSources} de ${quality?.summary?.total ?? 0} fichas respaldadas` },
      ],
      overall: Math.round((pct(hasCoords) + pct(reviewed) + pct(hasSources)) / 3),
    }
  }, [quality])

  const totalCommunityPending = useMemo(() => {
    if (!communityQueue) return 0
    return Object.values(communityQueue).reduce((acc, rows) => acc + (rows?.length || 0), 0)
  }, [communityQueue])

  const stampCollectionCounts = useMemo(() => {
    if (section !== 'stamps') return []
    const countsMap = new Map()
    for (const item of items) {
      const key = item.collection || 'especiales'
      countsMap.set(key, (countsMap.get(key) || 0) + 1)
    }
    return [...countsMap.entries()].sort((a, b) => b[1] - a[1])
  }, [section, items])

  const visibleItems = useMemo(() => {
    if (section === 'stamps' && stampCollectionFilter !== 'all') {
      return items.filter((item) => item.collection === stampCollectionFilter)
    }
    return items
  }, [section, items, stampCollectionFilter])

  const safeTablePage = Math.min(
    Math.max(1, tablePage),
    Math.max(1, Math.ceil(visibleItems.length / ADMIN_PAGE_SIZE)),
  )

  const pagedItems = useMemo(() => {
    const start = (safeTablePage - 1) * ADMIN_PAGE_SIZE
    return visibleItems.slice(start, start + ADMIN_PAGE_SIZE)
  }, [visibleItems, safeTablePage])

  const qualityPlaces = useMemo(() => quality?.places ?? [], [quality])
  const safeQualityPage = Math.min(
    Math.max(1, tablePage),
    Math.max(1, Math.ceil(qualityPlaces.length / ADMIN_PAGE_SIZE)),
  )
  const pagedQualityPlaces = useMemo(() => {
    const start = (safeQualityPage - 1) * ADMIN_PAGE_SIZE
    return qualityPlaces.slice(start, start + ADMIN_PAGE_SIZE)
  }, [qualityPlaces, safeQualityPage])

  const integrationStats = useMemo(() => {
    const entries = Object.entries(integrationLabels)
      .map(([key]) => integrations?.status?.apis?.[key])
      .filter(Boolean)
    const activeCount = entries.filter((item) => item.configured && item.active).length
    const missingCount = Math.max(0, entries.length - activeCount)
    const logs = integrations?.logs ?? []
    const latencyByService = Object.values(
      logs.reduce((acc, row) => {
        const key = row.api || 'servicio'
        if (!acc[key]) acc[key] = { label: key, totalMs: 0, count: 0 }
        acc[key].totalMs += Number(row.ms) || 0
        acc[key].count += 1
        return acc
      }, {}),
    )
      .map((item) => ({
        label: item.label,
        value: Math.round(item.totalMs / Math.max(1, item.count)),
        note: `${item.count} ${item.count === 1 ? 'llamada' : 'llamadas'} · ms`,
      }))
      .sort((a, b) => b.value - a.value)
    return {
      total: entries.length,
      activeCount,
      missingCount,
      segments: [
        { key: 'traveler', label: 'Activas', value: activeCount, color: '#10B981' },
        { key: 'auditor', label: 'Sin clave', value: missingCount, color: '#F59E0B' },
      ].filter((s) => s.value > 0),
      latencyByService,
    }
  }, [integrations])

  return (
    <section className={`adm-shell${navOpen ? ' is-nav-open' : ''}`} aria-labelledby="admin-title">
      {navOpen && (
        <div
          className="adm-sidebar-backdrop"
          aria-hidden="true"
          onClick={() => setNavOpen(false)}
        />
      )}

      {/* Sidebar izquierda fija */}
      <aside className={`adm-sidebar${navOpen ? ' is-open' : ''}`} aria-label="Navegación de administración">
        <div className="adm-brand">
          <span className="adm-brand-icon" aria-hidden="true">
            <ShieldCheck size={19} />
          </span>
          <div>
            <strong>RUTEA · Admin</strong>
            <small>Costa Rica</small>
          </div>
          <button
            type="button"
            className="adm-sidebar-close"
            aria-label="Cerrar menú de administración"
            onClick={() => setNavOpen(false)}
          >
            <X size={17} />
          </button>
        </div>

        <nav className="adm-nav">
          {NAV_GROUPS.map((group) => (
            <div key={group.title} className="adm-nav-group">
              <span className="adm-nav-label">{group.title}</span>
              {group.items.map(({ id, label, icon: Icon }) => (
                <button
                  key={id}
                  type="button"
                  className={`adm-nav-btn ${section === id ? 'is-active' : ''}`}
                  aria-current={section === id ? 'page' : undefined}
                  onClick={() => {
                    setSection(id)
                    setQuery('')
                    setEditing(null)
                    setNotice('')
                    setStampCollectionFilter('all')
                    setTablePage(1)
                    setNavOpen(false)
                  }}
                >
                  <Icon size={16} aria-hidden="true" />
                  <span>{label}</span>
                </button>
              ))}
            </div>
          ))}
        </nav>

        <div className="adm-sidebar-footer">
          <button type="button" className="adm-quick-link adm-back-rutea" onClick={() => onNavigate('explorar')}>
            <ArrowLeft size={14} aria-hidden="true" /> Volver a RUTEA
          </button>
          <div className="adm-profile-badge">
            <span className="adm-profile-dot">CR</span>
            <div>
              <strong>Administrador</strong>
              <small>Consola privada</small>
            </div>
          </div>
        </div>
      </aside>

      {/* Contenido principal */}
      <div className="adm-main">
        <header className="adm-topbar">
          <div className="adm-topbar-title">
            <button
              type="button"
              className="adm-menu-toggle"
              aria-label="Abrir menú de navegación"
              aria-expanded={navOpen}
              onClick={() => setNavOpen((prev) => !prev)}
            >
              <Menu size={18} aria-hidden="true" />
            </button>
            <div>
              <span className="adm-eyebrow">Consola privada · Rol administrador</span>
              <h1 id="admin-title">Administración de RUTEA</h1>
            </div>
          </div>
          <div className="adm-topbar-actions">
            <button type="button" className="adm-btn-outline" onClick={() => onNavigate('explorar')}>
              <ArrowLeft size={15} aria-hidden="true" />
              <span>Volver a RUTEA</span>
            </button>
            <button type="button" className="adm-btn-outline" onClick={() => void load()} disabled={busy}>
              <RefreshCw size={15} className={busy ? 'adm-spin' : ''} aria-hidden="true" />
              <span>Actualizar</span>
            </button>
          </div>
        </header>

        {error && <p className="adm-toast is-error" role="alert">{error}</p>}
        {notice && <p className="adm-toast is-success" role="status"><Check size={15} /> {notice}</p>}

        {/* MODERACIÓN INTEGRADA */}
        {section === 'moderation' && (
          <div className="adm-stack">
            <Moderation token={token} />
          </div>
        )}

        {/* AUDITORÍA INTEGRADA */}
        {section === 'audit' && (
          <div className="adm-stack">
            <Audit token={token} />
          </div>
        )}

        {/* CALENDARIO DE EVENTOS COSTA RICA */}
        {section === 'calendar' && (
          <AdminCalendar
            key={calendarKey}
            token={token}
            onCreateEvent={(isoDate) => setEditing({
              __targetSection: 'events',
              start_date: isoDate,
              end_date: isoDate,
              category: 'culture',
              is_free: true,
              family_friendly: true,
            })}
            onEditEvent={(ev) => setEditing({ ...ev, __targetSection: 'events' })}
          />
        )}

        {/* 1. RESUMEN GENERAL */}
        {section === 'overview' && (
          <div className="adm-stack">
            <div className="adm-kpi-grid">
              {counts.map(({ label, value, icon: Icon, tone, badge }, idx) => {
                const sparkColor = tone === 'danger' ? '#EF4444' : tone === 'sky' ? '#0EA5E9' : tone === 'lime' ? '#6366F1' : '#10B981'
                return (
                  <article
                    key={label}
                    className={`adm-kpi-card is-${tone}`}
                    style={{ '--card-delay': `${idx * 55}ms` }}
                  >
                    <div className="adm-kpi-top">
                      <span className={`adm-kpi-icon is-${tone}`} aria-hidden="true">
                        <Icon size={17} />
                      </span>
                      <span className={`adm-kpi-pill is-${tone}`}>{badge}</span>
                    </div>
                    <div className="adm-kpi-metric">
                      <strong className="adm-kpi-value">
                        <AnimatedNumber value={value} />
                      </strong>
                      <span className="adm-kpi-label">{label}</span>
                    </div>
                    <div className="adm-kpi-spark-wrap">
                      <KpiSparkline seed={idx + 1} color={sparkColor} />
                    </div>
                  </article>
                )
              })}
            </div>

            {/* Gráficos animados principales */}
            <div className="adm-charts-row">
              <AnimatedAreaChart
                title="Evolución de visitas mensuales"
                subtitle="Tendencia de actividad registrada en el pasaporte digital"
                series={(analytics?.visitsByMonth ?? []).map((item) => ({
                  label: new Date(`${item.month}-01T12:00:00`).toLocaleDateString('es-CR', { month: 'short', year: '2-digit' }),
                  value: item.visits,
                }))}
              />
              <AnimatedDonutChart
                title="Distribución de cuentas por rol"
                subtitle="Viajeros, negocios, moderadores y administradores"
                centerLabel="Cuentas"
                segments={(analytics?.usersByRole ?? []).map((item) => ({
                  key: item.role,
                  label: item.role,
                  value: item.total,
                }))}
              />
            </div>

            <div className="adm-overview-split">
              <div className="adm-charts-subgrid">
                <AnimatedBarChart
                  title="Lugares más consultados"
                  subtitle="Destinos con mayor volumen de consultas en RUTEA"
                  tone="emerald"
                  items={(analytics?.popularPlaces ?? []).map((item) => ({
                    label: item.name,
                    value: item.activity,
                    note: `${item.views} vistas`,
                  }))}
                />
                <AnimatedBarChart
                  title="Búsquedas frecuentes"
                  subtitle="Términos más buscados por los viajeros"
                  tone="sky"
                  items={(analytics?.searches ?? []).map((item) => ({
                    label: item.search_term,
                    value: item.searches,
                  }))}
                />
              </div>

              <aside className="adm-card adm-quality-panel">
                <div className="adm-quality-hero">
                  <div>
                    <h2>Calidad del catálogo</h2>
                    <p>Verificación editorial de {qualityMetrics.total || overview?.places || 0} fichas.</p>
                  </div>
                  <AnimatedRadialGauge
                    value={qualityMetrics.overall}
                    label="Global"
                    color="#10B981"
                    size={96}
                  />
                </div>

                <div className="adm-quality-bars">
                  {qualityMetrics.rows.map((row, idx) => (
                    <div key={row.label} className="adm-qbar" style={{ '--bar-delay': `${idx * 90}ms` }}>
                      <div className="adm-qbar-head">
                        <span>{row.label}</span>
                        <strong>{row.pct}%</strong>
                      </div>
                      <div className="adm-qbar-track">
                        <span className={`adm-qbar-fill is-${row.tone}`} style={{ width: `${row.pct}%` }} />
                      </div>
                      <small>{row.note}</small>
                    </div>
                  ))}
                </div>

                <div className="adm-shortcuts">
                  <button type="button" className="adm-btn-outline" onClick={() => setSection('places')}>
                    Gestionar lugares
                  </button>
                  <button type="button" className="adm-btn-outline" onClick={() => setSection('moderation')}>
                    Abrir moderación
                  </button>
                </div>
              </aside>
            </div>
          </div>
        )}

        {/* 2. CALIDAD DEL CATÁLOGO */}
        {section === 'quality' && (
          <div className="adm-stack">
            <SectionHead
              eyebrow="Verificación editorial"
              title="Calidad del catálogo"
              subtitle="Detectá fichas sin coordenadas, pendientes de revisión o sin fuente verificable."
            />
            <div className="adm-kpi-grid adm-kpi-grid--four">
              {[
                { label: 'Fichas totales', value: quality?.summary?.total, icon: Database, tone: 'mint' },
                { label: 'Sin coordenadas', value: quality?.summary?.missing_coordinates, icon: MapPin, tone: 'sky' },
                { label: 'Sin revisión reciente', value: quality?.summary?.pending_review, icon: ClipboardCheck, tone: 'lime' },
                { label: 'Sin fuente', value: quality?.summary?.missing_sources, icon: FileText, tone: 'danger' },
              ].map(({ label, value, icon: Icon, tone }, idx) => (
                <article key={label} className={`adm-kpi-card is-${tone}`} style={{ '--card-delay': `${idx * 55}ms` }}>
                  <div className="adm-kpi-top">
                    <span className={`adm-kpi-icon is-${tone}`}><Icon size={18} /></span>
                  </div>
                  <div className="adm-kpi-metric">
                    <strong className="adm-kpi-value"><AnimatedNumber value={value} /></strong>
                    <span className="adm-kpi-label">{label}</span>
                  </div>
                </article>
              ))}
            </div>

            <div className="adm-card adm-quality-visual-card">
              <AnimatedRadialGauge
                value={qualityMetrics.overall}
                label="Completitud"
                color="#10B981"
                size={124}
              />
              <div className="adm-quality-bars">
                {qualityMetrics.rows.map((row, idx) => (
                  <div key={row.label} className="adm-qbar" style={{ '--bar-delay': `${idx * 90}ms` }}>
                    <div className="adm-qbar-head">
                      <span>{row.label}</span>
                      <strong>{row.pct}%</strong>
                    </div>
                    <div className="adm-qbar-track">
                      <span className={`adm-qbar-fill is-${row.tone}`} style={{ width: `${row.pct}%` }} />
                    </div>
                    <small>{row.note}</small>
                  </div>
                ))}
              </div>
            </div>
            <div className="adm-table-card">
              <table className="adm-table">
                <thead>
                  <tr>
                    <th>Lugar</th>
                    <th>Provincia</th>
                    <th>Coordenadas</th>
                    <th>Revisión</th>
                    <th>Fuente</th>
                    <th>Acción</th>
                  </tr>
                </thead>
                <tbody>
                  {pagedQualityPlaces.map((place) => (
                    <tr key={place.slug}>
                      <td><strong>{place.name}</strong></td>
                      <td>{place.province_slug}</td>
                      <td>
                        <span className={`adm-pill ${place.latitude != null && place.longitude != null ? 'is-mint' : 'is-neutral'}`}>
                          {place.latitude != null && place.longitude != null ? 'Completo' : 'Faltan'}
                        </span>
                      </td>
                      <td>{place.reviewed_on || 'Pendiente'}</td>
                      <td>
                        <span className={`adm-pill ${place.missing_source ? 'is-danger' : 'is-mint'}`}>
                          {place.missing_source ? 'Falta' : 'Registrada'}
                        </span>
                      </td>
                      <td>
                        <button
                          type="button"
                          className="adm-btn-outline adm-btn-sm"
                          onClick={() => { setSection('places'); setQuery(place.slug); setTablePage(1) }}
                        >
                          <Pencil size={13} /> Abrir ficha
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {!qualityPlaces.length && !busy && <Empty text="No se detectan fichas pendientes." />}
            </div>
            {qualityPlaces.length > ADMIN_PAGE_SIZE && (
              <Pagination
                currentPage={safeQualityPage}
                totalItems={qualityPlaces.length}
                pageSize={ADMIN_PAGE_SIZE}
                onPageChange={(nextPage) => setTablePage(nextPage)}
                itemLabel="fichas por revisar"
              />
            )}
          </div>
        )}

        {/* 3. CATÁLOGO CRUD (LUGARES, SELLOS, INSIGNIAS, EVENTOS, GLOSARIO) */}
        {fields[section] && (
          <div className="adm-stack">
            <SectionHead
              eyebrow="Catálogo territorial · Gestión de fichas"
              title={`${labels[section]} (${visibleItems.length})`}
              subtitle={collectionSubtitle(section)}
              action={
                <button
                  type="button"
                  className="adm-btn-primary"
                  onClick={() => setEditing(section === 'stamps'
                    ? { collection: stampCollectionFilter !== 'all' ? stampCollectionFilter : 'emblematicos', rarity: 'common', shape: 'circle', tone: 'forest', condition_type: 'visits_count', threshold: 1 }
                    : {})}
                >
                  <Plus size={16} /> Nuevo registro
                </button>
              }
            />

            <SearchBox
              query={query}
              setQuery={(val) => { setQuery(val); setTablePage(1) }}
              placeholder={`Buscar en ${labels[section].toLowerCase()}…`}
            />

            {section === 'stamps' && stampCollectionCounts.length > 0 && (
              <div className="adm-cal-pills" role="group" aria-label="Filtrar sellos por colección">
                <button
                  type="button"
                  className={`adm-cal-pill${stampCollectionFilter === 'all' ? ' is-active' : ''}`}
                  onClick={() => { setStampCollectionFilter('all'); setTablePage(1) }}
                >
                  Todos ({items.length})
                </button>
                {stampCollectionCounts.map(([col, count]) => (
                  <button
                    key={col}
                    type="button"
                    className={`adm-cal-pill${stampCollectionFilter === col ? ' is-active' : ''}`}
                    onClick={() => { setStampCollectionFilter(col); setTablePage(1) }}
                  >
                    {STAMP_COLLECTION_LABELS[col] || col} ({count})
                  </button>
                ))}
              </div>
            )}

            <div className="adm-table-card">
              <table className="adm-table">
                <thead>
                  <tr>
                    <th>{section === 'stamps' ? 'Sello' : 'Registro'}</th>
                    {section === 'places' ? (
                      <>
                        <th>Categoría</th>
                        <th>Fuente</th>
                        <th>Revisión</th>
                      </>
                    ) : section === 'stamps' ? (
                      <>
                        <th>Colección</th>
                        <th>Rareza</th>
                        <th>Condición</th>
                      </>
                    ) : (
                      <th>Detalle</th>
                    )}
                    <th className="is-right">Acciones</th>
                  </tr>
                </thead>
                <tbody>
                  {pagedItems.map((item) => {
                    const cat = CATEGORY_BADGES[item.category]
                    const rarity = STAMP_RARITY_BADGES[item.rarity]
                    const stampSrc = section === 'stamps'
                      ? (STAMP_IMAGE_BY_SLUG.get(item.slug) || resolveStampImage({ stampId: item.slug, title: item.title, actionText: item.description }))
                      : null
                    return (
                      <tr key={item.slug}>
                        <td>
                          {section === 'stamps' ? (
                            <div className="adm-stamp-cell">
                              <img
                                src={stampSrc}
                                alt={item.title}
                                className="adm-stamp-thumb"
                                loading="lazy"
                              />
                              <div className="adm-cell-title">
                                <strong>{item.title}</strong>
                                <small>{item.description || item.slug}</small>
                              </div>
                            </div>
                          ) : (
                            <div className="adm-cell-title">
                              <strong>{item.name || item.title || item.expression}</strong>
                              <small>{item.province_slug ? `${item.province_slug} · ` : ''}{item.slug}</small>
                            </div>
                          )}
                        </td>
                        {section === 'places' ? (
                          <>
                            <td>
                              <span className={`adm-pill ${cat?.cls || 'is-neutral'}`}>
                                {cat?.label || item.category || 'General'}
                              </span>
                            </td>
                            <td>
                              <span className={`adm-pill ${item.evidence_kind === 'editorial' ? 'is-mint' : 'is-neutral'}`}>
                                {item.evidence_kind === 'editorial' ? 'Editorial' : 'OpenStreetMap'}
                              </span>
                            </td>
                            <td>
                              <span className={`adm-pill ${item.reviewed_on ? 'is-mint' : 'is-neutral'}`}>
                                {item.reviewed_on ? <><CheckCircle2 size={12} /> {String(item.reviewed_on).slice(0, 10)}</> : 'Sin revisar'}
                              </span>
                            </td>
                          </>
                        ) : section === 'stamps' ? (
                          <>
                            <td>
                              <span className="adm-pill is-neutral">
                                {STAMP_COLLECTION_LABELS[item.collection] || item.collection}
                              </span>
                            </td>
                            <td>
                              <div className="adm-stamp-badges">
                                <span className={`adm-pill ${rarity?.cls || 'is-neutral'}`}>
                                  {rarity?.label || item.rarity}
                                </span>
                                {item.is_secret && <span className="adm-pill is-danger">Secreto</span>}
                              </div>
                            </td>
                            <td className="adm-cell-desc">
                              <strong>{item.threshold ?? 1}</strong> · {item.condition_type}{item.condition_key ? ` (${item.condition_key})` : ''}
                            </td>
                          </>
                        ) : (
                          <td className="adm-cell-desc">
                            {item.visit_notes || item.usage_notes || item.description || item.metric || item.collection || item.start_date || 'Registro del catálogo'}
                          </td>
                        )}
                        <td className="is-right">
                          <div className="adm-row-actions">
                            <button
                              type="button"
                              className="adm-icon-btn"
                              title="Editar"
                              aria-label={`Editar ${item.name || item.title || item.expression}`}
                              onClick={() => setEditing(item)}
                            >
                              <Pencil size={15} />
                            </button>
                            <button
                              type="button"
                              className="adm-icon-btn is-danger"
                              title="Eliminar"
                              aria-label={`Eliminar ${item.name || item.title || item.expression}`}
                              onClick={() => remove(item)}
                            >
                              <Trash2 size={15} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
              {!visibleItems.length && !busy && <Empty text="Aún no hay registros en esta sección." />}
            </div>

            {visibleItems.length > ADMIN_PAGE_SIZE && (
              <Pagination
                currentPage={safeTablePage}
                totalItems={visibleItems.length}
                pageSize={ADMIN_PAGE_SIZE}
                onPageChange={(nextPage) => setTablePage(nextPage)}
                itemLabel={labels[section].toLowerCase()}
              />
            )}
          </div>
        )}

        {/* 4. USUARIOS */}
        {section === 'users' && (
          <div className="adm-stack">
            <SectionHead
              eyebrow="Comunidad · Cuentas"
              title={`Cuentas de usuario (${items.length})`}
              subtitle="Buscá cuentas, asigná roles o eliminá registros. Las contraseñas y tokens nunca se muestran."
            />
            <SearchBox query={query} setQuery={(val) => { setQuery(val); setTablePage(1) }} placeholder="Buscar por nombre o correo…" />
            <div className="adm-table-card">
              <table className="adm-table">
                <thead>
                  <tr>
                    <th>Persona</th>
                    <th>Correo</th>
                    <th>Verificación</th>
                    <th>Rol</th>
                    <th className="is-right">Acciones</th>
                  </tr>
                </thead>
                <tbody>
                  {pagedItems.map((user) => (
                    <UserRow
                      key={user.id}
                      user={user}
                      busy={busy}
                      onSave={(role, displayName) => void mutate(`admin/users/${user.id}`, 'PATCH', { role, displayName }, 'Cuenta actualizada.')}
                      onDelete={() => remove(user, 'users')}
                    />
                  ))}
                </tbody>
              </table>
              {!items.length && !busy && <Empty text="No hay cuentas para esta búsqueda." />}
            </div>
            {visibleItems.length > ADMIN_PAGE_SIZE && (
              <Pagination
                currentPage={safeTablePage}
                totalItems={visibleItems.length}
                pageSize={ADMIN_PAGE_SIZE}
                onPageChange={(nextPage) => setTablePage(nextPage)}
                itemLabel="cuentas"
              />
            )}
          </div>
        )}

        {/* 5. RESEÑAS */}
        {section === 'reviews' && (
          <div className="adm-stack">
            <SectionHead
              eyebrow="Comunidad · Moderación activa"
              title="Reseñas y reportes"
              badge={`${items.length} registros`}
              subtitle="Aprobá, ocultá o eliminá reseñas reportadas por la comunidad."
            />
            <div className="adm-mod-grid">
              {pagedItems.map((review) => (
                <article className="adm-mod-card" key={review.id}>
                  <div className="adm-mod-head">
                    <div className="adm-mod-author">
                      <span className="adm-avatar-mini">{getInitials(review.display_name)}</span>
                      <div>
                        <strong>{review.display_name}</strong>
                        <small>{review.email}</small>
                      </div>
                    </div>
                    <span className="adm-pill is-mint">{review.place_name}</span>
                  </div>
                  <div className="adm-mod-meta">
                    <span>★ {review.rating} / 5</span>
                    <span className={`adm-pill ${review.reports > 0 ? 'is-danger' : 'is-neutral'}`}>
                      {review.reports} reportes · {review.status}
                    </span>
                  </div>
                  <blockquote className="adm-mod-quote">{review.comment}</blockquote>
                  <div className="adm-mod-actions">
                    <button type="button" className="adm-btn-primary adm-btn-sm" onClick={() => moderate(review, 'aprobada')}>
                      <Check size={14} /> Aprobar
                    </button>
                    <button type="button" className="adm-btn-danger-outline adm-btn-sm" onClick={() => moderate(review, 'oculta')}>
                      <X size={14} /> Ocultar
                    </button>
                    <button type="button" className="adm-icon-btn is-danger" aria-label="Eliminar reseña" onClick={() => remove(review, 'reviews')}>
                      <Trash2 size={15} />
                    </button>
                  </div>
                </article>
              ))}
            </div>
            {!items.length && !busy && <Empty text="No hay reseñas que mostrar." />}
            {visibleItems.length > ADMIN_PAGE_SIZE && (
              <Pagination
                currentPage={safeTablePage}
                totalItems={visibleItems.length}
                pageSize={ADMIN_PAGE_SIZE}
                onPageChange={(nextPage) => setTablePage(nextPage)}
                itemLabel="reseñas"
              />
            )}
          </div>
        )}

        {/* 6. COMUNIDAD (COLA DE MODERACIÓN CON PESTAÑAS) */}
        {section === 'community' && (
          <div className="adm-stack">
            <SectionHead
              eyebrow="Comunidad · Moderación activa"
              title="Cola de moderación"
              badge={`${totalCommunityPending} pendientes`}
              subtitle="Revisá fotos comunitarias, rutas compartidas, correcciones de fichas y reclamos de negocios."
            />

            <div className="adm-seg-tabs" role="tablist" aria-label="Categorías de moderación">
              {COMMUNITY_TABS.map((tab) => {
                const count = communityQueue?.[tab.key]?.length ?? 0
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={communityTab === tab.id}
                    className={`adm-seg-tab ${communityTab === tab.id ? 'is-active' : ''}`}
                    onClick={() => setCommunityTab(tab.id)}
                  >
                    {tab.label} {count > 0 ? `(${count})` : ''}
                  </button>
                )
              })}
            </div>

            {(() => {
              const activeTabObj = COMMUNITY_TABS.find((t) => t.id === communityTab) || COMMUNITY_TABS[0]
              const list = communityQueue?.[activeTabObj.key] ?? []
              if (!list.length && !busy) {
                return <Empty text={`No hay ${activeTabObj.label.toLowerCase()} pendientes por revisar.`} />
              }
              return (
                <CommunityQueue
                  kind={activeTabObj.id}
                  items={list}
                  onModerate={moderateCommunity}
                />
              )
            })()}

            <footer className="adm-trust-footer">
              <ShieldCheck size={15} aria-hidden="true" />
              <span>Cumplimiento Ley 8968 · Todas las acciones de moderación quedan registradas en la bitácora administrativa.</span>
            </footer>
          </div>
        )}

        {/* 7. VIAJES */}
        {section === 'trips' && (
          <div className="adm-stack">
            <SectionHead
              eyebrow="Comunidad · Planificación"
              title={`Viajes de la comunidad (${items.length})`}
              subtitle="Revisá título, propietario, fechas y paradas. Los cambios quedan auditados."
            />
            <SearchBox query={query} setQuery={(val) => { setQuery(val); setTablePage(1) }} placeholder="Buscar por viaje o correo del propietario…" />
            <div className="adm-table-card">
              <table className="adm-table">
                <thead>
                  <tr>
                    <th>Viaje</th>
                    <th>Propietario</th>
                    <th>Fechas</th>
                    <th>Paradas</th>
                    <th className="is-right">Acciones</th>
                  </tr>
                </thead>
                <tbody>
                  {pagedItems.map((trip) => (
                    <tr key={trip.id}>
                      <td>
                        {tripEditing?.id === trip.id ? (
                          <form id={`trip-${trip.id}`} onSubmit={saveTrip} className="adm-trip-inline">
                            <input name="title" defaultValue={trip.title} minLength={2} maxLength={120} required aria-label="Título del viaje" />
                            <input name="startDate" type="date" defaultValue={String(trip.start_date).slice(0, 10)} required aria-label="Fecha inicial" />
                            <input name="endDate" type="date" defaultValue={String(trip.end_date).slice(0, 10)} aria-label="Fecha final" />
                          </form>
                        ) : (
                          <strong>{trip.title}</strong>
                        )}
                      </td>
                      <td>
                        <div className="adm-cell-title">
                          <strong>{trip.display_name}</strong>
                          <small>{trip.email}</small>
                        </div>
                      </td>
                      <td>{String(trip.start_date).slice(0, 10)} — {String(trip.end_date).slice(0, 10)}</td>
                      <td><span className="adm-pill is-neutral">{trip.stops} paradas</span></td>
                      <td className="is-right">
                        <div className="adm-row-actions">
                          {tripEditing?.id === trip.id ? (
                            <>
                              <button type="submit" form={`trip-${trip.id}`} className="adm-btn-primary adm-btn-sm" disabled={busy}>
                                <Check size={14} /> Guardar
                              </button>
                              <button type="button" className="adm-btn-outline adm-btn-sm" onClick={() => setTripEditing(null)}>
                                Cancelar
                              </button>
                            </>
                          ) : (
                            <button type="button" className="adm-icon-btn" title="Editar viaje" onClick={() => setTripEditing(trip)}>
                              <Pencil size={15} />
                            </button>
                          )}
                          <button type="button" className="adm-icon-btn is-danger" title="Eliminar viaje" onClick={() => deleteTrip(trip)}>
                            <Trash2 size={15} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {!items.length && !busy && <Empty text="No hay viajes para mostrar." />}
            </div>
            {visibleItems.length > ADMIN_PAGE_SIZE && (
              <Pagination
                currentPage={safeTablePage}
                totalItems={visibleItems.length}
                pageSize={ADMIN_PAGE_SIZE}
                onPageChange={(nextPage) => setTablePage(nextPage)}
                itemLabel="viajes"
              />
            )}
          </div>
        )}

        {/* 8. INTEGRACIONES */}
        {section === 'integrations' && (
          <div className="adm-stack">
            <SectionHead
              eyebrow="Sistema · Infraestructura y datos"
              title="Sistema e Integraciones"
              subtitle="Estado de APIs conectadas, variables configuradas y registro reciente de llamadas."
            />

            {integrationStats.total > 0 && (
              <div className="adm-charts-row">
                <AnimatedDonutChart
                  title="Estado de APIs conectadas"
                  subtitle="Servicios externos configurados y operativos"
                  centerLabel="APIs"
                  segments={integrationStats.segments}
                />
                <AnimatedBarChart
                  title="Latencia promedio por servicio"
                  subtitle="Tiempo medio de respuesta en milisegundos"
                  tone="sky"
                  emptyHint="Las barras de latencia aparecerán cuando el backend registre llamadas externas."
                  items={integrationStats.latencyByService}
                />
              </div>
            )}

            <div className="adm-int-grid">
              {Object.entries(integrationLabels).map(([key, [label, desc]]) => {
                const item = integrations?.status?.apis?.[key]
                if (!item) return null
                const isOn = Boolean(item.configured && item.active)
                return (
                  <article className="adm-int-card" key={key}>
                    <div className="adm-int-top">
                      <span className={`adm-kpi-icon ${isOn ? 'is-mint' : 'is-danger'}`} aria-hidden="true">
                        <Database size={17} />
                      </span>
                      <span className={`adm-pill ${isOn ? 'is-mint' : 'is-danger'}`}>
                        {isOn ? '• Activa' : '• Sin clave'}
                      </span>
                    </div>
                    <h3>{label}</h3>
                    <p>{desc}</p>
                    {item.missing?.length > 0 && (
                      <small className="adm-int-missing">Falta: {item.missing.join(', ')}</small>
                    )}
                  </article>
                )
              })}
            </div>

            <SectionHead
              eyebrow="Registro en vivo"
              title="Llamadas recientes del backend"
              subtitle="Últimas solicitudes externas auditadas con latencia."
            />
            <LogTable items={pagedItems} />
            {visibleItems.length > ADMIN_PAGE_SIZE && (
              <Pagination
                currentPage={safeTablePage}
                totalItems={visibleItems.length}
                pageSize={ADMIN_PAGE_SIZE}
                onPageChange={(nextPage) => setTablePage(nextPage)}
                itemLabel="llamadas"
              />
            )}
          </div>
        )}

        {/* 9. EXPORTAR DATOS CSV */}
        {section === 'exports' && (
          <div className="adm-stack">
            <SectionHead
              eyebrow="Sistema · Respaldos estructurados"
              title="Exportar datos (CSV)"
              subtitle="Descargá respaldos compatibles con Excel. Los archivos nunca incluyen credenciales."
            />
            <div className="adm-export-grid">
              {exportCollections.map(([id, title, description, Icon]) => (
                <article className="adm-export-card" key={id}>
                  <div className="adm-export-top">
                    <h3>{title}</h3>
                    <Icon size={17} className="adm-muted-icon" aria-hidden="true" />
                  </div>
                  <p>{description}</p>
                  <button
                    type="button"
                    className="adm-btn-mint"
                    disabled={busy}
                    onClick={() => void exportCsv(id)}
                  >
                    <Download size={14} /> Descargar CSV
                  </button>
                </article>
              ))}
            </div>
          </div>
        )}

        {/* 10. BITÁCORA ADMINISTRATIVA */}
        {section === 'actions' && (
          <div className="adm-stack">
            <SectionHead
              eyebrow="Sistema · Auditoría Ley 8968"
              title="Bitácora administrativa"
              subtitle="Registro cronológico de acciones en consola con actor, tipo de cambio y entidad afectada."
            />
            <div className="adm-table-card">
              <table className="adm-table">
                <thead>
                  <tr>
                    <th>Fecha y hora</th>
                    <th>Administrador</th>
                    <th>Acción</th>
                    <th>Sección</th>
                    <th>Entidad afectada</th>
                  </tr>
                </thead>
                <tbody>
                  {pagedItems.map((row) => (
                    <tr key={row.id}>
                      <td>{new Date(row.created_at).toLocaleString('es-CR')}</td>
                      <td>
                        <span className="adm-actor-pill">
                          <span className="adm-avatar-xs">{getInitials(row.actor_name || row.actor_email)}</span>
                          {row.actor_name || row.actor_email || 'Cuenta eliminada'}
                        </span>
                      </td>
                      <td>
                        <span className={`adm-pill ${actionTone(row.action)}`}>{row.action}</span>
                      </td>
                      <td>{row.entity}</td>
                      <td><strong>{row.entity_id}</strong></td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {!items.length && !busy && <Empty text="Aún no hay acciones registradas." />}
            </div>
            {visibleItems.length > ADMIN_PAGE_SIZE && (
              <Pagination
                currentPage={safeTablePage}
                totalItems={visibleItems.length}
                pageSize={ADMIN_PAGE_SIZE}
                onPageChange={(nextPage) => setTablePage(nextPage)}
                itemLabel="acciones"
              />
            )}
          </div>
        )}
      </div>

      {/* Drawer lateral derecho estilo Stitch para crear / editar fichas */}
      {editing && fields[editing.__targetSection || section] && typeof document !== 'undefined' && createPortal(
        <div className="adm-drawer-backdrop" role="dialog" aria-modal="true" onClick={() => setEditing(null)}>
          <Editor
            section={editing.__targetSection || section}
            item={editing}
            busy={busy}
            onCancel={() => setEditing(null)}
            onSubmit={submitForm}
          />
        </div>,
        document.body,
      )}
    </section>
  )
}

function SectionHead({ eyebrow, title, subtitle, badge, action }) {
  return (
    <div className="adm-sec-head">
      <div>
        {eyebrow && <span className="adm-eyebrow">{eyebrow}</span>}
        <div className="adm-sec-title-row">
          <h2>{title}</h2>
          {badge && <span className="adm-pill is-danger">{badge}</span>}
        </div>
        {subtitle && <p>{subtitle}</p>}
      </div>
      {action}
    </div>
  )
}

function CommunityQueue({ kind, items = [], onModerate }) {
  const decisions = kind === 'route' || kind === 'photo'
    ? [['aprobada', 'Aprobar'], ['oculta', 'Rechazar']]
    : [['aprobada', 'Aprobar'], ['rechazada', 'Rechazar']]

  const description = (item) => ({
    route: `${item.theme} · ${item.duration_days} días · ${item.summary}`,
    photo: `${item.caption}`,
    correction: `${item.field_area} · ${item.details}`,
    claim: `${item.contact_note} · identificación termina en ${item.legal_id_last4}`,
  })[kind](item)

  return (
    <div className="adm-mod-grid">
      {items.map((item) => {
        const author = item.author_name || item.requester_name || 'Comunidad RUTEA'
        return (
          <article className="adm-mod-card" key={item.id}>
            <div className="adm-mod-head">
              <div className="adm-mod-author">
                <span className="adm-avatar-mini">{getInitials(author)}</span>
                <div>
                  <strong>{author}</strong>
                  <small>{item.created_at ? new Date(item.created_at).toLocaleDateString('es-CR') : 'Pendiente'}</small>
                </div>
              </div>
              <span className="adm-pill is-mint">{item.place_name || item.province_slug || kind}</span>
            </div>

            {kind === 'photo' && item.image_url && (
              <div className="adm-mod-photo">
                <img src={item.image_url} alt={`Foto propuesta para ${item.place_name}`} loading="lazy" />
              </div>
            )}

            <p className="adm-mod-desc">{description(item)}</p>

            {(item.source_url || item.proposed_website) && (
              <div className="adm-mod-links">
                {item.source_url && <a href={item.source_url} target="_blank" rel="noreferrer">Consultar fuente →</a>}
                {item.proposed_website && <a href={item.proposed_website} target="_blank" rel="noreferrer">Sitio del negocio →</a>}
              </div>
            )}

            <div className="adm-mod-actions">
              {decisions.map(([status, label]) => (
                <button
                  key={status}
                  type="button"
                  className={status === 'aprobada' ? 'adm-btn-primary adm-btn-sm' : 'adm-btn-danger-outline adm-btn-sm'}
                  onClick={() => onModerate(kind, item, status)}
                >
                  {status === 'aprobada' ? <Check size={14} /> : <X size={14} />}
                  {label}
                </button>
              ))}
            </div>
          </article>
        )
      })}
    </div>
  )
}

function SearchBox({ query, setQuery, placeholder }) {
  return (
    <label className="adm-search-box">
      <Search size={16} aria-hidden="true" />
      <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder={placeholder} />
      <span>Hasta 300</span>
    </label>
  )
}

function Empty({ text }) {
  return (
    <div className="adm-empty">
      <Database size={22} aria-hidden="true" />
      <p>{text}</p>
    </div>
  )
}

function collectionSubtitle(section) {
  return ({
    places: 'Editá fichas, coordenadas, accesibilidad Ley 7600 y fuentes del catálogo.',
    glossary: 'Mantené las definiciones locales y su fuente enlazada.',
    badges: 'Administrá insignias calculadas por visitas, cantones o provincias.',
    stamps: 'Configurá sellos visuales, rareza, colección y requisitos.',
    events: 'Gestioná la agenda cultural y sus fuentes oficiales.',
  })[section]
}

function UserRow({ user, busy, onSave, onDelete }) {
  const [role, setRole] = useState(user.role)
  const [name, setName] = useState(user.display_name)
  return (
    <tr>
      <td>
        <input className="adm-inline-input" value={name} onChange={(event) => setName(event.target.value)} aria-label={`Nombre de ${user.email}`} />
      </td>
      <td>{user.email}</td>
      <td>
        <span className={`adm-pill ${user.email_verified_at ? 'is-mint' : 'is-neutral'}`}>
          {user.email_verified_at ? 'Verificado' : 'Pendiente'}
        </span>
      </td>
      <td>
        <select className="adm-inline-select" value={role} onChange={(event) => setRole(event.target.value)} aria-label={`Rol de ${user.email}`}>
          <option value="traveler">Viajero</option>
          <option value="business">Negocio</option>
          <option value="moderator">Moderador</option>
          <option value="auditor">Auditor</option>
          <option value="admin">Administrador</option>
        </select>
      </td>
      <td className="is-right">
        <div className="adm-row-actions">
          <button type="button" className="adm-btn-outline adm-btn-sm" disabled={busy} onClick={() => onSave(role, name)}>
            <Check size={14} /> Guardar
          </button>
          <button type="button" className="adm-icon-btn is-danger" disabled={busy} onClick={onDelete} aria-label={`Eliminar cuenta ${user.email}`}>
            <Trash2 size={15} />
          </button>
        </div>
      </td>
    </tr>
  )
}

function Editor({ section, item, busy, onCancel, onSubmit }) {
  return (
    <form className="adm-drawer" onSubmit={onSubmit} onClick={(event) => event.stopPropagation()}>
      <header className="adm-drawer-head">
        <div>
          <span className="adm-eyebrow">{item.slug ? 'Editar ficha' : 'Nuevo registro'}</span>
          <h3>{item.name || item.title || item.expression || (item.slug ? item.slug : `Nuevo en ${labels[section]}`)}</h3>
        </div>
        <button type="button" className="adm-drawer-close" onClick={onCancel} aria-label="Cerrar editor">
          <X size={18} />
        </button>
      </header>

      <div className="adm-drawer-body">
        {fields[section].map(([key, label, type, required]) => {
          const value = item[key]
          if (type === 'checkbox') {
            return (
              <label key={key} className="adm-drawer-check">
                <input name={key} type="checkbox" defaultChecked={Boolean(value)} />
                <span>{label}</span>
              </label>
            )
          }
          const [kind, options] = type.startsWith('select:') ? ['select', type.slice(7).split(',')] : [type]
          return (
            <label key={key} className={`adm-drawer-field ${kind === 'textarea' ? 'is-wide' : ''}`}>
              <span>{label}</span>
              {kind === 'select' ? (
                <select name={key} defaultValue={value ?? options[0]} required={required}>
                  {options.map((option) => <option key={option}>{option}</option>)}
                </select>
              ) : kind === 'textarea' ? (
                <textarea name={key} rows={3} defaultValue={value ?? ''} required={required} />
              ) : (
                <input
                  name={key}
                  type={kind}
                  defaultValue={value == null ? '' : String(value)}
                  required={required}
                  disabled={key === 'slug' && Boolean(item.slug)}
                />
              )}
            </label>
          )
        })}
      </div>

      <footer className="adm-drawer-footer">
        <button type="button" className="adm-btn-outline" onClick={onCancel}>Cancelar</button>
        <button type="submit" className="adm-btn-primary" disabled={busy}>
          <Check size={15} /> {item.slug ? 'Guardar cambios' : 'Crear registro'}
        </button>
      </footer>
    </form>
  )
}

function LogTable({ items }) {
  return (
    <div className="adm-table-card">
      <table className="adm-table">
        <thead>
          <tr>
            <th>Hora</th>
            <th>Servicio</th>
            <th>Ruta</th>
            <th>Estado</th>
            <th>Latencia</th>
          </tr>
        </thead>
        <tbody>
          {items.map((row) => (
            <tr key={row.id}>
              <td>{row.fecha ? new Date(row.fecha).toLocaleString('es-CR') : '—'}</td>
              <td><strong>{row.api}</strong></td>
              <td>{row.endpoint}</td>
              <td><span className="adm-pill is-mint">{row.status}</span></td>
              <td>{row.ms} ms</td>
            </tr>
          ))}
        </tbody>
      </table>
      {!items.length && <Empty text="No hay llamadas registradas." />}
    </div>
  )
}
