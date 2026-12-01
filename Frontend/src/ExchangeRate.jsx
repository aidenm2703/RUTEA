import { useEffect, useState } from 'react'
import { api } from './services/api'

const crc = new Intl.NumberFormat('es-CR', { style: 'currency', currency: 'CRC' })

export default function ExchangeRate({ token }) {
  const [data, setData] = useState(null)
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    const controller = new AbortController()
    api('exchange', { token, signal: controller.signal }).then(setData)
      .catch(() => { if (!controller.signal.aborted) setFailed(true) })
    return () => controller.abort()
  }, [token])

  return <aside className="panel">
    <h2>Tipo de cambio del BCCR</h2>
    {data?.rate ? <p>1 USD · Compra {crc.format(data.rate.buy)} · Venta {crc.format(data.rate.sell)} · {data.rate.date}
      {data.rate.stale && ' (último dato guardado)'}</p> : <p>{data || failed ? 'Desconocido' : 'Consultando…'}</p>}
    {data?.source && <a href={data.source} target="_blank" rel="noopener noreferrer">Consultar fuente oficial</a>}
  </aside>
}
