import { useCallback, useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import {
  ArrowLeft,
  Check,
  ChevronRight,
  Globe,
  Heart,
  Lock,
  MapPin,
  Mountain,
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

function folioCodeFor(index, provinceSlug = '') {
  const prefix = (provinceSlug || 'cr').slice(0, 3).toUpperCase()
  return `#CR-${prefix}-${String(index + 1).padStart(2, '0')}`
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
      <section className="stc-upv-page">
        <button type="button" className="stc-back-pill" onClick={onBack}>
          <ArrowLeft size={15} /> Volver a Comunidad
        </button>
        <div className="stc-empty-box">Cargando perfil de explorador…</div>
      </section>
    )
  }

  if (error && !data) {
    return (
      <section className="stc-upv-page">
        <button type="button" className="stc-back-pill" onClick={onBack}>
          <ArrowLeft size={15} /> Volver a Comunidad
        </button>
        <div className="stc-empty-box">{error}</div>
      </section>
    )
  }

  const profile = data.profile
  const provinceName = provinces.find((p) => p.slug === profile.home_province_slug)?.name || 'Costa Rica'

  return (
    <section className="stc-upv-page" aria-label={`Perfil de ${profile.display_name}`}>
      <div className="stc-upv-top">
        <button type="button" className="stc-back-pill" onClick={onBack}>
          <ArrowLeft size={15} aria-hidden="true" /> Volver a Comunidad
        </button>
        {data.isSelf && onOpenOwnPassport && (
          <button type="button" className="stc-btn-cream" onClick={onOpenOwnPassport}>
            Abrir mi pasaporte completo
          </button>
        )}
      </div>

      {/* Tarjeta Pasaporte de Explorador (Stitch) */}
      <article className="stc-upv-card">
        <div className="stc-upv-banner">
          {profile.banner_url ? (
            <img src={profile.banner_url} alt={`Portada de ${profile.display_name}`} />
          ) : (
            <div className="stc-upv-banner-fallback" />
          )}
          <span className={`stc-upv-vis-pill ${profile.passport_visibility === 'public' ? 'is-public' : 'is-private'}`}>
            {profile.passport_visibility === 'public'
              ? <><Globe size={12} aria-hidden="true" /> Perfil público</>
              : <><Lock size={12} aria-hidden="true" /> Perfil privado</>}
          </span>
        </div>

        <div className="stc-upv-body">
          <div className="stc-upv-identity">
            <div className="stc-upv-avatar">
              {profile.avatar_url ? (
                <img src={profile.avatar_url} alt={profile.display_name} />
              ) : (
                <span>{getInitials(profile.display_name)}</span>
              )}
            </div>

            <div className="stc-upv-name-col">
              <h1>{profile.display_name}</h1>
              <p className="stc-upv-location">
                <MapPin size={13} aria-hidden="true" /> {provinceName}
              </p>
            </div>

            {!data.isSelf && (
              <div className="stc-upv-friend-col">
                {data.friendshipStatus === 'accepted' ? (
                  <span className="stc-friend-status is-accepted">
                    <UserCheck size={15} /> Amigos
                  </span>
                ) : data.friendshipStatus === 'pending_outgoing' ? (
                  <span className="stc-friend-status is-pending">
                    <Check size={15} /> Solicitud enviada
                  </span>
                ) : data.friendshipStatus === 'pending_incoming' ? (
                  <button type="button" className="stc-btn-forest" disabled={busyFriend} onClick={handleFriendAction}>
                    <UserCheck size={15} /> Aceptar solicitud
                  </button>
                ) : (
                  <button type="button" className="stc-btn-forest" disabled={busyFriend} onClick={handleFriendAction}>
                    <UserPlus size={15} /> Agregar amigo
                  </button>
                )}
              </div>
            )}
          </div>

          {profile.bio && <p className="stc-upv-bio">{profile.bio}</p>}

          <div className="stc-upv-stats">
            <div>
              <strong>{data.stats?.posts ?? 0}</strong>
              <span>Publicaciones</span>
            </div>
            <div>
              <strong>{data.stats?.visits ?? 0}</strong>
              <span>Visitas</span>
            </div>
            <div>
              <strong>{data.stats?.provinces ?? 0}/7</strong>
              <span>Provincias</span>
            </div>
            <div>
              <strong>{data.stats?.likesReceived ?? 0}</strong>
              <span>Me gusta recibidos</span>
            </div>
          </div>
        </div>
      </article>

      {data.locked ? (
        <div className="stc-upv-locked">
          <span className="stc-lock-badge" aria-hidden="true">
            <Lock size={22} />
          </span>
          <h2>Este perfil es privado – Enviá una solicitud de amistad para ver sus postales</h2>
          {data.friendshipStatus === 'pending_outgoing' ? (
            <span className="stc-friend-status is-pending"><Check size={15} /> Solicitud enviada</span>
          ) : (
            <button type="button" className="stc-btn-forest" disabled={busyFriend} onClick={handleFriendAction}>
              {data.friendshipStatus === 'pending_incoming' ? 'Aceptar solicitud de amistad' : 'Enviar solicitud de amistad'}
            </button>
          )}
        </div>
      ) : (
        <>
          {/* Postales de viaje (Polaroids 3 columnas estilo Stitch) */}
          <section className="stc-upv-section">
            <div className="stc-upv-section-head">
              <h2>Postales de viaje</h2>
              <span className="stc-count-pill">{data.photos?.length ?? 0} registros recientes</span>
            </div>

            {(!data.photos || data.photos.length === 0) ? (
              <div className="stc-empty-box">Todavía no hay postales publicadas en este perfil.</div>
            ) : (
              <div className="stc-polaroid-grid">
                {data.photos.map((photo, idx) => {
                  const likeKey = `photo-${photo.id}`
                  return (
                    <article key={photo.id} className="stc-polaroid-card">
                      <button
                        type="button"
                        className="stc-polaroid-media"
                        onClick={() => setActivePhoto(photo)}
                      >
                        <img src={photo.image_url} alt={photo.caption || photo.place_name} loading="lazy" />
                      </button>

                      <div className="stc-polaroid-body">
                        <div className="stc-polaroid-title-row">
                          <strong>{photo.place_name}</strong>
                          <small>{formatDate(photo.created_at)}</small>
                        </div>
                        {photo.caption && <p className="stc-polaroid-caption">{photo.caption}</p>}
                        <div className="stc-polaroid-foot">
                          <span className="stc-folio-pill">{folioCodeFor(idx, profile.home_province_slug)}</span>
                          <button
                            type="button"
                            className={`stc-polaroid-like com-action--like${photo.liked_by_me ? ' is-active' : ''}${poppingId === likeKey ? ' is-popping' : ''}`}
                            onClick={(e) => togglePostLike('photo', photo.id, e)}
                            aria-pressed={Boolean(photo.liked_by_me)}
                          >
                            <Heart size={14} fill={photo.liked_by_me ? 'currentColor' : 'none'} />
                            <span>{photo.like_count ?? 0}</span>
                          </button>
                        </div>
                      </div>
                    </article>
                  )
                })}
              </div>
            )}
          </section>

          {/* Rutas compartidas (2 columnas compactas estilo Stitch) */}
          {data.routes?.length > 0 && (
            <section className="stc-upv-section">
              <div className="stc-upv-section-head">
                <h2>Rutas compartidas</h2>
              </div>
              <div className="stc-upv-routes-grid">
                {data.routes.map((route, idx) => (
                  <article key={route.id} className="stc-upv-route-item">
                    <span className="stc-route-icon-box" aria-hidden="true">
                      {idx % 2 === 0 ? <RouteIcon size={18} /> : <Mountain size={18} />}
                    </span>
                    <div className="stc-upv-route-copy">
                      <strong>{route.title}</strong>
                      <small>
                        {route.duration_days} {route.duration_days === 1 ? 'día' : 'días'} · {provinceName}
                      </small>
                    </div>
                    <button
                      type="button"
                      className={`stc-polaroid-like com-action--like${route.liked_by_me ? ' is-active' : ''}`}
                      onClick={(e) => togglePostLike('route', route.id, e)}
                      aria-label="Me gusta"
                    >
                      <Heart size={14} fill={route.liked_by_me ? 'currentColor' : 'none'} />
                      <span>{route.like_count ?? 0}</span>
                    </button>
                    <ChevronRight size={16} className="stc-friend-chev" aria-hidden="true" />
                  </article>
                ))}
              </div>
            </section>
          )}
        </>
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
                  className={`stc-pill-action com-action--like${activePhoto.liked_by_me ? ' is-active' : ''}`}
                  onClick={(e) => togglePostLike('photo', activePhoto.id, e)}
                >
                  <Heart size={15} fill={activePhoto.liked_by_me ? 'currentColor' : 'none'} />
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
