// ===================================================================
// API ROUTE: /api/obras/[id]/cronograma-consolidado
// ===================================================================
// RADAR DE OBRA (v1.34.0): el cronograma de actividades de TODOS los
// objetos de la obra visto desde arriba, en una sola respuesta.
//
//   GET → {
//     consolidado: {
//       objetos: ResumenCronogramaObjeto[],  // semáforo por objeto
//       conPlan, objetosCriticos, objetosAtencion,
//       totalAtrasadas, totalCriticasAtrasadas,
//       totalAlertasDanger, totalAlertasWarning,
//       avanceFisico, finPlan, finPronostico, desvioPlazoDias, resumen
//     }
//   }
//
// El cálculo es 100 % del DOMINIO puro (consolidarCronogramas): la
// API solo carga los cronogramas, resuelve la modalidad de conteo
// (?modalidad=, igual que los informes) y serializa las fechas a
// ISO. Nada se persiste — mismo principio de todo el motor.
//
// Seguridad: sesión obligatoria + pertenencia de la OBRA al
// ejercicio activo (SEC-02). Solo lectura (no toca SEC-03).
// ===================================================================

import { NextRequest, NextResponse } from 'next/server'
import { actividadCronogramaRepository } from '@gestion/data/repositories/actividades-cronograma'
import {
  consolidarCronogramas,
  type ConsolidadoCronograma,
  type ResumenCronogramaObjeto,
} from '@suite/modulo-construchub/domain/cronograma-actividades'
import { expandirParos, normalizarModalidad } from '@suite/modulo-construchub/domain/cronograma'
import { obtenerSesionActual } from '@gestion/infraestructura/auth/session'
import { validarPertenenciaEjercicio } from '@gestion/infraestructura/auth/authorization'

// Tipos de la respuesta serializada (fechas → ISO "YYYY-MM-DD") —
// internos de la ruta; el hook del cliente declara los suyos.
type SerializedResumen = Omit<
  ResumenCronogramaObjeto,
  'inicioPlan' | 'finPlan' | 'finPronostico' | 'finPlazo'
> & {
  inicioPlan: string | null
  finPlan: string | null
  finPronostico: string | null
  finPlazo: string | null
}

type SerializedConsolidado = Omit<
  ConsolidadoCronograma,
  'objetos' | 'inicioPlan' | 'finPlan' | 'finPronostico'
> & {
  objetos: SerializedResumen[]
  inicioPlan: string | null
  finPlan: string | null
  finPronostico: string | null
}

/** Serializa un Date del dominio a ISO corto (null → null). */
function isoFecha(f: Date | null): string | null {
  return f ? f.toISOString().slice(0, 10) : null
}

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const sesion = await obtenerSesionActual()
    if (!sesion) {
      return NextResponse.json({ error: 'Debe iniciar sesión' }, { status: 401 })
    }

    const { id: obraId } = await params

    // SEC-02: la obra debe pertenecer al ejercicio contable activo.
    const pertenencia = await validarPertenenciaEjercicio('obra', obraId, sesion)
    if (!pertenencia.ok) return pertenencia.response

    // Modalidad de conteo de días (misma preferencia que los informes:
    // ?modalidad= desde el localStorage del cliente; por defecto
    // sábados hábiles).
    const modalidadParam = request.nextUrl.searchParams.get('modalidad')
    const modalidad = normalizarModalidad(modalidadParam)

    // Todos los cronogramas de la obra del ejercicio activo.
    const cronogramas = await actividadCronogramaRepository.listarCronogramasDeObra(
      obraId,
      sesion.ejercicioId ?? undefined,
    )

    const consolidado = consolidarCronogramas({
      objetos: cronogramas.map((c) => ({
        objetoId: c.objetoId,
        nombre: c.nombre,
        actividades: c.actividades,
        dependencias: c.dependencias,
        plazo:
          c.plazoInicio || c.plazoFin
            ? { inicio: c.plazoInicio ?? null, fin: c.plazoFin ?? null }
            : null,
        paros: expandirParos(c.paros),
      })),
      modalidad,
    })

    // Serialización: fechas → ISO "YYYY-MM-DD" (convención del resto
    // de la API del cronograma).
    const objetos: SerializedResumen[] = consolidado.objetos.map((o) => ({
      ...o,
      inicioPlan: isoFecha(o.inicioPlan),
      finPlan: isoFecha(o.finPlan),
      finPronostico: isoFecha(o.finPronostico),
      finPlazo: isoFecha(o.finPlazo),
    }))
    const respuesta: SerializedConsolidado = {
      objetos,
      conPlan: consolidado.conPlan,
      objetosCriticos: consolidado.objetosCriticos,
      objetosAtencion: consolidado.objetosAtencion,
      totalAtrasadas: consolidado.totalAtrasadas,
      totalCriticasAtrasadas: consolidado.totalCriticasAtrasadas,
      totalAlertasDanger: consolidado.totalAlertasDanger,
      totalAlertasWarning: consolidado.totalAlertasWarning,
      avanceFisico: consolidado.avanceFisico,
      inicioPlan: isoFecha(consolidado.inicioPlan),
      finPlan: isoFecha(consolidado.finPlan),
      finPronostico: isoFecha(consolidado.finPronostico),
      desvioPlazoDias: consolidado.desvioPlazoDias,
      resumen: consolidado.resumen,
    }

    return NextResponse.json({ consolidado: respuesta })
  } catch (error) {
    const mensaje =
      error instanceof Error ? error.message : 'Error al consolidar el cronograma de la obra'
    console.error('[API] Error en cronograma-consolidado:', mensaje)
    return NextResponse.json({ error: mensaje }, { status: 500 })
  }
}

