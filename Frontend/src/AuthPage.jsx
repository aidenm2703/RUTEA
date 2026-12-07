import { ArrowLeft, Compass, Moon, ShieldCheck, Sun } from 'lucide-react'
import Account from './Account'
import SettingsMenu from './SettingsMenu'
import logo from './assets/rutea-logo.svg'
import { useTheme } from './utils/theme'
import './AuthPage.css'

export default function AuthPage({ onLogin, register, setRegister, onBack }) {
  const { isDark, toggleTheme } = useTheme()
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
            <nav className="auth-page-top-links" aria-label="Documentos legales">
              <a href="/privacidad.html">Privacidad Ley 8968</a>
              <a href="/terminos.html">Términos</a>
            </nav>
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
            <button type="button" className="auth-page-back" onClick={onBack}>
              <ArrowLeft size={15} aria-hidden="true" />
              Volver a la portada
            </button>
          </div>
        </div>
      </header>

      <div className="auth-page-desk">
        <main className="journal-notebook auth-page-sheet rutea-page-turn--sheet" aria-label="Hoja de acceso y registro RUTEA">
          <div className="journal-corner-ribbon" aria-hidden="true"><span>CR &apos;26</span></div>

          <header className="auth-page-header">
            <div className="auth-page-title-group">
              <span className="auth-page-kicker">
                <Compass size={12} aria-hidden="true" /> Pasaporte Digital
              </span>
              <h1>{register ? 'Abre tu nueva libreta RUTEA' : 'Inicia sesión en tu bitácora'}</h1>
            </div>
            <span className="auth-page-handwriting">
              {register ? '¡Tu primer sello te espera!' : '¡Qué alegría tenerte de vuelta!'}
            </span>
          </header>

          <div className="auth-page-binder-wrap">
            <Account onLogin={onLogin} register={register} setRegister={setRegister} />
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
