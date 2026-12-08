import i18n from 'i18next'
import { initReactI18next } from 'react-i18next'
import es from './locales/es/common.json'
import en from './locales/en/common.json'
import fr from './locales/fr/common.json'
import de from './locales/de/common.json'
import pt from './locales/pt/common.json'
import it from './locales/it/common.json'
import esNavigation from './locales/es/navigation.json'
import enNavigation from './locales/en/navigation.json'
import frNavigation from './locales/fr/navigation.json'
import deNavigation from './locales/de/navigation.json'
import ptNavigation from './locales/pt/navigation.json'
import itNavigation from './locales/it/navigation.json'
import esAccount from './locales/es/account.json'
import enAccount from './locales/en/account.json'
import frAccount from './locales/fr/account.json'
import deAccount from './locales/de/account.json'
import ptAccount from './locales/pt/account.json'
import itAccount from './locales/it/account.json'
import { translatePageToLanguage } from './translatePage'

export const supportedLanguages = ['es', 'en', 'fr', 'de', 'pt', 'it']
const normalizeLanguage = (value) => {
  const language = String(value || '').toLowerCase().split(/[-_]/)[0]
  return supportedLanguages.includes(language) ? language : 'es'
}
const storedLanguage = localStorage.getItem('rutea-language')
const initialLanguage = storedLanguage
  ? normalizeLanguage(storedLanguage)
  : normalizeLanguage(navigator.language)
let languageChangeRevision = 0

i18n.use(initReactI18next).init({
  resources: {
    es: { common: { ...es, navigation: esNavigation, account: esAccount } },
    en: { common: { ...en, navigation: enNavigation, account: enAccount } },
    fr: { common: { ...fr, navigation: frNavigation, account: frAccount } },
    de: { common: { ...de, navigation: deNavigation, account: deAccount } },
    pt: { common: { ...pt, navigation: ptNavigation, account: ptAccount } },
    it: { common: { ...it, navigation: itNavigation, account: itAccount } },
  },
  lng: initialLanguage,
  fallbackLng: 'es',
  supportedLngs: supportedLanguages,
  defaultNS: 'common',
  interpolation: { escapeValue: false },
})

i18n.on('languageChanged', (language) => {
  const lang = normalizeLanguage(language)
  document.documentElement.lang = lang
  document.documentElement.dir = ['ar', 'fa', 'he', 'ur'].includes(lang) ? 'rtl' : 'ltr'
  localStorage.setItem('rutea-language', lang)
  void translatePageToLanguage(i18n, lang)
})
document.documentElement.lang = initialLanguage
document.documentElement.dir = 'ltr'

export async function changeLanguage(language, token = '') {
  const lang = normalizeLanguage(language)
  languageChangeRevision += 1
  await i18n.changeLanguage(lang)
  if (token) {
    fetch('/api/me/preferences/language', {
      method: 'PATCH',
      keepalive: true,
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ language: lang }),
    }).catch(() => {})
  }
}

export async function hydrateLanguage(token = '') {
  const revisionAtStart = languageChangeRevision
  let preferred = ''
  if (token) {
    try {
      const response = await fetch('/api/me/preferences', {
        headers: { Authorization: `Bearer ${token}` },
        signal: AbortSignal.timeout(900),
      })
      if (response.ok) {
        const data = await response.json()
        preferred = supportedLanguages.includes(String(data?.preferences?.language || '').slice(0, 2))
          ? String(data.preferences.language).slice(0, 2) : ''
      }
    } catch { /* keep local or browser language while offline */ }
  }
  const stored = localStorage.getItem('rutea-language')
  const next = preferred || (stored ? normalizeLanguage(stored) : normalizeLanguage(navigator.language))
  if (revisionAtStart === languageChangeRevision && i18n.resolvedLanguage !== next) await i18n.changeLanguage(next)
  if (revisionAtStart === languageChangeRevision) void translatePageToLanguage(i18n, next)
  return next
}

export default i18n
