import { useCallback, useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import {
  ArrowLeft,
  Camera,
  Check,
  Clock,
  Globe,
  Heart,
  Lock,
  MapPin,
  Route as RouteIcon,
  UserCheck,
  UserPlus,
  X,
} from 'lucide-react'
import { api } from './services/api'
import { triggerDropletBurst } from './utils/burst'

function getInitials(name = 'Viajero') {
  const parts = String(name || 'V').trim().split(/\s+/).filter(Boolean)
  return parts.slice(0, 2).map((p) => p[0]?.toUpperCase() || '').join('') || 'V'
}

function formatDate(raw) {
  if (!raw) return 'Reciente'
  const d = new Date(raw)
  if (Number.isNaN(d.getTime())) return String(raw).slice(0, 10)
  return new Intl.DateTimeFormat('es-CR', { day: 'numeric', month: 'short', year: 'numeric' }).format(d)
}

export default function UserProfileView({
  token,
  targetUserId,
  provinces = [],
  onBack,
  onOpenOwnPassport,
  realtimeTick = 0,
}) {
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [busyFriend, setBusyFriend] = useState(false)
  const [activePhoto, setActivePhoto] = useState(null)
  const [poppingId, setPoppingId] = useState('')

  const loadProfile = useCallback(async () => {
    if (!token || !targetUserId) return
    try {
      const res = await api(`community/users/${targetUserId}/profile`, { token })
      setData(res)
      setError('')
    } catch (err) {
      setError(err.message || 'No se pudo cargar este perfil.')
    } finally {
      setLoading(false)
    }
  }, [token, targetUserId])

  useEffect(() => {
    if (!token || !targetUserId) return undefined
    let cancelled = false
    api(`community/users/${targetUserId}/profile`, { token })
      .then((res) => {
        if (cancelled) return
        setData(res)
        setError('')
      })
      .catch((err) => {
        if (!cancelled) setError(err.message || 'No se pudo cargar este perfil.')
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => { cancelled = true }
  }, [token, targetUserId, realtimeTick])

  async function handleFriendAction() {
    if (!data?.profile?.id || busyFriend) return
    setBusyFriend(true)
    try {
      const endpoint = data.friendshipStatus === 'pending_incoming'
        ? `me/friends/${data.profile.id}/accept`
        : `me/friends/${data.profile.id}`
      await api(endpoint, { method: 'POST', token })
      await loadProfile()
    } catch (err) {
      setError(err.message || 'No se pudo actualizar la solicitud.')
    } finally {
      setBusyFriend(false)
    }
  }

  async function togglePostLike(postType, postId, event) {
    if (!token) return
    const key = `${postType}-${postId}`
    setPoppingId(key)
    window.setTimeout(() => setPoppingId((curr) => (curr === key ? '' : curr)), 520)

    const listKey = postType === 'photo' ? 'photos' : 'routes'
    const prevList = data?.[listKey] ?? []
    const target = prevList.find((item) => item.id === postId)
    const willLike = !target?.liked_by_me
    if (willLike && event?.currentTarget) {
      triggerDropletBurst(event.currentTarget, 'star', { count: 10, radius: 34 })
    }

    // Optimistic update
    setData((prev) => {
      if (!prev) return prev
      const updated = (prev[listKey] ?? []).map((item) => {
        if (item.id !== postId) return item
        const nextCount = Math.max(0, Number(item.like_count || 0) + (willLike ? 1 : -1))
        return { ...item, liked_by_me: willLike, like_count: nextCount }
      })
      return {
        ...prev,
        [listKey]: updated,
        stats: {
          ...prev.stats,
          likesReceived: Math.max(0, Number(prev.stats?.likesReceived || 0) + (willLike ? 1 : -1)),
        },
      }
    })
    if (activePhoto && postType === 'photo' && activePhoto.id === postId) {
      setActivePhoto((curr) => (curr ? {
        ...curr,
        liked_by_me: willLike,
        like_count: Math.max(0, Number(curr.like_count || 0) + (willLike ? 1 : -1)),
      } : null))
    }

    try {
      const res = await api(`community/posts/${postType}/${postId}/like`, { method: 'POST', token })
      setData((prev) => {
        if (!prev) return prev
        return {
          ...prev,
          [listKey]: (prev[listKey] ?? []).map((item) => (
            item.id === postId ? { ...item, liked_by_me: res.liked, like_count: res.likeCount } : item
          )),
        }
      })
    } catch {
      loadProfile()
    }
  }

  if (loading && !data) {
    return (
      <section className="upv-page">
        <button type="button" className="upv-back-btn" onClick={onBack}>
          <ArrowLeft size={16} /> Volver
        </button>
        <div className="upv-skeleton">Cargando perfil de viajero…</div>
      </section>
    )
  }

  if (error && !data) {
    return (
      <section className="upv-page">
        <button type="button" className="upv-back-btn" onClick={onBack}>
          <ArrowLeft size={16} /> Volver
        </button>
        <div className="upv-error">{error}</div>
      </section>
    )
  }

  const profile = data.profile
  const provinceName = provinces.find((p) => p.slug === profile.home_province_slug)?.name || 'Costa Rica'

  return (
    <section className="upv-page" aria-label={`Perfil de ${profile.display_name}`}>
      <div className="upv-top-bar">
        <button type="button" className="upv-back-btn" onClick={onBack}>
          <ArrowLeft size={16} /> Volver a Comunidad
        </button>
        {data.isSelf && onOpenOwnPassport && (
          <button type="button" className="tn-btn tn-btn-secondary" onClick={onOpenOwnPassport}>
            Abrir mi pasaporte completo
          </button>
        )}
      </div>

      {/* Cabecera estilo pasaporte */}
      <article className="upv-hero-card">
        <div className="upv-banner">
          {profile.banner_url ? (
            <img src={profile.banner_url} alt={`Portada de ${profile.display_name}`} />
          ) : (
            <div className="upv-banner-fallback" />
          )}
          <span className={`upv-vis-badge ${profile.passport_visibility === 'public' ? 'is-public' : 'is-private'}`}>
            {profile.passport_visibility === 'public'
              ? <><Globe size={12} /> Perfil público</>
              : <><Lock size={12} /> Perfil privado</>}
          </span>
        </div>

        <div className="upv-identity-row">
          <div className="upv-avatar-box">
            {profile.avatar_url ? (
              <img src={profile.avatar_url} alt={profile.display_name} />
            ) : (
              <span>{getInitials(profile.display_name)}</span>
            )}
          </div>

          <div className="upv-identity-meta">
            <h1>{profile.display_name}</h1>
            <p className="upv-sub">
              <MapPin size={14} /> {provinceName}
              {profile.banner_caption ? ` · "${profile.banner_caption}"` : ''}
            </p>
            {profile.bio && <p className="upv-bio">{profile.bio}</p>}
          </div>

          {!data.isSelf && (
            <div className="upv-friend-actions">
              {data.friendshipStatus === 'accepted' ? (
                <span className="upv-friend-pill is-accepted">
                  <UserCheck size={15} /> Amigos
                </span>
              ) : data.friendshipStatus === 'pending_outgoing' ? (
                <span className="upv-friend-pill is-pending">
                  <Check size={15} /> Solicitud enviada
                </span>
              ) : data.friendshipStatus === 'pending_incoming' ? (
                <button type="button" className="tn-btn tn-btn-primary" disabled={busyFriend} onClick={handleFriendAction}>
                  <UserCheck size={15} /> Aceptar solicitud
                </button>
              ) : (
                <button type="button" className="tn-btn tn-btn-primary" disabled={busyFriend} onClick={handleFriendAction}>
                  <UserPlus size={15} /> Agregar amigo
                </button>
              )}
            </div>
          )}
        </div>

        <div className="upv-stats-row">
          <div><strong>{data.stats?.posts ?? 0}</strong><span>Publicaciones</span></div>
          <div><strong>{data.stats?.visits ?? 0}</strong><span>Visitas</span></div>
          <div><strong>{data.stats?.provinces ?? 0}/7</strong><span>Provincias</span></div>
          <div><strong>{data.stats?.likesReceived ?? 0}</strong><span>Me gusta</span></div>
        </div>
      </article>

      {data.locked ? (
        <div className="upv-locked-card">
          <Lock size={30} />
          <h2>Este perfil es privado</h2>
          <p>
            {profile.display_name} comparte sus postales y rutas únicamente con sus amistades.
            Enviale una solicitud para conectar en RUTEA.
          </p>
        </div>
      ) : (
        <div className="upv-content-sections">
          <section className="upv-section">
            <h2><Camera size={18} /> Postales de viaje ({data.photos?.length ?? 0})</h2>
            {(!data.photos || data.photos.length === 0) ? (
              <p className="upv-empty">Todavía no hay postales publicadas en este perfil.</p>
            ) : (
              <div className="upv-polaroid-grid">
                {data.photos.map((photo) => {
                  const likeKey = `photo-${photo.id}`
                  return (
                    <article key={photo.id} className="upv-polaroid">
                      <button
                        type="button"
                        className="upv-polaroid-img-btn"
                        onClick={() => setActivePhoto(photo)}
                      >
                        <img src={photo.image_url} alt={photo.caption || photo.place_name} loading="lazy" />
                      </button>
                      <div className="upv-polaroid-foot">
                        <div>
                          <strong>{photo.place_name}</strong>
                          <small>{formatDate(photo.created_at)}</small>
                        </div>
                        <button
                          type="button"
                          className={`com-action-btn com-action--like${photo.liked_by_me ? ' is-active' : ''}${poppingId === likeKey ? ' is-popping' : ''}`}
                          onClick={(e) => togglePostLike('photo', photo.id, e)}
                          aria-pressed={Boolean(photo.liked_by_me)}
                        >
                          <Heart size={15} fill={photo.liked_by_me ? 'currentColor' : 'none'} />
                          <span className="com-like-count">{photo.like_count ?? 0}</span>
                        </button>
                      </div>
                      {photo.caption && <p className="upv-polaroid-caption">{photo.caption}</p>}
                    </article>
                  )
                })}
              </div>
            )}
          </section>

          {data.routes?.length > 0 && (
            <section className="upv-section">
              <h2><RouteIcon size={18} /> Rutas compartidas ({data.routes.length})</h2>
              <div className="upv-routes-grid">
                {data.routes.map((route) => {
                  const likeKey = `route-${route.id}`
                  return (
                    <article key={route.id} className="upv-route-card">
                      <div className="upv-route-head">
                        <h3>{route.title}</h3>
                        <span className="upv-route-days"><Clock size={12} /> {route.duration_days} d</span>
                      </div>
                      <p>{route.summary}</p>
                      <div className="upv-route-foot">
                        <small>{formatDate(route.created_at)}</small>
                        <button
                          type="button"
                          className={`com-action-btn com-action--like${route.liked_by_me ? ' is-active' : ''}${poppingId === likeKey ? ' is-popping' : ''}`}
                          onClick={(e) => togglePostLike('route', route.id, e)}
                          aria-pressed={Boolean(route.liked_by_me)}
                        >
                          <Heart size={15} fill={route.liked_by_me ? 'currentColor' : 'none'} />
                          <span className="com-like-count">{route.like_count ?? 0}</span>
                        </button>
                      </div>
                    </article>
                  )
                })}
              </div>
            </section>
          )}
        </div>
      )}

      {activePhoto && createPortal(
        <div className="upv-lightbox-backdrop" role="dialog" aria-modal="true" onClick={() => setActivePhoto(null)}>
          <div className="upv-lightbox-card" onClick={(e) => e.stopPropagation()}>
            <button type="button" className="upv-lightbox-close" onClick={() => setActivePhoto(null)} aria-label="Cerrar">
              <X size={18} />
            </button>
            <img src={activePhoto.image_url} alt={activePhoto.caption || activePhoto.place_name} />
            <div className="upv-lightbox-body">
              <div className="upv-lightbox-row">
                <div>
                  <strong>{activePhoto.place_name}</strong>
                  <small>{formatDate(activePhoto.created_at)}</small>
                </div>
                <button
                  type="button"
                  className={`com-action-btn com-action--like${activePhoto.liked_by_me ? ' is-active' : ''}`}
                  onClick={(e) => togglePostLike('photo', activePhoto.id, e)}
                >
                  <Heart size={16} fill={activePhoto.liked_by_me ? 'currentColor' : 'none'} />
                  <span>{activePhoto.like_count ?? 0}</span>
                </button>
              </div>
              {activePhoto.caption && <p>{activePhoto.caption}</p>}
            </div>
          </div>
        </div>,
        document.body,
      )}
    </section>
  )
}
