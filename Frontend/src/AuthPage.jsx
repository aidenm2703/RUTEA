import { ArrowLeft, Compass, ShieldCheck } from 'lucide-react'
import Account from './Account'
import JournalStickers from './JournalStickers'
import logo from './assets/rutea-logo.svg'
import './AuthPage.css'

export default function AuthPage({ onLogin, register, setRegister, onBack, registrationEnabled = false }) {
  const showRegister = registrationEnabled && register
  return (
    <div className="auth-page-shell">
      <header className="auth-page-topbar">
        <div className="auth-page-topbar-inner">
          <button
            type="button"
            className="auth-page-brand"
            onClick={onBack}
          >
            <img src={logo} alt="" />
            <span className="auth-page-brand-text">
              <strong>RUTEA</strong>
              <small>Bitácora de Costa Rica</small>
            </span>
          </button>

          <div className="auth-page-top-actions">
            <button type="button" className="auth-page-back" onClick={onBack}>
              <ArrowLeft size={15} aria-hidden="true" />
              Volver a la portada
            </button>
          </div>
        </div>
      </header>

      <div className="auth-page-desk">
        <JournalStickers page="acceso" variant="auth" />
        <main className="journal-notebook auth-page-sheet rutea-page-turn--sheet" aria-label="Hoja de acceso y registro RUTEA">
          <div className="journal-corner-ribbon" aria-hidden="true"><span>CR &apos;26</span></div>

          <header className="auth-page-header">
            <div className="auth-page-title-group">
              <span className="auth-page-kicker">
                <Compass size={12} aria-hidden="true" /> Pasaporte Digital
              </span>
              <h1>{showRegister ? 'Abre tu nueva libreta RUTEA' : 'Inicia sesión en tu bitácora'}</h1>
            </div>
            <span className="auth-page-handwriting">
              {showRegister ? '¡Tu primer sello te espera!' : '¡Qué alegría tenerte de vuelta!'}
            </span>
          </header>

          <div className="auth-page-binder-wrap">
            <Account onLogin={onLogin} register={showRegister} registrationEnabled={registrationEnabled} setRegister={setRegister} />
          </div>

          <footer className="auth-page-footer-strip">
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 7 }}>
              <ShieldCheck size={15} color="#2D6F61" aria-hidden="true" />
              Tus datos están protegidos bajo la Ley N.º 8968 · Sesión segura limitada a esta pestaña.
            </span>
            <span className="folio-code">CR · 7 PROVINCIAS</span>
          </footer>
        </main>
      </div>
    </div>
  )
}
