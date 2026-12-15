import { lazy, useCallback, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Accessibility, ArrowUpRight, BedDouble, CalendarDays, Camera, ChevronLeft, ChevronRight, Clock3, CloudRain, CloudSun, Compass, Droplets, Landmark, Leaf, Map as MapIcon, MapPin, PawPrint, Search, SlidersHorizontal, Sun, Thermometer, Trees, Utensils, X } from 'lucide-react'
import { api } from './services/api'
import { ConfirmEmail } from './Account'
import GooglePlaces from './GooglePlaces'
import DishResults from './DishResults'
import { findDish, photos } from './media'
import PlaceCard from './PlaceCard'
import PlaceDetailSheet from './PlaceDetailSheet'
import StampCollection from './StampCollection'
import ProactiveNudge from './ProactiveNudge'
import AgentCard from './AgentCard'
import AboutRutea from './AboutRutea'
import Landing from './Landing'
import AuthPage from './AuthPage'
import HelpLegalPage from './HelpLegalPage'
import SmartNavbar from './SmartNavbar'
import RuteaLoader from './RuteaLoader'
import JournalStickers from './JournalStickers'
import { accessibilityLabels, categories, cuisineLabel, filterPlaces, googlePriceLabels, serviceLabels } from './utils/catalog-filters'
import { triggerDropletBurst } from './utils/burst'
import { pulseRouteBar, runViewTransition } from './utils/view-transition'
import { subscribeCommunityStream } from './utils/realtime'
import { stopLiveLocationWatch } from './services/liveLocation'
import './App.css'
import './Landing.css'
import './TravelJournal.css'
import './Explore.css'
import './Stamps.css'
import './AboutRutea.css'
import './PassportAgents.css'
import './WorkspacePages.css'
import './Motion.css'
import './AuthPage.css'
import './DarkTheme.css'
import './SocialEnhancements.css'
import './Responsive.css'

// Páginas pesadas o poco frecuentes: se cargan solo al abrirlas.
const Passport = lazy(() => import('./Passport'))
const Glossary = lazy(() => import('./Glossary'))
const Events = lazy(() => import('./Events'))
const Biodiversity = lazy(() => import('./Biodiversity'))
const Trips = lazy(() => import('./Trips'))
const Community = lazy(() => import('./Community'))
const BusinessPortal = lazy(() => import('./BusinessPortal'))
const PublishPage = lazy(() => import('./PublishPage'))
const SettingsPage = lazy(() => import('./SettingsPage'))
const UserProfileView = lazy(() => import('./UserProfileView'))
const NotificationsPage = lazy(() => import('./NotificationsPage'))
const InteractiveMap = lazy(() => import('./InteractiveMap'))
const Exhibition = lazy(() => import('./Exhibition'))
const PlaceComparison = lazy(() => import('./PlaceComparison'))
const Audit = lazy(() => import('./Audit'))
const YearReview = lazy(() => import('./YearReview'))
const Moderation = lazy(() => import('./Moderation'))
const AdminPanel = lazy(() => import('./AdminPanel'))

const emptyFilters = {
  province: '', canton: '', category: '', subtype: '', diet: '', cuisine: '', search: '',
  accessibility: [], services: [], hasHours: false, evidence: '', entrance: '', withPhotos: false,
  openNow: false, minRating: '', priceLevel: '', order: '', petFriendly: false, hasMenu: false, plants: false, events: false,
  accessibleOnly: false, ruralOnly: false
}
const pageSize = 24

function buildPageNumbers(current, total) {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1)
  const pages = [1]
  const start = Math.max(2, current - 1)
  const end = Math.min(total - 1, current + 1)
  if (start > 2) pages.push('ellipsis-start')
  for (let p = start; p <= end; p += 1) pages.push(p)
  if (end < total - 1) pages.push('ellipsis-end')
  pages.push(total)
  return pages
}
const SESSION_DURATION_MS = 3 * 24 * 60 * 60 * 1000

function decodeJwtExpMs(jwtToken) {
  try {
    const [, payload] = String(jwtToken || '').split('.')
    if (!payload) return null
    const base64 = payload.replace(/-/g, '+').replace(/_/g, '/')
    const parsed = JSON.parse(atob(base64))
    return typeof parsed.exp === 'number' ? parsed.exp * 1000 : null
  } catch {
    return null
  }
}

function getSessionExpiryMs(jwtToken) {
  const storedRaw = Number(sessionStorage.getItem('rutea-session-expires') || localStorage.getItem('rutea-session-expires'))
  const storedExp = Number.isFinite(storedRaw) && storedRaw > 0 ? storedRaw : null
  const jwtExp = decodeJwtExpMs(jwtToken)
  if (storedExp && jwtExp) return Math.min(storedExp, jwtExp)
  return storedExp || jwtExp || null
}

function readStoredSession() {
  const sessionToken = sessionStorage.getItem('rutea-session') || ''
  const legacyToken = localStorage.getItem('rutea-session') || ''
  const token = sessionToken || legacyToken
  if (!token) return ''
  const expMs = getSessionExpiryMs(token)
  if (expMs && Date.now() >= expMs) {
    localStorage.removeItem('rutea-session')
    localStorage.removeItem('rutea-session-expires')
    sessionStorage.removeItem('rutea-session')
    return ''
  }
  if (!sessionToken && legacyToken) {
    sessionStorage.setItem('rutea-session', legacyToken)
    const expires = localStorage.getItem('rutea-session-expires')
    if (expires) sessionStorage.setItem('rutea-session-expires', expires)
    localStorage.removeItem('rutea-session')
    localStorage.removeItem('rutea-session-expires')
  }
  return token
}

const emptyCatalog = { loading: true, provinces: [], cantons: [], glossary: [] }
const categoryIcons = { '': Compass, nature: Trees, culture: Landmark, restaurant: Utensils, lodging: BedDouble }
const validViews = new Set([
  'inicio', 'explorar', 'biodiversidad', 'glosario', 'viajes',
  'comunidad', 'publicar', 'mi-negocio', 'ajustes', 'pasaporte', 'editar-perfil', 'postales', 'year-review', 'ayuda', 'moderacion', 'auditoria', 'admin',
])

function readInitialView(hasEmailAction) {
  if (!hasEmailAction) {
    const hashParams = new URLSearchParams(window.location.hash.slice(1))
    const hashView = hashParams.get('vista')
    if (hashView && validViews.has(hashView)) return hashView
  }
  const saved = sessionStorage.getItem('rutea-view')
  if (saved && validViews.has(saved)) return saved
  return 'inicio'
}

