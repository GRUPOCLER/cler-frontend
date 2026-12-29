import { Fragment, useState } from 'react'
import { api, esJefe } from './api.js'
import { pesos, num, pct, nombrePeriodo, useFiltros, useDatos, useRetardo, SelMes, FiltroVendedor, Segmentos, EstadoCumplimiento, descargarCsv, Cargando, Vacio, Fallo, Kpi, FiltroNotas } from './ui.jsx'
import { Titular, Intro, Chips, Bullet } from './Graficas.jsx'

function Fila({ nombre, f, equipo, sangria }) {
  return (
    <tr className={equipo ? 'vt-zona' : ''}>
      <td style={sangria ? { paddingLeft: 28 } : undefined}>{nombre}</td>
      <td className="cl-num">{f.meta != null ? pesos(f.meta) : <span className="cl-muted">Sin meta</span>}</td>
      <td className="cl-num">{pesos(f.venta)}</td>
      <td className="cl-num">{num(f.piezas)}</td>
      <td><div className="vt-celda-cumpl"><span className="cl-dato">{pct(f.cumplimiento)}</span><EstadoCumplimiento valor={f.cumplimiento} /></div><Bullet valor={f.venta} meta={f.meta} /></td>
      <td className="cl-num">{pct(f.cumplimiento_sin_marcado)}</td>
      <td className="cl-num">{f.faltante != null ? pesos(f.faltante) : '-'}</td>
    </tr>
  )
}

