'use client'

/**
 * Wizard de importación inteligente:
 *   1. Elegir tipo (contrato / suplemento / certificación)
 *   2. Soltar el Excel → parseo + detección automática del tipo + preview con validación
 *   3. Confirmar → aplicar (contrato/suplemento) o analizar excesos (certificación)
 */
import { useRef, useState } from 'react'
import { parsePresupuesto, construirPreview, esTablaNormativa, parseNormativa, detectarTipoDocumento } from '../importador/parser'
import type { NormativaParseada } from '../importador/parser'
import { importarContrato, importarSuplemento, previsualizarCertificacion, importarCertificacion, importarNormativa, reanalizarCertificacionesObra } from '../importador/orquestador'
import { normalizarPartidasFD7 } from '../domain/normalizacion-fd7'
import { encolar } from '../sync/engine'
import { db } from '../db'
import { fdHabilitado } from '../flags'
import { cargarPreciosOficiales, esPrecioModificado } from '../domain/precios-oficiales'
import {
  compararManoObra, cargarPreciosOficialesMO, mensajeResumenMO,
  type ResumenComparativaMO,
} from '../domain/comparativa-mo'
import type { TipoDocumento, ImportPreview, AnalisisCertificacion, ConceptoNormativo } from '../shared/types'
import type { PresupuestoParseado } from '../importador/parser'
import { money, qty } from '../format'
import TopBar from './TopBar'

type Paso = 1 | 2 | 3

