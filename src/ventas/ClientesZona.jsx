import { useMemo, useState } from 'react'
import { api } from './api.js'
import { pesos, num, pct, nombrePeriodo, useFiltros, useDatos, useRetardo, SelMes, FiltroVendedor, descargarCsv, Cargando, Vacio, Fallo, Kpi } from './ui.jsx'
import { Titular, Intro, Chips, BarrasH } from './Graficas.jsx'

const ESTADO = { 'Nuevo': 'cl-badge--completado', 'Sin compra': 'cl-badge--error', 'Compra en ambos': 'cl-badge--neutro' }

export default function ClientesZona() {
  const [f0, setF] = useFiltros()
  const { a, b } = f0, vendedor = f0.v
  const setA = x => setF({ a: x }), setB = x => setF({ b: x }), setVendedor = x => setF({ v: x })
  const [filtro, setFiltro] = useState('todos')
  const pedir = useRetardo({ a: f0.a, b: f0.b, v: f0.v.trim(), e: f0.e, i: f0.i })
  const { datos, error, cargando, reintentar } = useDatos(() => api.clientesZona(pedir.a, pedir.b, pedir.v || undefined, pedir.e || undefined), [pedir.a, pedir.b, pedir.v, pedir.e, pedir.i])

  const filas = useMemo(() => (datos?.filas || []).filter(f => filtro === 'todos' || (filtro === 'nuevos' ? f.estado === 'Nuevo' : f.estado === 'Sin compra')), [datos, filtro])
  const zonas = useMemo(() => { const m = {}; filas.forEach(f => (m[f.zona] ||= []).push(f)); return Object.entries(m) }, [filas])
  const r = datos?.resumen

  return (
    <div className="vt-stack">
      <div className="cl-pagehead">
        <h1>Clientes por zona</h1>
        {filas.length > 0 && <button className="cl-btn" onClick={() => descargarCsv(`clientes_zona_${pedir.a}_vs_${pedir.b}.csv`, [
          { t: 'Zona', v: f => f.zona }, { t: 'Cliente', v: f => f.cliente }, { t: 'Estado', v: f => f.estado },
          { t: 'Piezas ' + pedir.a, v: f => f.piezas_a }, { t: 'Piezas ' + pedir.b, v: f => f.piezas_b },
          { t: 'Monto ' + pedir.a, v: f => f.monto_a }, { t: 'Monto ' + pedir.b, v: f => f.monto_b },
          { t: 'Variación', v: f => f.var_monto }, { t: 'Diferencia de monto', v: f => f.dif_monto }], filas)}>Exportar CSV</button>}
      </div>

      <Intro>Qué clientes compraron en cada periodo, agrupados por zona: quiénes son nuevos, quiénes ya no compraron y cuánto cambió cada uno.</Intro>
      <div className="cl-filters">
        <SelMes id="pa" etiqueta="Periodo base" valor={a} onChange={setA} />
        <SelMes id="pb" etiqueta="Periodo a comparar" valor={b} onChange={setB} />
        <FiltroVendedor f={f0} setF={setF} />
        <span className="cl-spacer" />
        <div className="cl-segmented" role="group" aria-label="Mostrar">
          <button type="button" aria-pressed={filtro === 'todos'} onClick={() => setFiltro('todos')}>Todos</button>
          <button type="button" aria-pressed={filtro === 'nuevos'} onClick={() => setFiltro('nuevos')}>Nuevos</button>
          <button type="button" aria-pressed={filtro === 'sin'} onClick={() => setFiltro('sin')}>Sin compra</button>
        </div>
      </div>
      <Chips items={[`${nombrePeriodo(a)} contra ${nombrePeriodo(b)}`, f0.e || 'Todos los equipos', f0.v || 'Todos los vendedores', f0.i ? 'Con intercompañías' : null, filtro === 'nuevos' ? 'Solo nuevos' : filtro === 'sin' ? 'Solo sin compra' : null, cargando && datos ? 'Actualizando...' : null]} />

      {error && <Fallo error={error} onReintentar={reintentar} />}
      {!datos && !error && <Cargando />}

      {r && (() => {
        const all = datos.filas
        const gan = all.filter(f => f.estado === 'Nuevo').reduce((s, f) => s + f.monto_b, 0), per = all.filter(f => f.estado === 'Sin compra').reduce((s, f) => s + f.monto_a, 0)
        return <Titular texto={`${r.clientes_b} clientes compraron en ${nombrePeriodo(pedir.b)} contra ${r.clientes_a} en ${nombrePeriodo(pedir.a)}. ${r.nuevos} nuevo${r.nuevos === 1 ? '' : 's'} aportan ${pesos(gan)}; ${r.sin_compra} sin compra dejaron de comprar ${pesos(per)}.`} />
      })()}

      {r && <div className="cl-kpis">
        <Kpi t={<>Clientes en {nombrePeriodo(pedir.a)}</>} v={r.clientes_a} />
        <Kpi t={<>Clientes en {nombrePeriodo(pedir.b)}</>} v={r.clientes_b} />
        <Kpi t="Nuevos" v={r.nuevos} nota={<>Compraron solo en {nombrePeriodo(pedir.b)}</>} />
        <Kpi t="Sin compra" v={r.sin_compra} nota={<>Compraron solo en {nombrePeriodo(pedir.a)}</>} />
      </div>}

      {datos && filas.length === 0 && <Vacio titulo="Sin clientes para mostrar" texto="Cambia los periodos o el filtro." />}

      {zonas.length > 1 && <div className={cargando ? 'vt-atenuado' : ''}><BarrasH titulo="Venta por zona" etqActual={nombrePeriodo(pedir.b)} etqPrevio={nombrePeriodo(pedir.a)}
        filas={zonas.map(([z, l]) => ({ n: z, valor: l.reduce((s, f) => s + f.monto_b, 0), previo: l.reduce((s, f) => s + f.monto_a, 0) }))} /></div>}

      {filas.length > 0 && (
        <div className={'cl-tablewrap' + (cargando ? ' vt-atenuado' : '')}>
          <table className="cl-table">
            <thead><tr><th>Cliente</th><th>Estado</th><th className="cl-num">Pzs {pedir.a}</th><th className="cl-num">Pzs {pedir.b}</th><th className="cl-num">Monto {pedir.a}</th><th className="cl-num">Monto {pedir.b}</th><th className="cl-num">Variación</th><th className="cl-num">Diferencia</th></tr></thead>
            <tbody>
              {zonas.map(([zona, lista]) => [
                <tr key={'z' + zona} className="vt-zona"><td colSpan={8}>{zona} ({lista.length} cliente{lista.length === 1 ? '' : 's'})</td></tr>,
                ...lista.map(f => (
                  <tr key={zona + f.cliente}>
                    <td>{f.cliente}</td>
                    <td><span className={'cl-badge ' + ESTADO[f.estado]}>{f.estado}</span></td>
                    <td className="cl-num">{num(f.piezas_a)}</td><td className="cl-num">{num(f.piezas_b)}</td>
                    <td className="cl-num">{pesos(f.monto_a)}</td><td className="cl-num">{pesos(f.monto_b)}</td>
                    <td className="cl-num">{f.var_monto == null ? '-' : pct(f.var_monto)}</td>
                    <td className="cl-num">{pesos(f.dif_monto)}</td>
                  </tr>))
              ])}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
