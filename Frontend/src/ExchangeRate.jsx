import { useEffect, useState } from 'react'
import { api } from './services/api'

const currency = (code) => new Intl.NumberFormat('es-CR', { style: 'currency', currency: code })

export default function ExchangeRate({ token, convert = false }) {
  const [data, setData] = useState(null)
  const [failed, setFailed] = useState(false)
  const [amount, setAmount] = useState('')
  const [direction, setDirection] = useState('USD')
  useEffect(() => {
    const controller = new AbortController()
    api('exchange-rate', { token, signal: controller.signal }).then(setData)
      .catch(() => { if (!controller.signal.aborted) setFailed(true) })
    return () => controller.abort()
  }, [token])

  const rate = data?.rate
  const value = direction === 'USD' ? Number(amount) * rate?.compra : Number(amount) / rate?.venta
  return <aside className="panel">
    <h3>Tipo de cambio de referencia</h3>
    {rate ? <p>1 USD · Compra {currency('CRC').format(rate.compra)} · Venta {currency('CRC').format(rate.venta)} · {rate.fecha}
      {rate.stale && ' (último dato guardado)'} · {rate.fuente}</p> : <p>{data || failed ? 'Desconocido' : 'Consultando…'}</p>}
    {convert && rate && <div className="place-actions">
      <label>Monto <input type="number" min="0" step="any" value={amount} onChange={(event) => setAmount(event.target.value)} /></label>
      <label>Moneda de origen <select value={direction} onChange={(event) => setDirection(event.target.value)}>
        <option value="USD">Dólares (USD)</option><option value="CRC">Colones (CRC)</option>
      </select></label>
      {amount && Number(amount) >= 0 && Number.isFinite(value) && <output>{currency(direction === 'USD' ? 'CRC' : 'USD').format(value)}</output>}
    </div>}
    {data?.source && <a href={data.source} target="_blank" rel="noopener noreferrer">Consultar fuente oficial</a>}
  </aside>
}
