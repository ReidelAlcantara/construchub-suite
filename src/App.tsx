import { useEffect, useState } from 'react'
import { useRoute } from '@/router'
import { iniciarAutoSync } from '@/sync/engine'
import Splash from '@/views/Splash'
import Obras from '@/views/Obras'
import ObraNueva from '@/views/ObraNueva'
import ObraDetalle from '@/views/ObraDetalle'
import Importar from '@/views/Importar'

export default function App() {
  const [route, navigate] = useRoute()
  const [booted, setBooted] = useState(false)

  useEffect(() => {
    // 2s de splash + arranque del auto-sync
    iniciarAutoSync()
    const t = setTimeout(() => setBooted(true), 2000)
    return () => clearTimeout(t)
  }, [])

  // Splash al abrir la app (o primera visita sin hash)
  if (route.name === 'splash' && !booted) return <Splash onDone={() => {}} />
  if (route.name === 'splash') { location.hash = '#/obras'; return <Splash onDone={() => {}} /> }

  return (
    <div className="min-h-screen">
      {route.name === 'obras' && <Obras navigate={navigate} />}
      {route.name === 'obra-nueva' && <ObraNueva navigate={navigate} />}
      {route.name === 'obra' && <ObraDetalle id={route.id} tab={(route.tab ?? 'resumen') as any} navigate={navigate} />}
      {route.name === 'importar' && <Importar obraId={route.id} tipoInicial={route.tipo} navigate={navigate} />}
    </div>
  )
}
