import { useEffect, useMemo, useState } from 'react'
import {
  ArrowRight,
  Award,
  Bell,
  Calendar,
  CheckCheck,
  Heart,
  Mail,
  Settings,
  UserCheck,
  UserPlus,
} from 'lucide-react'
import { api } from './services/api'

import ProactiveNudge from './ProactiveNudge'
const CATEGORY_TABS = [
  { id: 'all', label: 'Todas', tone: 'forest' },
  { id: 'interaccion', label: 'Interacciones', tone: 'rose' },
  { id: 'evento', label: 'Eventos CR', tone: 'sky' },
  { id: 'aviso', label: 'Avisos RUTEA', tone: 'cream' },
]

const FEATURED_EVENTS = [
  {
    id: 'evt-boruca',
    province: 'San José',
    provinceTone: 'sky',
    date: '18 DIC',
    title: 'Feria de Artesanía Boruca',
    cta: 'Explorar en catálogo',
    view: 'explorar',
  },
  {
    id: 'evt-ostional',
    province: 'Guanacaste',
    provinceTone: 'lime',
    date: '22 DIC',
    title: 'Temporada de Desove en Ostional',
    cta: 'Ver detalles',
    view: 'biodiversidad',
  },
]

function formatRelative(raw) {
  if (!raw) return 'Justo ahora'
  const date = new Date(raw)
  if (Number.isNaN(date.getTime())) return ''
  const diffMin = Math.floor((Date.now() - date.getTime()) / 60000)
  if (diffMin < 1) return 'Justo ahora'
  if (diffMin < 60) return `Hace ${diffMin} min`
  const diffH = Math.floor(diffMin / 60)
  if (diffH < 24) return `Hace ${diffH} ${diffH === 1 ? 'hora' : 'horas'}`
  const diffD = Math.floor(diffH / 24)
  if (diffD < 7) return `Hace ${diffD} ${diffD === 1 ? 'día' : 'días'}`
  return new Intl.DateTimeFormat('es-CR', { day: 'numeric', month: 'short' }).format(date)
}

function getBucket(raw) {
  if (!raw) return 'hoy'
  const date = new Date(raw)
  if (Number.isNaN(date.getTime())) return 'hoy'
  const diffHours = (Date.now() - date.getTime()) / 3600000
  if (diffHours < 24) return 'hoy'
  if (diffHours < 24 * 7) return 'semana'
  return 'anteriores'
}

function getInitials(name = 'V') {
  const parts = String(name || 'V').trim().split(/\s+/).filter(Boolean)
  return parts.slice(0, 2).map((p) => p[0]?.toUpperCase() || '').join('') || 'V'
}

function formatDayStamp(raw) {
  const d = raw ? new Date(raw) : new Date()
  if (Number.isNaN(d.getTime())) return { month: 'DIC', day: '10' }
  const month = new Intl.DateTimeFormat('es-CR', { month: 'short' }).format(d).replace('.', '').toUpperCase()
  const day = String(d.getDate()).padStart(2, '0')
  return { month, day }
}

