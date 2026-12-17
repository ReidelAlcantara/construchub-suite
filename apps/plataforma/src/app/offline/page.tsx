// ===================================================================
// RUTA: /offline — red de seguridad del service worker del shell
// ===================================================================
// PWA del shell: cuando el SW no alcanza la red en una navegación,
// sirve esta página estática (precacheada en install) en lugar de un
// HTML cacheado — que podría ser de otra sesión. Sin datos, sin
// llamadas al servidor: solo el aviso y el botón de reintentar.
// ===================================================================
import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'Sin conexión',
  robots: { index: false },
}

export default function PaginaOffline() {
  return (
    <main className="ui-fondo-ambiente min-h-dvh grid place-items-center px-6">
      <div className="ui-tarjeta ui-tarjeta--fuerte max-w-md w-full p-8 text-center space-y-4">
        {/* Marca de la suite (mismo icono del PWA) */}
        <img src="/icon.svg" alt="" width="72" height="72" className="mx-auto" />
        <h1 className="ui-texto-gradiente text-2xl font-bold">Estás sin conexión</h1>
        <p className="text-[var(--ui-texto-suave)] leading-relaxed">
          No pudimos alcanzar la suite. Revisa tu conexión a internet y vuelve a
          intentar: tus datos están a salvo, solo necesitas red para entrar a
          ConstrucHub, PreconsNav y Control de Obra.
        </p>
        <p className="text-sm text-[var(--ui-texto-suave)]">
          Si sigues conectado y ves esta página, puede que el servicio esté
          reiniciando; suele quedar listo en unos segundos.
        </p>
        <a href="/panel" className="ui-boton ui-boton--primaria ui-boton--md">
          Reintentar
        </a>
      </div>
    </main>
  )
}
