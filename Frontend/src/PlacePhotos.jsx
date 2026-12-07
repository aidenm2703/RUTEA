import { useState } from 'react'
import { api } from './services/api'
import RuteaLoader from './RuteaLoader'

export default function PlacePhotos({ id, name, token }) {
  const [photos, setPhotos] = useState(null)
  const [current, setCurrent] = useState(null)
  const [busy, setBusy] = useState(false)
  const [reason, setReason] = useState('')

  async function show(index, entries = photos, refresh = true) {
    setBusy(true)
    setReason('')
    setCurrent(null)
    try {
      const list = entries ?? (await api(`places/${encodeURIComponent(id)}/photos`, { token })).photos
      setPhotos(list)
      const item = list[index]
      if (!item) return
      try {
        const query = new URLSearchParams({ name: item.name, w: '960', ...(refresh ? {} : { refresh: '0' }) })
        const { url } = await api(`places/photo?${query}`, {
          token, headers: { Accept: 'application/json' },
        })
        setCurrent({ url, index, authors: item.authorAttributions })
      } catch (error) {
        if (refresh && error.details?.photos?.length) return await show(Math.min(index, error.details.photos.length - 1), error.details.photos, false)
        throw error
      }
    } catch (error) {
      setReason(error.message)
    } finally {
      setBusy(false)
    }
  }

  return <div className="place-photo-placeholder" aria-busy={busy}>
    {busy && <RuteaLoader variant="inline" title="Cargando fotografías del lugar…" />}
    {!busy && current && <figure className="place-photo">
      <img src={current.url} alt={`Foto ${current.index + 1} de ${name}`} referrerPolicy="no-referrer"
        onError={() => { setCurrent(null); setReason('Sin foto disponible') }} />
      <figcaption>Google Maps{current.authors.map((author, index) => <span key={index}>
        {' · '}{author.uri?.startsWith('https://') ? <a href={author.uri} target="_blank" rel="noopener noreferrer">{author.displayName}</a> : author.displayName}
      </span>)}</figcaption>
    </figure>}
    {!busy && reason && <p role="status">{reason}</p>}
    {!busy && !reason && (!id || photos?.length === 0) && <p>Sin foto disponible</p>}
    {!busy && id && !current && photos?.length !== 0 && <button className="secondary" onClick={() => show(0, null)}>Ver fotos del lugar</button>}
    {!busy && current && photos.length > 1 && <div className="place-actions">
      <button className="secondary" onClick={() => show(current.index - 1)} disabled={current.index === 0}>Anterior</button>
      <span>{current.index + 1} / {photos.length}</span>
      <button className="secondary" onClick={() => show(current.index + 1)} disabled={current.index === photos.length - 1}>Siguiente</button>
    </div>}
  </div>
}