export default function Importar({
  obraId, tipoInicial, navigate,
}: { obraId: string; tipoInicial?: TipoDocumento; navigate: (to: string) => void }) {
  const [tipo, setTipo] = useState<TipoDocumento | null>(tipoInicial ?? null)
  const [paso, setPaso] = useState<Paso>(1)
  const [parse, setParse] = useState<PresupuestoParseado | null>(null)
  const [normativa, setNormativa] = useState<NormativaParseada | null>(null)
  const [preview, setPreview] = useState<ImportPreview | null>(null)
  const [analisis, setAnalisis] = useState<AnalisisCertificacion | null>(null)
  const [fileName, setFileName] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [dragOver, setDragOver] = useState(false)
  /** Detección automática del tipo del archivo parseado */
  const [deteccion, setDeteccion] = useState<{ tipo: TipoDocumento; confianza: number; motivo: string; ajustado: boolean } | null>(null)
  // FD-3 · validación de precios contra el renglón oficial (F-E.2)
  const [validacionPrecios, setValidacionPrecios] = useState<
    { nModificados: number; detalle: { codigo: string; importado: number; oficial: number }[] } | null
  >(null)
  // FD-3b · comparativa de mano de obra contra PreconsNav (umbral 5×)
  const [comparativaMO, setComparativaMO] = useState<ResumenComparativaMO | null>(null)
  // metadatos editables
  const [numeroSupl, setNumeroSupl] = useState<number | ''>('')
  const [descSupl, setDescSupl] = useState('')
  const [numeroCert, setNumeroCert] = useState<number | ''>('')
  const [periodoCert, setPeriodoCert] = useState('')
  const [done, setDone] = useState<{ msg: string; analisis?: AnalisisCertificacion } | null>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  async function onFile(file: File) {
    setError('')
    setBusy(true)
    try {
      const buf = await file.arrayBuffer()
      if (tipo === 'normativa') {
        if (!esTablaNormativa(buf)) throw new Error('No se detectó una tabla de conceptos (No. | Conceptos | Importe). Verifique que sea la hoja resumen.')
        const n = parseNormativa(buf)
        setNormativa(n)
        setFileName(file.name)
        setDeteccion(null)
        setPaso(2)
        return
      }
      const p = parsePresupuesto(buf)
      // --- DETECCIÓN AUTOMÁTICA del tipo de documento ---
      // Se auto-selecciona si el usuario no fijó tipo o si la confianza de la
      // detección es alta; con confianza baja se respeta al usuario y solo se
      // avisa del desacuerdo para que decida. Contexto: si la obra ya tiene
      // contrato, un presupuesto adicional se sugiere como suplemento.
      const nContrato = await db.partidas.where('obraId').equals(obraId)
        .filter((x) => x.origen.tipo === 'contrato' && !x.deleted).count()
      const det = detectarTipoDocumento(p, { tieneContrato: nContrato > 0 })
      const desacuerdo = tipo != null && tipo !== det.tipo
      const ajustar = tipo == null
        || (desacuerdo && (det.confianza >= 0.85 || (det.tipo === 'suplemento' && nContrato > 0)))
      const tipoFinal = ajustar ? det.tipo : (tipo ?? det.tipo)
      if (ajustar) setTipo(tipoFinal)
      setDeteccion({ ...det, ajustado: desacuerdo })
      const pv = construirPreview(p, tipoFinal, det.confianza)
      // --- Inteligencia extra: cruzar la cabecera contra la obra registrada ---
      const obra = await db.obras.get(obraId)
      if (obra) {
        if (p.cabecera.constructora && obra.constructor
          && p.cabecera.constructora.toLowerCase() !== obra.constructor.toLowerCase()) {
          pv.advertencias.push(
            `El archivo dice «Constructor: ${p.cabecera.constructora}» pero la obra tiene a «${obra.constructor}». Verifica que sea el presupuesto/certificación correcto.`,
          )
        }
        if (p.cabecera.codigoObra && obra.codigoObra && p.cabecera.codigoObra !== obra.codigoObra) {
          pv.advertencias.push(
            `El archivo indica obra ${p.cabecera.codigoObra} y la obra registrada tiene código ${obra.codigoObra}.`,
          )
        }
      }
      setParse(p)
      setNormativa(null)
      setPreview(pv)
      setFileName(file.name)
      // FD-3: validar los precios del archivo contra el renglón oficial
      // (marcando desviaciones como «precio modificado») — solo renglones RC
      setValidacionPrecios(null)
      setComparativaMO(null)
      if (fdHabilitado('FD-3') && tipoFinal !== 'normativa') {
        const codigos = p.bloques.flatMap((b) =>
          b.renglones.filter((r) => !r.codigoSuministro).map((r) => r.codigo),
        )
        const v = await cargarPreciosOficiales(codigos)
        if (v) {
          const detalle: { codigo: string; importado: number; oficial: number }[] = []
          for (const b of p.bloques) {
            for (const r of b.renglones) {
              if (r.codigoSuministro) continue
              if (esPrecioModificado(r.codigo, r.precioUnitario, v.precios)) {
                detalle.push({
                  codigo: r.codigo,
                  importado: r.precioUnitario,
                  oficial: v.precios.get(r.codigo)?.precio ?? 0,
                })
              }
            }
          }
          setValidacionPrecios({ nModificados: detalle.length, detalle })
          // FD-3b: comparativa de MANO DE OBRA contra PreconsNav (umbral 5×)
          // — reutiliza el mismo lote oficial, que trae el componente «mo».
          const renglones = p.bloques.flatMap((b) =>
            b.renglones
              .filter((r) => !r.codigoSuministro)
              .map((r) => ({ codigo: r.codigo, descripcion: r.descripcion, precioUnitario: r.precioUnitario })),
          )
          setComparativaMO(compararManoObra(renglones, v.precios, v.versionBaseVigente))
        } else {
          // FD-3 sin lote oficial (bandera/base caída): la comparativa de MO
          // lo intenta por su cuenta para no perder la advertencia del dueño.
          const renglones = p.bloques.flatMap((b) =>
            b.renglones
              .filter((r) => !r.codigoSuministro)
              .map((r) => ({ codigo: r.codigo, descripcion: r.descripcion, precioUnitario: r.precioUnitario })),
          )
          const loteMO = await cargarPreciosOficialesMO(renglones.map((r) => r.codigo))
          if (loteMO) setComparativaMO(compararManoObra(renglones, loteMO.precios, loteMO.versionBaseVigente))
        }
      }
      // prellenar metadatos
      if (pv.suplemento) { setNumeroSupl(pv.suplemento.numero); setDescSupl(pv.suplemento.descripcion) }
      const maxCert = (await db.certificaciones.where('obraId').equals(obraId).filter((c) => !c.deleted).toArray()).reduce((a, c) => Math.max(a, c.numero), 0)
      setNumeroCert(maxCert + 1)
      setPeriodoCert(new Date().toLocaleDateString('es-CU', { month: 'long', year: 'numeric' }))
      setPaso(2)
    } catch (e: any) {
      setError(String(e?.message || e))
    } finally {
      setBusy(false)
    }
  }

  async function analizarCert() {
    if (!parse) return
    setBusy(true)
    setError('')
    try {
      const a = await previsualizarCertificacion(obraId, parse)
      setAnalisis(a)
      setPaso(3)
    } catch (e: any) {
      setError(String(e?.message || e))
    } finally {
      setBusy(false)
    }
  }

  /** Reanálisis retroactivo tras cambiar el presupuesto/normativa de la obra:
   * certificaciones presentadas antes de suplementos tardíos se re-verifican
   * contra el presupuesto vigente. Encola los cambios para el sync. */
  async function reverificar(obraId: string): Promise<number> {
    const re = await reanalizarCertificacionesObra(obraId)
    for (const c of re.certs) await encolar('certificacion', c.id, 'upsert', c)
    for (const l of re.lineasRematcheadas) await encolar('lineaCert', l.id, 'upsert', l)
    return re.certs.length
  }

  async function confirmar() {
    if (!parse && !normativa) return
    setBusy(true)
    setError('')
    try {
      if (tipo === 'normativa' && normativa) {
        const r = await importarNormativa(obraId, normativa, 'contrato')
        const conceptos = await db.conceptosNormativa.where('obraId').equals(obraId).toArray()
        for (const c of conceptos.filter((x: ConceptoNormativo) => !x.deleted)) {
          await encolar('conceptoNormativo', c.id, 'upsert', c)
        }
        const nReverif = await reverificar(obraId)
        setDone({
          msg: `Tabla normativa importada: ${r.nConceptos} conceptos` +
            (r.montoServicioCUP != null ? `. Precio del Servicio de Construcción: ${money(r.montoServicioCUP)} CUP.` : '.') +
            (nReverif > 0 ? ` Se reverificaron ${nReverif} certificaciones contra el tope normativo.` : ''),
        })
      } else if (tipo === 'contrato' && parse) {
        const r = await importarContrato(obraId, parse)
        const obra = await db.obras.get(obraId)!
        await encolar('obra', obraId, 'upsert', obra)
        // FD-7: la taxonomía del cronograma CPM de gestión normaliza
        // etapas/brigadas de las partidas recién importadas.
        const nFD7 = await normalizarPartidasFD7(obraId)
        const parts = await db.partidas.where('obraId').equals(obraId).toArray()
        for (const p of parts) await encolar('partida', p.id, 'upsert', p)
        const nReverif = await reverificar(obraId)
        // FD-3b: notificación de la comparativa de mano de obra (siempre —
        // advertencia si hay excesos, confirmación si todo está en rango)
        const msgMO = comparativaMO ? mensajeResumenMO(comparativaMO) : ''
        setDone({ msg: `Presupuesto de contrato importado: ${r.nPartidas} partidas por ${money(r.monto)} CUP (renglones + suministros)` + (nFD7 > 0 ? `. ${nFD7} partidas normalizadas con la taxonomía del cronograma de gestión (FD-7).` : '') + (nReverif > 0 ? `. Se reverificaron ${nReverif} certificaciones.` : '.') + (msgMO ? ` ${msgMO}` : '') })
      } else if (tipo === 'suplemento' && parse) {
        if (numeroSupl === '' || !descSupl.trim()) throw new Error('Indica el número y la descripción del suplemento.')
        const r = await importarSuplemento(obraId, parse, Number(numeroSupl), descSupl.trim())
        const supl = await db.suplementos.get(r.suplementoId)
        if (supl) await encolar('suplemento', supl.id, 'upsert', supl)
        // FD-7: la taxonomía del cronograma CPM de gestión normaliza
        // etapas/brigadas de las partidas recién importadas.
        const nFD7 = await normalizarPartidasFD7(obraId)
        const parts = await db.partidas.where('obraId').equals(obraId).toArray()
        for (const p of parts.filter((x) => x.origen.tipo === 'suplemento' && x.origen.suplementoId === r.suplementoId)) {
          await encolar('partida', p.id, 'upsert', p)
        }
        const obra = await db.obras.get(obraId)!
        await encolar('obra', obraId, 'upsert', obra)
        // REANÁLISIS RETROACTIVO: certificaciones presentadas antes de este
        // suplemento ahora se verifican contra él (regla del propietario).
        const nReverif = await reverificar(obraId)
        // FD-3b: notificación de la comparativa de mano de obra (siempre)
        const msgMO = comparativaMO ? mensajeResumenMO(comparativaMO) : ''
        setDone({
          msg: `Suplemento No. ${numeroSupl} importado: ${r.nPartidas} partidas por ${money(r.monto)} CUP (renglones + suministros).` +
            (nFD7 > 0 ? ` ${nFD7} partidas normalizadas con la taxonomía del cronograma de gestión (FD-7).` : '') +
            (nReverif > 0
              ? ` Se reverificaron ${nReverif} certificaciones contra el presupuesto actualizado (incluye este suplemento).`
              : ' No hay certificaciones previas que reverificar.') +
            (msgMO ? ` ${msgMO}` : ''),
        })
      } else if (tipo === 'certificacion' && parse && analisis) {
        if (numeroCert === '' || !periodoCert.trim()) throw new Error('Indica el número y el periodo de la certificación.')
        const r = await importarCertificacion(obraId, parse, Number(numeroCert), periodoCert.trim(), analisis)
        const cert = await db.certificaciones.get(r.certificacionId)
        if (cert) await encolar('certificacion', cert.id, 'upsert', cert)
        const lineas = await db.lineasCert.where('certificacionId').equals(r.certificacionId).toArray()
        for (const l of lineas) await encolar('lineaCert', l.id, 'upsert', l)
        setDone({ msg: `Certificación No. ${numeroCert} registrada por ${money(analisis.valorTotalCUP)} CUP y descontada.`, analisis: r.analisis })
      }
    } catch (e: any) {
      setError(String(e?.message || e))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="min-h-screen">
      <TopBar title="Importar documento PRECONS" onBack={() => navigate(`/obras/${obraId}`)} />
      <main className="px-4 md:px-8 pb-16 max-w-4xl mx-auto">
        {/* Stepper */}
        <div className="flex items-center justify-center gap-2 mb-8 fade-up">
          {['Tipo de documento', 'Archivo y revisión', 'Confirmar'].map((label, i) => {
            const n = (i + 1) as Paso
            const activo = paso === n
            const pasado = paso > n
            return (
              <div key={label} className="flex items-center gap-2">
                <div className={`w-8 h-8 rounded-full flex items-center justify-center font-bold text-sm transition-all ${
                  activo ? 'bg-sky-500 text-white shadow-glow' : pasado ? 'bg-emerald-500/80 text-white' : 'bg-white/8 text-slate-500'
                }`}>{pasado ? '✓' : n}</div>
                <span className={`text-xs font-semibold hidden md:inline ${activo ? 'text-sky-300' : 'text-slate-500'}`}>{label}</span>
                {i < 2 && <div className={`w-8 md:w-16 h-0.5 rounded-sm ${pasado ? 'bg-emerald-500/60' : 'bg-white/10'}`} />}
              </div>
            )
          })}
        </div>

        {error && (
          <div className="glass p-4 mb-5 border-l-4 border-red-500 text-red-300 text-sm fade-up" style={{ background: 'rgba(239,68,68,0.08)' }}>
            {error}
          </div>
        )}

        {done ? (
          <Exito done={done} onVolver={() => navigate(`/obras/${obraId}`)} onOtro={() => { setDone(null); setPaso(1); setParse(null); setNormativa(null); setPreview(null); setAnalisis(null) }} />
        ) : paso === 1 ? (
          /* ---------------- Paso 1: tipo ---------------- */
          <div className="grid md:grid-cols-2 xl:grid-cols-4 gap-4 fade-up">
            {([
              { t: 'contrato' as TipoDocumento, icon: '📜', titulo: 'Presupuesto de contrato', desc: 'El presupuesto original firmado con el constructor. Se importa una sola vez por obra.' },
              { t: 'suplemento' as TipoDocumento, icon: '📎', titulo: 'Suplemento', desc: 'Adiciona volúmenes y partidas al presupuesto contratado. Puede haber varios.' },
              { t: 'certificacion' as TipoDocumento, icon: '🧾', titulo: 'Certificación', desc: 'Ejecución presentada por el constructor. Se descuenta automáticamente y detecta excesos.' },
              { t: 'normativa' as TipoDocumento, icon: '📋', titulo: 'Tabla normativa (resumen)', desc: 'Hoja resumen con los conceptos 1-23 (materiales, mano de obra, Precio del Servicio…). Sirve de tope de control.' },
            ]).map((o) => (
              <button
                key={o.t}
                onClick={() => setTipo(o.t)}
                className={`glass glass-hover p-6 text-left ${tipo === o.t ? '!border-sky-400/60 shadow-glow' : ''}`}
              >
                <div className="text-3xl mb-3">{o.icon}</div>
                <h3 className="font-bold text-lg">{o.titulo}</h3>
                <p className="text-sm text-slate-400 mt-1.5">{o.desc}</p>
              </button>
            ))}
            <div className="md:col-span-2 xl:col-span-4 flex justify-end">
              <button className="btn-primary" disabled={!tipo} onClick={() => setPaso(2)}>
                Continuar →
              </button>
            </div>
          </div>
        ) : paso === 2 ? (
          /* ---------------- Paso 2: archivo + preview ---------------- */
          <div className="space-y-5 fade-up">
            {!parse && !normativa ? (
              <div
                className={`glass p-10 border-2 border-dashed text-center transition-all cursor-pointer ${dragOver ? '!border-sky-400/70 bg-sky-500/5' : 'border-white/15'}`}
                onDragOver={(e) => { e.preventDefault(); setDragOver(true) }}
                onDragLeave={() => setDragOver(false)}
                onDrop={(e) => { e.preventDefault(); setDragOver(false); const f = e.dataTransfer.files[0]; if (f) void onFile(f) }}
                onClick={() => inputRef.current?.click()}
              >
                <input ref={inputRef} type="file" accept=".xlsx,.xls" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) void onFile(f) }} />
                <div className="text-4xl mb-3">📊</div>
                <p className="font-bold text-lg">{busy ? 'Analizando archivo…' : 'Arrastra el Excel aquí'}</p>
                <p className="text-sm text-slate-400 mt-1">
                  Presupuesto PRECONS III exportado (.xlsx) — el importador detecta columnas, etapas, brigadas y totales automáticamente.
                </p>
              </div>
            ) : normativa && tipo === 'normativa' ? (
              <>
                <div className="glass p-5">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="text-xs uppercase tracking-wider text-slate-500 font-bold">Tabla normativa analizada</p>
                      <p className="font-semibold mt-0.5">{fileName}</p>
                    </div>
                    <button className="btn-ghost !py-2 !text-xs" onClick={() => { setNormativa(null) }}>Cambiar archivo</button>
                  </div>
                </div>

                <div className="glass p-6 space-y-4">
                  <h3 className="font-bold text-lg flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-emerald-400 pulse-dot" /> Conceptos detectados
                  </h3>
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                    <Det label="Constructor" value={normativa.constructora || '—'} />
                    <Det label="Obra" value={normativa.obra || '—'} />
                    <Det label="Conceptos" value={String(normativa.conceptos.length)} />
                    <Det
                      label="Precio del Servicio (C17)"
                      value={normativa.conceptos.find((c) => c.numero === '17') ? `${money(normativa.conceptos.find((c) => c.numero === '17')!.importe)} CUP` : '—'}
                    />
                  </div>
                  <div className="overflow-x-auto max-h-80 overflow-y-auto">
                    <table className="table-glass min-w-[640px]">
                      <thead><tr><th className="w-20">No.</th><th>Concepto</th><th className="num">Importe (CUP)</th></tr></thead>
                      <tbody>
                        {normativa.conceptos.map((c, i) => (
                          <tr key={i}>
                            <td className="font-mono text-sky-300 font-semibold">{c.numero}</td>
                            <td className="max-w-md truncate" title={c.descripcion}>{c.descripcion}</td>
                            <td className="num">{money(c.importe)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  {normativa.conceptos.find((c) => c.numero === '17') && (
                    <p className="text-sm text-slate-400">
                      Al importar certificaciones, la app comparará el valor acumulado certificado contra el concepto 17
                      «Precio del Servicio de Construcción» y te alertará si se pasa.
                    </p>
                  )}
                </div>

                <div className="flex flex-col-reverse md:flex-row justify-end gap-3">
                  <button className="btn-ghost" onClick={() => setPaso(1)}>← Atrás</button>
                  <button className="btn-primary" disabled={busy} onClick={() => void confirmar()}>
                    {busy ? 'Importando…' : 'Confirmar importación'}
                  </button>
                </div>
              </>
            ) : parse && (
              <>
                <div className="glass p-5">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="text-xs uppercase tracking-wider text-slate-500 font-bold">Archivo analizado</p>
                      <p className="font-semibold mt-0.5">{fileName}</p>
                    </div>
                    <button className="btn-ghost !py-2 !text-xs" onClick={() => { setParse(null); setPreview(null); setDeteccion(null) }}>Cambiar archivo</button>
                  </div>
                </div>

                {/* Aviso de detección automática del tipo */}
                {deteccion && (
                  <div className={`glass p-4 border-l-4 ${deteccion.ajustado ? '!border-amber-500' : '!border-emerald-500'} text-sm`}>
                    {deteccion.ajustado ? (
                      <p className="text-amber-300">
                        ⚠ El archivo parece ser <strong>{etiquetaTipo(deteccion.tipo)}</strong> y ajustamos la selección para que coincida
                        ({deteccion.motivo}). Verifica los metadatos antes de confirmar.
                      </p>
                    ) : (
                      <p className="text-emerald-300">
                        ✓ Tipo confirmado automáticamente: <strong>{etiquetaTipo(deteccion.tipo)}</strong> ({deteccion.motivo}).
                      </p>
                    )}
                  </div>
                )}

                {preview && (
                  <div className="glass p-6 space-y-4">
                    <h3 className="font-bold text-lg flex items-center gap-2">
                      <span className="w-2 h-2 rounded-full bg-emerald-400 pulse-dot" /> Datos detectados
                    </h3>
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                      <Det label="Constructor" value={preview.cabecera.constructora || '—'} />
                      <Det label="Obra" value={preview.cabecera.obra || '—'} />
                      <Det label="Renglones RC/UO" value={String(preview.nRenglones)} />
                      <Det label="Suministros" value={String(preview.nSuministros)} />
                      <Det label="Etapas" value={String(preview.etapas.length)} />
                      <Det label="Listados" value={String(parse.bloques.length)} />
                      <Det label="Suma renglones" value={`${money(preview.sumaImportes)} CUP`} />
                      <Det label="Total del archivo" value={preview.totales.totalGeneral != null ? `${money(preview.totales.totalGeneral)} CUP` : '—'} />
                    </div>
                    {parse.bloques.length > 1 && (
                      <div className="flex flex-wrap gap-2">
                        {parse.bloques.map((b) => (
                          <span key={b.nombre} className="glass !rounded-lg px-2.5 py-1 text-xs text-slate-300">
                            {b.nombre} <span className="text-slate-500">({b.renglones.filter((r) => !r.codigoSuministro).length})</span>
                          </span>
                        ))}
                      </div>
                    )}
                    {preview.advertencias.map((w, i) => (
                      <p key={i} className="text-sm text-amber-300 glass !rounded-xl p-3" style={{ background: 'rgba(245,158,11,0.08)' }}>⚠ {w}</p>
                    ))}

                    {validacionPrecios && (
                      <div
                        className={`glass !rounded-xl p-3 space-y-2 ${
                          validacionPrecios.nModificados > 0 ? 'border-l-4 !border-amber-500' : 'border-l-4 !border-emerald-500'
                        }`}
                      >
                        {validacionPrecios.nModificados > 0 ? (
                          <>
                            <p className="text-sm text-amber-300">
                              ⚠ FD-3: <strong>{validacionPrecios.nModificados}</strong> renglón
                              {validacionPrecios.nModificados !== 1 ? 'es' : ''} con <strong>precio modificado</strong> respecto al renglón
                              oficial vigente.
                            </p>
                            <div className="max-h-40 overflow-y-auto text-xs">
                              {validacionPrecios.detalle.slice(0, 10).map((d) => (
                                <p key={d.codigo} className="flex items-center gap-2 text-slate-400">
                                  <span className="font-mono text-sky-300">{d.codigo}</span>
                                  <span>importado {money(d.importado)}</span>
                                  <span className="text-slate-600">vs</span>
                                  <span>oficial {money(d.oficial)}</span>
                                </p>
                              ))}
                              {validacionPrecios.detalle.length > 10 && (
                                <p className="text-slate-500">…y {validacionPrecios.detalle.length - 10} más</p>
                              )}
                            </div>
                          </>
                        ) : (
                          <p className="text-sm text-emerald-300">
                            ✓ FD-3: precios verificados contra el renglón oficial vigente — sin desviaciones.
                          </p>
                        )}
                      </div>
                    )}

                    {comparativaMO && comparativaMO.total > 0 && (
                      <div
                        className={`glass !rounded-xl p-3 space-y-2 border-l-4 ${
                          comparativaMO.tieneExcedidas ? '!border-red-500' : '!border-emerald-500'
                        }`}
                        style={
                          comparativaMO.tieneExcedidas
                            ? { background: 'rgba(239,68,68,0.08)' }
                            : { background: 'rgba(16,185,129,0.06)' }
                        }
                      >
                        {comparativaMO.tieneExcedidas ? (
                          <>
                            <p className="text-sm text-red-300 font-semibold">
                              ⚠ Mano de obra: <strong>{comparativaMO.excedidas}</strong> de {comparativaMO.total} renglones
                              {' '}EXCEDEN 5 veces el precio oficial de PreconsNav
                              {comparativaMO.versionBaseVigente ? ` (base v${comparativaMO.versionBaseVigente})` : ''}.
                            </p>
                            <div className="max-h-44 overflow-y-auto text-xs">
                              {comparativaMO.renglones
                                .filter((x) => x.nivel === 'alerta')
                                .sort((a, b) => (b.multiplicador ?? 0) - (a.multiplicador ?? 0))
                                .map((x) => (
                                  <p key={x.codigo} className="flex flex-wrap items-center gap-2 text-slate-300">
                                    <span className="font-mono text-sky-300">{x.codigo}</span>
                                    <span>importado {money(x.precioImportado)}</span>
                                    <span className="text-slate-600">vs MO oficial</span>
                                    <span>{money(x.moOficial ?? 0)}</span>
                                    <span className="text-red-400 font-bold">→ ×{x.multiplicadorTxt} (máx. 5,00)</span>
                                  </p>
                                ))}
                            </div>
                            {comparativaMO.dentroDeRango > 0 && (
                              <p className="text-xs text-emerald-300">
                                ✓ Los otros {comparativaMO.dentroDeRango} renglones están dentro del límite de 5×
                                {' '}(se verifican igual contra la base).
                              </p>
                            )}
                          </>
                        ) : (
                          <p className="text-sm text-emerald-300">
                            ✓ Mano de obra verificada contra PreconsNav
                            {comparativaMO.versionBaseVigente ? ` (base v${comparativaMO.versionBaseVigente})` : ''}
                            {': '}
                            <strong>
                              {comparativaMO.dentroDeRango === comparativaMO.total
                                ? `los ${comparativaMO.total} renglones dentro del límite de 5 veces el precio oficial`
                                : `${comparativaMO.dentroDeRango} dentro del límite de 5×`}
                            </strong>
                            {comparativaMO.sinCotejo > 0 && ` y ${comparativaMO.sinCotejo} sin cotejo posible (código no está en la base).`}
                          </p>
                        )}
                      </div>
                    )}

                    {/* Metadatos por tipo */}
                    {tipo === 'suplemento' && (
                      <div className="grid md:grid-cols-2 gap-4 pt-2">
                        <div>
                          <label className="label-glass">Número de suplemento *</label>
                          <input type="number" min={1} className="input-glass" value={numeroSupl} onChange={(e) => setNumeroSupl(e.target.value === '' ? '' : Number(e.target.value))} />
                        </div>
                        <div>
                          <label className="label-glass">Descripción *</label>
                          <input className="input-glass" value={descSupl} onChange={(e) => setDescSupl(e.target.value)} placeholder="Ej. Suplemento Fosa" />
                        </div>
                      </div>
                    )}
                    {tipo === 'certificacion' && (
                      <div className="grid md:grid-cols-2 gap-4 pt-2">
                        <div>
                          <label className="label-glass">Número de certificación *</label>
                          <input type="number" min={1} className="input-glass" value={numeroCert} onChange={(e) => setNumeroCert(e.target.value === '' ? '' : Number(e.target.value))} />
                        </div>
                        <div>
                          <label className="label-glass">Periodo que certifica *</label>
                          <input className="input-glass" value={periodoCert} onChange={(e) => setPeriodoCert(e.target.value)} placeholder="Ej. Noviembre 2026" />
                        </div>
                      </div>
                    )}
                  </div>
                )}

                <div className="flex flex-col-reverse md:flex-row justify-end gap-3">
                  <button className="btn-ghost" onClick={() => setPaso(1)}>← Atrás</button>
                  {tipo === 'certificacion' ? (
                    <button className="btn-primary" disabled={busy} onClick={() => void analizarCert()}>
                      {busy ? 'Analizando…' : 'Analizar excesos →'}
                    </button>
                  ) : (
                    <button className="btn-primary" disabled={busy} onClick={() => void confirmar()}>
                      {busy ? 'Importando…' : 'Confirmar importación'}
                    </button>
                  )}
                </div>
              </>
            )}
          </div>
        ) : (
          /* ---------------- Paso 3: análisis de excesos (certificación) ---------------- */
          analisis && (
            <div className="space-y-5 fade-up">
              <div className={`glass p-6 ${analisis.nActividadesExceso > 0 ? 'border-l-4 !border-red-500' : 'border-l-4 !border-emerald-500'}`}
                style={{ background: analisis.nActividadesExceso > 0 ? 'rgba(239,68,68,0.07)' : 'rgba(16,185,129,0.07)' }}>
                {analisis.nActividadesExceso > 0 ? (
                  <>
                    <h3 className="text-xl font-extrabold text-red-300">⚠ El constructor se excede en {analisis.nActividadesExceso} actividad{analisis.nActividadesExceso !== 1 ? 'es' : ''}</h3>
                    <p className="text-slate-300 mt-2">
                      En esta certificación se superan los volúmenes contratados y suplementados por un valor de{' '}
                      <strong className="text-red-300 text-lg">{money(analisis.valorExcesoCUP)} CUP</strong>.
                    </p>
                  </>
                ) : (
                  <>
                    <h3 className="text-xl font-extrabold text-emerald-300">✓ Certificación dentro de los límites</h3>
                    <p className="text-slate-300 mt-2">Ninguna actividad supera los volúmenes contratados. El saldo se descontará automáticamente al confirmar.</p>
                  </>
                )}
              </div>

              <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
                <Det label="Valor TOTAL (ren + suministros)" value={`${money(analisis.valorTotalCUP)} CUP`} />
                <Det label="Renglones RC/UO" value={`${money(analisis.valorCertificadoCUP)} CUP`} />
                <Det label="Suministros" value={`${money(analisis.valorSuministrosCUP)} CUP`} />
                <Det label="Con exceso" value={String(analisis.excesos.length)} danger={analisis.excesos.length > 0} />
                <Det label="No presupuestadas" value={String(analisis.nNoEncontradas)} danger={analisis.nNoEncontradas > 0} />
              </div>

              {analisis.normativa && (
                <div className={`glass p-6 border-l-4 ${analisis.normativa.pasado ? '!border-red-500' : '!border-emerald-500'}`}
                  style={{ background: analisis.normativa.pasado ? 'rgba(239,68,68,0.08)' : 'rgba(16,185,129,0.06)' }}>
                  <h3 className={`font-bold flex items-center gap-2 ${analisis.normativa.pasado ? 'text-red-300' : 'text-emerald-300'}`}>
                    {analisis.normativa.pasado ? '⚠' : '✓'} Control contra tabla normativa — Concepto {analisis.normativa.concepto}
                  </h3>
                  <p className="text-sm text-slate-300 mt-2">
                    {analisis.normativa.descripcion}. Certificado acumulado (incluida esta):{' '}
                    <strong className="num">{money(analisis.normativa.valorAcumuladoCUP)} CUP</strong>
                    {' '}de un tope de <strong className="num">{money(analisis.normativa.valorNormativaCUP)} CUP</strong>.
                    {analisis.normativa.pasado
                      ? <> <span className="text-red-300 font-bold">Está PASADO por {money(analisis.normativa.diferenciaCUP)} CUP.</span></>
                      : <> Quedan <strong className="num text-emerald-300">{money(-analisis.normativa.diferenciaCUP)} CUP</strong> por certificar según normativa.</>}
                  </p>
                </div>
              )}

              {analisis.excesos.length > 0 && (
                <div className="glass overflow-hidden">
                  <div className="px-5 pt-4 pb-2 font-bold text-red-300">Actividades excedidas</div>
                  <div className="overflow-x-auto max-h-80 overflow-y-auto">
                    <table className="table-glass min-w-[820px]">
                      <thead><tr><th>Código</th><th>Descripción</th><th className="num">Contratado</th><th className="num">Certif. acumulado</th><th className="num">Exceso</th><th className="num">Valor exceso</th></tr></thead>
                      <tbody>
                        {analisis.excesos.map((e, i) => (
                          <tr key={i}>
                            <td className="font-mono text-sky-300">{e.codigo}</td>
                            <td className="max-w-xs truncate" title={e.descripcion}>{e.descripcion}</td>
                            <td className="num">{qty(e.volumenContratado)} {e.um}</td>
                            <td className="num">{qty(e.certificadoAcumulado)}</td>
                            <td className="num text-red-400 font-bold">+{qty(e.excesoCantidad)}</td>
                            <td className="num text-red-400 font-bold">{money(e.valorExcesoCUP)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {analisis.nNoEncontradas > 0 && (
                <div className="glass p-5 border-l-4 !border-amber-500" style={{ background: 'rgba(245,158,11,0.06)' }}>
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <h4 className="font-bold text-amber-300">
                        ⚠ Actividades certificadas que NO están en el presupuesto ({analisis.nNoEncontradas})
                      </h4>
                      <p className="text-xs text-slate-400 mt-1">
                        No están en el contrato ni en suplementos: verifica si falta un suplemento o si el código está mal en el archivo del constructor. Tras confirmar podrás revisarlas en la pestaña Certificaciones de la obra y en la hoja «No contratadas» del Excel.
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-[10px] uppercase tracking-wider text-slate-500">Valor sin contrato</p>
                      <p className="text-lg font-extrabold num text-amber-300">
                        {money(analisis.noEncontradas.reduce((a, n) => a + n.importe, 0))} <span className="text-xs text-slate-400">CUP</span>
                      </p>
                    </div>
                  </div>
                  <div className="mt-4 overflow-x-auto max-h-64 overflow-y-auto">
                    <table className="table-glass min-w-[680px]">
                      <thead><tr><th>Código</th><th>Descripción</th><th className="num">Cantidad</th><th className="num">Importe (CUP)</th></tr></thead>
                      <tbody>
                        {analisis.noEncontradas.map((n, i) => (
                          <tr key={i}>
                            <td className="font-mono text-amber-300">{n.codigo}</td>
                            <td className="max-w-xs truncate" title={n.descripcion}>{n.descripcion}</td>
                            <td className="num">{qty(n.cantidad)}</td>
                            <td className="num text-amber-300 font-semibold">{money(n.importe)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              <div className="flex flex-col-reverse md:flex-row justify-end gap-3">
                <button className="btn-ghost" onClick={() => setPaso(2)}>← Atrás</button>
                <button className="btn-primary" disabled={busy} onClick={() => void confirmar()}>
                  {busy ? 'Guardando…' : 'Confirmar y descontar saldos'}
                </button>
              </div>
            </div>
          )
        )}
      </main>
    </div>
  )
}

function Det({ label, value, danger }: { label: string; value: string; danger?: boolean }) {
  return (
    <div className="glass !rounded-xl p-3.5">
      <p className="text-[10px] uppercase tracking-wider text-slate-500 font-bold">{label}</p>
      <p className={`mt-1 font-bold text-sm truncate ${danger ? 'text-red-400' : 'text-slate-100'}`} title={value}>{value}</p>
    </div>
  )
}

/** Etiqueta amigable del tipo detectado para los avisos del importador */
function etiquetaTipo(t: TipoDocumento): string {
  return {
    contrato: 'presupuesto de contrato',
    suplemento: 'suplemento',
    certificacion: 'certificación',
    normativa: 'tabla normativa',
  }[t]
}

function Exito({ done, onVolver, onOtro }: { done: { msg: string; analisis?: AnalisisCertificacion }; onVolver: () => void; onOtro: () => void }) {
  return (
    <div className="glass p-10 text-center fade-up">
      <div className="w-16 h-16 mx-auto rounded-full bg-emerald-500/20 border border-emerald-400/40 flex items-center justify-center text-3xl mb-4">✓</div>
      <h3 className="text-xl font-extrabold">Importación completada</h3>
      <p className="text-slate-300 mt-2 text-sm max-w-lg mx-auto">{done.msg}</p>
      {done.analisis && done.analisis.nActividadesExceso > 0 && (
        <p className="mt-3 text-sm text-red-300 font-semibold">
          ⚠ Recuerda: {done.analisis.nActividadesExceso} actividades en exceso por {money(done.analisis.valorExcesoCUP)} CUP.
        </p>
      )}
      {done.analisis && done.analisis.nNoEncontradas > 0 && (
        <p className="mt-2 text-sm text-amber-300 font-semibold">
          ⚠ {done.analisis.nNoEncontradas} actividad{done.analisis.nNoEncontradas !== 1 ? 'es' : ''} sin contrato por{' '}
          {money(done.analisis.noEncontradas.reduce((a, n) => a + n.importe, 0))} CUP — revísalas en la pestaña Certificaciones de la obra.
        </p>
      )}
      <div className="mt-6 flex flex-col md:flex-row justify-center gap-3">
        <button className="btn-primary" onClick={onVolver}>Ir a la obra</button>
        <button className="btn-ghost" onClick={onOtro}>Importar otro documento</button>
      </div>
    </div>
  )
}
