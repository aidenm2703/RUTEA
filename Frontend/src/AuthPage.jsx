import { ArrowLeft, Compass, ShieldCheck } from 'lucide-react'
import Account from './Account'
import logo from './assets/rutea-logo.svg'
import './AuthPage.css'

export default function AuthPage({ onLogin, register, setRegister, onBack }) {
  return (
    <div className="auth-page-shell">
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
            <button type="button" className="auth-page-back" onClick={onBack}>
              <ArrowLeft size={16} aria-hidden="true" />
              Volver a la portada
            </button>
          </div>
        </div>
      </header>

      <div className="journal-desk">
        <main className="journal-notebook auth-page-sheet" aria-label="Hoja de acceso y registro RUTEA">
          <div className="journal-corner-ribbon" aria-hidden="true"><span>CR &apos;26</span></div>

          <header className="auth-page-header">
            <div>
              <span className="auth-page-kicker">
                <Compass size={13} aria-hidden="true" /> Control de Viajero · Pasaporte Digital
              </span>
              <h1>{register ? 'Abre tu nueva libreta RUTEA' : 'Inicia sesión en tu bitácora'}</h1>
              <p>
                {register
                  ? 'Crea tu cuenta gratuita para guardar destinos, organizar presupuestos de viaje y coleccionar sellos por las 7 provincias.'
                  : 'Accede con tu correo y contraseña para retomar tus rutas, viajes planeados, sellos y asistentes.'}
              </p>
            </div>
            <span className="auth-page-handwriting">
              {register ? '¡Tu primer sello te espera!' : '¡Qué alegría tenerte de vuelta!'}
            </span>
          </header>

          <Account onLogin={onLogin} register={register} setRegister={setRegister} />

          <footer className="auth-page-footer-strip">
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 7 }}>
              <ShieldCheck size={16} color="#2D6F61" aria-hidden="true" />
              Tus datos están protegidos bajo la Ley N.º 8968. Tu sesión se guarda únicamente en esta pestaña.
            </span>
            <nav className="auth-page-footer-links" aria-label="Documentos legales">
              <a href="/privacidad.html">Política de privacidad</a>
              <a href="/terminos.html">Términos de uso</a>
            </nav>
          </footer>
        </main>
      </div>
    </div>
  )
}
