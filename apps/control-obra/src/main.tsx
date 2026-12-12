import React from 'react'
import ReactDOM from 'react-dom/client'
import App from '@/App'
// F-C.5: tokens de diseño de la suite (@suite/ui, F-C.3). ANTES de
// index.css para que la marca de Control de Obra pise el violeta/cian
// por defecto (ver el bloque de marca al final de index.css).
import '@suite/ui/tokens.css'
import '@/index.css'

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
)

// Service Worker: shell offline (PWA instalable en Windows/Android/iOS)
if ('serviceWorker' in navigator && location.protocol === 'https:') {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {})
  })
}
