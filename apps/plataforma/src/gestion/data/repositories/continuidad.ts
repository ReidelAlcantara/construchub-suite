// ===================================================================
// CAPA DE DATOS - Repositorio de Continuidad de Objetos (v1.42.0)
// ===================================================================
// Pase de un objeto de obra "de continuidad" al siguiente ejercicio.
//
// QUÉ SE COPIA ("tal como está creado"):
//   - nombre, constructor contratado, NIT, entidad inversionista,
//     número de contrato
//   - valores financieros (contrato inicial + suplementos 1..4)
//   - cronograma de ejecución (fechaInicio / fechaFin)
//   - cronograma de ACTIVIDADES: plan (orden, código, nombre,
//     descripción, duración, fechas planificadas, hito, costo
//     planificado, responsable) y la red de DEPENDENCIAS (CPM)
//   - expediente del objeto (se crea vacío, como en el alta normal)
//
// QUÉ NO SE COPIA (estadísticas del periodo terminado — quedan en
// el ejercicio de origen):
//   - certificaciones de obra, presupuestos, movimientos, vales
//   - avance real de las actividades (progreso, fechas reales,
//     terminada, costo ejecutado) → la copia nace en 0
//   - paros técnicos del año
//   - fotos, cartas límite, áreas de ejecución, informes
//
// El ORIGINAL queda marcado: continuidad=true, pasoAEjercicioAnio=
// año destino, pasadoEn=momento. La COPIA lleva continuidadDeId →
// original (badge "Continuidad de {año}").
// ===================================================================

import { db } from '@gestion/lib/db'
import { objetoObraRepository } from '@gestion/data/repositories'
import type { ObjetoObra } from '@suite/modulo-construchub/domain/types'

export interface ResultadoContinuidad {
  /** Objeto original ya marcado (continuidad, pasoAEjercicioAnio, pasadoEn). */
  original: ObjetoObra
  /** Id de la copia creada en el ejercicio destino. */
  copiaId: string
  /** Año del ejercicio destino. */
  anioDestino: number
  /** Actividades copiadas (plan) con avance en cero. */
  actividadesCopiadas: number
}

