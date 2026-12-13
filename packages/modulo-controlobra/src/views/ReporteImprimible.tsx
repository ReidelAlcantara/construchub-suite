'use client'

/**
 * ============================================================================
 * HOJA DE RESUMEN IMPRIMIBLE (v1.4.0) — tema papel, lista para Ctrl+P
 * ============================================================================
 * La vista usa el tema claro (.reporte-hoja) con las clases .rep-*: al
 * imprimir (o «Guardar como PDF»), @media print elimina el fondo de la app
 * y oculta la toolbar (.no-print). El usuario la guarda como PDF o la
 * imprime en papel para el expediente de la obra.
 * ============================================================================
 */
import { useEffect, useState } from 'react'
import { db } from '../db'
import { calcularSaldos, resumirObra, compararNormativa, estadoActividad, resumirAlertas } from '../domain/motor'
import type { Certificacion, ConceptoNormativo, ComparacionNormativa, LineaCertificacion, Obra, Partida, SaldoPartida, Suplemento } from '../shared/types'
import { money, qty, pct, fecha } from '../format'
import TopBar from './TopBar'

type SaldoPartidaView = SaldoPartida

export default function ReporteImprimible({ id, navigate }: { id: string; navigate: (to: string) => void }) {
  const [obra, setObra] = useState<Obra | null>(null)
  const [partidas, setPartidas] = useState<Partida[]>([])
  const [suplementos, setSuplementos] = useState<Suplemento[]>([])
  const [certs, setCerts] = useState<Certificacion[]>([])
  const [lineas, setLineas] = useState<LineaCertificacion[]>([])
  const [conceptos, setConceptos] = useState<ConceptoNormativo[]>([])

  useEffect(() => {
    let alive = true
    void (async () => {
      const o = await db.obras.get(id)
      if (!alive) return
      setObra(o ?? null)
      setPartidas((await db.partidas.where('obraId').equals(id).toArray()).filter((p) => !p.deleted))
      setSuplementos((await db.suplementos.where('obraId').equals(id).toArray()).filter((s) => !s.deleted))
      const certificaciones = (await db.certificaciones.where('obraId').equals(id).toArray()).filter((c) => !c.deleted)
      setCerts(certificaciones)
      const certIds = certificaciones.map((c) => c.id)
      setLineas(certIds.length ? await db.lineasCert.where('certificacionId').anyOf(certIds).toArray() : [])
      setConceptos((await db.conceptosNormativa.where('obraId').equals(id).toArray()).filter((c) => !c.deleted))
    })()
    return () => { alive = false }
  }, [id])

  const resumen = obra ? resumirObra(obra, partidas, suplementos, certs, lineas, conceptos) : null
  const saldos = calcularSaldos(partidas, lineas) as SaldoPartidaView[]
  const alertas = resumirAlertas(saldos)
  const comparNorm: ComparacionNormativa | undefined = conceptos.length
    ? compararNormativa(conceptos, certs.reduce((a, c) => a + c.montoCUP, 0))
    : undefined

  if (!obra || !resumen) {
    return (
      <div className="min-h-screen">
        <TopBar title="Hoja de resumen" onBack={() => navigate(`/obras/${id}`)} />
        <p className="text-center text-slate-400 py-20">Obra no encontrada.</p>
      </div>
    )
  }

  const ordenados = [...conceptos].sort((a, b) => a.numero.localeCompare(b.numero, undefined, { numeric: true }))
  const totalTabla = ordenados.reduce((a, c) => a + c.importeCUP, 0)
  const hoy = new Date().toLocaleDateString('es-CU', { day: '2-digit', month: 'long', year: 'numeric' })
  const certsOrdenadas = [...certs].sort((a, b) => a.numero - b.numero)

  return (
    <div className="min-h-screen">
      <TopBar title="Hoja de resumen" onBack={() => navigate(`/obras/${id}`)} />
      <main className="px-4 md:px-8 pb-16 max-w-5xl mx-auto">
        {/* Toolbar de acciones — se oculta al imprimir */}
        <div className="no-print glass flex flex-wrap items-center justify-between gap-3 p-4 mb-5 fade-up">
          <div>
            <h2 className="font-extrabold">Hoja de resumen · {obra.nombre}</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Pulsa «Imprimir» y elige «Guardar como PDF» para llevarla a archivo, o imprime en papel para el expediente.
            </p>
          </div>
          <div className="flex gap-2">
            <button className="btn-primary" onClick={() => window.print()}>
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M6 9V2h12v7"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="8" rx="1"/></svg>
              Imprimir / PDF
            </button>
            <button className="btn-ghost" onClick={() => navigate(`/obras/${id}`)}>← Volver a la obra</button>
          </div>
        </div>

        {/* ===== Hoja en tema papel ===== */}
        <article className="reporte-hoja rep-card" style={{ padding: '1.5rem' }}>
          {/* Cabecera del informe */}
          <header className="flex items-start justify-between gap-4" style={{ borderBottom: '2px solid #0f172a', paddingBottom: 12, marginBottom: 16 }}>
            <div>
              <h1 className="text-2xl font-extrabold" style={{ color: '#0f172a', margin: 0 }}>Hoja de resumen de obra</h1>
              <p className="text-sm" style={{ color: '#475569', marginTop: 4 }}>
                {obra.nombre} · Constructor: {obra.constructor} · Contrato {obra.numeroContrato}
                {obra.codigoObra && <> · Código {obra.codigoObra}</>}
              </p>
            </div>
            <div className="text-right text-xs" style={{ color: '#64748b' }}>
              <p style={{ margin: 0 }}>Emitido: {hoy}</p>
              <p style={{ margin: '2px 0 0' }}>{saldos.length} actividades · {certs.length} certificaciones</p>
            </div>
          </header>

          {/* Bloque 1: presupuesto vs certificación */}
          <section className="rep-card" style={{ marginBottom: 14 }}>
            <h2 className="text-sm font-extrabold uppercase tracking-wider" style={{ color: '#334155', margin: '0 0 8px' }}>Presupuesto y ejecución</h2>
            <table className="rep-tabla">
              <tbody>
                <tr><td>Presupuesto de contrato</td><td className="num">{money(resumen.presupuestoContratoCUP)} CUP</td></tr>
                <tr><td>Suplementos</td><td className="num">{money(resumen.presupuestoSuplementosCUP)} CUP</td></tr>
                <tr><td><strong>Presupuesto total</strong></td><td className="num"><strong>{money(resumen.presupuestoTotalCUP)} CUP</strong></td></tr>
                <tr><td>· Renglones certificables (RC/UO)</td><td className="num">{money(resumen.presupuestoRenglonesCUP)} CUP</td></tr>
                <tr><td>· Suministros (materiales)</td><td className="num">{money(resumen.presupuestoSuministrosCUP)} CUP</td></tr>
                <tr><td>Certificado acumulado</td><td className="num">{money(resumen.certificadoAcumuladoCUP)} CUP</td></tr>
                <tr><td>· Certificado en renglones</td><td className="num">{money(resumen.certificadoRenglonesCUP)} CUP</td></tr>
                <tr><td>· Certificado en suministros</td><td className="num">{money(resumen.certificadoSuministrosCUP)} CUP</td></tr>
                <tr>
                  <td><strong>{resumen.saldoPorCertificarCUP >= 0 ? 'Saldo por certificar' : 'Exceso sobre presupuesto'}</strong></td>
                  <td className={`num ${resumen.saldoPorCertificarCUP >= 0 ? '' : ''}`}>
                    <strong>{money(Math.abs(resumen.saldoPorCertificarCUP))} CUP</strong>
                  </td>
                </tr>
                <tr><td>% ejecutado del presupuesto</td><td className="num">{pct(resumen.pctEjecutado)}</td></tr>
              </tbody>
            </table>
          </section>

          {/* Bloque 2: alertas (excesos + al límite) */}
          <section className="rep-card" style={{ marginBottom: 14 }}>
            <h2 className="text-sm font-extrabold uppercase tracking-wider" style={{ color: '#334155', margin: '0 0 8px' }}>Control de techos por actividad</h2>
            {alertas.excedidas.length === 0 && alertas.alLimite.length === 0 ? (
              <p className="text-sm" style={{ color: '#047857' }}>✓ Todas las actividades están dentro de sus volúmenes contratados.</p>
            ) : (
              <div style={{ overflowX: 'auto' }}>
                <table className="rep-tabla" style={{ minWidth: 640 }}>
                  <thead>
                    <tr><th>Estado</th><th>Código</th><th>Descripción</th><th className="num">Contratado</th><th className="num">Certificado</th><th className="num">Diferencia</th><th className="num">Valor (CUP)</th></tr>
                  </thead>
                  <tbody>
                    {alertas.excedidas.map((s) => (
                      <tr key={s.partidaId}>
                        <td><span className="rep-pill rep-pill-excedida">EXCEDIDA</span></td>
                        <td style={{ fontFamily: 'monospace' }}>{s.codigo}</td>
                        <td>{s.descripcion}</td>
                        <td className="num">{qty(s.contratado)} {s.um}</td>
                        <td className="num">{qty(s.certificadoAcumulado)}</td>
                        <td className="num" style={{ color: '#b91c1c', fontWeight: 700 }}>+{qty(s.certificadoAcumulado - s.contratado)}</td>
                        <td className="num" style={{ color: '#b91c1c', fontWeight: 700 }}>{money(Math.max(0, s.importeCertificado - s.importeContratado))}</td>
                      </tr>
                    ))}
                    {alertas.alLimite.map((s) => (
                      <tr key={s.partidaId}>
                        <td><span className="rep-pill rep-pill-limite">AL LÍMITE</span></td>
                        <td style={{ fontFamily: 'monospace' }}>{s.codigo}</td>
                        <td>{s.descripcion}</td>
                        <td className="num">{qty(s.contratado)} {s.um}</td>
                        <td className="num">{qty(s.certificadoAcumulado)}</td>
                        <td className="num" style={{ color: '#b45309' }}>−{qty(Math.max(0, s.saldoCantidad))}</td>
                        <td className="num" style={{ color: '#b45309' }}>{money(Math.max(0, s.importeSaldo))}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          {/* Bloque 3: tabla de saldos completa */}
          <section className="rep-card" style={{ marginBottom: 14 }}>
            <h2 className="text-sm font-extrabold uppercase tracking-wider" style={{ color: '#334155', margin: '0 0 8px' }}>
              Saldos por actividad ({saldos.length})
            </h2>
            <div style={{ overflowX: 'auto' }}>
              <table className="rep-tabla" style={{ minWidth: 860 }}>
                <thead>
                  <tr>
                    <th>Código</th><th>Descripción</th><th>UM</th><th>Etapa</th>
                    <th className="num">Contratado</th><th className="num">Certificado</th>
                    <th className="num">Saldo</th><th className="num">% Ejec.</th><th className="num">Importe saldo (CUP)</th><th>Estado</th>
                  </tr>
                </thead>
                <tbody>
                  {saldos.map((s) => {
                    const est = estadoActividad(s)
                    return (
                      <tr key={s.partidaId}>
                        <td style={{ fontFamily: 'monospace' }}>{s.codigo}</td>
                        <td>{s.descripcion}</td>
                        <td>{s.um}</td>
                        <td style={{ maxWidth: 160, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={s.etapa}>{s.etapa}</td>
                        <td className="num">{qty(s.contratado)}</td>
                        <td className="num">{qty(s.certificadoAcumulado)}</td>
                        <td className="num">{qty(s.saldoCantidad)}</td>
                        <td className="num">{pct(s.pctEjecutado)}</td>
                        <td className="num">{money(s.importeSaldo)}</td>
                        <td>
                          {est === 'Excedida' ? <span className="rep-pill rep-pill-excedida">EXCEDIDA</span>
                            : est === 'Al límite' ? <span className="rep-pill rep-pill-limite">AL LÍMITE</span>
                            : <span className="rep-pill rep-pill-saldo">SALDO</span>}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
                <tfoot>
                  {(() => {
                    const t = saldos.reduce((a, s) => ({
                      cant: a.cant + s.contratado, cert: a.cert + s.certificadoAcumulado,
                      ic: a.ic + s.importeContratado, ice: a.ice + s.importeCertificado, is: a.is + s.importeSaldo,
                    }), { cant: 0, cert: 0, ic: 0, ice: 0, is: 0 })
                    return (
                      <tr>
                        <td colSpan={4}>TOTAL · {saldos.length} actividades</td>
                        <td className="num">{qty(t.cant)}</td>
                        <td className="num">{qty(t.cert)}</td>
                        <td className="num">{qty(t.cant - t.cert)}</td>
                        <td className="num">{pct(t.ic > 0 ? (t.ice / t.ic) * 100 : 0)}</td>
                        <td className="num">{money(t.is)}</td>
                        <td />
                      </tr>
                    )
                  })()}
                </tfoot>
              </table>
            </div>
          </section>

          {/* Bloque 4: certificaciones presentadas */}
          {certsOrdenadas.length > 0 && (
            <section className="rep-card" style={{ marginBottom: 14 }}>
              <h2 className="text-sm font-extrabold uppercase tracking-wider" style={{ color: '#334155', margin: '0 0 8px' }}>
                Certificaciones presentadas ({certsOrdenadas.length})
              </h2>
              <div style={{ overflowX: 'auto' }}>
                <table className="rep-tabla" style={{ minWidth: 720 }}>
                  <thead>
                    <tr><th>Nº</th><th>Periodo</th><th>Registrada</th><th className="num">Valor total (CUP)</th><th className="num">Renglones</th><th className="num">Suministros</th><th className="num">En exceso</th><th className="num">Valor exceso</th></tr>
                  </thead>
                  <tbody>
                    {certsOrdenadas.map((c) => (
                      <tr key={c.id}>
                        <td style={{ fontFamily: 'monospace' }}>{c.numero}</td>
                        <td>{c.periodo}</td>
                        <td>{fecha(c.fechaRegistro)}</td>
                        <td className="num">{money(c.montoCUP)}</td>
                        <td className="num">{money(c.montoRenglonesCUP)}</td>
                        <td className="num">{money(Math.max(0, c.montoCUP - c.montoRenglonesCUP))}</td>
                        <td className="num" style={c.analisis.nActividadesExceso > 0 ? { color: '#b91c1c', fontWeight: 700 } : undefined}>
                          {c.analisis.nActividadesExceso}
                        </td>
                        <td className="num">{money(c.analisis.valorExcesoCUP)}</td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr>
                      <td colSpan={3}>TOTAL</td>
                      <td className="num">{money(resumen.certificadoAcumuladoCUP)}</td>
                      <td className="num">{money(resumen.certificadoRenglonesCUP)}</td>
                      <td className="num">{money(resumen.certificadoSuministrosCUP)}</td>
                      <td />
                      <td className="num">{money(resumen.valorTotalExcesosCUP)}</td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            </section>
          )}

          {/* Bloque 5: normativa (si está importada) */}
          {ordenados.length > 0 && (
            <section className="rep-card" style={{ marginBottom: 14 }}>
              <h2 className="text-sm font-extrabold uppercase tracking-wider" style={{ color: '#334155', margin: '0 0 8px' }}>
                Tabla resumen normativa del constructor ({ordenados.length} conceptos)
              </h2>
              <table className="rep-tabla">
                <thead><tr><th>No.</th><th>Concepto</th><th className="num">Importe (CUP)</th><th className="num">% de la tabla</th></tr></thead>
                <tbody>
                  {ordenados.map((c) => (
                    <tr key={c.id} style={c.numero === '17' ? { background: '#f0f9ff' } : undefined}>
                      <td style={{ fontFamily: 'monospace' }}>{c.numero}</td>
                      <td>{c.descripcion}</td>
                      <td className="num">{money(c.importeCUP)}</td>
                      <td className="num">{pct(totalTabla > 0 ? (c.importeCUP / totalTabla) * 100 : 0)}</td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr><td colSpan={2}>TOTAL DE LA TABLA RESUMEN</td><td className="num">{money(totalTabla)}</td><td className="num">100%</td></tr>
                </tfoot>
              </table>
              {comparNorm && (
                <p className="text-sm" style={{ margin: '10px 0 0', color: comparNorm.pasado ? '#b91c1c' : '#047857', fontWeight: 600 }}>
                  Control del Precio del Servicio (concepto 17): tope {money(comparNorm.valorNormativaCUP)} CUP · certificado acumulado{' '}
                  {money(comparNorm.valorAcumuladoCUP)} CUP ·{' '}
                  {comparNorm.pasado
                    ? `PASADO por ${money(comparNorm.diferenciaCUP)} CUP`
                    : `quedan ${money(-comparNorm.diferenciaCUP)} CUP`}
                </p>
              )}
            </section>
          )}

          <footer className="text-xs" style={{ color: '#94a3b8', borderTop: '1px solid #e2e8f0', paddingTop: 10, marginTop: 4 }}>
            Generado por Control de Obra Cuba · {obra.nombre} · {hoy}. Cifras en CUP. Los techos por código RC incluyen contrato + todos los suplementos vivos.
          </footer>
        </article>
      </main>
    </div>
  )
}
