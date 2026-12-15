import { useSyncExternalStore } from 'react'

const listeners = new Set()
let watchId = null
let snapshot = { status: 'idle', coordinates: null, accuracy: null }
const SERVER_SNAPSHOT = { status: 'idle', coordinates: null, accuracy: null }

function publish(next) {
  snapshot = { ...snapshot, ...next }
  listeners.forEach((listener) => listener())
}

function subscribe(listener) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

function getSnapshot() {
  return snapshot
}

function getServerSnapshot() {
  return SERVER_SNAPSHOT
}

export function useLiveLocation() {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot)
}

export function startLiveLocationWatch() {
  if (watchId !== null) return true
  if (typeof navigator === 'undefined' || !navigator.geolocation) {
    publish({ status: 'unavailable', coordinates: null, accuracy: null })
    return false
  }

  publish({ status: 'loading' })
  try {
    watchId = navigator.geolocation.watchPosition(({ coords }) => {
    const lat = Number(coords.latitude)
    const lon = Number(coords.longitude)
    if (!Number.isFinite(lat) || !Number.isFinite(lon) || lat < 7 || lat > 12 || lon < -87 || lon > -82) {
      publish({ status: 'outside', coordinates: null, accuracy: null })
      return
    }
    publish({
      status: 'granted',
      coordinates: { lat: Number(lat.toFixed(5)), lon: Number(lon.toFixed(5)) },
      accuracy: Number.isFinite(coords.accuracy) ? Math.round(coords.accuracy) : null,
    })
  }, (error) => {
    watchId = null
    if (error.code === 1 && typeof localStorage !== 'undefined') {
      localStorage.removeItem('rutea-location-consent')
    }
    publish({
      status: error.code === 1 ? 'denied' : 'unavailable',
      coordinates: null,
      accuracy: null,
    })
    }, { enableHighAccuracy: true, maximumAge: 0, timeout: 20000 })
  } catch {
    watchId = null
    publish({ status: 'unavailable', coordinates: null, accuracy: null })
    return false
  }
  return true
}

export function stopLiveLocationWatch() {
  if (watchId !== null && typeof navigator !== 'undefined') navigator.geolocation?.clearWatch(watchId)
  watchId = null
  publish({ status: 'idle', coordinates: null, accuracy: null })
}
