import { Fragment, useState } from 'react'
import { api } from './api.js'
import { pesos, num, pct, useFiltros, useDatos, useRetardo, FiltroVendedor, Segmentos, EstadoCumplimiento, descargarCsv, Cargando, Vacio, Fallo, Kpi, FiltroNotas } from './ui.jsx'
import AcumuladoDetalle, { DIMENSIONES } from './AcumuladoDetalle.jsx'
import { Titular, Intro, Chips, Bullet, Delta, Sparkline, frasVar } from './Graficas.jsx'

const hoyMx = () => new Date().toLocaleDateString('en-CA', { timeZone: 'America/Mexico_City' })
const dia = (iso) => iso ? new Date(iso + 'T12:00:00').toLocaleDateString('es-MX', { day: 'numeric', month: 'short', year: 'numeric' }).replace(/\./g, '') : ''
const sumaDias = (iso, n) => { const d = new Date(iso + 'T12:00:00'); d.setDate(d.getDate() + n); return d.toLocaleDateString('en-CA') }
const finMesAnterior = (iso) => sumaDias(iso.slice(0, 8) + '01', -1)

function Fila({ nombre, f, equipo, sangria, hasta }) {
  const serie = (f.mensual || []).filter(m => m.actual != null && m.mes <= hasta).map(m => m.actual)   // sin el mes del corte si esta a medias
  return (
    <tr className={equipo ? 'vt-zona' : ''}>
      <td style={sangria ? { paddingLeft: 28 } : undefined}>{nombre}</td>
      <td className="cl-num">{pesos(f.venta_ytd)}</td>
      <td className="cl-num">{pesos(f.venta_ytd_anterior)}</td>
      <td><Delta v={f.var} base="Sin año anterior" /></td>
      <td className="cl-num">{f.meta_ytd != null ? pesos(f.meta_ytd) : <span className="cl-muted">Sin meta</span>}</td>
      <td><div className="vt-celda-cumpl"><span className="cl-dato">{pct(f.cumplimiento)}</span><EstadoCumplimiento valor={f.cumplimiento} /></div><Bullet valor={f.venta_ytd} meta={f.meta_ytd} /></td>
      <td className="cl-num">{f.proyeccion != null ? pesos(f.proyeccion) : '-'}</td>
      <td>{serie.length > 1 ? <Sparkline valores={serie} ancho={96} etiqueta={`Venta mensual de ${nombre}`} /> : null}</td>
    </tr>
  )
}

