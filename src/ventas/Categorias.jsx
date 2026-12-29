import { useState } from 'react'
import { api } from './api.js'
import { pesos, num, pct, nombrePeriodo, descargarCsv, useFiltros, useDatos, useRetardo, SelMes, FiltroVendedor, Cargando, Vacio, Fallo, Kpi } from './ui.jsx'
import { Titular, Intro, Chips, BarrasH, frasVar } from './Graficas.jsx'
import Flujo from './Flujo.jsx'

const ESTADO = { 'Nuevo': 'cl-badge--completado', 'Sin compra': 'cl-badge--error', 'Compra en ambos': 'cl-badge--neutro', 'Sin movimiento': 'cl-badge--neutro' }
const VISTAS = [['divisiones', 'Por división'], ['grupos', 'Por grupo de producto'], ['marcas', 'Por marca'], ['flujo', 'Flujo (Sankey)']]

export default function Categorias() {
  const [f0, setF] = useFiltros()
  const { a, b } = f0, vendedor = f0.v
  const setA = x => setF({ a: x }), setB = x => setF({ b: x }), setVendedor = x => setF({ v: x })
  const [vista, setVista] = useState(() => sessionStorage.getItem('ventas.vistaCat') || 'divisiones')
  const cambiarVista = (v) => { setVista(v); try { sessionStorage.setItem('ventas.vistaCat', v) } catch { /* sin almacenamiento */ } }
  const pedir = useRetardo({ a: f0.a, b: f0.b, v: f0.v.trim(), e: f0.e, i: f0.i })
  const { datos, error, cargando, reintentar } = useDatos(() => api.categorias(pedir.a, pedir.b, pedir.v || undefined, pedir.e || undefined), [pedir.a, pedir.b, pedir.v, pedir.e, pedir.i], vista !== 'flujo')

  const filas = datos?.[vista] || []
  const t = datos?.total
  const conDivision = vista === 'grupos'

  return (
    <div className="vt-stack">
      <div className="cl-pagehead">
        <h1>Ventas por categoría</h1>
        {vista !== 'flujo' && filas.length > 0 && <button className="cl-btn" onClick={() => descargarCsv(`categorias_${vista}_${pedir.a}_vs_${pedir.b}.csv`, [
          ...(conDivision ? [{ t: 'División', v: f => f.division }] : []), { t: 'Nombre', v: f => f.nombre },
          { t: 'Piezas ' + pedir.a, v: f => f.piezas_a }, { t: 'Piezas ' + pedir.b, v: f => f.piezas_b },
          { t: 'Monto ' + pedir.a, v: f => f.monto_a }, { t: 'Monto ' + pedir.b, v: f => f.monto_b },
          { t: 'Variación', v: f => f.var_monto }, { t: '% de la venta', v: f => f.pct_b }], filas)}>Exportar CSV</button>}
      </div>

      <Intro>Qué se vende y en qué se movió contra el periodo base. Elige cómo agrupar; las barras muestran el monto actual y la marca negra lo que se vendió antes.</Intro>
      <div className="cl-filters">
        <SelMes id="ca" etiqueta="Periodo base" valor={a} onChange={setA} />
        <SelMes id="cb" etiqueta="Periodo a comparar" valor={b} onChange={setB} />
        <FiltroVendedor f={f0} setF={setF} />
        <span className="cl-spacer" />
        <div className="cl-segmented" role="group" aria-label="Agrupar por">
          {VISTAS.map(([k, n]) => <button key={k} type="button" aria-pressed={vista === k} onClick={() => cambiarVista(k)}>{n}</button>)}
        </div>
      </div>
      <Chips items={[`${nombrePeriodo(a)} contra ${nombrePeriodo(b)}`, f0.e || 'Todos los equipos', f0.v || 'Todos los vendedores', f0.i ? 'Con intercompañías' : null, cargando && datos && vista !== 'flujo' ? 'Actualizando...' : null]} />

      {vista === 'flujo' && <Flujo periodo={pedir.b} vendedor={pedir.v} equipo={pedir.e} />}
      {vista !== 'flujo' && error && <Fallo error={error} onReintentar={reintentar} />}
      {vista !== 'flujo' && !datos && !error && <Cargando />}

      {vista !== 'flujo' && t && filas.length > 0 && (() => {
        const top = [...filas].sort((x, y) => y.monto_b - x.monto_b)[0]
        const sube = [...filas].filter(x => x.monto_a > 0).sort((x, y) => (y.monto_b - y.monto_a) - (x.monto_b - x.monto_a))
        const g = sube[0], c = sube[sube.length - 1]
        return <Titular texto={`${nombrePeriodo(pedir.b)}: ${pesos(t.monto_b)}, ${frasVar(t.monto_a ? t.monto_b / t.monto_a - 1 : null, nombrePeriodo(pedir.a))}. ${top.nombre} pesa ${pct(top.pct_b)} de la venta.${g && g.monto_b > g.monto_a ? ` Más crece: ${g.nombre} (+${pesos(g.monto_b - g.monto_a)}).` : ''}${c && c !== g && c.monto_b < c.monto_a ? ` Más cae: ${c.nombre} (${pesos(c.monto_b - c.monto_a)}).` : ''}`} />
      })()}

      {vista !== 'flujo' && t && <div className="cl-kpis">
        <Kpi t={<>Venta {nombrePeriodo(pedir.a)}</>} v={pesos(t.monto_a)} />
        <Kpi t={<>Venta {nombrePeriodo(pedir.b)}</>} v={pesos(t.monto_b)} />
        <Kpi t={<>Piezas {nombrePeriodo(pedir.b)}</>} v={num(t.piezas_b)} nota="Sin flete" />
      </div>}

      {vista !== 'flujo' && datos && filas.length === 0 && <Vacio titulo="Sin ventas para mostrar" texto="Cambia los periodos o el vendedor." />}

      {vista !== 'flujo' && filas.length > 0 && <div className={cargando ? 'vt-atenuado' : ''}>
        <BarrasH titulo={`Venta por ${vista === 'marcas' ? 'marca' : vista === 'grupos' ? 'grupo de producto' : 'división'}`} etqActual={nombrePeriodo(pedir.b)} etqPrevio={nombrePeriodo(pedir.a)} total={t.monto_b}
          filas={filas.map(f => ({ n: conDivision ? `${f.nombre} (${f.division})` : f.nombre, valor: f.monto_b, previo: f.monto_a }))} />
      </div>}

      {vista !== 'flujo' && filas.length > 0 && (
        <div className={'cl-tablewrap' + (cargando ? ' vt-atenuado' : '')}>
          <table className="cl-table">
            <thead><tr>{conDivision && <th>División</th>}<th>{conDivision ? 'Grupo' : vista === 'marcas' ? 'Marca' : 'División'}</th><th>Estado</th>
              <th className="cl-num">Pzs {pedir.a}</th><th className="cl-num">Pzs {pedir.b}</th><th className="cl-num">Monto {pedir.a}</th><th className="cl-num">Monto {pedir.b}</th><th className="cl-num">Variación</th><th className="cl-num">% venta</th></tr></thead>
            <tbody>
              {filas.map(f => (
                <tr key={(f.division || '') + f.nombre}>
                  {conDivision && <td>{f.division}</td>}
                  <td>{f.nombre}</td>
                  <td><span className={'cl-badge ' + ESTADO[f.estado]}>{f.estado}</span></td>
                  <td className="cl-num">{num(f.piezas_a)}</td><td className="cl-num">{num(f.piezas_b)}</td>
                  <td className="cl-num">{pesos(f.monto_a)}</td><td className="cl-num">{pesos(f.monto_b)}</td>
                  <td className="cl-num">{f.var_monto == null ? '-' : pct(f.var_monto)}</td>
                  <td className="cl-num">{pct(f.pct_b)}</td>
                </tr>))}
              <tr><td colSpan={conDivision ? 3 : 2}><strong>Total</strong></td>
                <td className="cl-num">{num(t.piezas_a)}</td><td className="cl-num">{num(t.piezas_b)}</td>
                <td className="cl-num">{pesos(t.monto_a)}</td><td className="cl-num">{pesos(t.monto_b)}</td><td /><td className="cl-num">{pct(1)}</td></tr>
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
