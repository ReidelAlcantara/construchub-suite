// ===================================================================
// FD-8 · CATÁLOGO GLOBAL ÚNICO (F-E.1) — lógica de servidor
// ===================================================================
// «Unificación de ConfiguracionItem (ConstrucHub) y config_items
// (Control de Obra) en un catálogo compartido de constructores,
// objetos de obra, ubicaciones e inversionistas, con administración
// en el shell; es la base de los demás flujos.» (Plan F-E.1)
//
// Diseño: LECTURA DIRECTA entre módulos sobre la base consolidada
// (F-D.6) — el shell junta los DOS almacenes con sus DOS clientes
// Prisma (gestión → esquema construchub; obra → vistas de public del
// esquema controlobra) y los administra como UN catálogo:
//
//   ┌─────────────┐   tipo CONSTRUCTOR     ┌─────────────────┐
//   │ Configuración│◄────── ambos ─────────►│  config_items   │
//   │   Item      │   INVERSIONISTA        │ (obra)          │
//   │ (gestión)   │                         │                 │
//   └─────────────┘   OBJETO_OBRA/UBICACIÓN: solo en obra
//
// Las escrituras de administración caen en los DOS almacenes que
// conozcan el tipo; el módulo del inversionista recibe las suyas por
// el pull LWW habitual (fila con updatedAt/rev) y el módulo de
// gestión por su Prisma propio — nada cambia en los clientes.
// ===================================================================

import { db as dbGestion } from '@gestion/lib/db'
import { obtenerPrisma } from '@/lib/db'
import type { TipoConfiguracion } from '@/generated/prisma-gestion/client'

/** Los cuatro tipos del catálogo global (FD-8). */
export const TIPOS_CATALOGO_GLOBAL = [
  'CONSTRUCTOR',
  'OBJETO_OBRA',
  'UBICACION',
  'INVERSIONISTA',
] as const

export type TipoCatalogoGlobal = (typeof TIPOS_CATALOGO_GLOBAL)[number]

/** Mapa del tipo global → tipo enum de gestión (si existe ahí). */
const TIPO_GESTION: Partial<Record<TipoCatalogoGlobal, TipoConfiguracion>> = {
  CONSTRUCTOR: 'CONSTRUCTOR',
  INVERSIONISTA: 'ENTIDAD_INVERSIONISTA',
}

/** Mapa del tipo global → tipo de config_items (obra). */
const TIPO_OBRA: Record<TipoCatalogoGlobal, string> = {
  CONSTRUCTOR: 'constructor',
  OBJETO_OBRA: 'objetoObra',
  UBICACION: 'ubicacion',
  INVERSIONISTA: 'inversionista',
}

/** Una entrada del catálogo fusionado. */
export interface EntradaCatalogoGlobal {
  valor: string
  /** De dónde viene la entrada tras el merge por nombre normalizado. */
  origen: 'gestion' | 'obra' | 'ambos'
  gestionId?: string
  gestionActivo?: boolean
  gestionNit?: string | null
  gestionFactor?: number | null
  obraId?: string
  obraDeleted?: boolean
  descripcion?: string | null
}

export interface CatalogoGlobal {
  tipo: TipoCatalogoGlobal
  entradas: EntradaCatalogoGlobal[]
}

/** Normaliza un nombre para el merge (sin acentos ni mayúsculas). */
function normalizar(texto: string): string {
  return texto
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toLowerCase()
}

