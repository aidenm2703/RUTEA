import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import {
  Accessibility,
  ArrowLeft,
  ArrowRight,
  Award,
  BookOpen,
  Camera,
  Check,
  CheckCircle2,
  Compass,
  Download,
  Edit3,
  Eye,
  Footprints,
  Gavel,
  Image as ImageIcon,
  Lock,
  LockKeyhole,
  Mail,
  Map as MapIcon,
  MapPin,
  PlusCircle,
  RotateCcw,
  Share2,
  Shield,
  Stamp,
  Upload,
  X,
} from 'lucide-react'
import { downloadPostcard } from './postcard'
import PassportStamp from './PassportStamp'
import ProvinceMap from './ProvinceMap'
import { catalogPhoto, photos } from './media'
import { api } from './services/api'
import { playSound, prepareSound } from './services/sounds'
import { triggerDropletBurst } from './utils/burst'
import { resizePhoto } from './utils/resizePhoto'
import RuteaLoader from './RuteaLoader'
import AgentMemoryPanel from './AgentMemoryPanel'
import StampCollection from './StampCollection'
import ProactiveNudge from './ProactiveNudge'

const today = () => new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Costa_Rica' }).format(new Date())

const DEFAULT_BIO = 'Coleccionando senderos y amaneceres ticos'

const BANNER_PRESETS = [
  { id: 'volcano', label: 'Volcán Arenal · Alajuela', src: photos.volcano.src },
  { id: 'beach', label: 'Manuel Antonio · Puntarenas', src: photos.beach.src },
  { id: 'forest', label: 'Tortuguero · Limón', src: photos.forest.src },
  { id: 'national', label: 'Teatro Nacional · San José', src: photos.national.src },
]

const PREVIEW_POLAROIDS = [
  {
    id: 'preview-arenal',
    src: photos.volcano.src,
    place: 'Volcán Arenal · Alajuela',
    date: 'Muestra',
    caption: 'El coloso entre la neblina de la mañana y el bosque verde.',
  },
  {
    id: 'preview-manuel-antonio',
    src: photos.beach.src,
    place: 'Manuel Antonio · Puntarenas',
    date: 'Muestra',
    caption: 'Monos cariblancos saludando desde las ramas sobre el mar.',
  },
  {
    id: 'preview-tortuguero',
    src: photos.forest.src,
    place: 'Tortuguero · Limón',
    date: 'Muestra',
    caption: 'Navegando canales tranquilos rodeados de selva viva.',
  },
]

function computeExplorerLevel(visitedProvincesCount, earnedStampsCount) {
  const score = visitedProvincesCount * 2 + earnedStampsCount
  if (score >= 18) return { level: 5, title: 'Cartógrafo Nacional' }
  if (score >= 12) return { level: 4, title: 'Baquiano' }
  if (score >= 7) return { level: 3, title: 'Rastreador Tico' }
  if (score >= 3) return { level: 2, title: 'Caminante' }
  return { level: 1, title: 'Explorador Inicial' }
}

function buildHandle(displayName = '') {
  const cleaned = String(displayName)
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '')
    .slice(0, 18)
  return `@${cleaned || 'explorador'}`
}

export default function Passport(props) {
  return <PersonalPassport key={props.token} {...props} />
}

