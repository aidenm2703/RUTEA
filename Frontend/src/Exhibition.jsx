import { useState } from 'react'
import { ChevronLeft, ChevronRight, Compass, X } from 'lucide-react'

const stages = [
  { id: 'explorar', title: '1. Descubrir con criterio', text: 'Mapa por provincias y cantones, filtros de accesibilidad Ley 7600 y precios claros.' },
  { id: 'asistencia', title: '2. Recibir ayuda en contexto', text: 'Explora cerca de ti en el mapa, organiza viajes y recibe sugerencias personales en tu pasaporte.' },
  { id: 'pasaporte', title: '3. Sellar el pasaporte', text: 'Metas de recorrido por los 84 cantones y lugares emblemáticos de Costa Rica.' },
  { id: 'glosario', title: '4. Cultura y lenguaje', text: 'Términos locales, gastronomía tradicional y referencias verificadas.' },
]

export default function Exhibition({ onNavigate, onClose }) {
  const [step, setStep] = useState(0)
  const current = stages[step]

  function go(next) {
    const clamped = Math.max(0, Math.min(stages.length - 1, next))
    setStep(clamped)
    onNavigate(stages[clamped].id)
  }

  return (
    <aside className="exh-dock" aria-label="Recorrido guiado por RUTEA">
      <div className="exh-step-copy">
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: '0.7rem', textTransform: 'uppercase', letterSpacing: '0.08em', color: '#A7C957', fontWeight: 800 }}>
          <Compass size={12} /> Modo exposición · Paso {step + 1} de {stages.length}
        </span>
        <strong>{current.title}</strong>
        <p>{current.text}</p>
      </div>

      <div className="exh-controls">
        <button
          type="button"
          className="tn-btn tn-btn-secondary"
          style={{ padding: '7px 12px' }}
          disabled={step === 0}
          onClick={() => go(step - 1)}
        >
          <ChevronLeft size={15} /> Anterior
        </button>
        {step < stages.length - 1 ? (
          <button type="button" className="tn-btn tn-btn-primary" style={{ padding: '7px 12px' }} onClick={() => go(step + 1)}>
            Siguiente <ChevronRight size={15} />
          </button>
        ) : (
          <button type="button" className="tn-btn tn-btn-primary" style={{ padding: '7px 12px' }} onClick={onClose}>
            Finalizar recorrido
          </button>
        )}
        <button type="button" className="tn-btn tn-btn-secondary" style={{ padding: '7px 9px' }} aria-label="Salir del recorrido guiado" onClick={onClose}>
          <X size={15} />
        </button>
      </div>
    </aside>
  )
}
