import { useEffect, useMemo, useState } from 'react'
import {
  Bell,
  Calendar,
  CheckCheck,
  Heart,
  Megaphone,
  Sparkles,
  UserPlus,
} from 'lucide-react'
import { api } from './services/api'

const CATEGORY_TABS = [
  { id: 'all', label: 'Todas' },
  { id: 'interaccion', label: 'Interacciones' },
  { id: 'evento', label: 'Eventos' },
  { id: 'aviso', label: 'Avisos RUTEA' },
]

function formatRelative(raw) {
  if (!raw) return 'Ahora'
  const date = new Date(raw)
  if (Number.isNaN(date.getTime())) return ''
  const diffMin = Math.floor((Date.now() - date.getTime()) / 60000)
  if (diffMin < 1) return 'Justo ahora'
  if (diffMin < 60) return `Hace ${diffMin} min`
  const diffH = Math.floor(diffMin / 60)
  if (diffH < 24) return `Hace ${diffH} h`
  return new Intl.DateTimeFormat('es-CR', { day: 'numeric', month: 'short' }).format(date)
}

function getNotifIcon(item) {
  if (item.category === 'evento') return Calendar
  if (item.category === 'aviso') return Megaphone
  if (item.type === 'post_like') return Heart
  if (item.type?.includes('friend')) return UserPlus
  return Sparkles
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
  const [loading, setLoading] = useState(true)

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
    if (filter === 'all') return items
    return items.filter((item) => item.category === filter)
  }, [items, filter])

  const unreadCount = useMemo(() => items.filter((i) => !i.is_read).length, [items])

  async function markOneRead(item) {
    if (!item.is_read) {
      setItems((prev) => prev.map((n) => (n.id === item.id ? { ...n, is_read: true } : n)))
      onUnreadChange?.(Math.max(0, unreadCount - 1))
      api(`community/notifications/${item.id}/read`, { method: 'PATCH', token }).catch(() => {})
    }
    if (item.target_type === 'user_profile' && item.target_id && onOpenUserProfile) {
      onOpenUserProfile(item.target_id)
    } else if (item.target_type === 'view' && item.target_id && onNavigate) {
      onNavigate(item.target_id)
    }
  }

  async function markAllRead() {
    if (unreadCount === 0) return
    setItems((prev) => prev.map((n) => ({ ...n, is_read: true })))
    onUnreadChange?.(0)
    await api('community/notifications/read-all', { method: 'POST', token }).catch(() => {})
  }

  return (
    <section className="notif-page" aria-label="Notificaciones">
      <header className="notif-hero">
        <div>
          <span className="notif-kicker"><Bell size={13} /> Centro en tiempo real</span>
          <h1>Notificaciones</h1>
          <p>
            Interacciones con tu perfil, solicitudes de amistad, eventos culturales de Costa Rica y avisos de RUTEA.
          </p>
        </div>
        <button
          type="button"
          className="tn-btn tn-btn-secondary"
          disabled={unreadCount === 0}
          onClick={markAllRead}
        >
          <CheckCheck size={15} /> Marcar todas leídas
        </button>
      </header>

      <div className="notif-tabs" role="tablist" aria-label="Filtrar notificaciones">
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
              className={`notif-tab${filter === tab.id ? ' is-active' : ''}`}
              onClick={() => setFilter(tab.id)}
            >
              <span>{tab.label}</span>
              <small>{count}</small>
            </button>
          )
        })}
      </div>

      {loading ? (
        <div className="notif-empty">Cargando notificaciones…</div>
      ) : filtered.length === 0 ? (
        <div className="notif-empty">
          <Bell size={28} />
          <h3>Sin novedades en esta categoría</h3>
          <p>Cuando alguien interactúe con tu perfil o haya un evento nuevo, aparecerá aquí al instante.</p>
        </div>
      ) : (
        <div className="notif-list">
          {filtered.map((item) => {
            const Icon = getNotifIcon(item)
            return (
              <button
                key={item.id}
                type="button"
                className={`notif-card notif-cat--${item.category}${item.is_read ? '' : ' is-unread'}`}
                onClick={() => markOneRead(item)}
              >
                <span className="notif-icon-wrap">
                  {item.actor_avatar ? (
                    <img src={item.actor_avatar} alt={item.actor_name || ''} className="notif-actor-img" />
                  ) : (
                    <Icon size={18} aria-hidden="true" />
                  )}
                </span>
                <div className="notif-body">
                  <div className="notif-title-row">
                    <strong>{item.title}</strong>
                    <span className="notif-time">{formatRelative(item.created_at)}</span>
                  </div>
                  <p>{item.body}</p>
                  <span className="notif-cat-pill">
                    {item.category === 'interaccion' ? 'Interacción' : item.category === 'evento' ? 'Evento' : 'Aviso RUTEA'}
                  </span>
                </div>
                {!item.is_read && <span className="notif-unread-dot" aria-label="No leída" />}
              </button>
            )
          })}
        </div>
      )}
    </section>
  )
}
