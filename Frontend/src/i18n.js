import i18n from 'i18next'
import { initReactI18next } from 'react-i18next'
import es from './locales/es/common.json'
import esNavigation from './locales/es/navigation.json'
import esAccount from './locales/es/account.json'

i18n.use(initReactI18next).init({
  resources: {
    es: { common: { ...es, navigation: esNavigation, account: esAccount } },
  },
  lng: 'es',
  fallbackLng: 'es',
  supportedLngs: ['es'],
  defaultNS: 'common',
  interpolation: { escapeValue: false },
})

document.documentElement.lang = 'es'
document.documentElement.dir = 'ltr'

export default i18n
