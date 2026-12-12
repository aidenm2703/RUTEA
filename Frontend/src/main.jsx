import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'
import CustomPointer from './CustomPointer.jsx'
import SeasonalDecor from './SeasonalDecor.jsx'
import { initTheme } from './utils/theme'
import { initSettings } from './utils/settings'

initTheme()
initSettings()

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <CustomPointer />
    <SeasonalDecor />
    <App />
  </StrictMode>,
)