export default function Cumplimiento() {
  const [f0, setF] = useFiltros()
  const periodo = f0.b, setPeriodo = x => setF({ b: x })
  const [notas, setNotas] = useState(true)
  const [ver, setVer] = useState('vendedor')
  const ped = useRetardo({ p: periodo, v: f0.v.trim(), e: f0.e, i: f0.i })
  const { datos, error, cargando, reintentar } = useDatos(() => api.cumplimiento(ped.p, ped.v || undefined, ped.e || undefined, notas), [ped.p, ped.v, ped.e, ped.i, notas])

  const filas = datos?.filas || []
  const filasCsv = (datos?.equipos || []).flatMap(e => e.vendedores.map(f => ({ ...f, equipo: e.equipo })))
  const meta = filas.reduce((s, f) => s + (f.meta || 0), 0)
  const venta = filas.reduce((s, f) => s + f.venta, 0)
  const marcado = filas.reduce((s, f) => s + f.monto_marcado, 0)
  const conMeta = meta > 0
  const ventaConMeta = filas.filter(f => f.meta).reduce((a, f) => a + f.venta, 0)   // el cumplimiento solo compara a quienes tienen meta
  const sinMeta = venta - ventaConMeta
  const excl = Object.entries(datos?.excluido || {})
  const conM = [...filas].filter(f => f.meta).sort((a, b) => b.cumplimiento - a.cumplimiento)
  const rez = conM.filter(f => f.cumplimiento < 0.8)
  const titular = datos && filas.length > 0 && (conMeta
    ? `${nombrePeriodo(periodo)}: ${pct(ventaConMeta / meta)} de la meta (${pesos(ventaConMeta)} de ${pesos(meta)}). ${ventaConMeta >= meta ? 'Meta cumplida.' : `Faltan ${pesos(meta - ventaConMeta)}.`}${sinMeta > 0.5 ? ` Además hay ${pesos(sinMeta)} de vendedores o canales sin meta.` : ''}${conM.length > 1 ? ` Va al frente ${conM[0].vendedor} (${pct(conM[0].cumplimiento)})${rez.length ? ` y ${rez.length === 1 ? 'está rezagado' : 'están rezagados'} ${rez.slice(0, 3).map(f => f.vendedor).join(', ')}${rez.length > 3 ? ' y otros' : ''}` : ''}.` : ''}`
    : `${nombrePeriodo(periodo)}: ${pesos(venta)} de venta sin IVA. Falta cargar la meta para medir el cumplimiento.`)

  return (
    <div className="vt-stack">
      <div className="cl-pagehead">
        <h1>Cumplimiento de meta</h1>
        {datos && filas.length > 0 && <button className="cl-btn" onClick={() => descargarCsv(`cumplimiento_${periodo}.csv`, [
          { t: 'Equipo', v: f => f.equipo || '' }, { t: 'Vendedor', v: f => f.vendedor }, { t: 'Meta', v: f => f.meta }, { t: 'Venta sin IVA', v: f => f.venta }, { t: 'Piezas', v: f => f.piezas },
          { t: 'Cumplimiento', v: f => f.cumplimiento }, { t: 'Monto de conceptos sin piezas (flete)', v: f => f.monto_marcado },
          { t: 'Cumplimiento sin ese monto', v: f => f.cumplimiento_sin_marcado }, { t: 'Faltante', v: f => f.faltante }], filasCsv)}>Exportar CSV</button>}
      </div>

      <Intro>Qué tanto lleva cada vendedor de su meta del mes. La barra muestra el avance y la marca negra es la meta; el estado siempre va en palabras.</Intro>
      <div className="cl-filters">
        <SelMes id="per" etiqueta="Mes de factura" valor={periodo} onChange={setPeriodo} />
        <FiltroNotas notas={notas} setNotas={setNotas} />
        <FiltroVendedor f={f0} setF={setF} />
        <div className="cl-field"><label>Agrupar por</label><Segmentos etiqueta="Agrupar por" valor={ver} onChange={setVer} opciones={[['vendedor', 'Vendedor'], ['equipo', 'Equipo de ventas']]} /></div>
        <span className="cl-spacer" />
      </div>
      <Chips items={[nombrePeriodo(periodo), f0.e || 'Todos los equipos', f0.v || 'Todos los vendedores', f0.i ? 'Con intercompañías' : null, notas ? 'Notas de crédito restadas' : 'Notas de crédito sin restar', 'Facturas publicadas, sin IVA', cargando && datos ? 'Actualizando...' : null]} />

      {error && <Fallo error={error} onReintentar={reintentar} />}
      {!datos && !error && <Cargando />}
      {datos && filas.length === 0 && <Vacio titulo="Sin ventas en este mes" texto={`No hay facturas publicadas en ${nombrePeriodo(periodo)} con los filtros actuales.`} />}

      {datos && filas.length > 0 && <div className={'vt-stack' + (cargando ? ' vt-atenuado' : '')} aria-busy={cargando}>
        <Titular texto={titular} />
        <div className="cl-kpis">
          <Kpi t="Meta" v={conMeta ? pesos(meta) : '-'} nota={<>{nombrePeriodo(periodo)}</>} />
          <Kpi t="Venta sin IVA" v={pesos(venta)} nota={<>Incluye {pesos(marcado)} de flete u otros sin piezas{conMeta && sinMeta > 0.5 ? `; ${pesos(sinMeta)} sin meta` : ''}</>} />
          <Kpi t="Cumplimiento" v={conMeta ? pct(ventaConMeta / meta) : '-'} nota={<>{conMeta ? <EstadoCumplimiento valor={ventaConMeta / meta} /> : 'Falta cargar la meta'}</>} />
          <Kpi t="Faltante" v={conMeta ? pesos(Math.max(meta - ventaConMeta, 0)) : '-'} nota={<>{conMeta ? `Sin flete: ${pct((ventaConMeta - filas.filter(f => f.meta).reduce((a, f) => a + f.monto_marcado, 0)) / meta)}` : ''}</>} />
        </div>

        <div className="cl-tablewrap">
          <table className="cl-table">
            <thead><tr><th>{ver === 'equipo' ? 'Equipo / vendedor' : 'Vendedor'}</th><th className="cl-num">Meta</th><th className="cl-num">Venta sin IVA</th><th className="cl-num">Piezas</th><th>Cumplimiento</th><th className="cl-num">Sin flete</th><th className="cl-num">Faltante</th></tr></thead>
            <tbody>
              {ver === 'vendedor' && filas.map(f => <Fila key={f.vendedor} nombre={f.vendedor} f={f} />)}
              {ver === 'equipo' && (datos.equipos || []).map(e => (
                <Fragment key={e.equipo}>
                  <Fila nombre={`${e.equipo} (${e.vendedores.length} vendedor${e.vendedores.length === 1 ? '' : 'es'})`} f={e} equipo />
                  {e.vendedores.map(f => <Fila key={e.equipo + f.vendedor} nombre={f.vendedor} f={f} sangria />)}
                </Fragment>))}
            </tbody>
          </table>
        </div>
      </div>}

      {datos && (excl.length > 0 || datos.codigos_sin_categoria.length > 0) && (
        <div className="cl-card">
          <h2>Qué se tomó en cuenta</h2>
          {excl.length > 0 && <>
            <p className="vt-nota">Excluido por reglas ({esJefe() ? 'se administran en Administración' : 'las define tu jefe comercial'}):</p>
            <ul style={{ margin: '4px 0 12px 18px' }}>{excl.map(([k, v]) => <li key={k}>{k}: {v.lineas} línea(s), {pesos(v.monto)}</li>)}</ul>
          </>}
          {datos.codigos_sin_categoria.length > 0 && <p className="vt-nota">Productos vendidos que no están en el catálogo de categorías ({datos.codigos_sin_categoria.length}{datos.codigos_sin_categoria.length >= 50 ? ' o más' : ''}): {datos.codigos_sin_categoria.slice(0, 12).join(', ')}{datos.codigos_sin_categoria.length > 12 ? '...' : ''}</p>}
        </div>
      )}
    </div>
  )
}
