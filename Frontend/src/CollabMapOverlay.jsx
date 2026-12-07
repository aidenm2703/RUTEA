import { useEffect, useMemo, useRef, useState } from 'react'
import { Radio, Users } from 'lucide-react'
import './CollabMapOverlay.css'

const CHANNEL_NAME = 'rutea-live-collab-v1'

function createSessionId() {
  return `exp-${Math.random().toString(36).slice(2, 8)}`
}

export default function CollabMapOverlay({ viewportRef, routeLabel, selectedName }) {
  const [collabEnabled, setCollabEnabled] = useState(true)
  const [tabPeers, setTabPeers] = useState({})
  const [pings, setPings] = useState([])

  const sessionIdRef = useRef(createSessionId())
  const channelRef = useRef(null)
  const lastSentRef = useRef(0)

  // Canal real entre pestañas abiertas del navegador (BroadcastChannel)
  useEffect(() => {
    if (typeof window === 'undefined' || typeof BroadcastChannel === 'undefined') return undefined
    const channel = new BroadcastChannel(CHANNEL_NAME)
    channelRef.current = channel
    const myId = sessionIdRef.current

    const onMessage = (event) => {
      const msg = event.data
      if (!msg || msg.sender === myId) return

      if (msg.type === 'cursor') {
        setTabPeers((prev) => ({
          ...prev,
          [msg.sender]: {
            id: msg.sender,
            name: msg.label || 'Otra pestaña activa',
            color: '#B8603C',
            x: msg.x,
            y: msg.y,
            updatedAt: Date.now(),
          },
        }))
      } else if (msg.type === 'ping') {
        const pingId = `${msg.sender}-${Date.now()}`
        setPings((prev) => [...prev.slice(-4), { id: pingId, x: msg.x, y: msg.y, color: '#B8603C' }])
        window.setTimeout(() => {
          setPings((prev) => prev.filter((item) => item.id !== pingId))
        }, 1200)
      } else if (msg.type === 'leave') {
        setTabPeers((prev) => {
          const next = { ...prev }
          delete next[msg.sender]
          return next
        })
      }
    }

    channel.addEventListener('message', onMessage)

    const cleanupInterval = window.setInterval(() => {
      const cutoff = Date.now() - 8000
      setTabPeers((prev) => {
        const entries = Object.entries(prev).filter(([, peer]) => peer.updatedAt > cutoff)
        return entries.length === Object.keys(prev).length ? prev : Object.fromEntries(entries)
      })
    }, 3000)

    return () => {
      channel.postMessage({ type: 'leave', sender: myId })
      channel.removeEventListener('message', onMessage)
      channel.close()
      window.clearInterval(cleanupInterval)
    }
  }, [])

  // Emitir movimiento y clics sobre el visor del mapa entre pestañas reales
  useEffect(() => {
    const el = viewportRef?.current
    if (!el || !collabEnabled) return undefined

    const sendCoords = (type, clientX, clientY) => {
      const channel = channelRef.current
      if (!channel) return
      const rect = el.getBoundingClientRect()
      if (!rect.width || !rect.height) return
      const x = Math.min(0.95, Math.max(0.05, (clientX - rect.left) / rect.width))
      const y = Math.min(0.92, Math.max(0.08, (clientY - rect.top) / rect.height))
      channel.postMessage({
        type,
        sender: sessionIdRef.current,
        label: `Pestaña · ${routeLabel || selectedName || 'Mapa'}`,
        x,
        y,
      })
    }

    const onMove = (event) => {
      const now = Date.now()
      if (now - lastSentRef.current < 48) return
      lastSentRef.current = now
      sendCoords('cursor', event.clientX, event.clientY)
    }

    const onDown = (event) => {
      const rect = el.getBoundingClientRect()
      if (!rect.width || !rect.height) return
      const x = Math.min(0.95, Math.max(0.05, (event.clientX - rect.left) / rect.width))
      const y = Math.min(0.92, Math.max(0.08, (event.clientY - rect.top) / rect.height))
      const localId = `local-${Date.now()}`
      setPings((prev) => [...prev.slice(-4), { id: localId, x, y, color: '#2F6E49' }])
      window.setTimeout(() => {
        setPings((prev) => prev.filter((item) => item.id !== localId))
      }, 1100)
      sendCoords('ping', event.clientX, event.clientY)
    }

    el.addEventListener('pointermove', onMove, { passive: true })
    el.addEventListener('pointerdown', onDown, { passive: true })
    return () => {
      el.removeEventListener('pointermove', onMove)
      el.removeEventListener('pointerdown', onDown)
    }
  }, [viewportRef, collabEnabled, routeLabel, selectedName])

  const liveTabList = useMemo(() => Object.values(tabPeers), [tabPeers])

  return (
    <>
      {liveTabList.length > 0 && (
        <div className="rutea-collab-hud">
          <button
            type="button"
            className={`rutea-collab-pill ${collabEnabled ? 'is-active' : ''}`}
            aria-pressed={collabEnabled}
            onClick={() => setCollabEnabled((v) => !v)}
          >
            <Users size={13} aria-hidden="true" />
            <span>
              {collabEnabled ? `En vivo · ${liveTabList.length + 1} pestañas` : 'Sincronización pausada'}
            </span>
            {collabEnabled && <Radio size={12} className="rutea-collab-live-icon" aria-hidden="true" />}
          </button>
        </div>
      )}

      {collabEnabled && (pings.length > 0 || liveTabList.length > 0) && (
        <div className="rutea-collab-stage" aria-hidden="true">
          {pings.map((ping) => (
            <span
              key={ping.id}
              className="rutea-collab-ping"
              style={{
                left: `${(ping.x * 100).toFixed(1)}%`,
                top: `${(ping.y * 100).toFixed(1)}%`,
                '--ping-color': ping.color,
              }}
            />
          ))}

          {liveTabList.map((peer) => (
            <div
              key={peer.id}
              className="rutea-collab-cursor is-realtime-peer"
              style={{
                left: `${(peer.x * 100).toFixed(1)}%`,
                top: `${(peer.y * 100).toFixed(1)}%`,
                '--peer-color': peer.color,
              }}
            >
              <svg width="16" height="16" viewBox="0 0 18 18" fill="none">
                <path
                  d="M2.5 2L15.5 7.4L9.4 9.5L7.3 15.6L2.5 2Z"
                  fill="var(--peer-color)"
                  stroke="#FFFDF9"
                  strokeWidth="1.5"
                  strokeLinejoin="round"
                />
              </svg>
              <span className="rutea-collab-tag">{peer.name}</span>
            </div>
          ))}
        </div>
      )}
    </>
  )
}
