import { useEffect, useState } from 'react'
import { ArrowDown, ArrowLeft, ArrowRight } from 'lucide-react'
import Account from './Account'
import { photos } from './media'
import logo from './assets/rutea-logo.svg'

const slides = Object.values(photos)

export default function Landing({ onLogin, onExplore, section }) {
  const [register, setRegister] = useState(false)
  useEffect(() => {
    if (section) document.getElementById(section)?.scrollIntoView({ block: 'start' })
  }, [section])
  function openAccount(create) {
    setRegister(create)
    document.getElementById('acceso')?.scrollIntoView({ block: 'start' })
  }
  return <div className="landing">
    {onLogin && <header className="landing-header">
      <div className="shell landing-nav">
        <a className="landing-brand" href="#portada-rutea">
          <img src={logo} alt="" />
          <span className="brand-meta">
            <span className="brand-title-row">RUTEA <span className="brand-badge">Bitácora Viva</span></span>
            <small className="brand-subtitle">Cuaderno de Exploración · C.R.</small>
          </span>
        </a>
        <nav className="landing-links" aria-label="Información de RUTEA">
          <a href="#que-es-rutea">Qué es RUTEA</a>
          <a href="#postales-rutea">Postales</a>
          <a href="#ayuda-rutea">Ayuda</a>
        </nav>
        <button className="landing-outline" onClick={() => openAccount(false)}>Iniciar sesión</button>
      </div>
    </header>}
    <section id="portada-rutea" className="landing-hero">
      <img className="landing-cover" src={photos.forest.src} alt="" fetchPriority="high" />
      <div className="landing-hero-content">
        <p className="eyebrow">Qué es RUTEA</p>
        <h1>Tu bitácora<br />de Costa Rica.</h1>
        <p>Encuentra lugares por provincia y cantón, conoce sus historias y conserva cada visita en tu pasaporte.</p>
        <div className="landing-actions">
          <button onClick={onExplore || (() => openAccount(true))}>{onExplore ? 'Explorar lugares' : 'Crear mi cuenta'} <ArrowRight size={18} /></button>
          {onLogin && <button className="landing-outline" onClick={() => openAccount(false)}>Ya tengo una cuenta</button>}
        </div>
      </div>
      <PhotoCredit photo={photos.forest} />
    </section>
    <div className={onLogin ? 'shell landing-content' : 'landing-content'}>
      {onLogin && <section id="acceso" className="landing-access">
        <div><h2>Entra a tu bitácora</h2><p>Con tu cuenta puedes explorar el catálogo, consultar el glosario y los agentes, y registrar tus visitas.</p></div>
        <Account register={register} setRegister={setRegister} onLogin={onLogin} />
      </section>}
      <section id="que-es-rutea" className="landing-section landing-about">
        <h2>¿Qué es RUTEA?</h2>
        <p>RUTEA reúne un catálogo turístico de Costa Rica, un glosario cultural y un pasaporte digital. Puedes planear qué visitar y guardar el historial de tus recorridos.</p>
        <div className="card-grid">
          <article className="panel"><h3>Explora a tu manera</h3><p>Busca por provincia o cantón. Combina filtros como accesibilidad, entrada gratuita, opciones vegetarianas o lugares que admiten mascotas.</p>
            {onExplore && <button onClick={() => onExplore()}>Abrir catálogo</button>}</article>
          <article className="panel"><h3>Antes de salir</h3><p>Consulta fuentes, horarios, menús y cómo llegar cuando la ficha tenga esos datos. Los agentes pueden ayudarte a preparar el viaje.</p></article>
          <article className="panel"><h3>Tu pasaporte</h3><p>Registra los lugares visitados y consulta el progreso por cantón y provincia. Las visitas desbloquean sellos e insignias en tu cuenta.</p></article>
        </div>
      </section>
      <section id="postales-rutea" className="landing-section">
        <div className="landing-section-heading"><h2>Cultura, flora y fauna de Costa Rica</h2><ArrowDown aria-hidden="true" /></div>
        <Carousel />
      </section>
      <section className="landing-section" id="legal-rutea">
        <h2>Privacidad y términos</h2>
        <nav className="place-actions" aria-label="Información legal">
          <a href="/privacidad.html">Política de privacidad</a>
          <a href="/terminos.html">Términos de uso</a>
        </nav>
      </section>
      <section id="ayuda-rutea" className="landing-section">
        <h2>Preguntas frecuentes</h2>
        <div className="landing-faq">
          <details><summary>¿Necesito crear una cuenta?</summary><p>La información del proyecto y las postales son públicas. Inicia sesión para usar el catálogo, el glosario, los agentes y el pasaporte.</p></details>
          <details><summary>¿Cómo registro una visita?</summary><p>Abre una ficha de «Adónde ir», pulsa «Registrar visita» y guarda la fecha desde tu pasaporte.</p></details>
          <details><summary>¿Qué hago si faltan horarios, precios o datos de acceso?</summary><p>Revisa los enlaces de la ficha y confirma los detalles con el lugar antes de visitarlo.</p></details>
        </div>
      </section>
    </div>
  </div>
}
function PhotoCredit({ photo }) {
  return <span className="photo-credit"><a href={photo.source} target="_blank" rel="noreferrer">{photo.author}</a>
    {' · '}<a href={photo.license} target="_blank" rel="noreferrer">Creative Commons</a></span>
}

export function Carousel() {
  const [slide, setSlide] = useState(0)
  const photo = slides[slide]
  const step = (offset) => setSlide((index) => (index + offset + slides.length) % slides.length)
  return <div className="landing-carousel" aria-roledescription="carrusel" aria-label="Postales de Costa Rica">
    <figure>
      <img src={photo.src} alt={photo.title} loading="lazy" />
      <figcaption aria-live="polite"><strong>{photo.title}</strong><PhotoCredit photo={photo} /></figcaption>
    </figure>
    <div className="carousel-controls">
      <button aria-label="Foto anterior" onClick={() => step(-1)}><ArrowLeft size={19} /></button>
      <span aria-live="polite">{slide + 1} / {slides.length}</span>
      <button aria-label="Foto siguiente" onClick={() => step(1)}><ArrowRight size={19} /></button>
    </div>
  </div>
}
