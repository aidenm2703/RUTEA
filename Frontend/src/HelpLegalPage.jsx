import { useState } from 'react'
import { ArrowLeft, Compass, ExternalLink, HelpCircle, Moon, ShieldCheck, Sun } from 'lucide-react'
import logo from './assets/rutea-logo.svg'
import SettingsMenu from './SettingsMenu'
import { useTheme } from './utils/theme'
import './AuthPage.css'

export default function HelpLegalPage({ initialTab = 'faq', onBack, onStartTrip }) {
  const [tab, setTab] = useState(initialTab === 'legal' ? 'legal' : 'faq')
  const { isDark, toggleTheme } = useTheme()

  return (
    <div className="help-page-shell">
      <header className="auth-page-topbar">
        <div className="auth-page-topbar-inner">
          <button
            type="button"
            className="auth-page-brand"
            onClick={onBack}
            aria-label="Volver a la portada de RUTEA"
          >
            <img src={logo} alt="" />
            <span className="auth-page-brand-text">
              <strong>RUTEA</strong>
              <small>Bitácora de Costa Rica</small>
            </span>
          </button>

          <div className="auth-page-top-actions">
            <button
              type="button"
              className="rutea-nav-icon-btn"
              style={{ borderRadius: '999px' }}
              aria-label={isDark ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'}
              title={isDark ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'}
              aria-pressed={isDark}
              onClick={toggleTheme}
            >
              {isDark ? <Sun size={16} aria-hidden="true" /> : <Moon size={16} aria-hidden="true" />}
            </button>
            <SettingsMenu />
            {onStartTrip && (
              <button
                type="button"
                className="rutea-nav-cta"
                style={{ padding: '7px 13px', fontSize: '0.8rem' }}
                onClick={onStartTrip}
              >
                <span className="rutea-nav-cta-dot" aria-hidden="true" />
                Empezar viaje
              </button>
            )}
            <button type="button" className="auth-page-back" onClick={onBack}>
              <ArrowLeft size={15} aria-hidden="true" />
              Volver a la portada
            </button>
          </div>
        </div>
      </header>

      <div className="journal-desk">
        <main className="journal-notebook help-legal-sheet rutea-page-turn--sheet" aria-label="Preguntas frecuentes y marco legal RUTEA">
          <div className="journal-corner-ribbon" aria-hidden="true"><span>CR &apos;26</span></div>

          <header className="help-legal-header">
            <div>
              <span className="auth-page-kicker">
                <Compass size={12} aria-hidden="true" /> Guía del Viajero · Costa Rica
              </span>
              <h1>Preguntas frecuentes y Privacidad (Ley 8968)</h1>
              <p>
                Respuestas claras sobre el funcionamiento de RUTEA, accesibilidad verificada Ley 7600 y protección de tus datos personales.
              </p>
            </div>

            <div className="tn-pill-strip" role="tablist" aria-label="Cambiar sección">
              <button
                type="button"
                role="tab"
                aria-selected={tab === 'faq'}
                className={`tn-pill ${tab === 'faq' ? 'active' : ''}`}
                onClick={() => setTab('faq')}
              >
                <HelpCircle size={14} aria-hidden="true" /> Preguntas frecuentes
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={tab === 'legal'}
                className={`tn-pill ${tab === 'legal' ? 'active' : ''}`}
                onClick={() => setTab('legal')}
              >
                <ShieldCheck size={14} aria-hidden="true" /> Privacidad y términos (Ley 8968)
              </button>
            </div>
          </header>

          <div key={tab} className="help-legal-grid rutea-page-turn--tab">
            {/* Columna izquierda: Preguntas frecuentes */}
            <section
              className={`tn-card ${tab === 'faq' ? 'help-card-focus' : ''}`}
              aria-label="Preguntas frecuentes"
            >
              <div className="tn-section-head">
                <h2><HelpCircle size={18} style={{ verticalAlign: '-3px', marginRight: 6 }} />Preguntas frecuentes</h2>
                <span className="tn-badge tn-badge-lagoon">Ayuda del viajero</span>
              </div>

              <div className="landing-faq">
                <details open>
                  <summary>¿Necesito crear una cuenta?</summary>
                  <p>
                    La portada, las páginas legales y la muestra de sellos son públicas. Para guardar favoritos, usar los agentes inteligentes, planificar viajes y sellar tu pasaporte en los 84 cantones solo creas tu cuenta gratuita.
                  </p>
                </details>
                <details open={tab === 'faq'}>
                  <summary>¿Cómo registro una visita en mi pasaporte?</summary>
                  <p>
                    Abre cualquier ficha en «Explorar», pulsa «Registrar visita» o entra a «Pasaporte» para registrar un destino, cantón o provincia con su fecha y desbloquear sellos coleccionables.
                  </p>
                </details>
                <details>
                  <summary>¿Qué hago si faltan horarios, precios o datos de acceso?</summary>
                  <p>
                    En RUTEA no inventamos información no comprobada: cuando un dato no está verificado se indica con claridad. Revisa los enlaces oficiales de cada ficha o confirma directamente con el lugar antes de salir.
                  </p>
                </details>
                <details>
                  <summary>¿Cómo funciona la accesibilidad Ley 7600?</summary>
                  <p>
                    Cada destino muestra únicamente las facilidades de accesibilidad que cuentan con respaldo documentado (rampas, senderos accesibles, baños adaptados o estacionamiento), permitiendo filtrar rutas de forma honesta.
                  </p>
                </details>
                <details>
                  <summary>¿Cómo estima RUTEA costos y rutas en Mis viajes?</summary>
                  <p>
                    Combina distancias de ruta, precios oficiales de combustible de RECOPE y el tipo de cambio de referencia del BCCR, separando siempre cifras oficiales de estimaciones.
                  </p>
                </details>
              </div>
            </section>

            {/* Columna derecha: Privacidad y Términos (Ley 8968) */}
            <aside
              className={`tn-card tn-card-warm ${tab === 'legal' ? 'help-card-focus' : ''}`}
              aria-label="Privacidad y términos bajo Ley 8968"
            >
              <div className="tn-section-head">
                <h2><ShieldCheck size={18} style={{ verticalAlign: '-3px', marginRight: 6 }} />Privacidad y términos (Ley 8968)</h2>
                <span className="tn-badge tn-badge-ok">Transparencia activa</span>
              </div>

              <p style={{ marginTop: 0, color: 'var(--rutea-ink-muted)', fontSize: '0.94rem' }}>
                Tu bitácora personal es tuya. No vendemos historiales ni rastreamos tu ubicación GPS en segundo plano.
              </p>

              <ul className="help-legal-points">
                <li>
                  <strong>Sesión en tu pestaña:</strong> tu token de acceso se guarda únicamente en <code>sessionStorage</code> mientras navegas.
                </li>
                <li>
                  <strong>Derechos ARCO garantizados:</strong> puedes consultar, corregir o eliminar definitivamente tu cuenta y registros desde <em>Pasaporte → Cerrar mi bitácora</em>.
                </li>
                <li>
                  <strong>Servicios externos transparentes:</strong> las consultas a mapas, clima, biodiversidad o agentes envían solo el texto y contexto estrictamente necesarios.
                </li>
              </ul>

              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, marginTop: 18 }}>
                <a className="tn-btn tn-btn-primary" href="/privacidad.html">
                  Política de privacidad completa <ExternalLink size={14} />
                </a>
                <a className="tn-btn tn-btn-secondary" href="/terminos.html">
                  Términos de uso completos <ExternalLink size={14} />
                </a>
              </div>
            </aside>
          </div>
        </main>
      </div>
    </div>
  )
}