export default function NotificationsPage({
  token,
  onNavigate,
  onOpenUserProfile,
  onUnreadChange,
  realtimeTick = 0,
}) {
  const [items, setItems] = useState([])
  const [filter, setFilter] = useState('all')
  const [onlyUnread, setOnlyUnread] = useState(false)
  const [loading, setLoading] = useState(true)
  const [acceptedIds, setAcceptedIds] = useState(() => new Set())
  const [quickPrefs, setQuickPrefs] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem('rutea-notif-prefs') || '{}')
      return {
        interacciones: saved.interacciones !== false,
        eventos: saved.eventos !== false,
        avisos: saved.avisos !== false,
      }
    } catch {
      return { interacciones: true, eventos: true, avisos: true }
    }
  })

  useEffect(() => {
    if (!token) return undefined
    let cancelled = false
    api('community/notifications', { token })
      .then((res) => {
        if (cancelled) return
        const list = res?.notifications ?? []
        setItems(list)
        onUnreadChange?.(res?.unreadCount ?? list.filter((n) => !n.is_read).length)
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => { cancelled = true }
  }, [token, onUnreadChange, realtimeTick])

  const filtered = useMemo(() => {
    return items.filter((item) => {
      if (filter !== 'all' && item.category !== filter) return false
      if (onlyUnread && item.is_read) return false
      return true
    })
  }, [items, filter, onlyUnread])

  const grouped = useMemo(() => {
    const groups = { hoy: [], semana: [], anteriores: [] }
    for (const item of filtered) {
      groups[getBucket(item.created_at)].push(item)
    }
    return [
      { key: 'hoy', label: 'HOY', list: groups.hoy },
      { key: 'semana', label: 'ESTA SEMANA', list: groups.semana },
      { key: 'anteriores', label: 'ANTERIORES', list: groups.anteriores },
    ].filter((g) => g.list.length > 0)
  }, [filtered])

  const unreadCount = useMemo(() => items.filter((i) => !i.is_read).length, [items])
  const weekCount = useMemo(() => items.filter((i) => getBucket(i.created_at) !== 'anteriores').length, [items])
  const eventsCount = useMemo(() => items.filter((i) => i.category === 'evento').length, [items])

  function toggleQuickPref(key) {
    setQuickPrefs((prev) => {
      const next = { ...prev, [key]: !prev[key] }
      try { localStorage.setItem('rutea-notif-prefs', JSON.stringify(next)) } catch { /* ignore */ }
      return next
    })
  }

  async function markOneRead(item, navigateAfter = true) {
    if (!item.is_read) {
      setItems((prev) => prev.map((n) => (n.id === item.id ? { ...n, is_read: true } : n)))
      onUnreadChange?.(Math.max(0, unreadCount - 1))
      api(`community/notifications/${item.id}/read`, { method: 'PATCH', token }).catch(() => {})
    }
    if (!navigateAfter) return
    if (item.target_type === 'user_profile' && item.target_id && onOpenUserProfile) {
      onOpenUserProfile(item.target_id)
    } else if (item.target_type === 'view' && item.target_id && onNavigate) {
      onNavigate(item.target_id)
    }
  }

  async function acceptFriendFromNotif(event, item) {
    event.stopPropagation()
    if (!item.actor_id) return
    try {
      await api(`me/friends/${item.actor_id}/accept`, { method: 'POST', token })
      setAcceptedIds((prev) => new Set(prev).add(item.id))
      markOneRead(item, false)
    } catch {
      // ignore if already accepted
    }
  }

  async function markAllRead() {
    if (unreadCount === 0) return
    setItems((prev) => prev.map((n) => ({ ...n, is_read: true })))
    onUnreadChange?.(0)
    await api('community/notifications/read-all', { method: 'POST', token }).catch(() => {})
  }

  return (
    <section className="stc-notif-page" aria-label="Buzón de notificaciones">
      <ProactiveNudge surface="notificaciones" token={token} variant="notification" />
      {/* Cabecera postal estilo Stitch */}
      <header className="stc-notif-masthead">
        <div className="stc-postmark-stamp" aria-hidden="true">
          <span>CORREO</span>
          <strong>RUTEA</strong>
          <small>CR · &apos;26</small>
        </div>

        <div className="stc-notif-mast-left">
          <span className="stc-notif-live-pill">
            <span className="stc-live-dot" aria-hidden="true" /> BUZÓN EN TIEMPO REAL
          </span>
          <h1>Notificaciones</h1>
          <p>
            Despachos de tu bitácora, saludos de otros exploradores y eventos culturales o naturales en Costa Rica.
          </p>
        </div>

        <div className="stc-notif-mast-actions">
          <label className="stc-unread-switch">
            <input
              type="checkbox"
              checked={onlyUnread}
              onChange={(e) => setOnlyUnread(e.target.checked)}
            />
            <span className="stc-switch-track" aria-hidden="true" />
            <span>Solo sin leer</span>
          </label>
          <button
            type="button"
            className="stc-btn-forest"
            disabled={unreadCount === 0}
            onClick={markAllRead}
          >
            <CheckCheck size={15} aria-hidden="true" /> Marcar todas leídas
          </button>
        </div>
      </header>

      {/* Pestañas estilo carpeta de archivo */}
      <div className="stc-folder-tabs" role="tablist" aria-label="Filtrar notificaciones">
        {CATEGORY_TABS.map((tab) => {
          const count = tab.id === 'all'
            ? items.length
            : items.filter((i) => i.category === tab.id).length
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={filter === tab.id}
              className={`stc-folder-tab${filter === tab.id ? ' is-active' : ''}`}
              onClick={() => setFilter(tab.id)}
            >
              <span>{tab.label}</span>
              <span className={`stc-folder-badge stc-badge--${tab.tone}`}>{count}</span>
            </button>
          )
        })}
      </div>

      {/* Layout 2 columnas: Despachos + Resumen lateral */}
      <div className="stc-notif-layout">
        <div className="stc-notif-main">
          {loading ? (
            <div className="stc-empty-box">Abriendo tu buzón de expedición…</div>
          ) : grouped.length === 0 ? (
            <div className="stc-empty-box">
              <Bell size={28} />
              <h3>Sin despachos en esta vista</h3>
              <p>Cuando alguien interactúe con tu perfil o haya un evento nuevo, aparecerá aquí al instante.</p>
            </div>
          ) : (
            grouped.map((group) => (
              <div key={group.key} className="stc-notif-group">
                <div className="stc-group-divider">
                  <span>{group.label}</span>
                </div>

                <div className="stc-dispatch-list">
                  {group.list.map((item) => {
                    const isFriendReq = item.type === 'friend_request'
                    const isAccepted = acceptedIds.has(item.id)
                    const dayStamp = formatDayStamp(item.created_at)

                    return (
                      <article
                        key={item.id}
                        className={`stc-dispatch-card${item.is_read ? '' : ' is-unread'}`}
                        onClick={() => markOneRead(item, true)}
                        role="button"
                        tabIndex={0}
                        onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); markOneRead(item, true) } }}
                      >
                        {/* Ícono / Avatar izquierdo según categoría */}
                        {item.category === 'interaccion' ? (
                          <div className="stc-dispatch-avatar-wrap">
                            <span className="stc-dispatch-avatar">
                              {item.actor_avatar ? (
                                <img src={item.actor_avatar} alt={item.actor_name || ''} />
                              ) : (
                                getInitials(item.actor_name || item.title)
                              )}
                            </span>
                            <span className={`stc-dispatch-subicon ${item.type === 'post_like' ? 'is-heart' : 'is-friend'}`}>
                              {item.type === 'post_like' ? <Heart size={10} fill="currentColor" /> : <UserPlus size={10} />}
                            </span>
                          </div>
                        ) : item.category === 'evento' ? (
                          <div className="stc-date-tile" aria-hidden="true">
                            <small>{dayStamp.month}</small>
                            <strong>{dayStamp.day}</strong>
                          </div>
                        ) : (
                          <div className="stc-stamp-tile" aria-hidden="true">
                            <Award size={20} />
                          </div>
                        )}

                        <div className="stc-dispatch-body">
                          <div className="stc-dispatch-top">
                            {!item.is_read && <span className="stc-unread-pip" aria-label="No leída" />}
                            {item.category === 'evento' && (
                              <span className="stc-prov-pill stc-prov--sky">Costa Rica</span>
                            )}
                            <span className="stc-dispatch-time">{formatRelative(item.created_at)}</span>
                          </div>

                          <h3 className="stc-dispatch-title">{item.title}</h3>
                          <p className="stc-dispatch-desc">{item.body}</p>

                          {/* Acciones inline interactivas */}
                          {isFriendReq && item.actor_id ? (
                            <div className="stc-dispatch-actions">
                              {isAccepted ? (
                                <span className="stc-inline-accepted"><UserCheck size={13} /> Solicitud aceptada</span>
                              ) : (
                                <button
                                  type="button"
                                  className="stc-mini-forest"
                                  onClick={(e) => acceptFriendFromNotif(e, item)}
                                >
                                  Aceptar
                                </button>
                              )}
                              <button
                                type="button"
                                className="stc-mini-outline"
                                onClick={(e) => {
                                  e.stopPropagation()
                                  markOneRead(item, false)
                                  onOpenUserProfile?.(item.actor_id)
                                }}
                              >
                                Ver perfil
                              </button>
                            </div>
                          ) : (
                            <span className="stc-dispatch-link">
                              {item.category === 'evento' ? 'Ver evento' : item.category === 'aviso' ? 'Explorar' : 'Ver detalle'}
                              <ArrowRight size={13} aria-hidden="true" />
                            </span>
                          )}
                        </div>
                      </article>
                    )
                  })}
                </div>
              </div>
            ))
          )}
        </div>

        {/* Columna lateral derecha estilo Stitch */}
        <aside className="stc-notif-sidebar" aria-label="Resumen de tu buzón y preferencias">
          <section className="stc-side-card">
            <div className="stc-side-head">
              <h3>Resumen de tu buzón</h3>
              <Mail size={16} color="#1E4D2B" aria-hidden="true" />
            </div>
            <div className="stc-mailbox-stats">
              <div>
                <strong>{unreadCount}</strong>
                <span>SIN LEER</span>
              </div>
              <div>
                <strong>{weekCount}</strong>
                <span>ESTA SEMANA</span>
              </div>
              <div>
                <strong>{eventsCount + FEATURED_EVENTS.length}</strong>
                <span>EVENTOS CR</span>
              </div>
            </div>
          </section>

          <section className="stc-side-card">
            <div className="stc-side-head">
              <h3>Próximos eventos destacados</h3>
              <Calendar size={15} color="#173F4A" aria-hidden="true" />
            </div>
            <div className="stc-featured-events">
              {FEATURED_EVENTS.map((ev) => (
                <div key={ev.id} className="stc-mini-event-card">
                  <div className="stc-mini-event-top">
                    <span className={`stc-prov-pill stc-prov--${ev.provinceTone}`}>{ev.province}</span>
                    <small>{ev.date}</small>
                  </div>
                  <strong>{ev.title}</strong>
                  <button
                    type="button"
                    className="stc-mini-event-link"
                    onClick={() => onNavigate?.(ev.view)}
                  >
                    {ev.cta} <ArrowRight size={12} aria-hidden="true" />
                  </button>
                </div>
              ))}
            </div>
          </section>

          <section className="stc-side-card">
            <div className="stc-side-head">
              <h3>Preferencias rápidas</h3>
            </div>
            <div className="stc-quick-toggles">
              <label className="stc-toggle-row">
                <span>Interacciones de perfil</span>
                <input type="checkbox" checked={quickPrefs.interacciones} onChange={() => toggleQuickPref('interacciones')} />
                <span className="stc-toggle-pill" aria-hidden="true" />
              </label>
              <label className="stc-toggle-row">
                <span>Eventos culturales CR</span>
                <input type="checkbox" checked={quickPrefs.eventos} onChange={() => toggleQuickPref('eventos')} />
                <span className="stc-toggle-pill" aria-hidden="true" />
              </label>
              <label className="stc-toggle-row">
                <span>Avisos de RUTEA</span>
                <input type="checkbox" checked={quickPrefs.avisos} onChange={() => toggleQuickPref('avisos')} />
                <span className="stc-toggle-pill" aria-hidden="true" />
              </label>
            </div>
            <button
              type="button"
              className="stc-settings-link"
              onClick={() => onNavigate?.('ajustes')}
            >
              Ir a Ajustes completos <Settings size={13} aria-hidden="true" />
            </button>
          </section>
        </aside>
      </div>
    </section>
  )
}
