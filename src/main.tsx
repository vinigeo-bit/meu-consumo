import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, HashRouter } from 'react-router-dom'
import { registerSW } from 'virtual:pwa-register'
import App from './App'
import { DataProvider } from './services/DataContext'
import './index.css'

// Arquivo aberto direto do computador (file://) não tem servidor para as rotas:
// usa rotas com # e não registra o service worker.
const Router = __SINGLE_FILE__ ? HashRouter : BrowserRouter
if (!__SINGLE_FILE__) registerSW({ immediate: true })

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Router basename={__SINGLE_FILE__ ? undefined : import.meta.env.BASE_URL.replace(/\/$/, '')}>
      <DataProvider>
        <App />
      </DataProvider>
    </Router>
  </StrictMode>,
)