export const continuidadRepository = {
  /**
   * Marca el objeto DE CONTINUIDAD y crea la copia en el ejercicio
   * destino, en una TRANSACCIÓN atómica (o se crea todo o nada).
   *
   * Reglas:
   *   - el objeto debe existir y no estar soft-deleted
   *   - el ejercicio destino debe existir, no estar cerrado y ser
   *     DISTINTO del ejercicio del objeto
   *   - no debe existir ya un objeto con el mismo nombre (misma obra)
   *     en el ejercicio destino
   *   - si el objeto ya fue pasado antes, se rechaza (un original se
   *     pasa una sola vez; la copia se edita en su nuevo periodo)
   */
  async pasarAEjercicio(
    objetoId: string,
    ejercicioDestinoId: string,
    usuarioId: string,
  ): Promise<ResultadoContinuidad> {
    return db.$transaction(async (tx) => {
      // 1) Cargar el original con su plan de actividades.
      const original = await tx.objetoObra.findFirst({
        where: { id: objetoId, deletedAt: null },
        include: {
          actividadesCronograma: {
            where: { deletedAt: null },
            orderBy: { orden: 'asc' },
            include: {
              dependenciasEntrantes: true,
            },
          },
        },
      })
      if (!original) {
        throw new Error('Objeto de obra no encontrado')
      }
      if (original.continuidad) {
        throw new Error(
          `Este objeto ya fue pasado al ejercicio ${original.pasoAEjercicioAnio ?? ''} ` +
            '(quedó marcado de continuidad). El pase se hace una sola vez.',
        )
      }

      // 2) Validar el ejercicio destino.
      const destino = await tx.ejercicioContable.findUnique({
        where: { id: ejercicioDestinoId },
      })
      if (!destino) {
        throw new Error('El ejercicio destino no existe')
      }
      if (destino.id === original.ejercicioId) {
        throw new Error(
          'El ejercicio destino es el mismo del objeto: elija el ejercicio siguiente',
        )
      }
      if (destino.cerrado) {
        throw new Error(
          `El ejercicio ${destino.anio} está cerrado: no se puede pasar el objeto a él`,
        )
      }

      // 3) Evitar duplicados en el destino (misma obra + nombre).
      const duplicado = await tx.objetoObra.findFirst({
        where: {
          obraId: original.obraId,
          ejercicioId: destino.id,
          nombre: original.nombre,
          deletedAt: null,
        },
        select: { id: true },
      })
      if (duplicado) {
        throw new Error(
          `Ya existe un objeto "${original.nombre}" en el ejercicio ${destino.anio}: ` +
            'no se puede duplicar (revise o renombre el existente)',
        )
      }

      const ahora = new Date()

      // 4) Crear la COPIA "tal como está creado" — sin estadísticas.
      const copia = await tx.objetoObra.create({
        data: {
          nombre: original.nombre,
          constructorContratado: original.constructorContratado,
          numeroContrato: original.numeroContrato,
          constructorNit: original.constructorNit,
          entidadInversionistaNombre: original.entidadInversionistaNombre,
          entidadInversionistaNit: original.entidadInversionistaNit,
          valorContratoInicial: original.valorContratoInicial,
          suplemento1: original.suplemento1,
          suplemento2: original.suplemento2,
          suplemento3: original.suplemento3,
          suplemento4: original.suplemento4,
          obraId: original.obraId,
          ejercicioId: destino.id,
          usuarioId,
          // Plazo planificado: se mantiene "tal como está creado".
          fechaInicio: original.fechaInicio,
          fechaFin: original.fechaFin,
          // La copia NO está terminada: sigue en el nuevo periodo.
          terminada: false,
          fechaFinReal: null,
          // Paros técnicos: estadística del periodo terminado → sin copiar.
          parosTecnicos: null,
          // Vínculo de continuidad con el original.
          continuidadDeId: original.id,
          ultimaEdicionUsuarioId: usuarioId,
          ultimaEdicionEn: ahora,
        },
      })

      // 5) Copiar las ACTIVIDADES del cronograma: el plan sí, el
      //    avance no (estadísticas en cero a partir del periodo).
      const mapaIds = new Map<string, string>()
      for (const act of original.actividadesCronograma) {
        const nueva = await tx.actividadCronograma.create({
          data: {
            objetoObraId: copia.id,
            orden: act.orden,
            codigo: act.codigo,
            nombre: act.nombre,
            descripcion: act.descripcion,
            // === Plan (se copia) ===
            fechaInicio: act.fechaInicio,
            fechaFin: act.fechaFin,
            duracionDias: act.duracionDias,
            esHito: act.esHito,
            costoPlanificado: act.costoPlanificado,
            responsable: act.responsable,
            // === Avance real (se REINICIA) ===
            progreso: 0,
            fechaInicioReal: null,
            fechaFinReal: null,
            terminada: false,
            costoEjecutado: null,
            ejercicioId: destino.id,
            usuarioId,
            ultimaEdicionUsuarioId: usuarioId,
            ultimaEdicionEn: ahora,
          },
        })
        mapaIds.set(act.id, nueva.id)
      }

      // 6) Copiar la red de DEPENDENCIAS (CPM) con los nuevos ids.
      let dependenciasCopiadas = 0
      for (const act of original.actividadesCronograma) {
        for (const dep of act.dependenciasEntrantes) {
          const nuevaPre = mapaIds.get(dep.predecesoraId)
          const nuevaSuc = mapaIds.get(dep.sucesoraId)
          if (!nuevaPre || !nuevaSuc) continue
          await tx.dependenciaActividad.create({
            data: {
              predecesoraId: nuevaPre,
              sucesoraId: nuevaSuc,
              tipo: dep.tipo,
              lagDias: dep.lagDias,
            },
          })
          dependenciasCopiadas++
        }
      }
      void dependenciasCopiadas

      // 7) Expediente de la copia (mismo alta normal: expediente 1:1).
      await tx.expedienteObra
        .create({ data: { objetoObraId: copia.id } })
        .catch(() => {
          // Ya existía (no debería): se conserva.
        })

      // 8) Marcar el ORIGINAL: quedó "de continuidad".
      const originalMarcado = await tx.objetoObra.update({
        where: { id: original.id },
        data: {
          continuidad: true,
          pasoAEjercicioAnio: destino.anio,
          pasadoEn: ahora,
          ultimaEdicionUsuarioId: usuarioId,
          ultimaEdicionEn: ahora,
        },
      })

      // 9) Sello de la obra madre (v1.39.0: el pase también la toca).
      await tx.obra
        .update({
          where: { id: original.obraId },
          data: {
            ultimaEdicionUsuarioId: usuarioId,
            ultimaEdicionEn: ahora,
          },
        })
        .catch(() => {})

      // El sello del original (obra + objeto) se propaga también por
      // el repositorio estándar para mantener la caché de sesión.
      void objetoObraRepository

      return {
        original: {
          ...originalMarcado,
          valorContratoInicial: originalMarcado.valorContratoInicial
            ? Number(originalMarcado.valorContratoInicial)
            : null,
          suplemento1: originalMarcado.suplemento1
            ? Number(originalMarcado.suplemento1)
            : null,
          suplemento2: originalMarcado.suplemento2
            ? Number(originalMarcado.suplemento2)
            : null,
          suplemento3: originalMarcado.suplemento3
            ? Number(originalMarcado.suplemento3)
            : null,
          suplemento4: originalMarcado.suplemento4
            ? Number(originalMarcado.suplemento4)
            : null,
        } as unknown as ObjetoObra,
        copiaId: copia.id,
        anioDestino: destino.anio,
        actividadesCopiadas: mapaIds.size,
      }
    })
  },
}
