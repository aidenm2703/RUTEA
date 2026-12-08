import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'
import CustomPointer from './CustomPointer.jsx'
import { initTheme } from './utils/theme'
import { initSettings } from './utils/settings'
import { hydrateLanguage } from './i18n'
import i18n from './i18n'
import { observePageTranslations } from './translatePage'

await hydrateLanguage(sessionStorage.getItem('rutea-session') || '')
initTheme()
initSettings()

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <CustomPointer />
    <App />
  </StrictMode>,
)
observePageTranslations(i18n)