/** Lee y fusiona el catálogo de un tipo desde los dos almacenes. */
export async function leerCatalogoGlobal(tipo: TipoCatalogoGlobal): Promise<CatalogoGlobal> {
  const tipoGestion = TIPO_GESTION[tipo]
  const tipoObra = TIPO_OBRA[tipo]

  const [gestionItems, obraItems] = await Promise.all([
    tipoGestion
      ? dbGestion.configuracionItem.findMany({
          where: { tipo: tipoGestion },
          select: {
            id: true,
            nombre: true,
            nit: true,
            factor: true,
            descripcion: true,
            activo: true,
          },
        })
      : Promise.resolve([]),
    obtenerPrisma().configItem.findMany({
      where: { tipo: tipoObra },
    }),
  ])

  const porNombre = new Map<string, EntradaCatalogoGlobal>()
  for (const it of gestionItems) {
    const clave = normalizar(it.nombre)
    porNombre.set(clave, {
      valor: it.nombre,
      origen: 'gestion',
      gestionId: it.id,
      gestionActivo: it.activo,
      gestionNit: it.nit,
      gestionFactor: it.factor ? Number(it.factor) : null,
      descripcion: it.descripcion,
    })
  }
  for (const ci of obraItems) {
    const clave = normalizar(ci.valor)
    const previa = porNombre.get(clave)
    if (previa) {
      // existe en ambos: un solo valor de catálogo con dos respaldos
      porNombre.set(clave, {
        ...previa,
        origen: 'ambos',
        obraId: ci.id,
        obraDeleted: ci.deleted !== 0,
        descripcion: previa.descripcion ?? ci.descripcion,
      })
    } else {
      porNombre.set(clave, {
        valor: ci.valor,
        origen: 'obra',
        obraId: ci.id,
        obraDeleted: ci.deleted !== 0,
        descripcion: ci.descripcion,
      })
    }
  }

  const entradas = [...porNombre.values()].sort((a, b) =>
    a.valor.localeCompare(b.valor, 'es'),
  )
  return { tipo, entradas }
}

/** Lee los cuatro catálogos fusionados. */
export async function leerCatalogosGlobal(): Promise<CatalogoGlobal[]> {
  return Promise.all(TIPOS_CATALOGO_GLOBAL.map((t) => leerCatalogoGlobal(t)))
}

/** Errores de dominio del catálogo (respuesta 4xx con mensaje). */
export class ErrorCatalogoGlobal extends Error {}

/**
 * Resuelve el usuario de gestión que firma las altas del catálogo:
 * el usuario legado vinculado a la sesión de plataforma (usuarioLegadoId)
 * o, si no hay vínculo, el primer DUEÑO/ADMINISTRADOR activo.
 */
export async function resolverUsuarioCatalogo(usuarioPlataformaId: string): Promise<string> {
  const shell = obtenerPrisma()
  const usuario = await shell.user.findUnique({
    where: { id: usuarioPlataformaId },
    select: { usuarioLegadoId: true },
  })
  if (usuario?.usuarioLegadoId) {
    const vivo = await dbGestion.usuario.findUnique({
      where: { id: usuario.usuarioLegadoId },
      select: { id: true, activo: true },
    })
    if (vivo?.activo) return vivo.id
  }
  const admins = await dbGestion.usuario.findFirst({
    where: { activo: true, rol: { in: ['DUEÑO', 'ADMINISTRADOR'] } },
    select: { id: true },
    orderBy: { createdAt: 'asc' },
  })
  if (!admins) {
    throw new ErrorCatalogoGlobal(
      'No hay usuario de gestión para firmar el alta del catálogo',
    )
  }
  return admins.id
}

interface DatosAlta {
  tipo: TipoCatalogoGlobal
  valor: string
  nit?: string | null
  descripcion?: string | null
}

/**
 * Crea una entrada del catálogo global en los DOS almacenes que
 * conozcan el tipo (FD-8): gestión (ConfiguracionItem global) y obra
 * (config_items con rev 1 — llega a los clientes por el pull LWW).
 */
export async function crearEntradaCatalogoGlobal(
  datos: DatosAlta,
  usuarioPlataformaId: string,
): Promise<EntradaCatalogoGlobal> {
  const valor = datos.valor.trim()
  if (!valor) throw new ErrorCatalogoGlobal('El valor del catálogo no puede estar vacío')

  const { tipo } = datos
  const existente = await leerCatalogoGlobal(tipo)
  if (existente.entradas.some((e) => normalizar(e.valor) === normalizar(valor))) {
    throw new ErrorCatalogoGlobal(`«${valor}» ya existe en el catálogo de ${etiquetaTipo(tipo)}`)
  }

  const ahora = new Date()
  const tipoGestion = TIPO_GESTION[tipo]
  const tipoObra = TIPO_OBRA[tipo]

  let gestionId: string | undefined
  if (tipoGestion) {
    const usuarioId = await resolverUsuarioCatalogo(usuarioPlataformaId)
    const creado = await dbGestion.configuracionItem.create({
      data: {
        tipo: tipoGestion,
        nombre: valor,
        nit: datos.nit ?? null,
        descripcion: datos.descripcion ?? null,
        activo: true,
        // ejercicioId null = GLOBAL (la semántica de los items nuevos)
        ejercicioId: null,
        usuarioId,
      },
      select: { id: true },
    })
    gestionId = creado.id
  }

  const obraId =
    tipoObra
      ? (
          await obtenerPrisma().configItem.create({
            data: {
              id: crypto.randomUUID(),
              tipo: tipoObra,
              valor,
              descripcion: datos.descripcion ?? null,
              createdAt: ahora,
              updatedAt: ahora,
              rev: 1,
              deleted: 0,
            },
            select: { id: true },
          })
        ).id
      : undefined

  return {
    valor,
    origen: gestionId && obraId ? 'ambos' : gestionId ? 'gestion' : 'obra',
    gestionId,
    gestionActivo: true,
    gestionNit: datos.nit ?? null,
    obraId,
    descripcion: datos.descripcion ?? null,
  }
}

