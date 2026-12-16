import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  Bookmark,
  BookOpen,
  CalendarDays,
  Camera,
  ChevronRight,
  Clock,
  Compass,
  Copy,
  Globe,
  Heart,
  ImagePlus,
  Lock,
  MapPin,
  Plus,
  Route as RouteIcon,
  Search,
  Share2,
  TrendingUp,
  UserRoundPlus,
  X,
} from 'lucide-react'
import { api } from './services/api'
import { catalogPhoto, photos } from './media'
import { triggerDropletBurst } from './utils/burst'
import { resizePhoto } from './utils/resizePhoto'

import ProactiveNudge from './ProactiveNudge'
import AgentCard from './AgentCard'
import Pagination from './Pagination'
import TravelerCalendar from './TravelerCalendar'

const COMMUNITY_PAGE_SIZE = 10
const THEMES = [
  { id: '', label: 'Todas', tone: 'all' },
  { id: 'general', label: 'General', tone: 'sky' },
  { id: 'nature', label: 'Naturaleza', tone: 'emerald' },
  { id: 'gastronomy', label: 'Gastronomía', tone: 'coral' },
  { id: 'rural', label: 'Turismo rural', tone: 'amber' },
  { id: 'culture', label: 'Cultura', tone: 'plum' },
  { id: 'accessible', label: 'Accesible', tone: 'teal' },
  { id: 'free', label: 'Entrada gratuita', tone: 'gold' },
]

const AVATAR_COLORS = [
  ['#2D6F61', '#D6EEE5'],
  ['#C85A32', '#FFE8DD'],
  ['#0E7C94', '#DFF5FA'],
  ['#7C3F8C', '#F4E4F8'],
  ['#B76E12', '#FEF1D8'],
  ['#C2415E', '#FCE4EA'],
]

function avatarToneFor(name = '') {
  let hash = 0
  for (let i = 0; i < name.length; i += 1) hash = (hash * 31 + name.charCodeAt(i)) % 997
  return AVATAR_COLORS[Math.abs(hash) % AVATAR_COLORS.length]
}

function getInitials(name = 'Viajero') {
  const parts = String(name || 'V').trim().split(/\s+/).filter(Boolean)
  return parts.slice(0, 2).map((p) => p[0]?.toUpperCase() || '').join('') || 'V'
}

function formatPostDate(raw) {
  if (!raw) return 'Reciente'
  const date = new Date(raw)
  if (Number.isNaN(date.getTime())) return String(raw).slice(0, 10)
  return new Intl.DateTimeFormat('es-CR', { day: 'numeric', month: 'short', year: 'numeric' }).format(date)
}

function readStoredSet(key) {
  try {
    const raw = JSON.parse(localStorage.getItem(key) || '[]')
    return new Set(Array.isArray(raw) ? raw : [])
  } catch {
    return new Set()
  }
}