export default function App() {
  const [emailAction] = useState(() => {
    const hash = new URLSearchParams(window.location.hash.slice(1))
    const purpose = hash.get('accion')
    const code = hash.get('codigo')
    return ['verify', 'reset'].includes(purpose) && /^[A-Za-z0-9_-]{43}$/.test(code ?? '') ? { purpose, code } : null
  })
  const [view, setView] = useState(() => readInitialView(Boolean(
    ['verify', 'reset'].includes(new URLSearchParams(window.location.hash.slice(1)).get('accion')),
  )))
  const [exhibition, setExhibition] = useState(false)
  const [comparison, setComparison] = useState([])
  const [token, setToken] = useState(() => readStoredSession())
  const [catalog, setCatalog] = useState(emptyCatalog)
  const [extra, setExtra] = useState({ userId: '', displayName: '', role: '', avatarUrl: '', initial: 'R', places: [] })
  const [settingsSection, setSettingsSection] = useState('perfil')
  const [selectedProfileUserId, setSelectedProfileUserId] = useState(() => {
    try {
      const hashParams = new URLSearchParams(window.location.hash.replace(/^#/, ''))
      return hashParams.get('uid') || sessionStorage.getItem('rutea-selected-profile-uid') || ''
    } catch {
      return ''
    }
  })
  const [accountVisibility, setAccountVisibility] = useState('private')
  const [unreadNotifications, setUnreadNotifications] = useState(0)
  const [realtimeTick, setRealtimeTick] = useState(0)
  const [retry, setRetry] = useState(0)
  const [filters, setFilters] = useState(emptyFilters)
  const [page, setPage] = useState(1)
  const catalogSectionRef = useRef(null)
  const [destination, setDestination] = useState('')
  const [publishContext, setPublishContext] = useState({ mode: 'photo', returnTo: 'comunidad' })
  const [showMap, setShowMap] = useState(true)
  const [selectedPlace, setSelectedPlace] = useState(null)
  const [mapInsightSlug, setMapInsightSlug] = useState(null)
  const [weatherDestinations, setWeatherDestinations] = useState(null)
  const [mapFocus, setMapFocus] = useState(false)
  const [routePill, setRoutePill] = useState('')
  const [bootLoading, setBootLoading] = useState(true)
  const routePillTimer = useRef(null)

  useEffect(() => {
    const id = window.setTimeout(() => setBootLoading(false), 620)
    return () => window.clearTimeout(id)
  }, [])
  const [authView, setAuthView] = useState(() => {
    const h = window.location.hash
    if (h === '#registro') return 'register'
    if (h === '#acceso') return 'login'
    if (h === '#preguntas-frecuentes') return 'faq'
    if (h === '#privacidad-legal') return 'legal'
    return 'landing'
  })
  const [registrationEnabled, setRegistrationEnabled] = useState(false)
  const [soundEnabled, setSoundEnabled] = useState(() => localStorage.getItem('rutea-sounds') !== 'off')

  useEffect(() => {
    api('auth/config').then((config) => setRegistrationEnabled(config.registrationEnabled === true)).catch(() => setRegistrationEnabled(false))
  }, [])
  const notebookRef = useRef(null)
  const [showFiltersModal, setShowFiltersModal] = useState(false)

  useEffect(() => {
    if (!token) return undefined
    let cancelled = false
    api('me/preferences', { token })
      .then((res) => {
        if (!cancelled) setAccountVisibility(res?.preferences?.passport_visibility === 'public' ? 'public' : 'private')
      })
      .catch(() => {})
    api('community/notifications', { token })
      .then((res) => {
        if (!cancelled) setUnreadNotifications(Number(res?.unreadCount || 0))
      })
      .catch(() => {})

    const onVisibilityEvent = (event) => {
      if (event?.detail?.visibility) {
        setAccountVisibility(event.detail.visibility === 'public' ? 'public' : 'private')
        setRealtimeTick((n) => n + 1)
      }
    }
    window.addEventListener('rutea-visibility-updated', onVisibilityEvent)

    const unsubscribe = subscribeCommunityStream(token, (eventName, payload) => {
      if (eventName === 'like_updated') {
        window.dispatchEvent(new CustomEvent('rutea-like-updated', { detail: payload }))
      } else if (eventName === 'feed_updated') {
        setRealtimeTick((n) => n + 1)
      } else if (eventName === 'notification') {
        setUnreadNotifications((n) => n + 1)
        setRealtimeTick((n) => n + 1)
      }
    })

    return () => {
      cancelled = true
      window.removeEventListener('rutea-visibility-updated', onVisibilityEvent)
      unsubscribe()
    }
  }, [token])

  const openUserProfile = (targetId) => {
    if (!targetId) return
    if (extra.userId && targetId === extra.userId) {
      navigate('pasaporte')
      return
    }
    setSelectedProfileUserId(targetId)
    try { sessionStorage.setItem('rutea-selected-profile-uid', targetId) } catch { /* ignore */ }
    navigate('perfil-usuario')
  }

  useEffect(() => {
    if (!showFiltersModal) return undefined
    const onKeyDown = (event) => {
      if (event.key === 'Escape') setShowFiltersModal(false)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [showFiltersModal])

  useEffect(() => {
    const root = notebookRef.current
    if (!root) return undefined
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    const selector = [
      '.about-section',
      '.tn-masthead',
      '.tn-card',
      '.p03-filter-panel',
      '.place-card',
      '.p05-doc-card',
      '.p05-spread-grid',
      '.p05-ledger-card',
      '.p06-agent-card',
      '.p07-hero',
      '.p07-stop',
      '.glo-card',
      '.evt-card',
      '.mod-item-card',
      '.aud-api-tile',
      '.province-map',
      '.p08-grid > *',
    ].join(', ')

    let observer = null
    const revealVisibleNow = () => {
      const hiddenNodes = root.querySelectorAll('.rutea-reveal:not(.is-inview)')
      hiddenNodes.forEach((node) => {
        const rect = node.getBoundingClientRect()
        if (rect.top < window.innerHeight + 100) {
          node.classList.add('is-inview')
          observer?.unobserve(node)
        }
      })
    }

    const registerNodes = () => {
      const nodes = root.querySelectorAll(selector)
      nodes.forEach((node, idx) => {
        if (node.classList.contains('is-inview')) return
        if (reduced || typeof IntersectionObserver === 'undefined') {
          node.classList.add('rutea-reveal', 'is-inview')
          return
        }
        if (!node.classList.contains('rutea-reveal')) {
          node.classList.add('rutea-reveal')
          node.dataset.delay = String((idx % 4) + 1)
        }
        const rect = node.getBoundingClientRect()
        if (rect.top < window.innerHeight + 100) {
          requestAnimationFrame(() => node.classList.add('is-inview'))
        } else {
          observer?.observe(node)
        }
      })
    }

    if (!reduced && typeof IntersectionObserver !== 'undefined') {
      observer = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (entry.isIntersecting || entry.boundingClientRect.top < window.innerHeight + 80) {
              entry.target.classList.add('is-inview')
              observer.unobserve(entry.target)
            }
          })
        },
        { threshold: 0, rootMargin: '80px 0px 80px 0px' },
      )
    }

    registerNodes()
    let scrollRaf = 0
    const onScrollOrResize = () => {
      if (scrollRaf) return
      scrollRaf = window.requestAnimationFrame(() => {
        scrollRaf = 0
        revealVisibleNow()
      })
    }
    window.addEventListener('scroll', onScrollOrResize, { passive: true })
    window.addEventListener('resize', onScrollOrResize, { passive: true })
    const mutation = new MutationObserver(() => registerNodes())
    mutation.observe(root, { childList: true, subtree: true })

    return () => {
      if (scrollRaf) window.cancelAnimationFrame(scrollRaf)
      window.removeEventListener('scroll', onScrollOrResize)
      window.removeEventListener('resize', onScrollOrResize)
      mutation.disconnect()
      observer?.disconnect()
    }
  }, [view, token, catalog.loading])

  useEffect(() => {
    if (!token) return
    const controller = new AbortController()
    const timeoutSignal = AbortSignal.timeout(45_000)
    const options = { token, signal: AbortSignal.any([controller.signal, timeoutSignal]) }
    async function loadCatalog() {
      try {
        const [provinces, cantons, glossary] = await Promise.all(
          ['provinces', 'cantons', 'glossary'].map((path) => api(`catalog/${path}`, options)),
        )
        const details = await Promise.all(provinces.map(({ slug }) => api(`catalog/provinces/${slug}`, options)))
        if (!controller.signal.aborted) setCatalog({ loading: false, provinces: details, cantons, glossary })
      } catch (error) {
        if (!controller.signal.aborted) setCatalog({
          loading: false,
          error: timeoutSignal.aborted ? 'El servidor tardó demasiado en cargar. Espera unos segundos e inténtalo de nuevo.' : error.message,
          provinces: [], cantons: [], glossary: [],
        })
      }
    }
    loadCatalog()
    api('me/profile', options).then((profile) => {
      if (!controller.signal.aborted) {
        const initial = String(profile.display_name || 'R').slice(0, 1).toUpperCase()
        setExtra((previous) => ({
          ...previous,
          userId: profile.id || '',
          displayName: profile.display_name || '',
          role: profile.role || '',
          avatarUrl: profile.avatar_url || '',
          initial,
        }))
      }
    }).catch(() => { })
    api('reviews/recommendations', options).then(({ places }) => {
      if (!controller.signal.aborted) setExtra((previous) => ({ ...previous, places }))
    }).catch(() => { })
    return () => controller.abort()
  }, [token, retry])

  useEffect(() => {
    const query = filters.search.trim()
    if (!token || query.length < 3) return undefined
    const timer = window.setTimeout(() => {
      api('catalog/analytics/search', { token, method: 'POST', body: { query } }).catch(() => { })
    }, 900)
    return () => window.clearTimeout(timer)
  }, [filters.search, token])

  useEffect(() => {
    if (!token || !selectedPlace?.slug) return
    api('catalog/analytics/place-view', { token, method: 'POST', body: { slug: selectedPlace.slug } }).catch(() => { })
  }, [selectedPlace?.slug, token])

  const updateSession = useCallback((value) => {
    if (!value) {
      stopLiveLocationWatch()
      localStorage.removeItem('rutea-location-consent')
    }
    if (!value && token) {
      api('auth/logout', { token, method: 'POST' }).catch(() => {})
    }

    // Limpia claves globales heredadas para garantizar aislamiento total entre cuentas
    ;[
      'rutea-profile-avatar',
      'rutea-profile-banner',
      'rutea-profile-banner-caption',
      'rutea-profile-bio',
      'rutea-profile-initial',
      'rutea-com-likes',
      'rutea-com-saved',
    ].forEach((k) => localStorage.removeItem(k))

    if (value) {
      const jwtExp = decodeJwtExpMs(value)
      const threeDaysFromNow = Date.now() + SESSION_DURATION_MS
      const expiresAt = jwtExp ? Math.min(jwtExp, threeDaysFromNow) : threeDaysFromNow
      sessionStorage.setItem('rutea-session', value)
      sessionStorage.setItem('rutea-session-expires', String(expiresAt))
      localStorage.removeItem('rutea-session')
      localStorage.removeItem('rutea-session-expires')
    } else {
      localStorage.removeItem('rutea-session')
      localStorage.removeItem('rutea-session-expires')
      sessionStorage.removeItem('rutea-session')
      sessionStorage.removeItem('rutea-session-expires')
    }
    const nextView = value ? 'explorar' : 'inicio'
    sessionStorage.setItem('rutea-view', nextView)
    if (!window.location.hash.includes('accion=')) window.history.replaceState(null, '', `#vista=${nextView}`)
    runViewTransition(() => {
      setToken(value)
      setCatalog(emptyCatalog)
      setExtra({ userId: '', displayName: '', role: '', avatarUrl: '', initial: 'R', places: [] })
      setDestination('')
      setFilters(emptyFilters)
      setExhibition(false)
      setComparison([])
      setSelectedPlace(null)
      setPage(1)
      setAuthView('landing')
      setView(nextView)
    })
    window.scrollTo({ top: 0 })
  }, [token])

  useEffect(() => {
    function expired() { updateSession('') }
    window.addEventListener('rutea-session-expired', expired)
    return () => window.removeEventListener('rutea-session-expired', expired)
  }, [updateSession])

  // Cierra la sesión automáticamente al cumplirse los 3 días (o al vencer el JWT)
  useEffect(() => {
    if (!token) return undefined
    const checkExpiry = () => {
      const expMs = getSessionExpiryMs(token)
      if (expMs && Date.now() >= expMs) {
        updateSession('')
        return true
      }
      return false
    }
    if (checkExpiry()) return undefined

    const expMs = getSessionExpiryMs(token)
    const remaining = expMs ? Math.max(0, expMs - Date.now()) : SESSION_DURATION_MS
    const timer = window.setTimeout(() => { checkExpiry() }, Math.min(remaining, SESSION_DURATION_MS))
    const onResume = () => { checkExpiry() }
    window.addEventListener('focus', onResume)
    document.addEventListener('visibilitychange', onResume)
    return () => {
      window.clearTimeout(timer)
      window.removeEventListener('focus', onResume)
      document.removeEventListener('visibilitychange', onResume)
    }
  }, [token, updateSession])

  useEffect(() => {
    if (emailAction || !token) return undefined
    sessionStorage.setItem('rutea-view', view)
    const desiredHash = `#vista=${view}`
    if (window.location.hash !== desiredHash) {
      window.history.replaceState(null, '', desiredHash)
    }
    const onHashChange = () => {
      const hashView = new URLSearchParams(window.location.hash.slice(1)).get('vista')
      if (hashView && validViews.has(hashView)) {
        sessionStorage.setItem('rutea-view', hashView)
        setView(hashView)
      }
    }
    window.addEventListener('hashchange', onHashChange)
    return () => window.removeEventListener('hashchange', onHashChange)
  }, [view, token, emailAction])

  function openAuthPage(isRegister = false) {
    const next = isRegister ? 'register' : 'login'
    runViewTransition(() => setAuthView(next))
    if (!emailAction) window.history.pushState(null, '', isRegister ? '#registro' : '#acceso')
    window.scrollTo({ top: 0 })
  }

  function openHelpLegalPage(section = 'faq') {
    const next = section === 'legal' ? 'legal' : 'faq'
    runViewTransition(() => setAuthView(next))
    if (!emailAction) window.history.pushState(null, '', next === 'legal' ? '#privacidad-legal' : '#preguntas-frecuentes')
    window.scrollTo({ top: 0 })
  }

  function closeAuthPage() {
    runViewTransition(() => setAuthView('landing'))
    if (!emailAction) window.history.pushState(null, '', '#portada-rutea')
    window.scrollTo({ top: 0 })
  }

  useEffect(() => {
    if (token || emailAction) return undefined
    const syncAuthHash = () => {
      const h = window.location.hash
      if (h === '#registro') setAuthView('register')
      else if (h === '#acceso') setAuthView('login')
      else if (h === '#preguntas-frecuentes') setAuthView('faq')
      else if (h === '#privacidad-legal') setAuthView('legal')
      else setAuthView('landing')
    }
    window.addEventListener('hashchange', syncAuthHash)
    return () => window.removeEventListener('hashchange', syncAuthHash)
  }, [token, emailAction])

  function navigate(next, { focusMap = false } = {}) {
    setMapFocus(focusMap)
    sessionStorage.setItem('rutea-view', next)
    if (!emailAction) window.history.pushState(null, '', `#vista=${next}`)
    pulseRouteBar()
    if (routePillTimer.current) clearTimeout(routePillTimer.current)
    setRoutePill('Abriendo página…')
    routePillTimer.current = setTimeout(() => setRoutePill(''), 520)
    setView(next)
    if (!focusMap) window.scrollTo({ top: 0 })
  }

  const places = catalog.provinces.flatMap((item) => item.places.map((place) => ({ ...place, province: item.name })))
  const cantonNames = new Map(catalog.cantons.map(({ code, name }) => [code, name]))
  const { province, canton, category, subtype, diet, cuisine, search, accessibility, services, hasHours, evidence,
    entrance, withPhotos, openNow, minRating, priceLevel, order, petFriendly, hasMenu, plants, events, accessibleOnly, ruralOnly } = filters
  const cuisines = [...new Set(places.flatMap((item) => item.cuisine_codes ?? []))]
    .sort((a, b) => cuisineLabel(a).localeCompare(cuisineLabel(b), 'es'))
  const visiblePlaces = filterPlaces(places, cantonNames, filters)
  const totalPages = Math.max(1, Math.ceil(visiblePlaces.length / pageSize))
  const currentPage = Math.min(page, totalPages)
  const paginatedPlaces = visiblePlaces.slice((currentPage - 1) * pageSize, currentPage * pageSize)
  const pageNumbers = buildPageNumbers(currentPage, totalPages)
  const dish = findDish(search)
  const dishPlaces = dish ? filterPlaces(places, cantonNames, { ...filters, withPhotos: false })
    .filter((place) => place.menu_url && place.menu_preview?.some(({ dish: item }) => findDish(item) === dish)) : []
  const byCategory = places.filter((place) => !category || place.category === category)
  const subtypes = [...new Set(byCategory.map((place) => place.subtype).filter(Boolean))]
    .sort((a, b) => a.localeCompare(b, 'es'))
  const validServices = new Set(byCategory.flatMap((place) => place.services ?? []))
  const filtered = Boolean(province || canton || category || subtype || diet || cuisine || search ||
    evidence || hasHours || accessibility.length || services.length || entrance || withPhotos || openNow || minRating || priceLevel || order || petFriendly || hasMenu || plants || events || accessibleOnly || ruralOnly)
  const advancedCount = [minRating, priceLevel, entrance, subtype, diet, cuisine, hasHours, evidence, hasMenu].filter(Boolean).length
    + accessibility.length + services.length
  const currentProvince = catalog.provinces.find((item) => item.slug === province)
  const googleQuery = [
    search.trim(), plants ? 'jardines botánicos' : subtype || (!search.trim() && categories[category]),
    cuisine && `comida ${cuisineLabel(cuisine)}`,
    diet && ({
      vegetarian: 'opciones vegetarianas', fully_vegan: '100 % vegano',
      vegan_options: 'opciones veganas', any_vegan: 'comida vegana', mixed: 'comida con carne y opciones vegetarianas'
    })[diet],
    cantonNames.get(Number(canton)), currentProvince?.name,
  ].filter(Boolean).join(', ').slice(0, 180) || 'lugares de interés'
  const googleSearchActive = search.trim().length >= 3 || Boolean(category || subtype || cuisine || diet || canton || province ||
    withPhotos || openNow || minRating || priceLevel || order)

  function changeFilters(updates) {
    setFilters((current) => ({ ...current, ...updates }))
    setPage(1)
  }

  function goToPage(nextPage) {
    const target = Math.min(Math.max(1, nextPage), totalPages)
    if (target === currentPage) return
    setPage(target)
    catalogSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  function selectCategory(next) {
    changeFilters({
      category: next, subtype: '', services: [], events: false, ...(!['nature', ''].includes(next) && { plants: false }),
      ...(next && next !== 'restaurant' ? { diet: '', cuisine: '' } : {})
    })
  }
  const catalogStatus = catalog.loading ? (
    <RuteaLoader
      title="Preparando tu cuaderno de Costa Rica…"
      subtitle="Sincronizando las 7 provincias, 84 cantones y lugares documentados"
    />
  ) : catalog.error ? (
    <div className="panel" role="alert"><p>{catalog.error}</p><button onClick={() => {
      setCatalog((previous) => ({ ...previous, loading: true, error: '' }))
      setRetry((previous) => previous + 1)
    }}>Reintentar</button></div>
  ) : null

  if (emailAction) return <ConfirmEmail {...emailAction} />
  if (!token) {
    const publicLoader = bootLoading ? (
      <RuteaLoader
        variant="screen"
        title="Abriendo tu bitácora de Costa Rica…"
        subtitle="Preparando mapas, sellos y rutas de expedición"
      />
    ) : null
    if (authView === 'login' || authView === 'register') {
      return (
        <>
          {publicLoader}
          <AuthPage
            onLogin={updateSession}
            register={authView === 'register'}
            registrationEnabled={registrationEnabled}
            setRegister={(isReg) => openAuthPage(isReg)}
            onBack={closeAuthPage}
          />
        </>
      )
    }
    if (authView === 'faq' || authView === 'legal') {
      return (
        <>
          {publicLoader}
          <HelpLegalPage
            key={authView}
            initialTab={authView}
            onBack={closeAuthPage}
            onStartTrip={() => openAuthPage(false)}
          />
        </>
      )
    }
    return (
      <>
        {publicLoader}
        <Landing onLogin={updateSession} onOpenAuth={openAuthPage} onOpenHelpLegal={openHelpLegalPage} />
      </>
    )
  }

  if (view === 'admin' && extra.role === 'admin') {
    return (
      <div className="adm-standalone-shell">
        <AdminPanel token={token} onNavigate={navigate} />
      </div>
    )
  }

  const appNavItems = [
    { id: 'explorar', label: 'Adónde ir' },
    { id: 'postales', label: 'Sellos' },
    { id: 'comunidad', label: 'Comunidad' },
    { id: 'biodiversidad', label: 'Biodiversidad' },
    { id: 'glosario', label: 'Glosario' },
    { id: 'year-review', label: 'Resumen anual' },
    ...(extra.role === 'moderator' ? [{ id: 'moderacion', label: 'Moderación' }] : []),
    ...(extra.role === 'auditor' ? [{ id: 'auditoria', label: 'Auditoría' }] : []),
  ]

  return (
    <>
      <SmartNavbar
        items={appNavItems}
        activeKey={view === 'explorar' && mapFocus ? 'explorar' : view}
        onBrandClick={() => navigate('inicio')}
        onSelectPrimary={(key) => {
          if (key === 'mapa') {
            setShowMap(true)
            navigate('explorar', { focusMap: true })
            window.setTimeout(() => {
              document.getElementById('mapa-vivo-panel')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
            }, 90)
          } else {
            navigate(key)
          }
        }}
        onPlanTrip={() => navigate('viajes')}
        ctaLabel="Mis viajes"
        secondaryItems={[{ id: 'ayuda', label: 'Ayuda y privacidad (Ley 8968)' }]}
        onSelectSecondary={(key) => navigate(key)}
        adminMode={extra.role === 'admin'}
        onOpenAdmin={() => navigate('admin')}
        soundEnabled={soundEnabled}
        onToggleSound={() => {
          localStorage.setItem('rutea-sounds', soundEnabled ? 'off' : 'on')
          setSoundEnabled(!soundEnabled)
        }}
        onLogout={() => updateSession('')}
        token={token}
        role={extra.role}
        profileName={extra.displayName}
        profileAvatar={extra.avatarUrl}
        profileInitial={extra.initial}
        onOpenProfile={() => navigate('pasaporte')}
        onOpenNotifications={() => navigate('notificaciones')}
        unreadNotifications={unreadNotifications}
        onOpenBusiness={() => navigate('mi-negocio')}
        onOpenSettings={(sec = 'perfil') => {
          setSettingsSection(sec)
          navigate('ajustes')
        }}
      />
      <div className="journal-desk">
        <JournalStickers page={view} />
        {(bootLoading || routePill) && (
          <RuteaLoader
            variant="screen"
            title={bootLoading ? 'Abriendo tu bitácora de Costa Rica…' : routePill}
            subtitle="Preparando mapas, sellos y rutas de expedición"
          />
        )}
        <main ref={notebookRef} className="journal-notebook journal-app-pages">
          <div className="journal-corner-ribbon" aria-hidden="true"><span>CR &apos;26</span></div>
          <div key={view} className="rutea-page-turn">
            {view === 'inicio' && <AboutRutea
              token={token}
              placesCount={places.length}
              provincesCount={catalog.provinces.length || 7}
              cantonsCount={catalog.cantons.length || 84}
              recommendedPlaces={extra.places}
              onStartExhibition={() => setExhibition(true)}
              onNavigate={(nextView, preset) => {
                if (preset && Object.keys(preset).length > 0) changeFilters({ ...emptyFilters, ...preset })
                navigate(nextView)
              }}
            />}
            {view === 'ayuda' && <HelpLegalPage embedded initialTab="faq" />}
            {view === 'ajustes' && (
              <SettingsPage
                key={settingsSection}
                token={token}
                initialSection={settingsSection}
                soundEnabled={soundEnabled}
                onToggleSound={() => {
                  localStorage.setItem('rutea-sounds', soundEnabled ? 'off' : 'on')
                  setSoundEnabled(!soundEnabled)
                }}
                onOpenEditProfile={() => navigate('editar-perfil')}
                onOpenBusiness={() => navigate('mi-negocio')}
                onLogout={() => updateSession('')}
                onProfileSynced={(updated) => {
                  const nextInitial = String(updated.display_name || 'R').slice(0, 1).toUpperCase()
                  setExtra((prev) => ({
                    ...prev,
                    displayName: updated.display_name || prev.displayName,
                    avatarUrl: updated.avatar_url || prev.avatarUrl,
                    initial: nextInitial,
                  }))
                }}
              />
            )}
            {view === 'postales' && <StampCollection
              token={token}
              places={places}
              onOpenPlace={(place) => {
                navigate('explorar')
                setSelectedPlace(place)
              }}
              onNavigate={(nextView, preset) => {
                if (preset && Object.keys(preset).length > 0) changeFilters({ ...emptyFilters, ...preset })
                navigate(nextView)
              }}
            />}
            {view === 'year-review' && <YearReview token={token} />}
            {view === 'admin' && extra.role === 'admin' && <AdminPanel token={token} onNavigate={navigate} />}
            {view === 'auditoria' && <Audit token={token} />}
            {view === 'moderacion' && <Moderation token={token} />}
            {view === 'explorar' && <>
              <header className="p03-masthead">
                <section className="p03-hero-banner" aria-label="Portada de Adónde ir">
                  <img
                    className="p03-hero-bg"
                    src={photos.beach.src}
                    alt=""
                    aria-hidden="true"
                  />
                  <div className="p03-hero-scrim" aria-hidden="true" />

                  <div className="p03-hero-inner">
                    <div className="p03-crumb-row">
                      <span className="p03-breadcrumb">
                        <Compass size={13} aria-hidden="true" /> Bitácora Viva › <strong>Mapa Vivo y Cartografía</strong>
                      </span>
                      <span className="p03-sync-pill" role="status">
                        <span className="p03-sync-dot" aria-hidden="true" />
                        {visiblePlaces.length} {visiblePlaces.length === 1 ? 'lugar sincronizado' : 'lugares sincronizados'}
                      </span>
                    </div>

                    <div className="p03-hero-grid">
                      <div className="p03-title-copy">
                        <p className="p03-handwritten-tag">Bitácora territorial · Costa Rica</p>
                        <h1>Adónde ir</h1>
                        <p>Explorá Costa Rica sobre el mapa vivo, filtrá por provincia, ecosistema o accesibilidad Ley 7600 y abrí cualquier ficha verificada.</p>

                        <div className="p03-hero-stats" aria-label="Resumen territorial">
                          <span className="p03-hero-stat">
                            <MapPin size={14} aria-hidden="true" />
                            <strong>{catalog.provinces.length || 7}</strong> provincias
                          </span>
                          <span className="p03-hero-stat">
                            <Compass size={14} aria-hidden="true" />
                            <strong>{catalog.cantons.length || 84}</strong> cantones
                          </span>
                          <span className="p03-hero-stat">
                            <Trees size={14} aria-hidden="true" />
                            <strong>{places.length || visiblePlaces.length}</strong> destinos documentados
                          </span>
                        </div>
                      </div>

                      <div className="p03-hero-polaroids" aria-hidden="true">
                        <figure className="p03-polaroid p03-polaroid--back">
                          <img src={photos.volcano.src} alt="" loading="lazy" />
                          <figcaption>Volcán Arenal</figcaption>
                        </figure>
                        <figure className="p03-polaroid p03-polaroid--front">
                          <img src={photos.forest.src} alt="" loading="lazy" />
                          <figcaption>Tortuguero</figcaption>
                        </figure>
                      </div>
                    </div>
                  </div>
                </section>

                {/* Mapa vivo arriba del buscador; al ocultarlo conserva la cabecera con «Ver mapa» en la misma posición exacta que «Ocultar mapa» */}
                {!catalogStatus && !events && (
                  <div id="mapa-vivo-panel" className="p03-workspace p03-workspace--map-hidden">
                    {showMap ? (
                      <InteractiveMap
                        token={token}
                        places={visiblePlaces}
                        provinces={catalog.provinces}
                        cantons={catalog.cantons}
                        insightSlug={mapInsightSlug}
                        onSelectPlace={(place) => changeFilters({ ...emptyFilters, search: place.name })}
                        onOpenDetail={(place) => setSelectedPlace(place)}
                        onHideMap={() => setShowMap(false)}
                      />
                    ) : (
                      <section className="p03-map-shell p03-map-shell--collapsed" aria-label="Mapa interactivo de Costa Rica oculto">
                        <div className="p03-map-header">
                          <div className="p03-map-heading">
                            <span className="p03-map-eyebrow"><Compass size={14} aria-hidden="true" /> Carta Náutica &amp; Continental</span>
                            <h2>Mapa vivo de destinos ({visiblePlaces.length})</h2>
                            <p className="p03-map-collapsed-note">Activá el mapa interactivo para ubicar rutas, parques, playas y accesibilidad en las 7 provincias.</p>
                          </div>
                          <div className="p03-map-toolbar">
                            <button type="button" className="p03-map-tool-btn p03-map-tool-btn--show" onClick={() => setShowMap(true)}>
                              <MapIcon size={15} aria-hidden="true" /> Ver mapa
                            </button>
                          </div>
                        </div>
                      </section>
                    )}
                  </div>
                )}

                <div className="p03-control-deck">
                  <div className="p03-search-dock">
                    <label className="p03-search-input-wrap">
                      <Search size={19} aria-hidden="true" />
                      <input
                        aria-label="Buscar lugares"
                        maxLength={180}
                        placeholder="Buscá un parque, playa, platillo o cantón (ej. comida coreana en Heredia)…"
                        value={search}
                        onChange={(event) => changeFilters({ search: event.target.value })}
                      />
                      {search && (
                        <button type="button" className="p03-search-clear" aria-label="Borrar búsqueda" onClick={() => changeFilters({ search: '' })}>
                          <X size={15} />
                        </button>
                      )}
                    </label>

                    <div className="p03-dock-actions">
                      {!events && (
                        <>
                          <button
                            type="button"
                            className="p03-btn-pill"
                            aria-pressed={Boolean(weatherDestinations)}
                            onClick={() => {
                              if (weatherDestinations) { setWeatherDestinations(null); return }
                              api('explore/weather-destinations', { token }).then((d) => setWeatherDestinations(d.destinations)).catch(() => setWeatherDestinations([]))
                            }}
                          >
                            <Sun size={16} aria-hidden="true" /> Según clima
                          </button>
                          <button className="p03-btn-terracotta" type="button" onClick={() => setShowFiltersModal(true)}>
                            <SlidersHorizontal size={16} aria-hidden="true" /> Más filtros
                            {advancedCount > 0 && <span className="p03-badge-count">{advancedCount}</span>}
                          </button>
                        </>
                      )}
                    </div>
                  </div>

                  <div className="p03-category-strip" role="group" aria-label="Tipo de lugar">
                    {[['', 'Todos'], ...Object.entries(categories)].map(([key, name]) => {
                      const Icon = categoryIcons[key]
                      return (
                        <button key={key} type="button" className="p03-cat-btn" aria-pressed={!events && category === key} onClick={() => selectCategory(key)}>
                          <Icon size={15} aria-hidden="true" /> {name}
                        </button>
                      )
                    })}
                    <button
                      type="button"
                      className="p03-cat-btn p03-cat-btn--events"
                      aria-pressed={events}
                      onClick={() => changeFilters({ ...emptyFilters, province, canton, events: !events })}
                    >
                      <CalendarDays size={15} aria-hidden="true" /> Eventos próximos
                    </button>
                  </div>

                  {catalog.provinces.length > 0 && (
                    <div className="p03-province-strip" role="group" aria-label="Filtrar por provincia">
                      <span className="p03-province-label">
                        <MapPin size={13} aria-hidden="true" /> Provincias:
                      </span>
                      <button
                        type="button"
                        className={`p03-prov-chip${!province ? ' is-active' : ''}`}
                        onClick={() => changeFilters({ province: '', canton: '' })}
                      >
                        Todas
                      </button>
                      {catalog.provinces.map((prov) => (
                        <button
                          key={prov.slug}
                          type="button"
                          className={`p03-prov-chip${province === prov.slug ? ' is-active' : ''}`}
                          onClick={() => changeFilters({ province: province === prov.slug ? '' : prov.slug, canton: '' })}
                        >
                          {prov.name}
                          <span className="p03-prov-count">{prov.places.length}</span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </header>

              <AgentCard agentId="explorador" token={token} provinces={catalog.provinces} cantons={catalog.cantons} />
              <ProactiveNudge
                surface="explorar"
                token={token}
                variant="banner"
                onInsight={(item) => setMapInsightSlug(item?.accion?.slug ?? null)}
                onAction={(accion) => {
                  if (accion?.tipo !== 'ver-lugar' || !accion.slug) return
                  const place = places.find((item) => item.slug === accion.slug)
                  if (place) setSelectedPlace(place)
                }}
              />

              {catalogStatus ?? <>
                {/* Modal unificado vía portal (mantiene visible el cursor personalizado) */}
                {showFiltersModal && typeof document !== 'undefined' && createPortal(
                  <div
                    className="p03-filters-backdrop"
                    role="dialog"
                    aria-modal="true"
                    aria-labelledby="filter-drawer-title"
                    onClick={() => setShowFiltersModal(false)}
                  >
                    <div className="p03-fm-shell" onClick={(event) => event.stopPropagation()}>
                      <header className="p03-fm-header">
                        <div className="p03-fm-heading">
                          <span className="p03-fm-eyebrow">
                            <Compass size={13} aria-hidden="true" /> Cartografía personalizada
                          </span>
                          <div className="p03-fm-title-row">
                            <h2 id="filter-drawer-title">Afina tu ruta y filtros</h2>
                            <span className="p03-count-pill">{visiblePlaces.length} listos</span>
                          </div>
                        </div>
                        <button
                          type="button"
                          className="p03-fm-close"
                          aria-label="Cerrar filtros"
                          onClick={() => setShowFiltersModal(false)}
                        >
                          <X size={20} />
                        </button>
                      </header>

                      <div className="p03-fm-body">
                        {filtered && (
                          <section className="p03-fm-active-bar" aria-label="Filtros activos">
                            <div className="p03-fm-active-head">
                              <span className="p03-active-chips-label">Filtros activos</span>
                              <button
                                type="button"
                                className="p03-fm-inline-clear"
                                onClick={() => changeFilters(emptyFilters)}
                              >
                                Limpiar todo
                              </button>
                            </div>
                            <div className="p03-chip-list">
                              {currentProvince && (
                                <button type="button" className="p03-active-chip" onClick={() => changeFilters({ province: '', canton: '' })}>
                                  {currentProvince.name} <X size={12} />
                                </button>
                              )}
                              {canton && (
                                <button type="button" className="p03-active-chip" onClick={() => changeFilters({ canton: '' })}>
                                  {cantonNames.get(Number(canton))} <X size={12} />
                                </button>
                              )}
                              {category && (
                                <button type="button" className="p03-active-chip" onClick={() => selectCategory('')}>
                                  {categories[category]} <X size={12} />
                                </button>
                              )}
                              {entrance === 'free' && (
                                <button type="button" className="p03-active-chip" onClick={() => changeFilters({ entrance: '' })}>
                                  Gratuito <X size={12} />
                                </button>
                              )}
                              {entrance === 'paid' && (
                                <button type="button" className="p03-active-chip" onClick={() => changeFilters({ entrance: '' })}>
                                  De pago <X size={12} />
                                </button>
                              )}
                              {accessibleOnly && (
                                <button type="button" className="p03-active-chip" onClick={() => changeFilters({ accessibleOnly: false })}>
                                  Ley 7600 <X size={12} />
                                </button>
                              )}
                              {accessibility.map((key) => (
                                <button
                                  key={key}
                                  type="button"
                                  className="p03-active-chip"
                                  onClick={() => changeFilters({ accessibility: accessibility.filter((f) => f !== key) })}
                                >
                                  {accessibilityLabels[key]} <X size={12} />
                                </button>
                              ))}
                              {plants && (
                                <button type="button" className="p03-active-chip" onClick={() => changeFilters({ plants: false })}>
                                  Con plantas <X size={12} />
                                </button>
                              )}
                              {ruralOnly && (
                                <button type="button" className="p03-active-chip" onClick={() => changeFilters({ ruralOnly: false })}>
                                  Rural comunitario <X size={12} />
                                </button>
                              )}
                              {petFriendly && (
                                <button type="button" className="p03-active-chip" onClick={() => changeFilters({ petFriendly: false })}>
                                  Pet friendly <X size={12} />
                                </button>
                              )}
                              {withPhotos && (
                                <button type="button" className="p03-active-chip" onClick={() => changeFilters({ withPhotos: false })}>
                                  Con fotos <X size={12} />
                                </button>
                              )}
                              {openNow && (
                                <button type="button" className="p03-active-chip" onClick={() => changeFilters({ openNow: false })}>
                                  Abierto ahora <X size={12} />
                                </button>
                              )}
                            </div>
                          </section>
                        )}

                        {/* 1. Provincia, Cantón y Orden */}
                        <section className="p03-fm-card">
                          <div className="p03-fm-card-head">
                            <h3><MapPin size={15} aria-hidden="true" /> 1. Provincia de Costa Rica</h3>
                            <span>Elegí región o cantón</span>
                          </div>
                          <div className="p03-province-grid">
                            <button
                              type="button"
                              className="p03-prov-pill"
                              aria-pressed={province === ''}
                              onClick={() => changeFilters({ province: '', canton: '' })}
                            >
                              Todas
                            </button>
                            {catalog.provinces.map((item) => (
                              <button
                                key={item.slug}
                                type="button"
                                className="p03-prov-pill"
                                aria-pressed={province === item.slug}
                                onClick={() => changeFilters({ province: item.slug, canton: '' })}
                              >
                                {item.name}
                              </button>
                            ))}
                          </div>
                          <div className="p03-fm-select-row p03-fm-select-row--two">
                            <label className="p03-fm-field">
                              <span>Cantón</span>
                              <select value={canton} disabled={!province} onChange={(event) => changeFilters({ canton: event.target.value })}>
                                <option value="">Todos los cantones</option>
                                {catalog.cantons.filter((item) => item.province_slug === province).map((item) => (
                                  <option key={item.code} value={item.code}>{item.name}</option>
                                ))}
                              </select>
                            </label>
                            <label className="p03-fm-field">
                              <span>Ordenar resultados</span>
                              <select value={order} onChange={(event) => changeFilters({ order: event.target.value })}>
                                <option value="">Por relevancia</option>
                                <option value="recommended">Más recomendados</option>
                                <option value="rating">Mayor calificación</option>
                                <option value="reviews">Más valoraciones</option>
                              </select>
                            </label>
                          </div>
                        </section>

                        {/* 2. Entrada, calificación, precio y cocina */}
                        <section className="p03-fm-card">
                          <div className="p03-fm-card-head">
                            <h3><SlidersHorizontal size={15} aria-hidden="true" /> 2. Entrada, calificación y estilo</h3>
                            <span>Presupuesto y tipo de lugar</span>
                          </div>

                          <div className="p03-fm-entrance-row">
                            <span className="p03-fm-sublabel">Tipo de entrada</span>
                            <div className="p03-entrance-pills">
                              {[['', 'Todas'], ['free', 'Gratuita'], ['paid', 'De pago']].map(([val, lbl]) => (
                                <button
                                  key={val || 'all'}
                                  type="button"
                                  className="p03-prov-pill"
                                  aria-pressed={entrance === val}
                                  onClick={() => changeFilters({ entrance: val })}
                                >
                                  {lbl}
                                </button>
                              ))}
                            </div>
                          </div>

                          <div className="p03-fm-select-row">
                            <label className="p03-fm-field">
                              <span>Estrellas</span>
                              <select value={minRating} onChange={(event) => changeFilters({ minRating: event.target.value })}>
                                <option value="">Cualquier calificación</option>
                                {[3, 3.5, 4, 4.5, 5].map((value) => <option key={value} value={value}>{value.toLocaleString('es-CR')} de 5 o más</option>)}
                              </select>
                            </label>
                            <label className="p03-fm-field">
                              <span>Nivel de precios</span>
                              <select value={priceLevel} onChange={(event) => changeFilters({ priceLevel: event.target.value })}>
                                <option value="">Cualquier precio</option>
                                {Object.entries(googlePriceLabels).map(([key, name]) => <option key={key} value={key}>{name}</option>)}
                              </select>
                            </label>
                            <label className="p03-fm-field">
                              <span>Subtipo</span>
                              <select value={subtype} onChange={(event) => changeFilters({ subtype: event.target.value })}>
                                <option value="">Todos los subtipos</option>
                                {subtypes.map((item) => <option key={item} value={item}>{item}</option>)}
                              </select>
                            </label>
                            {(!category || category === 'restaurant') && (
                              <>
                                <label className="p03-fm-field">
                                  <span>Menú</span>
                                  <select value={diet} onChange={(event) => changeFilters({ diet: event.target.value })}>
                                    <option value="">Cualquier menú</option>
                                    <option value="fully_vegan">Solo 100 % vegano</option>
                                    <option value="vegan_options">Con opciones veganas</option>
                                    <option value="any_vegan">Cualquier opción vegana</option>
                                    <option value="vegetarian">Con opciones vegetarianas</option>
                                    <option value="mixed">Con carne y opciones veganas o vegetarianas</option>
                                  </select>
                                </label>
                                <label className="p03-fm-field">
                                  <span>Cocina</span>
                                  <select value={cuisine} onChange={(event) => changeFilters({ cuisine: event.target.value })}>
                                    <option value="">Todas las cocinas</option>
                                    {cuisines.map((code) => <option key={code} value={code}>{cuisineLabel(code)}</option>)}
                                  </select>
                                </label>
                              </>
                            )}
                          </div>
                        </section>

                        {/* 3. Accesibilidad Universal Ley 7600 */}
                        <section className="p03-fm-card p03-fm-card--ley7600">
                          <div className="p03-ley7600-head">
                            <strong><Accessibility size={16} aria-hidden="true" /> 3. Accesibilidad Universal</strong>
                            <span className="p03-ley7600-tag">Ley 7600</span>
                          </div>
                          <p className="p03-ley7600-ethics">
                            <strong>Compromiso ético RUTEA:</strong> cuando no existe información verificada sobre rampas, baños o parqueos, la mostramos honestamente como «Desconocido».
                          </p>
                          <div className="p03-fm-chips-wrap">
                            <button
                              type="button"
                              className="p03-fm-toggle-pill"
                              aria-pressed={accessibleOnly}
                              onClick={() => changeFilters({ accessibleOnly: !accessibleOnly })}
                            >
                              Solo lugares con accesibilidad documentada
                            </button>
                            {Object.entries(accessibilityLabels).map(([key, label]) => {
                              const active = accessibility.includes(key)
                              return (
                                <button
                                  key={key}
                                  type="button"
                                  className="p03-fm-toggle-pill"
                                  aria-pressed={active}
                                  onClick={() => changeFilters({
                                    accessibility: active ? accessibility.filter((f) => f !== key) : [...accessibility, key],
                                  })}
                                >
                                  {label}
                                </button>
                              )
                            })}
                          </div>
                        </section>

                        {/* 4. Atributos de campo, servicios y horarios */}
                        <section className="p03-fm-card">
                          <div className="p03-fm-card-head">
                            <h3><Leaf size={15} aria-hidden="true" /> 4. Atributos de campo y servicios</h3>
                            <span>Comodidades y horarios</span>
                          </div>

                          <div className="p03-fm-chips-wrap">
                            <button
                              type="button"
                              className="p03-fm-toggle-pill"
                              aria-pressed={plants}
                              onClick={(event) => {
                                if (!plants) triggerDropletBurst(event, 'nature', { count: 8, radius: 34 })
                                changeFilters({
                                  plants: !plants,
                                  ...(!plants && { category: 'nature', subtype: '', services: [], diet: '', cuisine: '' }),
                                })
                              }}
                            >
                              <Leaf size={13} aria-hidden="true" /> Con plantas
                            </button>
                            <button
                              type="button"
                              className="p03-fm-toggle-pill"
                              aria-pressed={ruralOnly}
                              onClick={(event) => {
                                if (!ruralOnly) triggerDropletBurst(event, 'stamp', { count: 8, radius: 34 })
                                changeFilters({ ruralOnly: !ruralOnly })
                              }}
                            >
                              Rural comunitario
                            </button>
                            <button
                              type="button"
                              className="p03-fm-toggle-pill"
                              aria-pressed={petFriendly}
                              onClick={(event) => {
                                if (!petFriendly) triggerDropletBurst(event, 'favorite', { count: 8, radius: 34 })
                                changeFilters({ petFriendly: !petFriendly })
                              }}
                            >
                              <PawPrint size={13} aria-hidden="true" /> Pet friendly
                            </button>
                            <button
                              type="button"
                              className="p03-fm-toggle-pill"
                              aria-pressed={withPhotos}
                              onClick={(event) => {
                                if (!withPhotos) triggerDropletBurst(event, 'compare', { count: 8, radius: 34 })
                                changeFilters({ withPhotos: !withPhotos })
                              }}
                            >
                              <Camera size={13} aria-hidden="true" /> Con fotos
                            </button>
                            <button
                              type="button"
                              className="p03-fm-toggle-pill"
                              aria-pressed={openNow}
                              onClick={(event) => {
                                if (!openNow) triggerDropletBurst(event, 'star', { count: 8, radius: 34 })
                                changeFilters({ openNow: !openNow })
                              }}
                            >
                              <Clock3 size={13} aria-hidden="true" /> Abierto ahora
                            </button>
                            {(validServices.size > 0 || places.some((place) => place.hours)) && (
                              <>
                                {Object.entries(serviceLabels)
                                  .filter(([value]) => validServices.has(value) && value !== 'free' && value !== 'paid')
                                  .map(([value, label]) => {
                                    const active = services.includes(value)
                                    return (
                                      <button
                                        key={value}
                                        type="button"
                                        className="p03-fm-toggle-pill"
                                        aria-pressed={active}
                                        onClick={() => changeFilters({
                                          services: active ? services.filter((s) => s !== value) : [...services, value],
                                        })}
                                      >
                                        {label}
                                      </button>
                                    )
                                  })}
                                <button
                                  type="button"
                                  className="p03-fm-toggle-pill"
                                  aria-pressed={hasHours}
                                  onClick={() => changeFilters({ hasHours: !hasHours })}
                                >
                                  Con horario registrado
                                </button>
                                <button
                                  type="button"
                                  className="p03-fm-toggle-pill"
                                  aria-pressed={hasMenu}
                                  onClick={() => changeFilters({ hasMenu: !hasMenu })}
                                >
                                  Con menú disponible
                                </button>
                              </>
                            )}
                          </div>

                          <div className="p03-fm-select-row p03-fm-select-row--one">
                            <label className="p03-fm-field">
                              <span>Fuente de datos</span>
                              <select value={evidence} onChange={(event) => changeFilters({ evidence: event.target.value })}>
                                <option value="">Todas las fuentes</option>
                                <option value="editorial">Catálogo editorial</option>
                                <option value="openstreetmap">OpenStreetMap</option>
                              </select>
                            </label>
                          </div>
                        </section>
                      </div>

                      <footer className="p03-fm-footer">
                        <button
                          type="button"
                          className="p03-fm-reset-btn"
                          onClick={() => changeFilters(emptyFilters)}
                        >
                          Limpiar filtros
                        </button>
                        <button
                          type="button"
                          className="p03-fm-apply-btn"
                          onClick={() => setShowFiltersModal(false)}
                        >
                          Ver {visiblePlaces.length} {visiblePlaces.length === 1 ? 'resultado' : 'resultados'}
                        </button>
                      </footer>
                    </div>
                  </div>,
                  document.body,
                )}

                {currentProvince && <aside className="field-note" style={{ marginBottom: '18px' }}><strong>Dato de {currentProvince.name}</strong>
                  <p>{currentProvince.curiosity}</p><a href={currentProvince.source_url} target="_blank" rel="noreferrer">Consultar fuente <ArrowUpRight size={14} /></a>
                </aside>}

                {events ? <Events token={token} province={province} canton={canton} search={search} /> : <>
                  {weatherDestinations && (
                    <section className="p03-weather-panel" aria-label="Destinos según el clima actual">
                      <header className="p03-weather-head">
                        <div>
                          <span className="p03-weather-eyebrow">
                            <Sun size={13} aria-hidden="true" /> Pronóstico en vivo · Costa Rica
                          </span>
                          <h2>Destinos según el clima actual</h2>
                          <p>Recomendaciones en tiempo real según temperatura y probabilidad de lluvia hoy.</p>
                        </div>
                        <button
                          type="button"
                          className="p03-fm-close"
                          aria-label="Cerrar destinos según el clima"
                          onClick={() => setWeatherDestinations(null)}
                        >
                          <X size={18} />
                        </button>
                      </header>

                      {weatherDestinations.length === 0 ? (
                        <div className="p03-weather-empty">
                          <CloudSun size={22} aria-hidden="true" />
                          <p>No pudimos obtener el pronóstico en este momento. Intentá de nuevo en unos segundos.</p>
                        </div>
                      ) : (
                        <div className="p03-weather-grid">
                          {weatherDestinations.map((d) => {
                            const rain = d.forecast?.rainProbability ?? null
                            const mood = rain === null ? 'mild' : rain <= 25 ? 'sunny' : rain <= 55 ? 'mild' : 'rainy'
                            const moodLabel = mood === 'sunny' ? 'Buen clima' : mood === 'mild' ? 'Clima variable' : 'Lluvia probable'
                            const MoodIcon = mood === 'sunny' ? Sun : mood === 'mild' ? CloudSun : CloudRain
                            const cantonObj = catalog.cantons.find((c) => c.code === d.canton)
                            const provSlug = cantonObj?.province_slug || ''
                            const provName = catalog.provinces.find((p) => p.slug === provSlug)?.name || 'Costa Rica'

                            return (
                              <article key={d.canton} className={`p03-weather-card is-${mood}`}>
                                <div className="p03-weather-card-top">
                                  <div className="p03-weather-card-title">
                                    <span className={`p03-weather-icon is-${mood}`} aria-hidden="true">
                                      <MoodIcon size={20} />
                                    </span>
                                    <div>
                                      <h3>{d.label}</h3>
                                      <span className="p03-weather-prov">
                                        <MapPin size={11} aria-hidden="true" /> {provName}
                                      </span>
                                    </div>
                                  </div>
                                  <span className={`p03-weather-badge is-${mood}`}>{moodLabel}</span>
                                </div>

                                {d.forecast ? (
                                  <div className="p03-weather-metrics">
                                    <div className="p03-weather-metric">
                                      <Thermometer size={14} aria-hidden="true" />
                                      <span>
                                        <strong>{d.forecast.minCelsius}–{d.forecast.maxCelsius} °C</strong>
                                        <small>Temperatura</small>
                                      </span>
                                    </div>
                                    <div className="p03-weather-metric">
                                      <Droplets size={14} aria-hidden="true" />
                                      <span>
                                        <strong>{d.forecast.rainProbability}%</strong>
                                        <small>Prob. de lluvia</small>
                                      </span>
                                    </div>
                                  </div>
                                ) : (
                                  <p className="p03-weather-na">Pronóstico detallado no disponible</p>
                                )}

                                {d.suggestion && (
                                  <p className="p03-weather-suggestion">{d.suggestion}</p>
                                )}

                                <button
                                  type="button"
                                  className="p03-weather-cta"
                                  onClick={() => changeFilters({ ...emptyFilters, canton: String(d.canton), province: provSlug })}
                                >
                                  <span>Ver lugares en {d.label}</span>
                                  <ArrowUpRight size={15} aria-hidden="true" />
                                </button>
                              </article>
                            )
                          })}
                        </div>
                      )}
                    </section>
                  )}

                  <PlaceComparison places={comparison.map((slug) => places.find((place) => place.slug === slug)).filter(Boolean)}
                    onRemove={(slug) => setComparison((selected) => selected.filter((item) => item !== slug))} />
                  <DishResults dish={dish} places={dishPlaces} />
                  {googleSearchActive && !plants && entrance !== 'free' && <GooglePlaces key={JSON.stringify([googleQuery, minRating, priceLevel, openNow])}
                    token={token} query={googleQuery} minRating={minRating} priceLevel={priceLevel}
                    withPhotos={withPhotos} openNow={openNow} order={order} onRemovePhotoFilter={() => changeFilters({ withPhotos: false })}
                    hasLocalFilters={Boolean(accessibility.length || services.length || hasHours || evidence || entrance || petFriendly || hasMenu || diet === 'mixed')} />}
                  {(plants || entrance === 'free') && <p className="place-access">Mostramos fichas del catálogo con información documentada para este filtro.</p>}
                  {Boolean(minRating || priceLevel || openNow || order) && <p className="place-access">Las estrellas, los precios, la apertura en tiempo real y el orden por valoraciones se aplican a los resultados en vivo.</p>}
                  <div ref={catalogSectionRef} className="p03-catalog-header">
                    <div className="p03-catalog-title-group">
                      <span className="p03-catalog-eyebrow">Fichas verificadas · Costa Rica</span>
                      <h2>Catálogo RUTEA</h2>
                    </div>
                    <div className="p03-catalog-meta">
                      {filtered && (
                        <button
                          type="button"
                          className="p03-catalog-reset"
                          onClick={() => changeFilters(emptyFilters)}
                        >
                          <X size={13} aria-hidden="true" /> Limpiar filtros
                        </button>
                      )}
                      <span className="p03-catalog-count" role="status">
                        {visiblePlaces.length > 0
                          ? `Mostrando ${(currentPage - 1) * pageSize + 1}–${Math.min(currentPage * pageSize, visiblePlaces.length)} de ${visiblePlaces.length} ${visiblePlaces.length === 1 ? 'lugar' : 'lugares'}`
                          : '0 lugares'}
                      </span>
                    </div>
                  </div>
                  {visiblePlaces.length === 0 && (withPhotos
                    ? <div className="photo-filter-empty"><p>No hay fichas con foto verificada para estos filtros.</p>
                      <button className="secondary" onClick={() => changeFilters({ withPhotos: false })}>Quitar «Con fotos»</button></div>
                    : <p>El catálogo aún no tiene lugares que cumplan todos estos filtros.</p>)}
                  <div className="card-grid place-results-grid">{paginatedPlaces.map((place) => (
                    <PlaceCard
                      key={place.id || place.slug}
                      place={place}
                      token={token}
                      canton={cantonNames.get(place.canton_code)}
                      compared={comparison.includes(place.slug)}
                      onCompare={() => setComparison((selected) =>
                        selected.includes(place.slug) ? selected.filter((slug) => slug !== place.slug) : [...selected.slice(-1), place.slug])}
                      onOpenDetail={(item) => setSelectedPlace(item)}
                      onVisit={() => { setDestination(place.slug); navigate('pasaporte') }}
                    />
                  ))}</div>
                  {totalPages > 1 && (
                    <nav className="p03-pagination" aria-label="Paginación del catálogo">
                      <button
                        type="button"
                        className="p03-page-btn p03-page-arrow"
                        onClick={() => goToPage(currentPage - 1)}
                        disabled={currentPage <= 1}
                        aria-label="Página anterior"
                        title="Página anterior"
                      >
                        <ChevronLeft size={18} strokeWidth={2.3} aria-hidden="true" />
                      </button>
                      <div className="p03-page-numbers">
                        {pageNumbers.map((item) => (
                          typeof item === 'number' ? (
                            <button
                              key={item}
                              type="button"
                              className={`p03-page-btn${item === currentPage ? ' is-active' : ''}`}
                              onClick={() => goToPage(item)}
                              aria-label={`Página ${item}`}
                              aria-current={item === currentPage ? 'page' : undefined}
                            >
                              {item}
                            </button>
                          ) : (
                            <span key={item} className="p03-page-ellipsis" aria-hidden="true">…</span>
                          )
                        ))}
                      </div>
                      <button
                        type="button"
                        className="p03-page-btn p03-page-arrow"
                        onClick={() => goToPage(currentPage + 1)}
                        disabled={currentPage >= totalPages}
                        aria-label="Página siguiente"
                        title="Página siguiente"
                      >
                        <ChevronRight size={18} strokeWidth={2.3} aria-hidden="true" />
                      </button>
                    </nav>
                  )}
                  <p className="osm-attribution">Datos cartográficos © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">colaboradores de OpenStreetMap</a>.</p>
                </>}
              </>}
            </>}
            {view === 'viajes' && (catalogStatus ?? <Trips token={token} provinces={catalog.provinces} cantons={catalog.cantons} places={places}
              onVisitCatalog={(name) => { changeFilters({ ...emptyFilters, search: name }); navigate('explorar') }} />)}
            {view === 'biodiversidad' && (catalogStatus ?? <Biodiversity token={token} places={places} />)}
            {view === 'comunidad' && (catalogStatus ?? (
              <Community
                key={extra.userId || 'com-anon'}
                token={token}
                userId={extra.userId}
                provinces={catalog.provinces}
                places={places}
                accountVisibility={accountVisibility}
                realtimeTick={realtimeTick}
                onOpenUserProfile={openUserProfile}
                onOpenPublish={(mode = 'photo') => {
                  setPublishContext({ mode, returnTo: 'comunidad' })
                  navigate('publicar')
                }}
              />
            ))}
            {view === 'perfil-usuario' && selectedProfileUserId && (
              <UserProfileView
                key={selectedProfileUserId}
                token={token}
                targetUserId={selectedProfileUserId}
                provinces={catalog.provinces}
                realtimeTick={realtimeTick}
                onBack={() => navigate('comunidad')}
                onOpenOwnPassport={() => navigate('pasaporte')}
              />
            )}
            {view === 'notificaciones' && (
              <NotificationsPage
                token={token}
                realtimeTick={realtimeTick}
                onUnreadChange={setUnreadNotifications}
                onNavigate={(nextView) => navigate(nextView)}
                onOpenUserProfile={openUserProfile}
              />
            )}
            {view === 'publicar' && (catalogStatus ?? (
              <PublishPage
                key={`${publishContext.mode}-${publishContext.returnTo}`}
                token={token}
                initialMode={publishContext.mode}
                provinces={catalog.provinces}
                places={places}
                accountVisibility={accountVisibility}
                onBack={() => navigate(publishContext.returnTo || 'comunidad')}
                onPublished={() => navigate(publishContext.returnTo || 'comunidad')}
              />
            ))}
            {view === 'mi-negocio' && (catalogStatus ?? (
              <BusinessPortal
                token={token}
                role={extra.role}
                onRoleChange={(nextRole) => setExtra((previous) => ({ ...previous, role: nextRole }))}
                provinces={catalog.provinces}
                places={places}
              />
            ))}
            {view === 'glosario' && (catalogStatus ?? <Glossary terms={catalog.glossary} provinces={catalog.provinces} token={token} />)}
            {view === 'pasaporte' && <Passport token={token} updateSession={updateSession} catalog={catalog}
              catalogStatus={catalogStatus} places={places} destination={destination} clearDestination={() => setDestination('')}
              onOpenEditProfile={() => navigate('editar-perfil')}
              onOpenPublish={(mode = 'photo') => {
                setPublishContext({ mode, returnTo: 'pasaporte' })
                navigate('publicar')
              }}
              onOpenPlace={(place) => {
                navigate('explorar')
                setSelectedPlace(place)
              }} />}
            {view === 'editar-perfil' && <Passport token={token} updateSession={updateSession} catalog={catalog}
              catalogStatus={catalogStatus} places={places} destination="" clearDestination={() => { }}
              initialEditMode
              onBackToPassport={() => navigate('pasaporte')} />}
          </div>
          {selectedPlace && (
            <PlaceDetailSheet
              place={selectedPlace}
              token={token}
              canton={cantonNames.get(selectedPlace.canton_code)}
              compared={comparison.includes(selectedPlace.slug)}
              onClose={() => setSelectedPlace(null)}
              onCompare={() => setComparison((selected) =>
                selected.includes(selectedPlace.slug) ? selected.filter((slug) => slug !== selectedPlace.slug) : [...selected.slice(-1), selectedPlace.slug])}
              onVisit={() => { setDestination(selectedPlace.slug); navigate('pasaporte') }}
            />
          )}
        </main>
      </div>
      <footer className="site-footer">
        <div className="shell">
          <div className="footer-grid">
            <div className="footer-col">
              <div className="footer-brand-row">
                <strong>RUTEA</strong>
                <span className="footer-edition-tag">C.R. Edición</span>
              </div>
              <p>Bitácora de expedición y guía viva de Costa Rica. Destinos documentados, glosario cultural y pasaporte digital.</p>
              <p className="folio-code">San José, C.R. · 9.9281° N, 84.0907° W</p>
            </div>
            <div className="footer-col">
              <h3>Compromiso Silvestre</h3>
              <p>Turismo responsable sin dejar rastro, respeto a la biodiversidad costarricense y protección de datos bajo la Ley 8968.</p>
            </div>
            <div className="footer-col">
              <h3>Rutas y Archivo</h3>
              <ul className="footer-links">
                <li><a href="/privacidad.html">Política de privacidad</a></li>
                <li><a href="/terminos.html">Términos de uso</a></li>
              </ul>
            </div>
            <div className="footer-col">
              <h3>Estado de Bitácora</h3>
              <div className="footer-status-box">
                <div className="footer-status-head">
                  <span>Catálogo Activo</span>
                  <span className="live-dot" aria-hidden="true" />
                </div>
                <p>7 provincias y 84 cantones documentados con fuentes verificadas.</p>
              </div>
            </div>
          </div>
          <div className="footer-bottom">
            <span>© 2026 RUTEA Bitácora de Expedición Costa Rica.</span>
            <div className="footer-bottom-links">
              <a href="/privacidad.html">Privacidad Ley 8968</a>
              <a href="/terminos.html">Términos</a>
            </div>
          </div>
        </div>
      </footer>
      {exhibition && <Exhibition onNavigate={navigate} onClose={() => setExhibition(false)} />}
    </>
  )
}
