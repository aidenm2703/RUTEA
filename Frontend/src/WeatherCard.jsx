import { useEffect, useState } from 'react'
import { api } from './services/api'

export default function WeatherCard({ canton, token }) {
  const [data, setData] = useState(null)
  useEffect(() => {
    if (!canton) return
    const controller = new AbortController()
    api(`weather?canton=${encodeURIComponent(canton)}&days=3`, { token, signal: controller.signal })
      .then(setData).catch(() => { if (!controller.signal.aborted) setData({}) })
    return () => controller.abort()
  }, [canton, token])
  const forecast = data?.forecast
  return <aside className="panel">
    <h3>Clima{forecast && ` en ${forecast.place}`}</h3>
    {forecast ? <>
      {forecast.stale && <p>Último pronóstico guardado · {forecast.fetchedAt.slice(0, 10)}</p>}
      <ul>{forecast.days.map((day) => <li key={day.date}>{day.date} · {day.minCelsius ?? 'Desconocido'} a {day.maxCelsius ?? 'Desconocido'} °C · lluvia {day.rainProbability == null ? 'Desconocido' : day.rainProbability + ' %'}</li>)}</ul>
    </> : <p>{data || !canton ? 'Desconocido' : 'Consultando…'}</p>}
    <a href="https://open-meteo.com/" target="_blank" rel="noopener noreferrer">Weather data by Open-Meteo.com</a>
  </aside>
}
