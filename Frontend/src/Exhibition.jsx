import { useState } from 'react'

const stages = [
  { view: 'explorar', title: 'Encuentra un destino', text: 'Prueba Naturaleza, Con plantas o Entrada gratuita y abre una ficha del catálogo.' },
  { view: 'agentes', title: 'Prepara la visita', text: 'Elige un agente. Por ejemplo, Maleta y clima usa el pronóstico del cantón que selecciones.' },
  { view: 'pasaporte', title: 'Abre el pasaporte', text: 'Consulta tus provincias recorridas en el mapa. Si ya visitaste un lugar, puedes registrar la visita y obtener su sello.' },
  { view: 'glosario', title: 'Descubre cómo hablamos', text: 'Busca una expresión como güila o un platillo como olla de carne.' },
]

export default function Exhibition({ onNavigate, onClose }) {
  const [step, setStep] = useState(0)
  const current = stages[step]
  return <aside className="exhibition-guide" aria-label="Modo exposición">
    <div><p className="eyebrow">Recorrido guiado · {step + 1} de {stages.length}</p>
      <h2 aria-live="polite">{current.title}</h2><p>{current.text}</p></div>
    <div className="place-actions">
      <button onClick={() => onNavigate(current.view)}>Abrir sección</button>
      {step > 0 && <button className="secondary" onClick={() => setStep((value) => value - 1)}>Anterior</button>}
      {step < stages.length - 1 && <button className="secondary" onClick={() => setStep((value) => value + 1)}>Siguiente</button>}
      <button className="secondary" onClick={onClose}>{step === stages.length - 1 ? 'Finalizar' : 'Cerrar recorrido'}</button>
    </div>
  </aside>
}