interface DatosCambio {
  gestionId?: string
  obraId?: string
  valor?: string
  nit?: string | null
  descripcion?: string | null
  activo?: boolean
}

/**
 * Edita una entrada en el/los almacén(es) donde vive: el valor cambia
 * en la MISMA fila (sin duplicar), con rev+1/updatedAt en obra para
 * que el pull LWW lo lleve a los clientes del inversionista.
 */
export async function editarEntradaCatalogoGlobal(datos: DatosCambio): Promise<void> {
  if (!datos.gestionId && !datos.obraId) {
    throw new ErrorCatalogoGlobal('Indique la entrada a editar (gestionId u obraId)')
  }

  if (datos.gestionId) {
    await dbGestion.configuracionItem.update({
      where: { id: datos.gestionId },
      data: {
        ...(datos.valor ? { nombre: datos.valor.trim() } : {}),
        ...(datos.nit !== undefined ? { nit: datos.nit } : {}),
        ...(datos.descripcion !== undefined ? { descripcion: datos.descripcion } : {}),
        ...(datos.activo !== undefined ? { activo: datos.activo } : {}),
      },
    })
  }

  if (datos.obraId) {
    const actual = await obtenerPrisma().configItem.findUnique({
      where: { id: datos.obraId },
      select: { rev: true },
    })
    const rev = actual ? actual.rev + 1n : 1n
    await obtenerPrisma().configItem.update({
      where: { id: datos.obraId },
      data: {
        ...(datos.valor ? { valor: datos.valor.trim() } : {}),
        ...(datos.descripcion !== undefined ? { descripcion: datos.descripcion } : {}),
        ...(datos.activo !== undefined
          ? { deleted: datos.activo ? 0 : 1 }
          : {}),
        rev,
        updatedAt: new Date(),
      },
    })
  }
}

/**
 * Retira una entrada del catálogo en el/los almacenes donde vive.
 * Gestión: desactivar (su convención). Obra: borrado lógico con rev+1
 * (la convención LWW — el pull lo replica y los clientes lo excluyen).
 */
export async function retirarEntradaCatalogoGlobal(
  gestionId?: string,
  obraId?: string,
): Promise<void> {
  if (!gestionId && !obraId) {
    throw new ErrorCatalogoGlobal('Indique la entrada a retirar (gestionId u obraId)')
  }
  if (gestionId) {
    await dbGestion.configuracionItem.update({
      where: { id: gestionId },
      data: { activo: false },
    })
  }
  if (obraId) {
    const actual = await obtenerPrisma().configItem.findUnique({
      where: { id: obraId },
      select: { rev: true },
    })
    const rev = actual ? actual.rev + 1n : 1n
    await obtenerPrisma().configItem.update({
      where: { id: obraId },
      data: { deleted: 1, rev, updatedAt: new Date() },
    })
  }
}

/** Etiqueta humana del tipo (visible en la UI del shell). */
export function etiquetaTipo(tipo: TipoCatalogoGlobal): string {
  switch (tipo) {
    case 'CONSTRUCTOR':
      return 'Constructores'
    case 'OBJETO_OBRA':
      return 'Objetos de obra'
    case 'UBICACION':
      return 'Ubicaciones'
    case 'INVERSIONISTA':
      return 'Inversionistas'
  }
}

/** ¿La sesión actual es de un administrador de la plataforma? */
export function esAdminPlataforma(rol: string | undefined | null): boolean {
  if (!rol) return false
  return ['DUEÑO', 'ADMINISTRADOR', 'ADMIN'].includes(rol.toUpperCase())
}
