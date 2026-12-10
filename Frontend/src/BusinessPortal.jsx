import { useCallback, useEffect, useState } from 'react'
import {
  Accessibility,
  AtSign,
  Building2,
  CheckCircle2,
  Clock,
  Compass,
  Globe,
  MapPin,
  PawPrint,
  Phone,
  Save,
  ShieldCheck,
  Sparkles,
  Store,
} from 'lucide-react'
import { api } from './services/api'
import { photos } from './media'
import { triggerDropletBurst } from './utils/burst'

const BUSINESS_CATEGORIES = [
  { id: 'restaurant', label: 'Soda / Restaurante / Cafetería' },
  { id: 'lodging', label: 'Hotel / Cabinas / Hospedaje' },
  { id: 'tour', label: 'Tour operador / Aventura' },
  { id: 'nature', label: 'Reserva privada / Jardín / Finca' },
  { id: 'culture', label: 'Museo / Arte / Taller cultural' },
  { id: 'craft', label: 'Artesanía / Comercio local' },
  { id: 'other', label: 'Otro servicio turístico' },
]

const STATUS_LABEL = {
  pendiente: 'Pendiente de revisión',
  aprobada: 'Aprobada',
  rechazada: 'Rechazada',
}

export default function BusinessPortal({ token, role, onRoleChange, provinces = [], places = [] }) {
  const [activeTab, setActiveTab] = useState('profile') // 'profile' | 'claims'
  const [localRole, setLocalRole] = useState('')
  const [activating, setActivating] = useState(false)
  const [saving, setSaving] = useState(false)
  const [status, setStatus] = useState('')
  const [isError, setIsError] = useState(false)
  const [claims, setClaims] = useState([])
  const [hasSavedProfile, setHasSavedProfile] = useState(false)

  const [profileForm, setProfileForm] = useState({
    businessName: '',
    category: 'restaurant',
    provinceSlug: '',
    locationDetail: '',
    legalId: '',
    description: '',
    hours: '',
    phone: '',
    website: '',
    instagram: '',
    accessible7600: false,
    petFriendly: false,
  })

  const [claimForm, setClaimForm] = useState({
    placeSlug: '',
    businessLegalId: '',
    contactNote: '',
    proposedHours: '',
    proposedWebsite: '',
  })

  const currentRole = localRole || role || 'traveler'

  const notify = (msg, err = false) => {
    setStatus(msg)
    setIsError(err)
  }

  const applyLoadedData = useCallback((profRes, claimsRes) => {
    if (profRes?.role) {
      setLocalRole(profRes.role)
      onRoleChange?.(profRes.role)
    }
    if (profRes?.profile) {
      const p = profRes.profile
      setHasSavedProfile(true)
      setProfileForm({
        businessName: p.business_name || '',
        category: p.category || 'restaurant',
        provinceSlug: p.province_slug || '',
        locationDetail: p.location_detail || '',
        legalId: p.legal_id || '',
        description: p.description || '',
        hours: p.hours || '',
        phone: p.phone || '',
        website: p.website || '',
        instagram: p.instagram || '',
        accessible7600: Boolean(p.accessible_7600),
        petFriendly: Boolean(p.pet_friendly),
      })
    }
    setClaims(claimsRes?.claims ?? [])
  }, [onRoleChange])

  const loadData = useCallback(async () => {
    if (!token) return
    try {
      const [profRes, claimsRes] = await Promise.all([
        api('community/business-profile', { token }),
        api('community/business-claims', { token }),
      ])
      applyLoadedData(profRes, claimsRes)
    } catch (err) {
      notify(err.message || 'No se pudo cargar tu panel comercial.', true)
    }
  }, [token, applyLoadedData])

  useEffect(() => {
    if (!token) return undefined
    let cancelled = false
    Promise.all([
      api('community/business-profile', { token }),
      api('community/business-claims', { token }),
    ])
      .then(([profRes, claimsRes]) => {
        if (!cancelled) applyLoadedData(profRes, claimsRes)
      })
      .catch((err) => {
        if (!cancelled) notify(err.message || 'No se pudo cargar tu panel comercial.', true)
      })
    return () => { cancelled = true }
  }, [token, applyLoadedData])

  const isBusiness = ['business', 'admin'].includes(currentRole)

  async function handleActivateBusiness(event) {
    if (!token) return
    setActivating(true)
    notify('')
    const btn = event.currentTarget
    try {
      const res = await api('community/business-role/activate', { method: 'POST', token })
      const nextRole = res?.role || 'business'
      setLocalRole(nextRole)
      onRoleChange?.(nextRole)
      triggerDropletBurst(btn, 'star', { count: 16 })
      notify('¡Modo Negocio activado! Conservás tu cuenta de viajero normal y ya podés gestionar tu negocio.')
    } catch (err) {
      notify(err.message || 'No se pudo activar el modo Negocio.', true)
    } finally {
      setActivating(false)
    }
  }

  async function handleSaveProfile(event) {
    event.preventDefault()
    if (!token) return
    setSaving(true)
    notify('')
    const btn = event.currentTarget.querySelector('button[type="submit"]')
    try {
      await api('community/business-profile', {
        method: 'PUT',
        token,
        body: profileForm,
      })
      setHasSavedProfile(true)
      triggerDropletBurst(btn, 'nature', { count: 14 })
      notify('Información de tu negocio guardada correctamente.')
    } catch (err) {
      notify(err.message || 'No se pudo guardar la información del negocio.', true)
    } finally {
      setSaving(false)
    }
  }

  async function handleSubmitClaim(event) {
    event.preventDefault()
    if (!token) return
    const btn = event.currentTarget.querySelector('button[type="submit"]')
    try {
      await api('community/business-claims', {
        method: 'POST',
        token,
        body: {
          placeSlug: claimForm.placeSlug,
          businessLegalId: claimForm.businessLegalId,
          contactNote: claimForm.contactNote,
          proposedHours: claimForm.proposedHours || null,
          proposedWebsite: claimForm.proposedWebsite || null,
        },
      })
      triggerDropletBurst(btn, 'stamp', { count: 14 })
      setClaimForm({
        placeSlug: '',
        businessLegalId: '',
        contactNote: '',
        proposedHours: '',
        proposedWebsite: '',
      })
      notify('Solicitud enviada. Un revisor humano validará tu cédula jurídica antes de publicar cambios.')
      await loadData()
    } catch (err) {
      notify(err.message || 'No se pudo registrar la solicitud.', true)
    }
  }

  const provinceLabel = provinces.find((p) => p.slug === profileForm.provinceSlug)?.name || 'Costa Rica'
  const categoryLabel = BUSINESS_CATEGORIES.find((c) => c.id === profileForm.category)?.label || 'Comercio local'

  return (
    <section className="tn-page biz-page" aria-label="Portal de Mi negocio en RUTEA">
      <header className="rutea-page-hero rutea-page-hero--business">
        <img className="rutea-page-hero-bg" src={photos.national.src} alt="" aria-hidden="true" />
        <div className="rutea-page-hero-scrim" aria-hidden="true" />
        <div className="rutea-page-hero-inner">
          <div className="rutea-page-hero-top">
            <span className="rutea-page-hero-kicker">
              <Store size={13} aria-hidden="true" /> RUTEA Negocios · Comercio Local
            </span>
            <span className="rutea-page-hero-pill">
              <ShieldCheck size={12} aria-hidden="true" /> Rol actual: {currentRole === 'business' ? 'Negocio + Viajero' : currentRole === 'admin' ? 'Administración' : 'Viajero'}
            </span>
          </div>

          <div className="rutea-page-hero-grid">
            <div className="rutea-page-hero-copy">
              <p className="rutea-page-hero-script">Llevá tu emprendimiento al mapa de Costa Rica</p>
              <h1>Mi negocio en RUTEA</h1>
              <p>
                Administrá la información de tu comercio, horarios, contacto y acreditación de fichas oficiales sin perder tu cuenta normal de viajero, sellos ni pasaporte.
              </p>

              <div className="rutea-page-hero-metrics">
                <span className="rutea-hero-chip rutea-hero-chip--gold">
                  <Building2 size={14} aria-hidden="true" />
                  <strong>{hasSavedProfile ? 'Perfil activo' : 'Por completar'}</strong>
                </span>
                <span className="rutea-hero-chip rutea-hero-chip--emerald">
                  <CheckCircle2 size={14} aria-hidden="true" />
                  <strong>{claims.filter((c) => c.status === 'aprobada').length}</strong> fichas aprobadas
                </span>
                <span className="rutea-hero-chip rutea-hero-chip--sky">
                  <Compass size={14} aria-hidden="true" />
                  <strong>{claims.length}</strong> solicitudes P11
                </span>
              </div>
            </div>

            <div className="rutea-page-hero-polaroids" aria-hidden="true">
              <figure className="rutea-hero-polaroid rutea-hero-polaroid--back">
                <img src={photos.ginger.src} alt="" loading="lazy" />
                <figcaption>Sabor local</figcaption>
              </figure>
              <figure className="rutea-hero-polaroid rutea-hero-polaroid--front">
                <img src={photos.beach.src} alt="" loading="lazy" />
                <figcaption>Turismo CR</figcaption>
              </figure>
            </div>
          </div>
        </div>
      </header>

      {status && (
        <div role="status" className={`tn-status-toast ${isError ? 'is-error' : ''}`}>
          {status}
        </div>
      )}

      {!isBusiness ? (
        <section className="tn-card biz-onboarding-card" aria-label="Activar cuenta de negocio">
          <div className="biz-onboarding-badge">
            <Sparkles size={15} aria-hidden="true" /> Doble experiencia: Negocio + Viajero
          </div>
          <h2>¿Tenés una soda, hotel, tour o emprendimiento turístico en Costa Rica?</h2>
          <p className="biz-onboarding-lead">
            Al activar el <strong>rol de Negocio</strong> seguís usando RUTEA normalmente como viajero (explorando el mapa, planeando viajes, ganando sellos y publicando en Comunidad), y además desbloqueás este espacio para gestionar los datos de tu comercio y reclamar tu ficha oficial.
          </p>

          <div className="biz-benefits-grid">
            <article className="biz-benefit-item">
              <Store size={20} aria-hidden="true" />
              <h3>Tu vitrina comercial</h3>
              <p>Guardá nombre, descripción, horarios, teléfono, sitio web, Instagram y accesibilidad Ley 7600.</p>
            </article>
            <article className="biz-benefit-item">
              <ShieldCheck size={20} aria-hidden="true" />
              <h3>Acreditación verificada</h3>
              <p>Reclamá o actualizá la ficha de tu establecimiento en el catálogo con validación humana.</p>
            </article>
            <article className="biz-benefit-item">
              <Compass size={20} aria-hidden="true" />
              <h3>Seguís siendo viajero</h3>
              <p>Tu pasaporte, sellos, amigos, reseñas y viajes personales se mantienen intactos.</p>
            </article>
          </div>

          <div className="biz-onboarding-actions">
            <button
              type="button"
              className="tn-btn tn-btn-primary biz-activate-btn"
              onClick={handleActivateBusiness}
              disabled={activating}
            >
              <Building2 size={17} aria-hidden="true" />
              {activating ? 'Activando modo Negocio…' : 'Activar mi cuenta de Negocio gratis'}
            </button>
          </div>
        </section>
      ) : (
        <>
          <nav className="com-social-tabs biz-tabs" aria-label="Secciones de Mi negocio">
            <button
              type="button"
              className={`com-tab-btn${activeTab === 'profile' ? ' is-active' : ''}`}
              onClick={() => setActiveTab('profile')}
            >
              <Store size={15} aria-hidden="true" /> Información de mi negocio
            </button>
            <button
              type="button"
              className={`com-tab-btn${activeTab === 'claims' ? ' is-active' : ''}`}
              onClick={() => setActiveTab('claims')}
            >
              <ShieldCheck size={15} aria-hidden="true" /> Reclamar ficha oficial (P11)
              <span className="com-tab-count">{claims.length}</span>
            </button>
          </nav>

          {activeTab === 'profile' ? (
            <div className="biz-workspace">
              <form className="tn-card biz-form-card" onSubmit={handleSaveProfile}>
                <div className="tn-section-head">
                  <h3><Building2 size={17} style={{ verticalAlign: '-3px', marginRight: 6 }} />Datos de tu negocio</h3>
                  <span className="tn-badge tn-badge-ok">{hasSavedProfile ? 'Guardado' : 'Nuevo perfil'}</span>
                </div>

                <div className="tn-field-grid">
                  <label className="tn-field">
                    Nombre comercial *
                    <input
                      placeholder="Ej. Soda La Tica de Orosi"
                      value={profileForm.businessName}
                      onChange={(e) => setProfileForm((p) => ({ ...p, businessName: e.target.value }))}
                      required
                    />
                  </label>

                  <label className="tn-field">
                    Categoría
                    <select
                      value={profileForm.category}
                      onChange={(e) => setProfileForm((p) => ({ ...p, category: e.target.value }))}
                    >
                      {BUSINESS_CATEGORIES.map((cat) => (
                        <option key={cat.id} value={cat.id}>{cat.label}</option>
                      ))}
                    </select>
                  </label>

                  <label className="tn-field">
                    Provincia
                    <select
                      value={profileForm.provinceSlug}
                      onChange={(e) => setProfileForm((p) => ({ ...p, provinceSlug: e.target.value }))}
                    >
                      <option value="">Selecciona provincia…</option>
                      {provinces.map((prov) => (
                        <option key={prov.slug} value={prov.slug}>{prov.name}</option>
                      ))}
                    </select>
                  </label>

                  <label className="tn-field">
                    Cantón / Dirección breve
                    <input
                      placeholder="Ej. Paraíso, 200 m sur de la iglesia"
                      value={profileForm.locationDetail}
                      onChange={(e) => setProfileForm((p) => ({ ...p, locationDetail: e.target.value }))}
                    />
                  </label>

                  <label className="tn-field">
                    Cédula jurídica o DIMEX comercial
                    <input
                      placeholder="Ej. 3-101-123456"
                      value={profileForm.legalId}
                      onChange={(e) => setProfileForm((p) => ({ ...p, legalId: e.target.value }))}
                    />
                  </label>

                  <label className="tn-field">
                    Horario de atención
                    <input
                      placeholder="Ej. Mar–Dom 7:00 a. m. – 6:00 p. m."
                      value={profileForm.hours}
                      onChange={(e) => setProfileForm((p) => ({ ...p, hours: e.target.value }))}
                    />
                  </label>

                  <label className="tn-field">
                    Teléfono / WhatsApp
                    <input
                      placeholder="Ej. +506 8888-8888"
                      value={profileForm.phone}
                      onChange={(e) => setProfileForm((p) => ({ ...p, phone: e.target.value }))}
                    />
                  </label>

                  <label className="tn-field">
                    Sitio web HTTPS (opcional)
                    <input
                      type="url"
                      placeholder="https://tunegocio.cr"
                      value={profileForm.website}
                      onChange={(e) => setProfileForm((p) => ({ ...p, website: e.target.value }))}
                    />
                  </label>

                  <label className="tn-field">
                    Instagram / Red social (opcional)
                    <input
                      placeholder="Ej. @sodalatica.cr"
                      value={profileForm.instagram}
                      onChange={(e) => setProfileForm((p) => ({ ...p, instagram: e.target.value }))}
                    />
                  </label>
                </div>

                <label className="tn-field" style={{ marginTop: 12 }}>
                  Descripción de tu negocio y experiencia
                  <textarea
                    rows={3}
                    placeholder="Contá qué ofrecés, platos estrella, servicios, parqueo o recomendaciones para visitantes…"
                    value={profileForm.description}
                    onChange={(e) => setProfileForm((p) => ({ ...p, description: e.target.value }))}
                  />
                </label>

                <div className="biz-check-row">
                  <label className="biz-check-pill">
                    <input
                      type="checkbox"
                      checked={profileForm.accessible7600}
                      onChange={(e) => setProfileForm((p) => ({ ...p, accessible7600: e.target.checked }))}
                    />
                    <Accessibility size={15} aria-hidden="true" /> Accesible Ley 7600
                  </label>
                  <label className="biz-check-pill">
                    <input
                      type="checkbox"
                      checked={profileForm.petFriendly}
                      onChange={(e) => setProfileForm((p) => ({ ...p, petFriendly: e.target.checked }))}
                    />
                    <PawPrint size={15} aria-hidden="true" /> Pet-friendly
                  </label>
                </div>

                <div style={{ marginTop: 14 }}>
                  <button type="submit" className="tn-btn tn-btn-primary" disabled={saving}>
                    <Save size={15} aria-hidden="true" />
                    {saving ? 'Guardando…' : 'Guardar información del negocio'}
                  </button>
                </div>
              </form>

              {/* Vista previa en vivo de la tarjeta comercial */}
              <aside className="biz-preview-card" aria-label="Vista previa de tu negocio">
                <span className="biz-preview-eyebrow">Vista previa de tu ficha</span>
                <h3>{profileForm.businessName || 'Nombre de tu negocio'}</h3>
                <div className="biz-preview-badges">
                  <span className="tn-badge tn-badge-ok">{categoryLabel}</span>
                  <span className="tn-badge tn-badge-earth"><MapPin size={11} /> {provinceLabel}</span>
                </div>
                <p className="biz-preview-desc">
                  {profileForm.description || 'Acá aparecerá la descripción de tu negocio, tus especialidades y lo que hace única tu visita.'}
                </p>

                <ul className="biz-preview-list">
                  {profileForm.locationDetail && <li><MapPin size={14} /> {profileForm.locationDetail}</li>}
                  {profileForm.hours && <li><Clock size={14} /> {profileForm.hours}</li>}
                  {profileForm.phone && <li><Phone size={14} /> {profileForm.phone}</li>}
                  {profileForm.website && <li><Globe size={14} /> {profileForm.website}</li>}
                  {profileForm.instagram && <li><AtSign size={14} /> {profileForm.instagram}</li>}
                </ul>

                {(profileForm.accessible7600 || profileForm.petFriendly) && (
                  <div className="biz-preview-tags">
                    {profileForm.accessible7600 && (
                      <span className="tn-badge tn-badge-lagoon"><Accessibility size={12} /> Ley 7600</span>
                    )}
                    {profileForm.petFriendly && (
                      <span className="tn-badge tn-badge-warn"><PawPrint size={12} /> Pet-friendly</span>
                    )}
                  </div>
                )}
              </aside>
            </div>
          ) : (
            <section className="tn-card com-p11-shell" aria-label="Solicitud oficial de ficha de negocio P11">
              <div className="tn-section-head">
                <div>
                  <span className="tn-kicker" style={{ marginBottom: 6 }}><Building2 size={13} /> Acreditación Comercial · P11</span>
                  <h3>Reclamar o actualizar ficha de negocio en RUTEA</h3>
                </div>
                <span className="tn-badge tn-badge-lagoon">
                  <ShieldCheck size={13} /> Revisión humana obligatoria
                </span>
              </div>

              <div className="com-p11-steps">
                <div className="com-p11-step">
                  <span className="com-p11-num">1</span>
                  <div><strong>Elige tu destino</strong><br /><small>Selecciona la ficha existente en Costa Rica.</small></div>
                </div>
                <div className="com-p11-step">
                  <span className="com-p11-num">2</span>
                  <div><strong>Cédula jurídica</strong><br /><small>Aporta respaldo legal verificable de propiedad.</small></div>
                </div>
                <div className="com-p11-step">
                  <span className="com-p11-num">3</span>
                  <div><strong>Horario y web oficial</strong><br /><small>Propón horarios vigentes y dominio HTTPS.</small></div>
                </div>
                <div className="com-p11-step">
                  <span className="com-p11-num">4</span>
                  <div><strong>Custodia verificada</strong><br /><small>Moderación aprueba antes de publicar cambios.</small></div>
                </div>
              </div>

              <form onSubmit={handleSubmitClaim}>
                <div className="tn-field-grid">
                  <label className="tn-field">
                    1. Ficha del lugar
                    <select
                      value={claimForm.placeSlug}
                      onChange={(e) => setClaimForm((p) => ({ ...p, placeSlug: e.target.value }))}
                      required
                    >
                      <option value="">Selecciona ficha…</option>
                      {places.map((pl) => (
                        <option key={pl.slug} value={pl.slug}>{pl.name} ({pl.province})</option>
                      ))}
                    </select>
                  </label>

                  <label className="tn-field">
                    2. Cédula jurídica o ID comercial
                    <input
                      placeholder="Ej. 3-101-123456"
                      value={claimForm.businessLegalId}
                      onChange={(e) => setClaimForm((p) => ({ ...p, businessLegalId: e.target.value }))}
                      required
                    />
                  </label>

                  <label className="tn-field">
                    3. Horario propuesto (opcional)
                    <input
                      placeholder="Ej. Mar–Dom 7:00 a. m. – 5:00 p. m."
                      value={claimForm.proposedHours}
                      onChange={(e) => setClaimForm((p) => ({ ...p, proposedHours: e.target.value }))}
                    />
                  </label>

                  <label className="tn-field">
                    Sitio web oficial HTTPS (opcional)
                    <input
                      type="url"
                      placeholder="https://minegocio.cr"
                      value={claimForm.proposedWebsite}
                      onChange={(e) => setClaimForm((p) => ({ ...p, proposedWebsite: e.target.value }))}
                    />
                  </label>
                </div>

                <label className="tn-field" style={{ marginTop: 10 }}>
                  4. Nota de verificación y contacto responsable
                  <textarea
                    placeholder="Explica tu vínculo con el establecimiento y datos verificables (sin contraseñas)."
                    value={claimForm.contactNote}
                    onChange={(e) => setClaimForm((p) => ({ ...p, contactNote: e.target.value }))}
                    required
                  />
                </label>

                <div style={{ marginTop: 12, display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
                  <button type="submit" className="tn-btn tn-btn-primary">
                    <CheckCircle2 size={16} /> Enviar solicitud de acreditación
                  </button>
                  <small style={{ color: 'var(--rutea-ink-muted)' }}>
                    Datos protegidos bajo Ley 8968 · Cero publicación automática sin validación.
                  </small>
                </div>
              </form>

              {claims.length > 0 && (
                <div className="com-feed-list" style={{ marginTop: 18 }}>
                  {claims.map((cl) => (
                    <article key={cl.id} className="com-post">
                      <div className="com-post-meta">
                        <span><strong>{cl.place_name}</strong> · Cédula {cl.business_legal_id}</span>
                        <span className={`tn-badge ${cl.status === 'aprobada' ? 'tn-badge-ok' : cl.status === 'rechazada' ? 'tn-badge-warn' : 'tn-badge-lagoon'}`}>
                          {STATUS_LABEL[cl.status] || cl.status}
                        </span>
                      </div>
                      <p style={{ margin: 0, fontSize: '0.86rem' }}>{cl.contact_note}</p>
                    </article>
                  ))}
                </div>
              )}
            </section>
          )}
        </>
      )}
    </section>
  )
}