export default function Acumulado() {
  const [f0, setF] = useFiltros()
  const hoy = hoyMx()
  const [corte, setCorte] = useState(hoy)
  const [notas, setNotas] = useState(true)
  const [ver, setVer] = useState('vendedor')
  const ped = useRetardo({ c: corte, v: f0.v.trim(), e: f0.e, i: f0.i })
  const valida = /^\d{4}-\d{2}-\d{2}$/.test(ped.c) && ped.c <= hoy
  const detalle = ver !== 'vendedor' && ver !== 'equipo'
  const { datos: d0, error: e0, cargando: c0, reintentar: r0 } = useDatos(() => api.ytd(ped.c, ped.v || undefined, ped.e || undefined, notas), [ped.c, ped.v, ped.e, ped.i, notas], valida && !detalle)
  const { datos: dd, error: ed, cargando: cd, reintentar: rd } = useDatos(() => api.ytdDetalle(ver, ped.c, ped.v || undefined, ped.e || undefined, notas), [ver, ped.c, ped.v, ped.e, ped.i, notas], valida && detalle)
  const datos = detalle ? null : d0, error = detalle ? ed : e0, cargando = detalle ? cd : c0, reintentar = detalle ? rd : r0

  const filas = datos?.filas || [], t = datos?.total
  const csv = (datos?.equipos || []).flatMap(e => e.vendedores.map(f => ({ ...f, equipo: e.equipo })))
  const conMeta = t?.meta_ytd > 0
  const mesCorte = datos ? +datos.corte.slice(5, 7) : 0
  const finDeMes = datos ? new Date(+datos.corte.slice(0, 4), mesCorte, 0).getDate() === +datos.corte.slice(8) : false
  const hasta = finDeMes ? mesCorte : mesCorte - 1
  const ref = datos ? `el mismo tramo de ${datos.corte_anterior.slice(0, 4)}` : ''
  const titular = t && filas.length > 0 && `Al ${dia(datos.corte)} el grupo lleva ${pesos(t.venta_ytd)} en el año, ${frasVar(t.var, ref)}.`
    + (conMeta ? ` Su meta a la fecha es ${pesos(t.meta_ytd)}: va en ${pct(t.cumplimiento)}.` : ' Falta cargar las metas para medir el cumplimiento.')
    + (t.proyeccion ? ` Al ritmo del año anterior cerraría cerca de ${pesos(t.proyeccion)}.` : '')

  return (
    <div className="vt-stack">
      <div className="cl-pagehead">
        <h1>Acumulado del año</h1>
        {!detalle && datos && filas.length > 0 && <button className="cl-btn" onClick={() => descargarCsv(`acumulado_${datos.corte}.csv`, [
          { t: 'Equipo', v: f => f.equipo || '' }, { t: 'Vendedor', v: f => f.vendedor }, { t: 'Venta YTD', v: f => f.venta_ytd }, { t: 'YTD año anterior', v: f => f.venta_ytd_anterior },
          { t: 'Diferencia', v: f => f.dif }, { t: 'Variación', v: f => f.var }, { t: 'Meta YTD', v: f => f.meta_ytd }, { t: 'Cumplimiento YTD', v: f => f.cumplimiento },
          { t: 'Meta anual', v: f => f.meta_anual }, { t: 'Proyección de cierre', v: f => f.proyeccion }, { t: 'Piezas YTD', v: f => f.piezas_ytd }, { t: 'Piezas YTD año anterior', v: f => f.piezas_ytd_anterior }], csv)}>Exportar CSV</button>}
      </div>

      <Intro>Lo vendido del 1 de enero a la fecha de corte contra el mismo tramo del año pasado. La meta a la fecha suma los meses completos y prorratea el mes del corte por días.</Intro>
      <div className="cl-filters">
        <div className="cl-field"><label htmlFor="corte">Fecha de corte</label><input id="corte" type="date" className="cl-input" value={corte} max={hoy} min="2020-01-01" onChange={e => setCorte(e.target.value)} /></div>
        <div className="cl-field"><label>Atajos</label>
          <div className="cl-segmented" role="group" aria-label="Atajos de fecha">
            <button type="button" aria-pressed={corte === hoy} onClick={() => setCorte(hoy)}>Hoy</button>
            <button type="button" aria-pressed={corte === sumaDias(hoy, -1)} onClick={() => setCorte(sumaDias(hoy, -1))}>Ayer</button>
            <button type="button" aria-pressed={corte === finMesAnterior(hoy)} onClick={() => setCorte(finMesAnterior(hoy))}>Mes pasado</button>
          </div>
        </div>
        <FiltroNotas notas={notas} setNotas={setNotas} />
        <FiltroVendedor f={f0} setF={setF} />
        <div className="cl-field"><label htmlFor="ver">Ver por</label><select id="ver" className="cl-input" value={ver} onChange={e => setVer(e.target.value)}>{DIMENSIONES.map(([k, n]) => <option key={k} value={k}>{n}</option>)}</select></div>
        <span className="cl-spacer" />
      </div>
      <Chips items={[valida ? `1 ene – ${dia(ped.c)}` : null, f0.e || 'Todos los equipos', f0.v || 'Todos los vendedores', f0.i ? 'Con intercompañías' : null, notas ? 'Notas de crédito restadas' : 'Notas de crédito sin restar', 'Facturas publicadas, sin IVA', cargando && datos ? 'Actualizando...' : null]} />

      {!valida && <Vacio titulo="Elige una fecha de corte" texto="Puede ser hoy o cualquier día anterior." />}
      {valida && error && <Fallo error={error} onReintentar={reintentar} />}
      {valida && !datos && !(detalle && dd) && !error && <Cargando />}
      {detalle && dd && <div className={cargando ? 'vt-atenuado' : ''} aria-busy={cargando}><AcumuladoDetalle datos={dd} /></div>}
      {!detalle && datos && filas.length === 0 && <Vacio titulo="Sin ventas en el periodo" texto="No hay facturas publicadas del 1 de enero a la fecha de corte con los filtros actuales." />}

      {!detalle && datos && filas.length > 0 && <div className={'vt-stack' + (cargando ? ' vt-atenuado' : '')} aria-busy={cargando}>
        <Titular texto={titular} />
        <div className="cl-kpis">
          <Kpi t="Venta del año a la fecha" v={pesos(t.venta_ytd)} nota={<>1 ene – {dia(datos.corte)}</>} />
          <Kpi t="Mismo tramo del año anterior" v={pesos(t.venta_ytd_anterior)} nota={<><Delta v={t.var} base="Sin año anterior" /></>} />
          <Kpi t="Meta a la fecha" v={conMeta ? pesos(t.meta_ytd) : '-'} nota={<>{conMeta ? <>Cumplimiento {pct(t.cumplimiento)} <EstadoCumplimiento valor={t.cumplimiento} /></> : 'Falta cargar la meta'}</>} />
          <Kpi t="Cierre proyectado" v={pesos(t.proyeccion)} nota="Con la estacionalidad del año anterior" />
        </div>

        <div className="cl-tablewrap">
          <table className="cl-table">
            <thead><tr><th>{ver === 'equipo' ? 'Equipo / vendedor' : 'Vendedor'}</th><th className="cl-num">Venta YTD</th><th className="cl-num">Año anterior</th><th>Variación</th><th className="cl-num">Meta a la fecha</th><th>Cumplimiento</th><th className="cl-num">Cierre proyectado</th><th>Meses cerrados</th></tr></thead>
            <tbody>
              {ver === 'vendedor' && filas.map(f => <Fila key={f.vendedor} nombre={f.vendedor} f={f} hasta={hasta} />)}
              {ver === 'equipo' && (datos.equipos || []).map(e => (
                <Fragment key={e.equipo}>
                  <Fila nombre={`${e.equipo} (${e.vendedores.length} vendedor${e.vendedores.length === 1 ? '' : 'es'})`} f={e} equipo hasta={hasta} />
                  {e.vendedores.map(f => <Fila key={e.equipo + f.vendedor} nombre={f.vendedor} f={f} sangria hasta={hasta} />)}
                </Fragment>))}
            </tbody>
          </table>
        </div>
        <p className="vt-nota">{datos.criterio} La proyección suma lo vendido a la fecha más lo que se vendió el resto del año anterior, ajustado por el avance de este año; sin año anterior se proyecta por ritmo diario. La primera consulta del día puede tardar más porque lee varios meses de Odoo.</p>
      </div>}
    </div>
  )
}