export default function Community({
  token,
  userId = '',
  provinces = [],
  places = [],
  onOpenPublish = null,
  onOpenUserProfile = null,
  accountVisibility = 'private',
  realtimeTick = 0,
}) {
  const savedStorageKey = userId ? `rutea-com-saved:${userId}` : ''
  const enforcedVisibility = accountVisibility === 'public' ? 'public' : 'friends'
  const [feedTab, setFeedTab] = useState('all') // 'all' | 'photos' | 'routes' | 'saved'
  const [composerMode, setComposerMode] = useState('') // '' | 'photo' | 'route'
  const [theme, setTheme] = useState('')
  const [routes, setRoutes] = useState([])
  const [photosList, setPhotosList] = useState([])
  const [status, setStatus] = useState('')
  const [isError, setIsError] = useState(false)
  const [friendData, setFriendData] = useState({ friendCode: '', friends: [], incoming: [], outgoing: [] })
  const [friendQuery, setFriendQuery] = useState('')
  const [friendResults, setFriendResults] = useState([])
  const [friendNotice, setFriendNotice] = useState('')
  const [savedIds, setSavedIds] = useState(() => (savedStorageKey ? readStoredSet(savedStorageKey) : new Set()))
  const [copiedPostId, setCopiedPostId] = useState('')
  const [poppingLikeKey, setPoppingLikeKey] = useState('')
  const [doubleTapKey, setDoubleTapKey] = useState('')

  // Publicar ruta compartida
  const [routeForm, setRouteForm] = useState({
    title: '',
    provinceSlug: '',
    theme: 'general',
    durationDays: '1',
    summary: '',
    stop1Slug: '',
    stop1Note: '',
    stop2Slug: '',
    stop2Note: '',
  })

  // Publicar postal comunitaria
  const [photoForm, setPhotoForm] = useState({
    placeSlug: '',
    caption: '',
    imageUrl: '',
    visibility: 'public',
  })

  useEffect(() => {
    if (!token) return
    api('me/friends', { token }).then(setFriendData).catch(() => {})
  }, [token])

  async function searchFriends(event) {
    event.preventDefault()
    if (friendQuery.trim().length < 2) return
    try {
      const result = await api(`me/friends?q=${encodeURIComponent(friendQuery.trim())}`, { token })
      setFriendResults(result.results ?? [])
    } catch (failure) { setFriendNotice(failure.message || 'No se pudo buscar.') }
  }

  async function updateFriend(action, id) {
    try {
      await api(`me/friends/${id}${action === 'accept' ? '/accept' : ''}`, { method: 'POST', token })
      const updated = await api('me/friends', { token })
      setFriendData(updated)
      setFriendResults([])
      setFriendNotice(action === 'accept' ? 'Solicitud aceptada.' : 'Solicitud enviada.')
    } catch (failure) { setFriendNotice(failure.message || 'No se pudo actualizar la amistad.') }
  }

  async function copyFriendCode() {
    try { await navigator.clipboard.writeText(friendData.friendCode); setFriendNotice('Número de amistad copiado.') }
    catch { setFriendNotice('No se pudo copiar el número en este navegador.') }
  }

  const notify = (msg, err = false) => {
    setStatus(msg)
    setIsError(err)
  }

  const loadAll = useCallback(async (activeTheme = theme) => {
    if (!token) return
    const query = activeTheme ? `?theme=${encodeURIComponent(activeTheme)}` : ''
    try {
      const [rRes, pRes] = await Promise.all([
        api(`community/routes${query}`, { token }),
        api('community/photos', { token }),
      ])
      setRoutes(rRes?.routes ?? [])
      setPhotosList(pRes?.photos ?? [])
    } catch (err) {
      notify(err.message || 'No se pudo cargar el espacio comunitario.', true)
    }
  }, [token, theme])

  useEffect(() => {
    if (!token) return
    const q = theme ? `?theme=${encodeURIComponent(theme)}` : ''
    let cancelled = false
    Promise.all([
      api(`community/routes${q}`, { token }),
      api('community/photos', { token }),
    ])
      .then(([rRes, pRes]) => {
        if (cancelled) return
        setRoutes(rRes?.routes ?? [])
        setPhotosList(pRes?.photos ?? [])
      })
      .catch((err) => {
        if (!cancelled) notify(err.message || 'No se pudo cargar comunidad.', true)
      })
    return () => { cancelled = true }
  }, [token, theme, realtimeTick])

  useEffect(() => {
    const onLikeUpdated = (event) => {
      const { postType, postId, likeCount, actorId, liked } = event?.detail || {}
      if (!postId) return
      if (postType === 'photo') {
        setPhotosList((prev) => prev.map((ph) => (
          ph.id === postId
            ? { ...ph, like_count: likeCount, ...(actorId === userId ? { liked_by_me: liked } : {}) }
            : ph
        )))
      } else if (postType === 'route') {
        setRoutes((prev) => prev.map((r) => (
          r.id === postId
            ? { ...r, like_count: likeCount, ...(actorId === userId ? { liked_by_me: liked } : {}) }
            : r
        )))
      }
    }
    window.addEventListener('rutea-like-updated', onLikeUpdated)
    return () => window.removeEventListener('rutea-like-updated', onLikeUpdated)
  }, [userId])

  async function toggleLike(post, event, fromDoubleTap = false) {
    if (!token || !post?.id) return
    const willLike = !post.likedByMe
    setPoppingLikeKey(post.key)
    window.setTimeout(() => setPoppingLikeKey((curr) => (curr === post.key ? '' : curr)), 540)

    if (fromDoubleTap && willLike) {
      setDoubleTapKey(post.key)
      window.setTimeout(() => setDoubleTapKey((curr) => (curr === post.key ? '' : curr)), 740)
    }
    if (willLike && event?.currentTarget) {
      triggerDropletBurst(event.currentTarget, 'star', { count: 10, radius: 34 })
    }

    const applyOptimistic = (likedVal, countDelta) => {
      if (post.kind === 'photo') {
        setPhotosList((prev) => prev.map((ph) => (
          ph.id === post.id
            ? { ...ph, liked_by_me: likedVal, like_count: Math.max(0, Number(ph.like_count || 0) + countDelta) }
            : ph
        )))
      } else {
        setRoutes((prev) => prev.map((r) => (
          r.id === post.id
            ? { ...r, liked_by_me: likedVal, like_count: Math.max(0, Number(r.like_count || 0) + countDelta) }
            : r
        )))
      }
    }

    applyOptimistic(willLike, willLike ? 1 : -1)

    try {
      const res = await api(`community/posts/${post.kind}/${post.id}/like`, { method: 'POST', token })
      if (post.kind === 'photo') {
        setPhotosList((prev) => prev.map((ph) => (
          ph.id === post.id ? { ...ph, liked_by_me: res.liked, like_count: res.likeCount } : ph
        )))
      } else {
        setRoutes((prev) => prev.map((r) => (
          r.id === post.id ? { ...r, liked_by_me: res.liked, like_count: res.likeCount } : r
        )))
      }
    } catch {
      loadAll()
    }
  }

  function toggleSave(postKey) {
    setSavedIds((prev) => {
      const next = new Set(prev)
      if (next.has(postKey)) next.delete(postKey)
      else next.add(postKey)
      if (savedStorageKey) localStorage.setItem(savedStorageKey, JSON.stringify([...next]))
      return next
    })
  }

  async function sharePost(post) {
    const text = post.kind === 'photo'
      ? `📸 ${post.author} compartió una postal desde ${post.location} en RUTEA: "${post.caption}"`
      : `🗺️ ${post.author} compartió la ruta "${post.title}" (${post.durationDays} día/s) en RUTEA.`
    try {
      await navigator.clipboard.writeText(text)
      setCopiedPostId(post.key)
      window.setTimeout(() => setCopiedPostId((curr) => (curr === post.key ? '' : curr)), 2200)
    } catch {
      notify('No se pudo copiar al portapapeles.', true)
    }
  }

  async function submitRoute(event) {
    event.preventDefault()
    if (!token) return
    const btn = event.currentTarget.querySelector('button[type="submit"]')
    const stops = [
      routeForm.stop1Slug ? { placeSlug: routeForm.stop1Slug, note: routeForm.stop1Note } : null,
      routeForm.stop2Slug ? { placeSlug: routeForm.stop2Slug, note: routeForm.stop2Note } : null,
    ].filter(Boolean)
    try {
      await api('community/routes', {
        method: 'POST',
        token,
        body: {
          title: routeForm.title,
          provinceSlug: routeForm.provinceSlug || null,
          theme: routeForm.theme,
          durationDays: Number(routeForm.durationDays || 1),
          summary: routeForm.summary,
          visibility: enforcedVisibility,
          stops,
        },
      })
      triggerDropletBurst(btn, 'nature', { count: 14 })
      setRouteForm({
        title: '',
        provinceSlug: '',
        theme: 'general',
        durationDays: '1',
        summary: '',
        stop1Slug: '',
        stop1Note: '',
        stop2Slug: '',
        stop2Note: '',
      })
      setComposerMode('')
      notify('Ruta enviada a moderación. La verás en tu perfil y aparecerá en Comunidad cuando se apruebe.')
      await loadAll()
    } catch (err) {
      notify(err.message || 'No se pudo publicar la ruta.', true)
    }
  }

  async function submitPhoto(event) {
    event.preventDefault()
    if (!token) return
    const btn = event.currentTarget.querySelector('button[type="submit"]')
    try {
      await api('community/photos', {
        method: 'POST',
        token,
        body: { ...photoForm, visibility: enforcedVisibility },
      })
      triggerDropletBurst(btn, 'star', { count: 12 })
      setPhotoForm({ placeSlug: '', caption: '', imageUrl: '', visibility: enforcedVisibility })
      setComposerMode('')
      notify(
        enforcedVisibility === 'public'
          ? 'Postal enviada a moderación. Aparecerá en Comunidad cuando se apruebe.'
          : 'Postal privada guardada en tu perfil y amistades.',
      )
      await loadAll()
    } catch (err) {
      notify(err.message || 'No se pudo subir la postal.', true)
    }
  }

  async function selectCommunityPhoto(file) {
    if (!file) return
    try {
      const imageUrl = await resizePhoto(file)
      setPhotoForm((current) => ({ ...current, imageUrl }))
      notify('Foto lista para publicar.')
    } catch (failure) { notify(failure.message, true) }
  }

  const unifiedFeed = useMemo(() => {
    const photoPosts = photosList.map((ph) => ({
      key: `photo-${ph.id}`,
      kind: 'photo',
      id: ph.id,
      authorId: ph.author_id,
      author: ph.author_name || 'Viajero RUTEA',
      authorAvatar: ph.author_avatar || '',
      location: ph.place_name || 'Costa Rica',
      dateRaw: ph.created_at || ph.visited_on || '',
      timestamp: Date.parse(ph.created_at || ph.visited_on || '') || 0,
      imageUrl: ph.image_url,
      caption: ph.caption,
      visibility: ph.visibility,
      status: ph.status,
      likeCount: Number(ph.like_count || 0),
      likedByMe: Boolean(ph.liked_by_me),
    }))

    const routePosts = routes.map((r) => {
      const firstStopSlug = Array.isArray(r.stops) ? r.stops[0]?.place_slug : null
      const cover = firstStopSlug ? catalogPhoto(firstStopSlug)?.src : null
      return {
        key: `route-${r.id}`,
        kind: 'route',
        id: r.id,
        authorId: r.author_id,
        author: r.author_name || 'Viajero RUTEA',
        authorAvatar: r.author_avatar || '',
        location: r.province_name || (r.stops?.[0]?.place_name) || 'Costa Rica',
        dateRaw: r.created_at || '',
        timestamp: Date.parse(r.created_at || '') || 0,
        title: r.title,
        summary: r.summary,
        theme: r.theme || 'general',
        durationDays: r.duration_days || 1,
        stops: Array.isArray(r.stops) ? r.stops : [],
        coverUrl: cover,
        visibility: r.visibility || 'public',
        status: r.status,
        likeCount: Number(r.like_count || 0),
        likedByMe: Boolean(r.liked_by_me),
      }
    })

    return [...photoPosts, ...routePosts].sort((a, b) => b.timestamp - a.timestamp)
  }, [photosList, routes])

  const [feedPage, setFeedPage] = useState(1)
  const feedTopRef = useRef(null)

  const displayedFeed = useMemo(() => {
    if (feedTab === 'photos') return unifiedFeed.filter((item) => item.kind === 'photo')
    if (feedTab === 'routes') return unifiedFeed.filter((item) => item.kind === 'route')
    if (feedTab === 'saved') return unifiedFeed.filter((item) => savedIds.has(item.key))
    return unifiedFeed
  }, [unifiedFeed, feedTab, savedIds])

  const totalFeedPages = Math.max(1, Math.ceil(displayedFeed.length / COMMUNITY_PAGE_SIZE))
  const safeFeedPage = Math.min(feedPage, totalFeedPages)
  const paginatedFeed = displayedFeed.slice(
    (safeFeedPage - 1) * COMMUNITY_PAGE_SIZE,
    safeFeedPage * COMMUNITY_PAGE_SIZE,
  )

  const trendingPlaces = useMemo(() => {
    const counts = new Map()
    photosList.forEach((ph) => {
      if (ph.place_name) counts.set(ph.place_name, (counts.get(ph.place_name) || 0) + 1)
    })
    routes.forEach((r) => {
      (r.stops || []).forEach((s) => {
        if (s.place_name) counts.set(s.place_name, (counts.get(s.place_name) || 0) + 1)
      })
    })
    return [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5)
  }, [photosList, routes])

  if (!token) {
    return (
      <section className="tn-page">
        <header className="tn-masthead">
          <div className="tn-masthead-copy">
            <div className="tn-kicker-row">
              <span className="tn-kicker"><Compass size={13} /> Comunidad Viajera</span>
            </div>
            <h2>Feed viajero de Costa Rica</h2>
            <p>Inicia sesión en el pasaporte para ver publicaciones de otros viajeros, compartir fotos, rutas y conectar con amigos.</p>
          </div>
        </header>
      </section>
    )
  }

  return (
    <section className="stc-com-page" aria-label="Comunidad y feed viajero">
      <ProactiveNudge surface="comunidad" token={token} />
      <div className="agent-row"><AgentCard agentId="eventos" token={token} compact /><AgentCard agentId="cultura" token={token} compact /></div>
      {/* Hero compacto estilo Libreta de Campo (Stitch) */}
      <header className="stc-com-hero">
        <img className="stc-com-hero-bg" src={photos.volcano.src} alt="" aria-hidden="true" />
        <div className="stc-com-hero-scrim" aria-hidden="true" />
        <div className="stc-com-hero-inner">
          <div className="stc-com-hero-copy">
            <span className="stc-com-kicker">
              <BookOpen size={12} aria-hidden="true" /> LIBRETA DE CAMPO · COSTA RICA
            </span>
            <h1>Comunidad Viajera</h1>
            <p>Postales y rutas reales compartidas por exploradores en las 7 provincias.</p>
          </div>
          <div className="stc-com-hero-actions">
            <button
              type="button"
              className="stc-btn-forest"
              onClick={() => {
                if (onOpenPublish) { onOpenPublish('photo'); return }
                setFeedTab('all')
                setComposerMode((m) => (m === 'photo' ? '' : 'photo'))
              }}
            >
              <Camera size={15} aria-hidden="true" /> + Publicar foto
            </button>
            <button
              type="button"
              className="stc-btn-cream"
              onClick={() => {
                if (onOpenPublish) { onOpenPublish('route'); return }
                setFeedTab('all')
                setComposerMode((m) => (m === 'route' ? '' : 'route'))
              }}
            >
              <RouteIcon size={15} aria-hidden="true" /> Compartir ruta
            </button>
          </div>
        </div>
      </header>

      {status && (
        <div role="status" className={`tn-status-toast ${isError ? 'is-error' : ''}`}>
          {status}
        </div>
      )}

      <div className="stc-com-layout">
        {/* Columna principal: Filtros + Feed */}
        <div className="stc-com-main">
          {/* Tarjeta de filtros (2 filas estilo Stitch) */}
          <div className="stc-filter-card">
            <div className="stc-filter-row-top">
              <div className="stc-tab-group" role="tablist" aria-label="Filtros del feed">
                <button type="button" role="tab" aria-selected={feedTab === 'all'} className={`stc-feed-tab${feedTab === 'all' ? ' is-active' : ''}`} onClick={() => setFeedTab('all')}>
                  Para ti <span className="stc-tab-num">{unifiedFeed.length}</span>
                </button>
                <button type="button" role="tab" aria-selected={feedTab === 'photos'} className={`stc-feed-tab${feedTab === 'photos' ? ' is-active' : ''}`} onClick={() => setFeedTab('photos')}>
                  Fotos <span className="stc-tab-num">{photosList.length}</span>
                </button>
                <button type="button" role="tab" aria-selected={feedTab === 'routes'} className={`stc-feed-tab${feedTab === 'routes' ? ' is-active' : ''}`} onClick={() => setFeedTab('routes')}>
                  Rutas <span className="stc-tab-num">{routes.length}</span>
                </button>
                <button type="button" role="tab" aria-selected={feedTab === 'saved'} className={`stc-feed-tab${feedTab === 'saved' ? ' is-active' : ''}`} onClick={() => setFeedTab('saved')}>
                  Guardados <span className="stc-tab-num">{savedIds.size}</span>
                </button>
                <button type="button" role="tab" aria-selected={feedTab === 'calendar'} className={`stc-feed-tab${feedTab === 'calendar' ? ' is-active' : ''}`} onClick={() => { setFeedTab('calendar'); setComposerMode('') }}>
                  <CalendarDays size={14} aria-hidden="true" style={{ verticalAlign: '-2px', marginRight: 4 }} />
                  Calendario CR
                </button>
              </div>
              <span className="stc-order-note">
                {feedTab === 'calendar' ? 'Feriados y eventos CR' : 'Orden: Más recientes'}
              </span>
            </div>

            {(feedTab === 'all' || feedTab === 'routes') && (
              <div className="stc-theme-row" role="group" aria-label="Filtrar por temática">
                {THEMES.map((item) => (
                  <button
                    key={item.id || 'all'}
                    type="button"
                    className={`stc-theme-pill stc-tone--${item.tone}${theme === item.id ? ' is-active' : ''}`}
                    onClick={() => setTheme(item.id)}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            )}
          </div>

          {composerMode && (
            <section className="com-composer-card" aria-label="Crear publicación">
              <div className="stc-composer-head">
                <strong>{composerMode === 'photo' ? 'Nueva postal viajera' : 'Nueva ruta compartida'}</strong>
                <button type="button" className="com-shortcut-close" onClick={() => setComposerMode('')} aria-label="Cerrar editor">
                  <X size={15} /> Cerrar
                </button>
              </div>

              {composerMode === 'photo' && (
                <form className="com-composer-form" onSubmit={submitPhoto}>
                  <div className="tn-field-grid">
                    <label className="tn-field">
                      Destino fotografiado
                      <select
                        value={photoForm.placeSlug}
                        onChange={(e) => setPhotoForm((p) => ({ ...p, placeSlug: e.target.value }))}
                        required
                      >
                        <option value="">Selecciona destino…</option>
                        {places.map((pl) => (
                          <option key={pl.slug} value={pl.slug}>{pl.name}</option>
                        ))}
                      </select>
                    </label>
                    <div className="tn-field">
                      ¿Quién puede verla?
                      <span className={`vis-locked-pill${enforcedVisibility !== 'public' ? ' is-private' : ''}`}>
                        {enforcedVisibility === 'public'
                          ? <><Globe size={14} /> Pública (cuenta pública)</>
                          : <><Lock size={14} /> Privada (cuenta privada)</>}
                      </span>
                      <span className="vis-locked-hint">
                        Se sincroniza con la visibilidad de tu perfil en Ajustes.
                      </span>
                    </div>
                  </div>

                  <label className="tn-field">
                    Foto del viaje (JPG, PNG o WebP; máx. 8 MB)
                    <input
                      key={photoForm.imageUrl ? 'photo-ready' : 'photo-empty'}
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      required={!photoForm.imageUrl}
                      onChange={(event) => selectCommunityPhoto(event.target.files?.[0])}
                    />
                    {photoForm.imageUrl && (
                      <img className="com-photo-upload-preview" src={photoForm.imageUrl} alt="Vista previa de la postal" />
                    )}
                  </label>

                  <label className="tn-field">
                    Contá tu momento (pie de foto)
                    <textarea
                      rows={2}
                      placeholder="Ej. Amanecer despejado frente al volcán después de la caminata…"
                      value={photoForm.caption}
                      onChange={(e) => setPhotoForm((p) => ({ ...p, caption: e.target.value }))}
                      required
                    />
                  </label>

                  <div className="com-composer-submit-row">
                    <button type="submit" className="tn-btn tn-btn-primary">
                      <Camera size={15} /> Publicar postal
                    </button>
                  </div>
                </form>
              )}

              {composerMode === 'route' && (
                <form className="com-composer-form" onSubmit={submitRoute}>
                  <div className="tn-field-grid">
                    <label className="tn-field">
                      Título de tu ruta
                      <input
                        placeholder="Ej. Cafetales y miradores de Orosi"
                        value={routeForm.title}
                        onChange={(e) => setRouteForm((p) => ({ ...p, title: e.target.value }))}
                        required
                      />
                    </label>
                    <label className="tn-field">
                      Provincia
                      <select
                        value={routeForm.provinceSlug}
                        onChange={(e) => setRouteForm((p) => ({ ...p, provinceSlug: e.target.value }))}
                      >
                        <option value="">Multi-provincia</option>
                        {provinces.map((prov) => (
                          <option key={prov.slug} value={prov.slug}>{prov.name}</option>
                        ))}
                      </select>
                    </label>
                    <label className="tn-field">
                      Temática
                      <select
                        value={routeForm.theme}
                        onChange={(e) => setRouteForm((p) => ({ ...p, theme: e.target.value }))}
                      >
                        {THEMES.filter((t) => t.id).map((t) => (
                          <option key={t.id} value={t.id}>{t.label}</option>
                        ))}
                      </select>
                    </label>
                    <label className="tn-field">
                      Duración (días)
                      <input
                        type="number"
                        min="1"
                        max="15"
                        value={routeForm.durationDays}
                        onChange={(e) => setRouteForm((p) => ({ ...p, durationDays: e.target.value }))}
                      />
                    </label>
                  </div>

                  <div className="tn-field-grid">
                    <label className="tn-field">
                      Parada 1
                      <select
                        value={routeForm.stop1Slug}
                        onChange={(e) => setRouteForm((p) => ({ ...p, stop1Slug: e.target.value }))}
                        required
                      >
                        <option value="">Selecciona destino…</option>
                        {places.map((pl) => (
                          <option key={pl.slug} value={pl.slug}>{pl.name}</option>
                        ))}
                      </select>
                    </label>
                    <label className="tn-field">
                      Nota parada 1 (opcional)
                      <input
                        placeholder="Ej. Llegar antes de las 8 a. m."
                        value={routeForm.stop1Note}
                        onChange={(e) => setRouteForm((p) => ({ ...p, stop1Note: e.target.value }))}
                      />
                    </label>
                    <label className="tn-field">
                      Parada 2 (opcional)
                      <select
                        value={routeForm.stop2Slug}
                        onChange={(e) => setRouteForm((p) => ({ ...p, stop2Slug: e.target.value }))}
                      >
                        <option value="">Ninguna</option>
                        {places.map((pl) => (
                          <option key={pl.slug} value={pl.slug}>{pl.name}</option>
                        ))}
                      </select>
                    </label>
                  </div>

                  <label className="tn-field">
                    Crónica del viaje
                    <textarea
                      rows={3}
                      placeholder="Contá qué la hizo especial, recomendaciones de acceso, clima o sodas cercanas…"
                      value={routeForm.summary}
                      onChange={(e) => setRouteForm((p) => ({ ...p, summary: e.target.value }))}
                      required
                    />
                  </label>

                  <div className="com-composer-submit-row">
                    <button type="submit" className="tn-btn tn-btn-primary">
                      <Plus size={15} /> Publicar ruta en el feed
                    </button>
                  </div>
                </form>
              )}
            </section>
          )}

          {/* Calendario viajero de Costa Rica o Timeline social estilo Stitch */}
            {feedTab === 'calendar' ? (
              <TravelerCalendar token={token} />
            ) : displayedFeed.length === 0 ? (
              <div className="com-feed-empty">
                <div className="com-feed-empty-icon">
                  {feedTab === 'saved' ? <Bookmark size={26} /> : <Camera size={26} />}
                </div>
                <h3>
                  {feedTab === 'saved'
                    ? 'Aún no tenés publicaciones guardadas'
                    : 'Todavía no hay publicaciones para este filtro'}
                </h3>
                <p>
                  {feedTab === 'saved'
                    ? 'Tocá el ícono de guardar en cualquier foto o ruta para tenerla a mano en tu bitácora.'
                    : '¡Sé el primero en compartir una foto o crónica de viaje por Costa Rica!'}
                </p>
                {feedTab !== 'saved' && (
                  <div className="com-empty-actions">
                    <button type="button" className="tn-btn tn-btn-primary" onClick={() => (onOpenPublish ? onOpenPublish('photo') : setComposerMode('photo'))}>
                      <ImagePlus size={15} /> Publicar foto
                    </button>
                    <button type="button" className="tn-btn tn-btn-secondary" onClick={() => (onOpenPublish ? onOpenPublish('route') : setComposerMode('route'))}>
                      <RouteIcon size={15} /> Compartir ruta
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <>
                <div ref={feedTopRef} />
                <div className="com-social-feed">
                  {paginatedFeed.map((post) => {
                  const [fg, bg] = avatarToneFor(post.author)
                  const isLiked = post.likedByMe
                  const isSaved = savedIds.has(post.key)
                  const isPopping = poppingLikeKey === post.key

                  return (
                    <article
                      key={post.key}
                      className={`stc-post-card stc-post-card--${post.kind}`}
                    >
                      {post.kind === 'photo' && <span className="stc-washi-strip" aria-hidden="true" />}

                      {/* Cabecera estilo Stitch */}
                      <header className="stc-post-head">
                        <button
                          type="button"
                          className="com-author-trigger"
                          onClick={() => post.authorId && onOpenUserProfile?.(post.authorId)}
                          title={`Ver perfil de ${post.author}`}
                        >
                          <span
                            className="com-avatar-badge"
                            style={{ background: bg, color: fg, borderColor: `${fg}44` }}
                          >
                            {post.authorAvatar ? (
                              <img src={post.authorAvatar} alt={post.author} />
                            ) : (
                              getInitials(post.author)
                            )}
                          </span>
                          <div className="com-author-meta">
                            <div className="com-author-line">
                              <strong>{post.author}</strong>
                              <span className={`stc-kind-pill stc-kind-pill--${post.kind}`}>
                                {post.kind === 'photo' ? 'Postal' : 'Ruta'}
                              </span>
                            </div>
                            <span className="com-author-sub">
                              <MapPin size={12} aria-hidden="true" /> {post.location} · {formatPostDate(post.dateRaw)}
                            </span>
                          </div>
                        </button>

                        <span className={`stc-vis-pill ${post.visibility !== 'public' ? 'is-private' : 'is-public'}`}>
                          {post.visibility !== 'public' ? (
                            <><Lock size={11} aria-hidden="true" /> Privada</>
                          ) : (
                            <><Globe size={11} aria-hidden="true" /> Pública</>
                          )}
                        </span>
                      </header>

                      {/* Contenido de Postal (Marco Polaroid con nota debajo) */}
                      {post.kind === 'photo' ? (
                        <div className="stc-photo-sheet">
                          <div
                            className="stc-photo-frame"
                            onDoubleClick={(e) => { if (!isLiked) toggleLike(post, e, true) }}
                          >
                            <img src={post.imageUrl} alt={post.caption || post.location} loading="lazy" />
                            {doubleTapKey === post.key && (
                              <span className="com-media-heart-burst" aria-hidden="true">
                                <Heart size={76} fill="#f43f5e" color="#ffffff" strokeWidth={1.6} />
                              </span>
                            )}
                            <span className="stc-photo-loc-pill">
                              <MapPin size={12} aria-hidden="true" /> {post.location}
                            </span>
                          </div>
                          {post.caption && (
                            <p className="stc-photo-caption">
                              <button
                                type="button"
                                className="com-author-inline-btn"
                                onClick={() => post.authorId && onOpenUserProfile?.(post.authorId)}
                              >
                                {post.author}
                              </button>{' '}
                              {post.caption}
                            </p>
                          )}
                        </div>
                      ) : (
                        /* Contenido de Ruta (Tarjeta beige dividida estilo Stitch) */
                        <div className="stc-route-split">
                          <div className="stc-route-media">
                            {post.coverUrl ? (
                              <img src={post.coverUrl} alt={post.title} loading="lazy" />
                            ) : (
                              <div className="stc-route-media-fallback">
                                <RouteIcon size={28} />
                              </div>
                            )}
                            <span className="stc-route-days-badge">
                              <Clock size={12} aria-hidden="true" /> {post.durationDays} {post.durationDays === 1 ? 'día' : 'días'}
                            </span>
                          </div>
                          <div className="stc-route-details">
                            <h3>{post.title}</h3>
                            <p>{post.summary}</p>
                            {post.stops.length > 0 && (
                              <ol className="stc-route-stops">
                                {post.stops.map((s) => (
                                  <li key={`${post.id}-${s.stop_order}`}>
                                    <span className="stc-stop-num">{s.stop_order}</span>
                                    <MapPin size={13} className="stc-stop-pin" aria-hidden="true" />
                                    <span className="stc-stop-label">
                                      {s.place_name}
                                      {s.note ? ` · ${s.note}` : ''}
                                    </span>
                                  </li>
                                ))}
                              </ol>
                            )}
                          </div>
                        </div>
                      )}

                      {/* Barra de interacciones sociales */}
                      <footer className="stc-post-footer">
                        <div className="stc-post-footer-left">
                          <button
                            type="button"
                            className={`stc-pill-action com-action--like${isLiked ? ' is-active' : ''}${isPopping ? ' is-popping' : ''}`}
                            onClick={(e) => toggleLike(post, e)}
                            aria-pressed={isLiked}
                          >
                            <Heart size={15} fill={isLiked ? 'currentColor' : 'none'} aria-hidden="true" />
                            <span>{isLiked ? 'Te gusta' : 'Me gusta'}</span>
                            {post.likeCount > 0 && <span className="com-like-count">{post.likeCount}</span>}
                          </button>

                          <button
                            type="button"
                            className="stc-pill-action"
                            onClick={() => sharePost(post)}
                          >
                            <Share2 size={14} aria-hidden="true" />
                            <span>{copiedPostId === post.key ? '¡Copiado!' : 'Compartir'}</span>
                          </button>
                        </div>

                        <button
                          type="button"
                          className={`stc-pill-action stc-pill-save${isSaved ? ' is-saved' : ''}`}
                          onClick={() => toggleSave(post.key)}
                          aria-pressed={isSaved}
                        >
                          <Bookmark size={14} fill={isSaved ? 'currentColor' : 'none'} aria-hidden="true" />
                          <span>{isSaved ? 'Guardado' : 'Guardar'}</span>
                        </button>
                      </footer>
                    </article>
                  )
                })}
                </div>
                <Pagination
                  currentPage={safeFeedPage}
                  totalItems={displayedFeed.length}
                  pageSize={COMMUNITY_PAGE_SIZE}
                  onPageChange={setFeedPage}
                  itemLabel="publicaciones"
                  ariaLabel="Paginación de publicaciones de comunidad"
                  scrollTargetRef={feedTopRef}
                />
              </>
            )}
        </div>

        {/* Barra lateral derecha estilo Stitch: Tu círculo viajero + Destinos en tendencia */}
        <aside className="stc-com-sidebar" aria-label="Red de amistades y tendencias">
          <section className="stc-side-card">
            <div className="stc-side-head">
              <h3>Tu círculo viajero</h3>
              <span className="stc-friends-badge">{friendData.friends?.length ?? 0} amigos</span>
            </div>

            <div className="stc-code-card">
              <div>
                <small>TU CÓDIGO DE EXPLORADOR</small>
                <strong>{friendData.friendCode || 'Cargando…'}</strong>
              </div>
              <button
                type="button"
                className="stc-copy-btn"
                onClick={copyFriendCode}
                disabled={!friendData.friendCode}
              >
                <Copy size={13} aria-hidden="true" /> Copiar
              </button>
            </div>

            <form className="stc-side-search" onSubmit={searchFriends}>
              <Search size={14} className="stc-side-search-icon" aria-hidden="true" />
              <input
                aria-label="Buscar explorador por nombre o código"
                value={friendQuery}
                onChange={(event) => setFriendQuery(event.target.value)}
                minLength={2}
                maxLength={80}
                placeholder="Buscar explorador…"
              />
              <button type="submit" className="stc-side-search-go" aria-label="Buscar">
                <UserRoundPlus size={14} aria-hidden="true" />
              </button>
            </form>

            {friendNotice && <p role="status" className="com-friend-notice">{friendNotice}</p>}

            {friendResults.map((person) => (
              <div className="com-friend-row" key={person.id}>
                <button type="button" className="com-author-inline-btn" onClick={() => onOpenUserProfile?.(person.id)}>
                  {person.display_name} <small>#{person.friend_code}</small>
                </button>
                <button className="stc-mini-accept" type="button" onClick={() => updateFriend('request', person.id)}>
                  Agregar
                </button>
              </div>
            ))}

            {friendData.incoming?.map((friend) => (
              <div className="com-friend-row com-friend-row--incoming" key={friend.other_id}>
                <span><strong>{friend.other_name}</strong> te envió solicitud</span>
                <button className="stc-mini-accept" type="button" onClick={() => updateFriend('accept', friend.other_id)}>
                  Aceptar
                </button>
              </div>
            ))}

            {friendData.friends?.length > 0 && (
              <div className="stc-friends-list">
                {friendData.friends.map((friend) => {
                  const [fg, bg] = avatarToneFor(friend.other_name)
                  return (
                    <button
                      key={friend.other_id}
                      type="button"
                      className="stc-friend-item"
                      onClick={() => onOpenUserProfile?.(friend.other_id)}
                    >
                      <span className="stc-friend-av" style={{ background: bg, color: fg }}>
                        {getInitials(friend.other_name)}
                      </span>
                      <span className="stc-friend-copy">
                        <strong>{friend.other_name}</strong>
                        <small>Explorador RUTEA</small>
                      </span>
                      <ChevronRight size={15} className="stc-friend-chev" aria-hidden="true" />
                    </button>
                  )
                })}
              </div>
            )}
          </section>

          {trendingPlaces.length > 0 && (
            <section className="stc-side-card">
              <div className="stc-side-head">
                <h3>Destinos en tendencia</h3>
                <TrendingUp size={16} color="#1E4D2B" aria-hidden="true" />
              </div>
              <ol className="stc-trending-list">
                {trendingPlaces.map(([placeName, count], idx) => (
                  <li key={placeName}>
                    <span className={`stc-trend-num${idx === 0 ? ' is-top' : ''}`}>{idx + 1}</span>
                    <strong className="stc-trend-name">{placeName}</strong>
                    <small className="stc-trend-count">{count} {count === 1 ? 'postal' : 'postales'}</small>
                  </li>
                ))}
              </ol>
            </section>
          )}
        </aside>
      </div>
    </section>
  )
}
