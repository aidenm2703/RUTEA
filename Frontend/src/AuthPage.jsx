import { ArrowLeft, Compass, ShieldCheck } from 'lucide-react'
import Account from './Account'
import SettingsMenu from './SettingsMenu'
import logo from './assets/rutea-logo.svg'
import { useTranslation } from 'react-i18next'
import './AuthPage.css'

export default function AuthPage({ onLogin, register, setRegister, onBack }) {
  const { t } = useTranslation()
  return (
    <div className="auth-page-shell">
      <header className="auth-page-topbar">
        <div className="auth-page-topbar-inner">
          <button
            type="button"
            className="auth-page-brand"
            onClick={onBack}
            aria-label={t('account.backToHome')}
          >
            <img src={logo} alt="" />
            <span className="auth-page-brand-text">
              <strong>RUTEA</strong>
              <small>{t('navigation.brandSub')}</small>
            </span>
          </button>

          <div className="auth-page-top-actions">
            <nav className="auth-page-top-links" aria-label={t('account.legalDocuments')}>
              <a href="/privacidad.html">{t('account.privacy')}</a>
              <a href="/terminos.html">{t('account.terms')}</a>
            </nav>
            <SettingsMenu />
            <button type="button" className="auth-page-back" onClick={onBack}>
              <ArrowLeft size={15} aria-hidden="true" />
              {t('account.backToHome')}
            </button>
          </div>
        </div>
      </header>

      <div className="auth-page-desk">
        <main className="journal-notebook auth-page-sheet rutea-page-turn--sheet" aria-label={t('account.legalDocuments')}>
          <div className="journal-corner-ribbon" aria-hidden="true"><span>CR &apos;26</span></div>

          <header className="auth-page-header">
            <div className="auth-page-title-group">
              <span className="auth-page-kicker">
                <Compass size={12} aria-hidden="true" /> {t('account.digitalPassport')}
              </span>
              <h1>{register ? t('account.signupTitle') : t('account.loginTitle')}</h1>
            </div>
            <span className="auth-page-handwriting">
              {register ? t('account.firstStamp') : t('account.gladYouAreBack')}
            </span>
          </header>

          <div className="auth-page-binder-wrap">
            <Account onLogin={onLogin} register={register} setRegister={setRegister} />
          </div>

          <footer className="auth-page-footer-strip">
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 7 }}>
              <ShieldCheck size={15} color="#2D6F61" aria-hidden="true" />
              {t('account.secureSession')}
            </span>
            <span className="folio-code">CR · 7 PROVINCIAS</span>
          </footer>
        </main>
      </div>
    </div>
  )
}
