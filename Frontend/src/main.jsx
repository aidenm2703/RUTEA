import { StrictMode, Suspense } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'
import CustomPointer from './CustomPointer.jsx'
import SeasonalDecor from './SeasonalDecor.jsx'
import RuteaLoader from './RuteaLoader.jsx'
import AppErrorBoundary from './AppErrorBoundary.jsx'
import { initTheme } from './utils/theme'
import { initSettings } from './utils/settings'

initTheme()
initSettings()

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <CustomPointer />
    <SeasonalDecor />
    <div id="rutea-app-root">
      <AppErrorBoundary>
        <Suspense fallback={<RuteaLoader variant="screen" title="Abriendo la página…" subtitle="Cargando tu bitácora de Costa Rica" />}>
          <App />
        </Suspense>
      </AppErrorBoundary>
    </div>
  </StrictMode>,
)
