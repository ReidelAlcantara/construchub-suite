/**
 * ============================================================================
 * CATÁLOGO DE CONFIGURACIÓN — listas desplegables globales de la app
 * ============================================================================
 * El inversionista configura en el módulo de Configuración (#/config) los
 * valores reutilizables: constructores, objetos de obra, ubicaciones e
 * inversionistas. Al registrar o editar una obra, esos valores se despliegan
 * como listas (datalist) y la app APRENDE automáticamente: cualquier valor
 * nuevo escrito en un formulario se incorpora al catálogo correspondiente.
 *
 * Las vistas encolan el sync (patrón del repo): estas funciones devuelven la
 * entidad tocada y el llamador hace `encolar('configItem', ...)`.
 * ============================================================================
 */
import { db, uuid, nowISO } from '../db'
import type { ConfigItem, Obra, TipoCatalogo } from '../shared/types'

/** Metadatos de presentación por tipo de catálogo (orden del módulo de config) */
export const TIPOS_CATALOGO: { tipo: TipoCatalogo; label: string; plural: string; icon: string; ayuda: string }[] = [
  {
    tipo: 'constructor', label: 'Constructores', plural: 'constructores', icon: '🏢',
    ayuda: 'Entidades constructoras contratadas. Se despliegan al registrar una obra.',
  },
  {
    tipo: 'objetoObra', label: 'Objetos de obra', plural: 'objetos de obra', icon: '📐',
    ayuda: 'Descripciones típicas del objeto de obra (p.ej. construcciones nuevas, remodelaciones…).',
  },
  {
    tipo: 'ubicacion', label: 'Ubicaciones', plural: 'ubicaciones', icon: '📍',
    ayuda: 'Municipios/provincias donde ejecuta obras. Se despliegan al registrar una obra.',
  },
  {
    tipo: 'inversionista', label: 'Inversionistas', plural: 'inversionistas', icon: '👤',
    ayuda: 'Entidades inversionistas de los contratos.',
  },
]

/** ¿A qué catálogo pertenece cada campo de la obra? */
const CAMPO_A_TIPO: { campo: keyof Obra; tipo: TipoCatalogo }[] = [
  { campo: 'constructor', tipo: 'constructor' },
  { campo: 'objetoObra', tipo: 'objetoObra' },
  { campo: 'ubicacion', tipo: 'ubicacion' },
  { campo: 'inversionista', tipo: 'inversionista' },
]

/** Crea un valor nuevo en el catálogo. Devuelve null si ya existe (normalizado). */
export async function agregarCatalogo(
  tipo: TipoCatalogo,
  valor: string,
  descripcion?: string,
): Promise<ConfigItem | null> {
  const v = valor.trim()
  if (!v) return null
  const existentes = (await db.configItems.where('tipo').equals(tipo).toArray())
    .filter((c) => !c.deleted)
  if (existentes.some((c) => c.valor.toLowerCase() === v.toLowerCase())) return null
  const ts = nowISO()
  const item: ConfigItem = {
    id: uuid(), tipo, valor: v,
    descripcion: descripcion?.trim() || undefined,
    createdAt: ts, updatedAt: ts, rev: 1, deleted: 0,
  }
  await db.configItems.put(item)
  return item
}

/** Edita el valor/detalle de un item del catálogo */
export async function editarCatalogo(
  id: string,
  cambios: Partial<Pick<ConfigItem, 'valor' | 'descripcion'>>,
): Promise<ConfigItem> {
  const c = await db.configItems.get(id)
  if (!c) throw new Error('Elemento del catálogo no encontrado.')
  if (cambios.valor != null && !cambios.valor.trim()) throw new Error('El valor no puede quedar vacío.')
  if (cambios.valor != null && cambios.valor.trim() !== c.valor) {
    const hermanos = (await db.configItems.where('tipo').equals(c.tipo).toArray())
      .filter((x) => !x.deleted && x.id !== id)
    if (hermanos.some((x) => x.valor.toLowerCase() === cambios.valor!.trim().toLowerCase())) {
      throw new Error(`Ya existe «${cambios.valor.trim()}» en este catálogo.`)
    }
  }
  const ts = nowISO()
  const editado: ConfigItem = { ...c, ...cambios, updatedAt: ts, rev: c.rev + 1 }
  await db.configItems.put(editado)
  return editado
}

/** Elimina (soft-delete) un item del catálogo */
export async function eliminarCatalogo(id: string): Promise<ConfigItem> {
  const c = await db.configItems.get(id)
  if (!c) throw new Error('Elemento del catálogo no encontrado.')
  const ts = nowISO()
  const borrado: ConfigItem = { ...c, deleted: 1, updatedAt: ts, rev: c.rev + 1 }
  await db.configItems.put(borrado)
  return borrado
}

/**
 * Valores sugeridos para un campo: catálogo configurado + valores distintos ya
 * usados en obras (la app aprende de lo registrado aunque no esté en el
 * catálogo explícitamente). Orden alfabético, sin duplicados.
 */
export async function valoresSugeridos(tipo: TipoCatalogo): Promise<string[]> {
  const campo = CAMPO_A_TIPO.find((x) => x.tipo === tipo)?.campo
  const delCatalogo = (await db.configItems.where('tipo').equals(tipo).toArray())
    .filter((c) => !c.deleted).map((c) => c.valor)
  const deObras = campo
    ? (await db.obras.toArray()).filter((o) => !o.deleted && o[campo]).map((o) => String(o[campo]))
    : []
  const set = new Set<string>()
  for (const v of [...delCatalogo, ...deObras]) {
    const t = v.trim()
    if (t) set.add(t)
  }
  // deduplicación insensible a mayúsculas: queda la primera aparición (catálogo manda)
  const lower = new Map<string, string>()
  for (const v of delCatalogo) lower.set(v.toLowerCase(), v)
  const out: string[] = []
  const visto = new Set<string>()
  for (const v of set) {
    const k = v.toLowerCase()
    if (visto.has(k)) continue
    visto.add(k)
    out.push(lower.get(k) ?? v)
  }
  return out.sort((a, b) => a.localeCompare(b, 'es'))
}

/**
 * APRENDIZAJE AUTOMÁTICO: tras crear/editar una obra, los valores escritos en
 * los campos catalogables que no existan aún se incorporan al catálogo para que
 * aparezcan la próxima vez. Devuelve los items creados (para encolar sync).
 */
export async function aprenderDeObra(obra: Obra): Promise<ConfigItem[]> {
  const creados: ConfigItem[] = []
  for (const { campo, tipo } of CAMPO_A_TIPO) {
    const v = String(obra[campo] || '').trim()
    if (!v) continue
    const item = await agregarCatalogo(tipo, v)
    if (item) creados.push(item)
  }
  return creados
}
