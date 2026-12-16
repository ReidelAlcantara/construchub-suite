// ===================================================================
// API ROUTE: /api
// ===================================================================
// Endpoint raíz de la API. Devuelve metadatos básicos del sistema
// para verificación de estado (health check).
// ===================================================================

import { NextResponse } from 'next/server'

export async function GET() {
  return NextResponse.json({
    nombre: 'ConstrucHub API',
    version: '0.1.0',
    estado: 'operativo',
    timestamp: new Date().toISOString(),
  })
}