function PersonalPassport({
  token,
  updateSession,
  catalog,
  catalogStatus,
  places,
  destination,
  clearDestination,
  onOpenPlace,
  initialEditMode = false,
  onOpenEditProfile = null,
  onOpenPublish = null,
  onBackToPassport = null,
}) {
  const [data, setData] = useState(null)
  const [prefs, setPrefs] = useState(null)
  const [recommendations, setRecommendations] = useState(null)
  const [userPhotos, setUserPhotos] = useState([])
  const [activePost, setActivePost] = useState(null)
  const [status, setStatus] = useState('')
  const [error, setError] = useState('')
  const [retry, setRetry] = useState(0)
  const [busy, setBusy] = useState(false)

  const [activeTab, setActiveTab] = useState('bitacora')
  const [showEditProfile, setShowEditProfile] = useState(Boolean(initialEditMode))
  const [showRegisterVisit, setShowRegisterVisit] = useState(Boolean(destination))
  const [showPublishPhoto, setShowPublishPhoto] = useState(false)
  const [photoForm, setPhotoForm] = useState({
    placeSlug: '',
    caption: '',
    imageUrl: '',
    visibility: 'private',
    visitedOn: today(),
  })

  const [displayName, setDisplayName] = useState('')
  const [bio, setBio] = useState(DEFAULT_BIO)
  const [avatarUrl, setAvatarUrl] = useState('')
  const [bannerUrl, setBannerUrl] = useState('')
  const [bannerCaption, setBannerCaption] = useState('')
  const [homeProvince, setHomeProvince] = useState('')
  const [homeCanton, setHomeCanton] = useState('')
  const [visitType, setVisitType] = useState('placeSlug')
  const [newStamp, setNewStamp] = useState('')
  const [newBadges, setNewBadges] = useState([])
  const [target, setTarget] = useState(destination)
  const [destQuery, setDestQuery] = useState('')
  const [destProvinceFilter, setDestProvinceFilter] = useState('')
  const [showDestList, setShowDestList] = useState(true)
  const [proofPhoto, setProofPhoto] = useState(null)
  const [proofCaption, setProofCaption] = useState('')
  const [proofVisibility, setProofVisibility] = useState('friends')
  const [photoError, setPhotoError] = useState('')

  useEffect(() => {
    const controller = new AbortController()
    const options = { token, signal: controller.signal }
    Promise.all([
      api('me/profile', options),
      api('me/passport', options),
      api('me/preferences', options).catch(() => ({ preferences: null })),
      api('me/recommendations', options).catch(() => ({ enabled: false, places: [] })),
      api('community/photos', options).catch(() => ({ photos: [] })),
    ]).then(([profile, passport, prefRes, recRes, photosRes]) => {
      if (controller.signal.aborted) return
      setDisplayName(profile.display_name ?? '')
      setBio(profile.bio || DEFAULT_BIO)
      setAvatarUrl(profile.avatar_url || '')
      setBannerUrl(profile.banner_url || '')
      setBannerCaption(profile.banner_caption || '')
      const initial = String(profile.display_name || 'R').slice(0, 1).toUpperCase()
      window.dispatchEvent(new CustomEvent('rutea-profile-avatar-updated', {
        detail: { avatarUrl: profile.avatar_url || '', initial },
      }))
      setHomeProvince(profile.home_province_slug ?? '')
      setHomeCanton(profile.home_canton_code ?? '')
      setPrefs(prefRes.preferences)
      setRecommendations(recRes)
      setUserPhotos((photosRes?.photos ?? []).filter((photo) => photo.is_owner))
      setData({ profile, passport })
    }).catch((failure) => {
      if (!controller.signal.aborted) {
        setError(failure.status === 401 ? 'La sesión venció. Inicia sesión de nuevo.' : failure.message)
      }
    })
    return () => controller.abort()
  }, [token, retry])

  async function save(event, path, method, body, onSuccess) {
    event.preventDefault()
    setBusy(true)
    setError('')
    setStatus('')
    try {
      onSuccess(await api(path, { token, method, body }))
    } catch (failure) {
      setError(failure.status === 401 ? 'La sesión venció. Inicia sesión de nuevo.' : failure.message)
    } finally {
      setBusy(false)
    }
  }

  async function quickUpdateVisibility(nextVisibility, event) {
    if (!prefs && busy) return
    const origin = { clientX: event.clientX, clientY: event.clientY, currentTarget: event.currentTarget }
    setBusy(true)
    setError('')
    try {
      const updated = await api('me/preferences', {
        token,
        method: 'PUT',
        body: {
          interests: prefs?.interests ?? [],
          dietaryPrefs: prefs?.dietary_prefs ?? [],
          accessibilityNeeds: prefs?.accessibility_needs ?? [],
          travelStyle: prefs?.travel_style ?? 'balanced',
          allowPersonalization: prefs?.allow_personalization ?? true,
          passportVisibility: nextVisibility,
        },
      })
      setPrefs(updated.preferences)
      window.dispatchEvent(new CustomEvent('rutea-visibility-updated', {
        detail: { visibility: nextVisibility === 'public' ? 'public' : 'private' },
      }))
      triggerDropletBurst(origin, 'nature', { count: 10, radius: 42 })
      setStatus(
        `Visibilidad del pasaporte actualizada a: ${
          nextVisibility === 'public' ? 'Pública (todos lo pueden ver)' : 'Privada (solo amistades y seguidores)'
        }.`,
      )
    } catch (failure) {
      setError(failure.message)
    } finally {
      setBusy(false)
    }
  }

  function exportArcoData() {
    if (!data) return
    const payload = {
      exportedAt: new Date().toISOString(),
      legalBasis: 'Ley N.° 8968 · Protección de la Persona frente al tratamiento de sus datos personales (Costa Rica)',
      profile: data.profile,
      preferences: prefs,
      passport: data.passport,
    }
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `rutea-mis-datos-${today()}.json`
    link.click()
    URL.revokeObjectURL(url)
    setStatus('Se descargó una copia en JSON de tu perfil y bitácora (Derecho de Acceso · Ley 8968).')
  }

  if (!data) {
    return error ? (
      <div className="panel">
        <p role="alert">{error}</p>
        <button onClick={() => { setError(''); setRetry((value) => value + 1) }}>Reintentar</button>{' '}
        <button className="secondary" onClick={() => updateSession('')}>Volver al inicio de sesión</button>
      </div>
    ) : (
      <RuteaLoader
        title="Abriendo tu pasaporte digital…"
        subtitle="Cargando sellos, postales y tu mapa de Costa Rica"
      />
    )
  }

  const { profile, passport } = data
  const provinces = catalog.provinces
  const cantonNames = new Map(catalog.cantons.map((canton) => [canton.code, canton.name]))
  const provinceNames = new Map(provinces.map((province) => [province.slug, province.name]))
  const placeNames = new Map(places.map((place) => [place.slug, place.name]))

  const placeProvinceBySlug = new Map(places.map((place) => [place.slug, place.province_slug]))
  const cantonProvinceByCode = new Map(catalog.cantons.map((canton) => [String(canton.code), canton.province_slug]))

  const rawVisitOptions = visitType === 'placeSlug'
    ? places.map((place) => ({
        key: place.slug,
        name: place.name,
        provinceSlug: place.province_slug || '',
        provinceName: provinceNames.get(place.province_slug) || '',
      }))
    : visitType === 'cantonCode'
      ? catalog.cantons.map((canton) => ({
          key: String(canton.code),
          name: canton.name,
          provinceSlug: canton.province_slug || '',
          provinceName: provinceNames.get(canton.province_slug) || '',
        }))
      : provinces.map((province) => ({
          key: province.slug,
          name: province.name,
          provinceSlug: province.slug,
          provinceName: province.name,
        }))

  const normalizedQuery = destQuery
    .trim()
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()

  const filteredVisitOptions = rawVisitOptions.filter((opt) => {
    if (destProvinceFilter && opt.provinceSlug !== destProvinceFilter) return false
    if (!normalizedQuery) return true
    const haystack = `${opt.name} ${opt.provinceName}`
      .normalize('NFD')
      .replace(/\p{Diacritic}/gu, '')
      .toLowerCase()
    return haystack.includes(normalizedQuery)
  })

  const selectedOption = rawVisitOptions.find((opt) => opt.key === String(target))
  const resolvedVisitProvince = target
    ? (visitType === 'placeSlug'
        ? placeProvinceBySlug.get(target)
        : visitType === 'cantonCode'
          ? cantonProvinceByCode.get(String(target))
          : target) || ''
    : destProvinceFilter

  const visitLabel = (visit) => placeNames.get(visit.place_slug)
    ?? cantonNames.get(visit.canton_code)
    ?? provinceNames.get(visit.province_slug)
    ?? visit.province_slug

  const visitedProvinces = new Set(passport.visits.map((visit) => visit.province_slug).filter(Boolean))
  const totalProvinces = provinces.length || 7
  const totalCantons = 84
  const coveragePct = Math.round((visitedProvinces.size / totalProvinces) * 100)
  const pendingProvinces = provinces.filter((p) => !visitedProvinces.has(p.slug))

  const earnedStamps = passport.earnedStamps ?? []
  const unlockedStamps = earnedStamps.filter((s) => s.earned)
  const lockedStamps = earnedStamps.filter((s) => !s.earned)
  const earnedCount = unlockedStamps.length
  const visibility = prefs?.passport_visibility === 'public' ? 'public' : 'friends'
  const avatarInitial = String(profile.display_name || 'R').slice(0, 1).toUpperCase()
  const originText = [
    cantonNames.get(profile.home_canton_code),
    provinceNames.get(profile.home_province_slug),
  ].filter(Boolean).join(', ') || 'Costa Rica'

  const explorerRank = computeExplorerLevel(visitedProvinces.size, earnedCount)
  const handle = buildHandle(profile.display_name)

  // Panoramic cover photo: user custom banner, latest visited place photo, or Volcán Arenal fallback
  const latestVisitWithPhoto = passport.visits.find((v) => v.place_slug && catalogPhoto(v.place_slug))
  const defaultCoverPhoto = (latestVisitWithPhoto && catalogPhoto(latestVisitWithPhoto.place_slug))
    || photos.volcano
    || catalogPhoto('manuel-antonio')
  const defaultCoverCaption = latestVisitWithPhoto
    ? `${visitLabel(latestVisitWithPhoto)} · ${provinceNames.get(latestVisitWithPhoto.province_slug) || 'Costa Rica'}`
    : 'P.N. Volcán Arenal · Alajuela'
  const activeBannerSrc = bannerUrl || defaultCoverPhoto?.src || ''
  const activeBannerCaption = bannerUrl ? (bannerCaption || 'Banner personalizado') : defaultCoverCaption

  // Next suggested destination
  const topRecommendation = recommendations?.enabled && recommendations?.places?.[0]
  const nextSuggestion = topRecommendation
    ? {
        name: topRecommendation.name,
        detail: `Completa ${provinceNames.get(topRecommendation.province_slug) || topRecommendation.province_slug} · ${topRecommendation.reasons.slice(0, 2).join(', ')}.`,
      }
    : pendingProvinces.length > 0
      ? {
          name: `Explora ${pendingProvinces[0].name}`,
          detail: `Completa ${pendingProvinces[0].name} y desbloquea su sello oficial de expedición en tu pasaporte.`,
        }
      : {
          name: '¡Costa Rica al 100%!',
          detail: 'Ya recorriste las 7 provincias. Seguí coleccionando sellos de cantones y destinos emblemáticos.',
        }

  // Vitrina de Sellos Recientes (4 cards: up to 3 unlocked + 1 locked)
  const showcaseStamps = [
    ...unlockedStamps.slice(0, 3).map((s) => ({
      id: s.id,
      stampId: s.id,
      category: s.category || 'lugar',
      title: s.title,
      subtitle: s.actionText || s.bottomLabel || 'Desbloqueado',
      earned: true,
    })),
    ...lockedStamps.slice(0, Math.max(1, 4 - Math.min(3, unlockedStamps.length))).map((s) => ({
      id: s.id,
      stampId: s.id,
      category: s.category || 'lugar',
      title: s.title,
      subtitle: s.actionText || 'Pendiente',
      earned: false,
    })),
  ].slice(0, 4)

  // Fallback if backend returned 0 earnedStamps catalog items
  const displayShowcase = showcaseStamps.length > 0
    ? showcaseStamps
    : provinces.slice(0, 4).map((prov) => {
        const provVisits = passport.visits.filter((v) => v.province_slug === prov.slug)
        return {
          id: prov.slug,
          stampId: prov.slug,
          category: 'territorio',
          title: prov.name,
          subtitle: provVisits.length > 0 ? `${provVisits.length} visita(s)` : 'Pendiente',
          earned: provVisits.length > 0,
        }
      })

  const formatPhotoDate = (item) => {
    const raw = item.visited_on || item.created_at
    if (!raw) return 'Reciente'
    return String(raw).slice(0, 10)
  }

  async function handlePhotoFileChange(event) {
    const file = event.target.files?.[0]
    if (!file) return
    setError('')
    try {
      const dataUrl = await resizePhoto(file)
      setPhotoForm((prev) => ({ ...prev, imageUrl: dataUrl }))
    } catch (failure) {
      setError(failure.message)
    }
  }

  async function handlePublishPhoto(event) {
    event.preventDefault()
    if (!photoForm.imageUrl) {
      setError('Elegí una foto JPG, PNG o WebP antes de publicar.')
      return
    }
    setBusy(true)
    setError('')
    setStatus('')
    try {
      await api('community/photos', {
        token,
        method: 'POST',
        body: {
          placeSlug: photoForm.placeSlug,
          caption: photoForm.caption.trim(),
          imageUrl: photoForm.imageUrl,
          visibility: photoForm.visibility,
          visitedOn: photoForm.visitedOn || today(),
        },
      })
      const photosRes = await api('community/photos', { token }).catch(() => ({ photos: [] }))
      setUserPhotos((photosRes?.photos ?? []).filter((photo) => photo.is_owner))
      setPhotoForm({ placeSlug: '', caption: '', imageUrl: '', visibility: 'private', visitedOn: today() })
      setShowPublishPhoto(false)
      setStatus('¡Foto instantánea publicada en tu álbum de campo!')
    } catch (failure) {
      setError(failure.message)
    } finally {
      setBusy(false)
    }
  }

  async function handleAvatarFileChange(event) {
    const file = event.target.files?.[0]
    if (!file) return
    setError('')
    setStatus('')
    try {
      const dataUrl = await resizePhoto(file, 220000)
      await api('me/profile', { token, method: 'PATCH', body: { avatarUrl: dataUrl } })
      setAvatarUrl(dataUrl)
      window.dispatchEvent(new CustomEvent('rutea-profile-avatar-updated', { detail: { avatarUrl: dataUrl } }))
      setStatus('Foto de perfil guardada en tu cuenta.')
    } catch (failure) {
      setError(failure.message || 'No se pudo guardar la foto de perfil.')
    }
  }

  async function handleRemoveAvatar() {
    setError('')
    setStatus('')
    try {
      await api('me/profile', { token, method: 'PATCH', body: { avatarUrl: null } })
      setAvatarUrl('')
      window.dispatchEvent(new CustomEvent('rutea-profile-avatar-updated', { detail: { avatarUrl: '' } }))
      setStatus('Foto de perfil restablecida a tu inicial.')
    } catch (failure) {
      setError(failure.message || 'No se pudo quitar la foto de perfil.')
    }
  }

  async function handleBannerFileChange(event) {
    const file = event.target.files?.[0]
    if (!file) return
    setError('')
    setStatus('')
    try {
      const dataUrl = await resizePhoto(file, 420000)
      await api('me/profile', {
        token,
        method: 'PATCH',
        body: { bannerUrl: dataUrl, bannerCaption: 'Banner personalizado' },
      })
      setBannerUrl(dataUrl)
      setBannerCaption('Banner personalizado')
      setStatus('Banner de portada guardado en tu cuenta.')
    } catch (failure) {
      setError(failure.message || 'No se pudo guardar el banner.')
    }
  }

  async function handleSelectPresetBanner(preset) {
    setError('')
    setStatus('')
    try {
      await api('me/profile', {
        token,
        method: 'PATCH',
        body: { bannerUrl: preset.src, bannerCaption: preset.label },
      })
      setBannerUrl(preset.src)
      setBannerCaption(preset.label)
      setStatus(`Banner cambiado a ${preset.label}.`)
    } catch (failure) {
      setError(failure.message || 'No se pudo actualizar el banner.')
    }
  }

  async function handleRemoveBanner() {
    setError('')
    setStatus('')
    try {
      await api('me/profile', {
        token,
        method: 'PATCH',
        body: { bannerUrl: null, bannerCaption: null },
      })
      setBannerUrl('')
      setBannerCaption('')
      setStatus('Banner restablecido al destino más reciente.')
    } catch (failure) {
      setError(failure.message || 'No se pudo restablecer el banner.')
    }
  }

  function openEditProfilePage() {
    if (onOpenEditProfile) {
      onOpenEditProfile()
      return
    }
    setShowEditProfile(true)
    setShowRegisterVisit(false)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  function closeEditProfilePage() {
    if (onBackToPassport) {
      onBackToPassport()
      return
    }
    setShowEditProfile(false)
  }

  function handleShareSummary(event) {
    triggerDropletBurst(event, 'nature', { count: 14, radius: 52 })
    const latest = passport.visits[0]
    if (latest) {
      downloadPostcard({
        label: visitLabel(latest),
        date: latest.visited_on,
        slug: latest.place_slug,
      }).catch((failure) => setError(failure.message))
      setStatus('Generando tu tarjeta postal PNG para compartir…')
    } else {
      downloadPostcard({
        label: `${profile.display_name} · ${visitedProvinces.size}/${totalProvinces} Provincias`,
        date: today(),
        slug: 'volcan-arenal',
      }).catch((failure) => setError(failure.message))
      setStatus('Generando tu tarjeta postal de explorador PNG…')
    }
  }

  if (showEditProfile) {
    const passCode = `#CR-PASS-${String(profile.id ?? '084').slice(-3).toUpperCase()}`
    return (
      <div className="sp-edit-page">
        <header className="sp-edit-header">
          <div className="sp-edit-header-left">
            <button
              type="button"
              className="sp-edit-back-btn"
              onClick={closeEditProfilePage}
            >
              <ArrowLeft size={15} aria-hidden="true" />
              <span>Volver a Mi pasaporte</span>
            </button>
            <span className="sp-edit-eyebrow">Configuración de perfil</span>
            <h1>Editar perfil y portada</h1>
          </div>
          {status && (
            <span className="sp-edit-saved-pill" role="status">
              <CheckCircle2 size={15} aria-hidden="true" />
              <span>{status}</span>
            </span>
          )}
        </header>

        {error && <p className="sp-toast is-error" role="alert">{error}</p>}

        <form
          className="sp-edit-grid"
          onSubmit={(event) => {
            save(
              event,
              'me/profile',
              'PATCH',
              {
                displayName: displayName.trim() || profile.display_name,
                homeProvinceSlug: homeProvince || null,
                homeCantonCode: homeCanton ? Number(homeCanton) : null,
                bio: bio.trim() || DEFAULT_BIO,
                avatarUrl: avatarUrl || null,
                bannerUrl: bannerUrl || null,
                bannerCaption: bannerCaption || null,
              },
              (updated) => {
                const nextInitial = String(updated.display_name || 'R').slice(0, 1).toUpperCase()
                window.dispatchEvent(new CustomEvent('rutea-profile-avatar-updated', {
                  detail: { avatarUrl: updated.avatar_url || '', initial: nextInitial },
                }))
                setData({ profile: updated, passport })
                setStatus('Cambios guardados')
                closeEditProfilePage()
              },
            )
          }}
        >
          {/* Tarjeta izquierda: Apariencia visual */}
          <section className="sp-edit-card">
            <div className="sp-edit-card-head">
              <div>
                <h2>Apariencia visual</h2>
                <p>Banner y Foto de perfil</p>
              </div>
              <span className="sp-edit-pass-tag">{passCode}</span>
            </div>

            {/* Vista previa compacta estilo Stitch */}
            <div className="sp-edit-preview-box">
              <div className="sp-edit-preview-banner">
                {activeBannerSrc && <img src={activeBannerSrc} alt={activeBannerCaption} />}
                <div className="sp-edit-preview-scrim" aria-hidden="true" />
                <span className="sp-edit-preview-loc">
                  <MapPin size={12} aria-hidden="true" />
                  {activeBannerCaption}
                </span>
              </div>

              <div className="sp-edit-preview-body">
                <div className="sp-edit-preview-toprow">
                  <label className="sp-edit-preview-avatar" title="Cambiar foto de perfil">
                    {avatarUrl ? (
                      <img src={avatarUrl} alt={displayName || profile.display_name} />
                    ) : (
                      <span>{String(displayName || profile.display_name || 'R').slice(0, 1).toUpperCase()}</span>
                    )}
                    <span className="sp-edit-preview-cam" aria-hidden="true">
                      <Camera size={12} />
                    </span>
                    <input type="file" accept="image/jpeg,image/png,image/webp" onChange={handleAvatarFileChange} hidden />
                  </label>
                  <span className="sp-edit-active-pill">Nivel {explorerRank.level} · {explorerRank.title}</span>
                </div>
                <h3>{displayName || profile.display_name}</h3>
                <p>&ldquo;{bio || DEFAULT_BIO}&rdquo;</p>
              </div>
            </div>

            {/* Foto de perfil (arriba de la edición de banner) */}
            <div className="sp-edit-avatar-footer">
              <div className="sp-edit-avatar-info">
                <div className="sp-edit-mini-avatar">
                  {avatarUrl ? (
                    <img src={avatarUrl} alt={displayName || profile.display_name} />
                  ) : (
                    <span>{String(displayName || profile.display_name || 'R').slice(0, 1).toUpperCase()}</span>
                  )}
                </div>
                <div>
                  <strong>Foto de perfil</strong>
                  <small>JPG, PNG o WebP · Máx. 15 MB</small>
                </div>
              </div>
              <div className="sp-edit-avatar-btns">
                <label className="sp-edit-warm-btn">
                  <Camera size={14} aria-hidden="true" />
                  <span>Cambiar foto</span>
                  <input type="file" accept="image/jpeg,image/png,image/webp" onChange={handleAvatarFileChange} hidden />
                </label>
                {avatarUrl && (
                  <button type="button" className="sp-edit-outline-btn" onClick={handleRemoveAvatar}>
                    Quitar foto
                  </button>
                )}
              </div>
            </div>

            {/* Subir / restablecer banner */}
            <div className="sp-edit-upload-row">
              <label className="sp-edit-dropbtn">
                <Upload size={15} aria-hidden="true" />
                <span>Subir nuevo banner (JPG, PNG o WebP)</span>
                <input type="file" accept="image/jpeg,image/png,image/webp" onChange={handleBannerFileChange} hidden />
              </label>
              <button
                type="button"
                className="sp-edit-outline-btn"
                onClick={handleRemoveBanner}
                disabled={!bannerUrl}
              >
                <RotateCcw size={14} aria-hidden="true" />
                <span>Restablecer banner</span>
              </button>
            </div>

            {/* Paisajes predeterminados de Costa Rica */}
            <div className="sp-banner-presets">
              <span className="sp-edit-sublabel">O elegí un paisaje de Costa Rica</span>
              <div className="sp-banner-presets-grid">
                {BANNER_PRESETS.map((preset) => {
                  const selected = bannerUrl === preset.src
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      className={`sp-banner-preset-btn ${selected ? 'is-selected' : ''}`}
                      onClick={() => handleSelectPresetBanner(preset)}
                    >
                      <img src={preset.src} alt={preset.label} />
                      <div className="sp-banner-preset-scrim" aria-hidden="true" />
                      {selected && (
                        <span className="sp-banner-preset-check" aria-hidden="true">
                          <Check size={13} />
                        </span>
                      )}
                      <span className="sp-banner-preset-label">{preset.label}</span>
                    </button>
                  )
                })}
              </div>
            </div>
          </section>

          {/* Tarjeta derecha: Datos de bitácora */}
          <section className="sp-edit-card">
            <div className="sp-edit-card-head">
              <div>
                <h2>Datos de bitácora</h2>
                <p>Información pública de tu pasaporte digital</p>
              </div>
            </div>

            <div className="sp-edit-form-fields">
              <label className="sp-edit-input-group">
                <span>Nombre visible</span>
                <input
                  type="text"
                  required
                  maxLength={80}
                  value={displayName}
                  onChange={(event) => setDisplayName(event.target.value)}
                />
              </label>

              <label className="sp-edit-input-group">
                <div className="sp-edit-label-row">
                  <span>Frase de bitácora</span>
                  <small>{bio.length}/120</small>
                </div>
                <input
                  type="text"
                  maxLength={120}
                  value={bio}
                  onChange={(event) => setBio(event.target.value)}
                  placeholder={DEFAULT_BIO}
                />
              </label>

              <div className="sp-edit-origin-row">
                <label className="sp-edit-input-group">
                  <span>Provincia de origen</span>
                  <select value={homeProvince} onChange={(event) => { setHomeProvince(event.target.value); setHomeCanton('') }}>
                    <option value="">Sin indicar</option>
                    {provinces.map((province) => (
                      <option key={province.slug} value={province.slug}>{province.name}</option>
                    ))}
                  </select>
                </label>
                <label className="sp-edit-input-group">
                  <span>Cantón de origen</span>
                  <select value={homeCanton} disabled={!homeProvince} onChange={(event) => setHomeCanton(event.target.value)}>
                    <option value="">Sin indicar</option>
                    {catalog.cantons
                      .filter((canton) => canton.province_slug === homeProvince)
                      .map((canton) => (
                        <option key={canton.code} value={canton.code}>{canton.name}</option>
                      ))}
                  </select>
                </label>
              </div>

              <div className="sp-edit-privacy-note">
                <Shield size={17} aria-hidden="true" />
                <p>
                  <strong>Privacidad Ley 8968:</strong> tu perfil respeta la visibilidad configurada en tu pasaporte.
                </p>
              </div>
            </div>

            <div className="sp-edit-card-footer">
              <button type="button" className="sp-edit-outline-btn" onClick={closeEditProfilePage}>
                Cancelar
              </button>
              <button type="submit" className="sp-edit-save-btn" disabled={busy}>
                <Check size={15} aria-hidden="true" />
                <span>{busy ? 'Guardando…' : 'Guardar cambios'}</span>
              </button>
            </div>
          </section>
        </form>
      </div>
    )
  }

  return (
    <div className="sp-profile">
      {/* 1. CABECERA SOCIAL DEL EXPLORADOR + PASAPORTE */}
      <section className="sp-hero" aria-label="Cabecera del perfil y pasaporte">
        <div className="sp-banner">
          {activeBannerSrc && <img src={activeBannerSrc} alt={activeBannerCaption} className="sp-banner-img" />}
          <div className="sp-banner-scrim" aria-hidden="true" />
          <button
            type="button"
            className="sp-banner-edit-btn"
            onClick={openEditProfilePage}
          >
            <Camera size={14} aria-hidden="true" />
            <span>Cambiar banner</span>
          </button>
        </div>

        <div className="sp-identity-wrap">
          <div className="sp-identity-row">
            <div className="sp-identity-left">
              <div className="sp-avatar">
                {avatarUrl ? (
                  <img src={avatarUrl} alt={profile.display_name} className="sp-avatar-img" />
                ) : (
                  <span>{avatarInitial}</span>
                )}
              </div>
              <div className="sp-identity-copy">
                <div className="sp-name-line">
                  <h1>{profile.display_name}</h1>
                  <span className="sp-level-pill">
                    <Award size={14} aria-hidden="true" />
                    Nivel {explorerRank.level} · {explorerRank.title}
                  </span>
                </div>
                <div className="sp-meta-line">
                  <span className="sp-handle">{handle}</span>
                  <span className="sp-origin">
                    <MapPin size={14} aria-hidden="true" />
                    {originText}
                  </span>
                </div>
                <p className="sp-bio-quote">&ldquo;{bio}&rdquo;</p>
              </div>
            </div>

            <div className="sp-hero-actions">
              <button
                type="button"
                className="sp-btn-outline"
                onClick={openEditProfilePage}
              >
                <Edit3 size={16} aria-hidden="true" />
                <span>Editar perfil</span>
              </button>
              <button
                type="button"
                className="sp-btn-primary"
                aria-expanded={showRegisterVisit}
                onClick={() => {
                  setShowRegisterVisit((v) => !v)
                }}
              >
                <PlusCircle size={16} aria-hidden="true" />
                <span>Registrar visita</span>
              </button>
            </div>
          </div>

          {/* Barra de estadísticas compacta (4 columnas) */}
          <div className="sp-stats-grid">
            <div className="sp-stat-card">
              <span className="sp-stat-icon is-forest"><Stamp size={20} aria-hidden="true" /></span>
              <div>
                <strong>{earnedCount}</strong>
                <span>Sellos obtenidos</span>
              </div>
            </div>
            <div className="sp-stat-card">
              <span className="sp-stat-icon is-lagoon"><MapIcon size={20} aria-hidden="true" /></span>
              <div>
                <strong>{visitedProvinces.size}/{totalProvinces}</strong>
                <span>Provincias visitadas</span>
              </div>
            </div>
            <div className="sp-stat-card">
              <span className="sp-stat-icon is-moss"><Footprints size={20} aria-hidden="true" /></span>
              <div>
                <strong>{passport.progress.cantons}/84</strong>
                <span>Cantones recorridos</span>
              </div>
            </div>
            <div className="sp-stat-card">
              <span className="sp-stat-icon is-earth"><Mail size={20} aria-hidden="true" /></span>
              <div>
                <strong>{userPhotos.length}</strong>
                <span>Fotos publicadas</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Panel desplegable: Registrar visita */}
      {showRegisterVisit && (catalogStatus ?? (
        <section className="sp-drawer-card" aria-label="Registrar visita">
          <div className="sp-drawer-head">
            <div>
              <span className="sp-eyebrow">Nuevo registro de campo</span>
              <h2>Registrar visita y sellar pasaporte</h2>
            </div>
            <button type="button" className="sp-icon-close" aria-label="Cerrar" onClick={() => setShowRegisterVisit(false)}>
              <X size={18} />
            </button>
          </div>
          <div className="sp-visit-split">
            <form
              className="sp-inline-form sp-visit-form"
              onSubmit={(event) => {
                if (!target) {
                  event.preventDefault()
                  setError('Seleccioná un destino de la lista antes de guardar.')
                  setShowDestList(true)
                  return
                }
                prepareSound()
                const submitBtn = event.currentTarget.querySelector('button[type="submit"]')
                const visitedOn = new FormData(event.currentTarget).get('visitedOn')
                save(
                  event,
                  'me/passport/visits',
                  'POST',
                  { visitedOn, [visitType]: visitType === 'cantonCode' ? Number(target) : target,
                    ...(proofPhoto ? { proofPhoto: { imageUrl: proofPhoto, caption: proofCaption || 'Foto de prueba de mi visita', visibility: proofVisibility } } : {}) },
                  (updated) => {
                    const previous = new Set(passport.badges.map(({ slug }) => slug))
                    const unlocked = updated.badges.filter(({ slug }) => !previous.has(slug))
                    const previousStamps = new Set(passport.stamps.map(({ place_slug }) => place_slug))
                    const stamp = updated.stamps.find(({ place_slug }) => !previousStamps.has(place_slug))
                    if (unlocked.length > 0) playSound('badge')
                    else if (stamp) playSound('stamp')
                    triggerDropletBurst(submitBtn, 'stamp', { count: 20, radius: 70 })
                    setNewStamp(stamp?.place_slug ?? '')
                    setNewBadges(unlocked)
                    setData({ profile, passport: updated })
                    clearDestination()
                    setTarget('')
                    setDestQuery('')
                    setDestProvinceFilter('')
                    setProofPhoto(null)
                    setProofCaption('')
                    setShowRegisterVisit(false)
                    setStatus(updated.proofPhoto?.visibility === 'public'
                      ? 'Visita guardada. La foto pública quedó pendiente de revisión.'
                      : updated.proofPhoto
                        ? 'Visita guardada con foto visible según la privacidad elegida.'
                        : unlocked.length
                          ? `Insignia desbloqueada · ${unlocked.map(({ name }) => name).join(', ')}`
                          : 'Visita guardada y sellada en tu pasaporte.')
                  },
                )
              }}
            >
              <label>
                Tipo de destino *
                <select
                  required
                  value={visitType}
                  onChange={(event) => {
                    setVisitType(event.target.value)
                    setTarget('')
                    setDestQuery('')
                    setDestProvinceFilter('')
                    setShowDestList(true)
                  }}
                >
                  <option value="placeSlug">Lugar</option>
                  <option value="cantonCode">Cantón</option>
                  <option value="provinceSlug">Provincia</option>
                </select>
              </label>

              <label>
                Fecha de visita *
                <input name="visitedOn" type="date" required min="1900-01-01" max={today()} defaultValue={today()} />
              </label>

              <div className="sp-dest-picker" style={{ gridColumn: '1 / -1' }}>
                <div className="sp-dest-head">
                  <label htmlFor="visit-dest-search">Destino * ({filteredVisitOptions.length} disponibles)</label>
                  {destProvinceFilter && (
                    <button
                      type="button"
                      className="sp-dest-clear-prov"
                      onClick={() => { setDestProvinceFilter(''); setShowDestList(true) }}
                    >
                      Provincia: {provinceNames.get(destProvinceFilter)} · Ver todas ×
                    </button>
                  )}
                </div>

                <div className="sp-dest-search-row">
                  <input
                    id="visit-dest-search"
                    type="search"
                    placeholder="Buscar lugar, cantón o provincia…"
                    value={destQuery}
                    onFocus={() => setShowDestList(true)}
                    onChange={(event) => {
                      setDestQuery(event.target.value)
                      setTarget('')
                      setShowDestList(true)
                    }}
                    aria-label="Buscar destino"
                  />
                  {selectedOption && (
                    <span className="sp-dest-selected-pill">
                      <MapPin size={13} aria-hidden="true" />
                      {selectedOption.name} · {selectedOption.provinceName}
                    </span>
                  )}
                </div>

                {resolvedVisitProvince && (
                  <p className="sp-dest-auto-prov" role="status">
                    Provincia marcada en el mapa: <strong>{provinceNames.get(resolvedVisitProvince) || resolvedVisitProvince}</strong>
                  </p>
                )}

                {showDestList && (
                  <ul className="sp-dest-list" role="listbox" aria-label="Lista de destinos">
                    {filteredVisitOptions.length === 0 ? (
                      <li className="sp-dest-empty">No hay destinos que coincidan con «{destQuery}».</li>
                    ) : (
                      filteredVisitOptions.slice(0, 80).map((opt) => (
                        <li key={opt.key}>
                          <button
                            type="button"
                            role="option"
                            aria-selected={String(target) === opt.key}
                            className={`sp-dest-option ${String(target) === opt.key ? 'is-selected' : ''}`}
                            onClick={() => {
                              setTarget(opt.key)
                              setDestQuery(opt.name)
                              setShowDestList(false)
                            }}
                          >
                            <span>{opt.name}</span>
                            {opt.provinceName && <small>{opt.provinceName}</small>}
                          </button>
                        </li>
                      ))
                    )}
                  </ul>
                )}
              </div>

              {visitType === 'placeSlug' && target && <fieldset className="p05-proof-photo" style={{ gridColumn: '1 / -1' }}>
                <legend>Foto de prueba (opcional)</legend>
              <label>Sube una foto del lugar
                <input type="file" accept="image/jpeg,image/png,image/webp" onChange={async (event) => {
                  setPhotoError('')
                  const input = event.currentTarget
                  const file = event.target.files?.[0]
                  if (!file) { setProofPhoto(null); return }
                  try { setProofPhoto(await resizePhoto(file)) } catch (failure) { setProofPhoto(null); setPhotoError(failure.message) } finally { input.value = '' }
                }} />
              </label>
              <label>Privacidad
                <select value={proofVisibility} onChange={(event) => setProofVisibility(event.target.value)}>
                  <option value="friends">Privada</option><option value="public">Pública</option>
                </select>
              </label>
              <label>Descripción de la foto
                <input maxLength={240} value={proofCaption} onChange={(event) => setProofCaption(event.target.value)} placeholder="Ej. Llegada al mirador" />
              </label>
              {proofPhoto && <img className="p05-proof-preview" src={proofPhoto} alt="Vista previa de la foto de prueba" />}
              {photoError && <small role="alert">{photoError}</small>}
            </fieldset>}
            <div className="sp-form-actions">
              <button type="submit" className="sp-btn-primary" disabled={busy}>Guardar visita y sellar</button>
              <button type="button" className="sp-btn-outline" onClick={() => setShowRegisterVisit(false)}>Cancelar</button>
            </div>
          </form>

            <aside className="sp-visit-map-side" aria-label="Mapa de provincia del destino">
              <span className="sp-eyebrow">Mapa de referencia</span>
              <p className="sp-visit-map-hint">
                {resolvedVisitProvince
                  ? `Destino ubicado en ${provinceNames.get(resolvedVisitProvince) || resolvedVisitProvince}. También podés tocar otra provincia para filtrar.`
                  : 'Al elegir un destino se marca su provincia aquí, o tocá una provincia para filtrar.'}
              </p>
              <ProvinceMap
                provinces={provinces}
                visits={passport.visits}
                formatVisit={visitLabel}
                compact
                selectedProvince={resolvedVisitProvince}
                onSelectProvince={(provSlug) => {
                  if (visitType === 'provinceSlug') {
                    setTarget(provSlug)
                    setDestQuery(provinceNames.get(provSlug) || provSlug)
                    setShowDestList(false)
                  } else {
                    setDestProvinceFilter(provSlug)
                    setTarget('')
                    setDestQuery('')
                    setShowDestList(true)
                  }
                }}
              />
            </aside>
          </div>
        </section>
      ))}

      {/* Notificaciones de logros o estado */}
      {newStamp && (
        <div className="passport-new-stamp" role="status" key={newStamp}>
          <Award size={26} aria-hidden="true" />
          <strong>¡Sello nuevo desbloqueado!</strong>
          <span>{placeNames.get(newStamp) ?? newStamp}</span>
        </div>
      )}
      {newBadges.length > 0 && (
        <section className="passport-new-badges" role="status" aria-label="Insignias recién desbloqueadas">
          <div>
            <p className="sp-eyebrow">¡Nuevo logro!</p>
            <h2>Insignia desbloqueada</h2>
            <p>Se añadió un sello único a tu pasaporte.</p>
          </div>
          <div className="passport-earned-seals">
            {newBadges.map((badge) => (
              <PassportStamp
                key={badge.slug}
                stampId={badge.slug}
                category="actividad"
                title={badge.name}
                actionText={badge.description || 'Logro completado'}
                earned
              />
            ))}
          </div>
        </section>
      )}
      {error && <p className="field-note" role="alert">{error}</p>}
      {status && <p className="field-note" role="status">{status}</p>}
      <ProactiveNudge
        surface="pasaporte"
        token={token}
        context={{ passport: { provincesVisited: visitedProvinces.size } }}
      />

      {/* 2. NAVEGACIÓN POR PESTAÑAS DEL PERFIL */}
      <nav className="sp-tabs-bar" aria-label="Secciones del perfil">
        <div className="sp-tabs-primary" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'bitacora'}
            className={`sp-tab-btn ${activeTab === 'bitacora' ? 'is-active' : ''}`}
            onClick={() => setActiveTab('bitacora')}
          >
            <BookOpen size={17} aria-hidden="true" />
            <span>Mi Bitácora</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'sellos'}
            className={`sp-tab-btn ${activeTab === 'sellos' ? 'is-active' : ''}`}
            onClick={() => setActiveTab('sellos')}
          >
            <Award size={17} aria-hidden="true" />
            <span>Mis Sellos</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'postales'}
            className={`sp-tab-btn ${activeTab === 'postales' ? 'is-active' : ''}`}
            onClick={() => setActiveTab('postales')}
          >
            <ImageIcon size={17} aria-hidden="true" />
            <span>Mis Postales</span>
          </button>
        </div>

        <button
          type="button"
          aria-pressed={activeTab === 'preferencias'}
          className={`sp-tab-secondary ${activeTab === 'preferencias' ? 'is-active' : ''}`}
          onClick={() => setActiveTab('preferencias')}
        >
          <Shield size={15} aria-hidden="true" />
          <span>Preferencias y Privacidad</span>
        </button>
      </nav>

      {/* 3. PESTAÑA 1: MI BITÁCORA */}
      {activeTab === 'bitacora' && (
        <div className="sp-tab-panel">
          <div className="sp-bitacora-top">
            {/* Izquierda (60%): Mi Mapa de Costa Rica */}
            <article className="sp-card sp-map-card">
              <div className="sp-card-head">
                <div>
                  <span className="sp-eyebrow">Cartografía personal</span>
                  <h2>Mi Mapa de Costa Rica</h2>
                </div>
                <span className="sp-pill-badge">
                  <span className="sp-pill-dot" aria-hidden="true" />
                  {visitedProvinces.size} de {totalProvinces} provincias
                </span>
              </div>

              <ProvinceMap
                provinces={provinces}
                visits={passport.visits}
                formatVisit={visitLabel}
                compact
              />

              <div className="sp-progress-block">
                <div className="sp-progress-labels">
                  <span>Progreso territorial</span>
                  <strong>{coveragePct}% · {visitedProvinces.size} de {totalProvinces} provincias</strong>
                </div>
                <div className="sp-progress-track" aria-hidden="true">
                  <div className="sp-progress-fill" style={{ width: `${coveragePct}%` }} />
                </div>
              </div>
            </article>

            {/* Derecha (40%): Libreta Oficial de Pasaporte + Resumen de Explorador */}
            <article className="sp-card sp-summary-card sp-passport-card">
              <div className="sp-passport-crest">
                <div className="sp-passport-crest-top">
                  <span>República de Costa Rica</span>
                  <span className="sp-passport-official-tag">OFICIAL C.R.</span>
                </div>
                <div className="sp-passport-crest-center">
                  <div className="sp-passport-emblem" aria-hidden="true">
                    <BookOpen size={24} strokeWidth={1.7} />
                  </div>
                  <div>
                    <h2>PASAPORTE</h2>
                    <small>TITULAR: {profile.display_name.toUpperCase().slice(0, 24)}</small>
                  </div>
                </div>
                <div className="sp-passport-mrz" aria-hidden="true">
                  P&lt;CRI{buildHandle(profile.display_name).replace('@', '').toUpperCase().padEnd(14, '<')}&lt;&lt;2026RUTEA&lt;&lt;{String(visitedProvinces.size).padStart(2, '0')}PROV
                </div>
              </div>

              <div className="sp-passport-body">
                <div className="sp-pct-highlight">
                  <div className="sp-pct-top">
                    <div>
                      <span className="sp-pct-label">Costa Rica explorado</span>
                      <strong className="sp-pct-value">{coveragePct}%</strong>
                    </div>
                    <div className="sp-pct-right">
                      <span className="sp-cantons-pill">{passport.progress.cantons} / {totalCantons} cantones</span>
                      <small>Meta anual: 100%</small>
                    </div>
                  </div>
                  <div className="sp-pct-track" role="progressbar" aria-valuenow={coveragePct} aria-valuemin={0} aria-valuemax={100}>
                    <span className="sp-pct-fill" style={{ width: `${Math.max(coveragePct, 2)}%` }} />
                  </div>
                </div>

                <div className="sp-passport-meta-grid">
                  <div className="sp-passport-meta-cell">
                    <span>Provincias</span>
                    <strong>{visitedProvinces.size} / {totalProvinces}</strong>
                  </div>
                  <div className="sp-passport-meta-cell">
                    <span>Sellos activos</span>
                    <strong>{earnedCount}</strong>
                  </div>
                </div>

                <div className="sp-suggestion-box">
                  <span className="sp-suggestion-badge" aria-hidden="true">
                    <Footprints size={17} className="sp-suggestion-icon" />
                  </span>
                  <div>
                    <span className="sp-eyebrow">Próximo destino sugerido</span>
                    <h3>{nextSuggestion.name}</h3>
                    <p>{nextSuggestion.detail}</p>
                  </div>
                </div>

                <button type="button" className="sp-share-btn" onClick={handleShareSummary}>
                  <Share2 size={16} aria-hidden="true" />
                  <span>Compartir tarjeta postal</span>
                </button>
              </div>
            </article>
          </div>

          {/* Vitrina de Sellos Recientes (4 columnas) */}
          <section className="sp-section" aria-label="Vitrina de Sellos Recientes">
            <div className="sp-section-head">
              <div>
                <span className="sp-eyebrow">Pasaporte de campo</span>
                <h2>Vitrina de Sellos Recientes</h2>
              </div>
              <button type="button" className="sp-link-btn" onClick={() => setActiveTab('sellos')}>
                <span>Ver todos ({earnedCount})</span>
                <ArrowRight size={15} aria-hidden="true" />
              </button>
            </div>

            <div className="sp-stamps-showcase">
              {displayShowcase.map((item, idx) => (
                <article key={item.id} className={`sp-stamp-tile ${item.earned ? 'is-earned' : 'is-locked'}`}>
                  <div className="sp-stamp-img-box">
                    <PassportStamp
                      stampId={item.stampId}
                      category={item.category}
                      title={item.title}
                      actionText={item.subtitle}
                      earned={item.earned}
                      tilt={idx % 2 === 0 ? -3 : 2.5}
                    />
                  </div>
                  <h3>{item.title}</h3>
                  <p>{item.subtitle}</p>
                  <span className={`sp-status-pill ${item.earned ? 'is-unlocked' : 'is-pending'}`}>
                    {item.earned ? <CheckCircle2 size={12} aria-hidden="true" /> : <Lock size={12} aria-hidden="true" />}
                    {item.earned ? 'Desbloqueado' : 'Por descubrir'}
                  </span>
                </article>
              ))}
            </div>
          </section>

          {/* Álbum de Campo · Publicaciones de fotos instantáneas del usuario */}
          <section className="sp-section" aria-label="Últimas postales de viaje">
            <div className="sp-section-head">
              <div>
                <span className="sp-eyebrow">Álbum de campo</span>
                <h2>Últimas postales de viaje</h2>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="sp-btn-outline"
                  onClick={() => (onOpenPublish ? onOpenPublish('photo') : setShowPublishPhoto((v) => !v))}
                >
                  <Camera size={15} aria-hidden="true" />
                  <span>{showPublishPhoto && !onOpenPublish ? 'Cerrar' : 'Publicar foto'}</span>
                </button>
                {userPhotos.length > 0 && (
                  <button type="button" className="sp-link-btn" onClick={() => setActiveTab('postales')}>
                    <span>Ver todas ({userPhotos.length})</span>
                    <ArrowRight size={15} aria-hidden="true" />
                  </button>
                )}
              </div>
            </div>

            {showPublishPhoto && (
              <form className="sp-drawer-card sp-inline-form" onSubmit={handlePublishPhoto}>
                <label>
                  Lugar fotografiado
                  <select
                    required
                    value={photoForm.placeSlug}
                    onChange={(event) => setPhotoForm((prev) => ({ ...prev, placeSlug: event.target.value }))}
                  >
                    <option value="">Selecciona un lugar</option>
                    {places.map((place) => (
                      <option key={place.slug} value={place.slug}>{place.name}</option>
                    ))}
                  </select>
                </label>
                <label>
                  Foto tomada (JPG, PNG o WebP)
                  <input type="file" accept="image/jpeg,image/png,image/webp" required={!photoForm.imageUrl} onChange={handlePhotoFileChange} />
                </label>
                <label>
                  Fecha de la foto
                  <input
                    type="date"
                    max={today()}
                    value={photoForm.visitedOn}
                    onChange={(event) => setPhotoForm((prev) => ({ ...prev, visitedOn: event.target.value }))}
                  />
                </label>
                <label>
                  Visibilidad
                  <select
                    value={photoForm.visibility}
                    onChange={(event) => setPhotoForm((prev) => ({ ...prev, visibility: event.target.value }))}
                  >
                    <option value="friends">Privada</option>
                    <option value="public">Pública</option>
                  </select>
                </label>
                <label style={{ gridColumn: '1 / -1' }}>
                  Nota o recuerdo de la postal
                  <input
                    type="text"
                    required
                    minLength={3}
                    maxLength={240}
                    placeholder="Ej. Amanecer frente al cráter con neblina…"
                    value={photoForm.caption}
                    onChange={(event) => setPhotoForm((prev) => ({ ...prev, caption: event.target.value }))}
                  />
                </label>
                {photoForm.imageUrl && (
                  <div className="sp-polaroid-preview-wrap">
                    <div className="sp-polaroid sp-polaroid--instant sp-polaroid--preview">
                      <div className="sp-polaroid-photo">
                        <img src={photoForm.imageUrl} alt="Vista previa instantánea" />
                      </div>
                      <div className="sp-polaroid-meta">
                        <strong>{placeNames.get(photoForm.placeSlug) || 'Tu destino'}</strong>
                        <span>{photoForm.visitedOn}</span>
                      </div>
                      <p className="sp-polaroid-quote">&ldquo;{photoForm.caption || 'Tu recuerdo aparecerá con este marco blanco instantáneo'}&rdquo;</p>
                    </div>
                  </div>
                )}
                <div className="sp-form-actions">
                  <button type="submit" className="sp-btn-primary" disabled={busy}>Publicar postal instantánea</button>
                  <button type="button" className="sp-btn-outline" onClick={() => setShowPublishPhoto(false)}>Cancelar</button>
                </div>
              </form>
            )}

            {userPhotos.length === 0 ? (
              <>
                <div className="sp-polaroids-grid">
                  {PREVIEW_POLAROIDS.map((item, idx) => (
                    <article key={item.id} className={`sp-polaroid sp-polaroid--instant sp-polaroid--tilt-${idx % 3}`}>
                      <div className="sp-polaroid-photo">
                        <img src={item.src} alt={item.place} loading="lazy" />
                        <span className="sp-polaroid-prov">Ejemplo</span>
                      </div>
                      <div className="sp-polaroid-meta">
                        <strong>{item.place}</strong>
                        <span>{item.date}</span>
                      </div>
                      <p className="sp-polaroid-quote">&ldquo;{item.caption}&rdquo;</p>
                    </article>
                  ))}
                </div>
                <div className="sp-polaroid-empty">
                  <Camera size={24} aria-hidden="true" />
                  <div>
                    <strong>Así lucirán tus fotos instantáneas con marco blanco</strong>
                    <p>
                      Publicá una foto que hayas tomado en un lugar de Costa Rica y reemplazará estas muestras en tu álbum.
                    </p>
                  </div>
                  <button type="button" className="sp-btn-primary" onClick={() => (onOpenPublish ? onOpenPublish('photo') : setShowPublishPhoto(true))}>
                    <PlusCircle size={15} aria-hidden="true" /> Publicar mi primera foto
                  </button>
                </div>
              </>
            ) : (
              <div className="sp-polaroids-grid">
                {userPhotos.slice(0, 6).map((item, idx) => (
                  <article
                    key={item.id}
                    className={`sp-polaroid sp-polaroid--instant sp-polaroid--tilt-${idx % 3}`}
                    style={{ cursor: 'pointer' }}
                    role="button"
                    tabIndex={0}
                    onClick={() => setActivePost(item)}
                    onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setActivePost(item) } }}
                    aria-label={`Ver publicación en ${item.place_name || item.place_slug}`}
                  >
                    <div className="sp-polaroid-photo">
                      <img src={item.image_url} alt={item.caption || item.place_name || item.place_slug} loading="lazy" />
                      <span className="sp-polaroid-prov">
                        {item.visibility === 'public' ? 'Pública' : 'Privada'}
                      </span>
                    </div>
                    <div className="sp-polaroid-meta">
                      <strong>{item.place_name || placeNames.get(item.place_slug) || item.place_slug}</strong>
                      <span>{formatPhotoDate(item)}</span>
                    </div>
                    <p className="sp-polaroid-quote">&ldquo;{item.caption}&rdquo;</p>
                  </article>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {/* 4. PESTAÑA 2: TODOS LOS SELLOS (sección única unificada) */}
      {activeTab === 'sellos' && (
        <div className="sp-tab-panel">
          <section className="sp-section">
            <StampCollection
              token={token}
              embedded
              places={places}
              onOpenPlace={onOpenPlace}
              initialPassport={passport}
              onRegisterVisit={() => {
                setActiveTab('bitacora')
                setShowRegisterVisit(true)
              }}
            />
          </section>
        </div>
      )}

      {/* 5. PESTAÑA 3: MIS POSTALES Y PUBLICACIONES */}
      {activeTab === 'postales' && (
        <div className="sp-tab-panel">
          <section className="sp-section">
            <div className="sp-section-head">
              <div>
                <span className="sp-eyebrow">Álbum de campo</span>
                <h2>Mis fotos publicadas ({userPhotos.length})</h2>
              </div>
              <button
                type="button"
                className="sp-btn-primary"
                onClick={() => (onOpenPublish ? onOpenPublish('photo') : setShowPublishPhoto((v) => !v))}
              >
                <Camera size={15} aria-hidden="true" />
                <span>{showPublishPhoto && !onOpenPublish ? 'Cerrar formulario' : 'Publicar foto'}</span>
              </button>
            </div>

            {showPublishPhoto && (
              <form className="sp-drawer-card sp-inline-form" onSubmit={handlePublishPhoto}>
                <label>
                  Lugar fotografiado
                  <select
                    required
                    value={photoForm.placeSlug}
                    onChange={(event) => setPhotoForm((prev) => ({ ...prev, placeSlug: event.target.value }))}
                  >
                    <option value="">Selecciona un lugar</option>
                    {places.map((place) => (
                      <option key={place.slug} value={place.slug}>{place.name}</option>
                    ))}
                  </select>
                </label>
                <label>
                  Foto tomada (JPG, PNG o WebP)
                  <input type="file" accept="image/jpeg,image/png,image/webp" required={!photoForm.imageUrl} onChange={handlePhotoFileChange} />
                </label>
                <label>
                  Fecha de la foto
                  <input
                    type="date"
                    max={today()}
                    value={photoForm.visitedOn}
                    onChange={(event) => setPhotoForm((prev) => ({ ...prev, visitedOn: event.target.value }))}
                  />
                </label>
                <label>
                  Visibilidad
                  <select
                    value={photoForm.visibility}
                    onChange={(event) => setPhotoForm((prev) => ({ ...prev, visibility: event.target.value }))}
                  >
                    <option value="friends">Privada</option>
                    <option value="public">Pública</option>
                  </select>
                </label>
                <label style={{ gridColumn: '1 / -1' }}>
                  Nota o recuerdo de la postal
                  <input
                    type="text"
                    required
                    minLength={3}
                    maxLength={240}
                    placeholder="Ej. Amanecer frente al cráter con neblina…"
                    value={photoForm.caption}
                    onChange={(event) => setPhotoForm((prev) => ({ ...prev, caption: event.target.value }))}
                  />
                </label>
                <div className="sp-form-actions">
                  <button type="submit" className="sp-btn-primary" disabled={busy}>Publicar postal instantánea</button>
                  <button type="button" className="sp-btn-outline" onClick={() => setShowPublishPhoto(false)}>Cancelar</button>
                </div>
              </form>
            )}

            {userPhotos.length === 0 ? (
              <div className="sp-card">
                <p style={{ margin: 0 }}>
                  Aún no has publicado fotos en lugares visitados. Tocá <strong>«Publicar foto»</strong> para guardar tu primera instantánea con marco blanco.
                </p>
              </div>
            ) : (
              <div className="sp-polaroids-grid">
                {userPhotos.map((item, idx) => (
                  <article
                    key={item.id}
                    className={`sp-polaroid sp-polaroid--instant sp-polaroid--tilt-${idx % 3}`}
                    style={{ cursor: 'pointer' }}
                    role="button"
                    tabIndex={0}
                    onClick={() => setActivePost(item)}
                    onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setActivePost(item) } }}
                    aria-label={`Ver publicación en ${item.place_name || item.place_slug}`}
                  >
                    <div className="sp-polaroid-photo">
                      <img src={item.image_url} alt={item.caption || item.place_name || item.place_slug} loading="lazy" />
                      <span className="sp-polaroid-prov">
                        {item.visibility === 'public' ? 'Pública' : 'Privada'}
                      </span>
                    </div>
                    <div className="sp-polaroid-meta">
                      <strong>{item.place_name || placeNames.get(item.place_slug) || item.place_slug}</strong>
                      <span>{formatPhotoDate(item)}</span>
                    </div>
                    <p className="sp-polaroid-quote">&ldquo;{item.caption}&rdquo;</p>
                  </article>
                ))}
              </div>
            )}
          </section>

          <section className="sp-section">
            <div className="sp-section-head">
              <div>
                <span className="sp-eyebrow">Galería de hitos confirmados</span>
                <h2>Historial y Postales Selladas ({passport.visits.length})</h2>
              </div>
              <button
                type="button"
                className="sp-btn-outline"
                onClick={() => { setShowRegisterVisit(true); setShowEditProfile(false) }}
              >
                <PlusCircle size={15} aria-hidden="true" />
                <span>Registrar visita</span>
              </button>
            </div>

            {passport.visits.length === 0 ? (
              <div className="sp-card">
                <p style={{ margin: 0 }}>
                  Todavía no tenés visitas registradas. Tocá <strong>«Registrar visita»</strong> arriba para estrenar tus postales descargables en PNG.
                </p>
              </div>
            ) : (
              <div className="sp-polaroids-grid">
                {passport.visits.map((visit, idx) => {
                  const photo = visit.place_slug ? catalogPhoto(visit.place_slug) : defaultCoverPhoto
                  const title = visitLabel(visit)
                  return (
                    <article key={visit.id} className={`sp-polaroid sp-polaroid--instant sp-polaroid--tilt-${idx % 3}`}>
                      <div className="sp-polaroid-photo">
                        {photo && <img src={photo.src} alt={title} loading="lazy" />}
                        <span className="sp-polaroid-prov">
                          {provinceNames.get(visit.province_slug) || 'Costa Rica'}
                        </span>
                      </div>
                      <div className="sp-polaroid-meta">
                        <strong>{title}</strong>
                        <time dateTime={visit.visited_on}>{visit.visited_on}</time>
                      </div>
                      <button
                        type="button"
                        className="sp-btn-outline sp-polaroid-dl"
                        onClick={(event) => {
                          triggerDropletBurst(event, 'nature', { count: 12, radius: 48 })
                          downloadPostcard({
                            label: title,
                            date: visit.visited_on,
                            slug: visit.place_slug,
                          }).catch((failure) => setError(failure.message))
                        }}
                      >
                        <Download size={14} aria-hidden="true" /> Descargar postal PNG
                      </button>
                    </article>
                  )
                })}
              </div>
            )}
          </section>
        </div>
      )}

      {/* 6. PESTAÑA 4 (DISCRETA): PREFERENCIAS Y PRIVACIDAD */}
      {activeTab === 'preferencias' && (
        <div className="sp-tab-panel">
          <div className="sp-card sp-prefs-shell">
            <div className="sp-card-head">
              <div>
                <span className="sp-eyebrow">Configuración de cuenta</span>
                <h2>Preferencias y Privacidad</h2>
              </div>
            </div>

            <div className="sp-prefs-grid">
              {/* Visibilidad del pasaporte */}
              <article className="sp-prefs-box">
                <h3><Eye size={17} aria-hidden="true" /> Visibilidad del pasaporte</h3>
                <p className="sp-prefs-desc">
                  Tu ubicación satelital nunca se expone públicamente. Elegí quién puede consultar tu pasaporte digital.
                </p>
                <div className="p05-visibility-pills">
                  {[
                    ['friends', 'Privada', LockKeyhole],
                    ['public', 'Pública', Eye],
                  ].map(([val, lbl, Icon]) => (
                    <button
                      key={val}
                      type="button"
                      disabled={busy}
                      className={`p05-vis-btn ${visibility === val ? 'is-active' : ''}`}
                      aria-pressed={visibility === val}
                      onClick={(event) => quickUpdateVisibility(val, event)}
                    >
                      <Icon size={13} aria-hidden="true" /> {lbl}
                    </button>
                  ))}
                </div>
              </article>

              {/* Derechos ARCO / Ley 8968 */}
              <article className="sp-prefs-box">
                <h3><Gavel size={17} aria-hidden="true" /> Derechos ARCO · Ley 8968</h3>
                <p className="sp-prefs-desc">
                  Protección de datos personales de Costa Rica. Podés descargar tu bitácora completa en JSON o ajustar el uso de personalización.
                </p>
                <div className="sp-arco-actions">
                  <button type="button" className="sp-btn-outline" onClick={exportArcoData}>
                    <Download size={14} aria-hidden="true" /> Exportar mis datos
                  </button>
                </div>
              </article>
            </div>

            {/* Formulario completo de preferencias e intereses + Ley 7600 */}
            <form
              key={prefs?.updated_at || 'init'}
              className="sp-prefs-form"
              onSubmit={(event) => {
                const fd = new FormData(event.currentTarget)
                const btn = event.currentTarget.querySelector('button[type="submit"]')
                save(
                  event,
                  'me/preferences',
                  'PUT',
                  {
                    interests: fd.getAll('interests'),
                    dietaryPrefs: fd.getAll('dietaryPrefs'),
                    accessibilityNeeds: fd.getAll('accessibilityNeeds'),
                    travelStyle: fd.get('travelStyle'),
                    passportVisibility: fd.get('passportVisibility'),
                    allowPersonalization: fd.has('allowPersonalization'),
                  },
                  (updated) => {
                    setPrefs(updated.preferences)
                    triggerDropletBurst(btn, 'nature', { count: 12, radius: 48 })
                    setStatus('Preferencias y privacidad actualizadas.')
                    api('me/recommendations', { token }).then(setRecommendations).catch(() => {})
                  },
                )
              }}
            >
              <div className="sp-prefs-grid">
                <article className="sp-prefs-box">
                  <h3><Compass size={17} aria-hidden="true" /> Intereses de viaje</h3>
                  <fieldset className="access-filters">
                    <legend className="sr-only">Intereses</legend>
                    {[['nature', 'Naturaleza'], ['culture', 'Cultura'], ['restaurant', 'Gastronomía'], ['free', 'Gratuitos']].map(([val, label]) => (
                      <label key={val}>
                        <input type="checkbox" name="interests" value={val} defaultChecked={prefs?.interests?.includes(val)} /> {label}
                      </label>
                    ))}
                  </fieldset>
                </article>

                <article className="sp-prefs-box">
                  <h3><Accessibility size={17} aria-hidden="true" /> Accesibilidad (Ley 7600) y dieta</h3>
                  <fieldset className="access-filters">
                    <legend className="sr-only">Accesibilidad y dieta</legend>
                    {[['ramp', 'Rampa'], ['wheelchair', 'Silla de ruedas'], ['accessible_toilet', 'Baño adaptado']].map(([val, label]) => (
                      <label key={val}>
                        <input type="checkbox" name="accessibilityNeeds" value={val} defaultChecked={prefs?.accessibility_needs?.includes(val)} /> {label}
                      </label>
                    ))}
                    {[['vegetarian', 'Vegetariano'], ['fully_vegan', 'Vegano'], ['pet_friendly', 'Mascotas']].map(([val, label]) => (
                      <label key={val}>
                        <input type="checkbox" name="dietaryPrefs" value={val} defaultChecked={prefs?.dietary_prefs?.includes(val)} /> {label}
                      </label>
                    ))}
                  </fieldset>
                </article>
              </div>

              <div className="sp-prefs-row">
                <label>
                  Estilo de viaje
                  <select name="travelStyle" defaultValue={prefs?.travel_style ?? 'balanced'}>
                    <option value="balanced">Equilibrado</option>
                    <option value="relaxed">Tranquilo</option>
                    <option value="active">Aventura</option>
                    <option value="family">Familiar</option>
                    <option value="accessible">Accesible</option>
                  </select>
                </label>
                <label>
                  Visibilidad del pasaporte
                  <select name="passportVisibility" defaultValue={visibility}>
                    <option value="friends">Privada</option>
                    <option value="public">Pública</option>
                  </select>
                </label>
              </div>

              <label className="sp-prefs-toggle">
                <input type="checkbox" name="allowPersonalization" defaultChecked={prefs?.allow_personalization !== false} />
                <span>Usar mis preferencias e historial para recomendarme destinos personalizados</span>
              </label>

              <div>
                <button type="submit" className="sp-btn-primary" disabled={busy}>Guardar preferencias</button>
              </div>
            </form>

            <AgentMemoryPanel token={token} />
          </div>
        </div>
      )}

      {activePost && typeof document !== 'undefined' && createPortal(
        <div className="sp-ig-backdrop" role="dialog" aria-modal="true" aria-label="Detalle de publicación" onClick={() => setActivePost(null)}>
          <div className="sp-ig-modal" onClick={(e) => e.stopPropagation()}>
            <button type="button" className="sp-ig-close" aria-label="Cerrar publicación" onClick={() => setActivePost(null)}>
              <X size={19} strokeWidth={2.4} />
            </button>
            <div className="sp-ig-modal-media">
              <img src={activePost.image_url} alt={activePost.caption || activePost.place_name || activePost.place_slug} />
            </div>
            <div className="sp-ig-modal-info">
              <div className="sp-ig-modal-author">
                <div className="sp-ig-modal-av">
                  {avatarUrl ? <img src={avatarUrl} alt="" /> : <span>{avatarInitial}</span>}
                </div>
                <div>
                  <strong>{profile.display_name}</strong>
                  <span><MapPin size={12} aria-hidden="true" /> {activePost.place_name || placeNames.get(activePost.place_slug) || activePost.place_slug}</span>
                </div>
              </div>
              <p className="sp-ig-modal-caption">{activePost.caption}</p>
              <div className="sp-ig-modal-foot">
                <span>{formatPhotoDate(activePost)}</span>
                <span className="sp-ig-modal-vis">
                  {activePost.visibility === 'public' ? 'Pública' : 'Privada'}
                </span>
              </div>
            </div>
          </div>
        </div>,
        document.body,
      )}
    </div>
  )
}
