import { useEffect, useState } from 'react'
import { api, esJefe } from './api.js'
import { pesos, num, pct, nombrePeriodo, useFiltros, FiltroVendedor, descargarCsv, Cargando, Vacio, Fallo } from './ui.jsx'

const ESTADO = { 'Nuevo': 'cl-badge--completado', 'Sin compra': 'cl-badge--error', 'Compra en ambos': 'cl-badge--neutro', 'Sin movimiento': 'cl-badge--neutro' }

export default function YaNoAsignados() {
  const [f0, setF] = useFiltros()
  const { a, b } = f0, vendedor = f0.v
  const setA = x => setF({ a: x }), setB = x => setF({ b: x }), setVendedor = x => setF({ v: x })
  const [pedir, setPedir] = useState(null)
  const [datos, setDatos] = useState(null)
  const [error, setError] = useState(null)
  const jefe = esJefe()

  useEffect(() => {
    if (jefe && !pedir) return
    const p = pedir || { a, b, v: '' }
    let vivo = true
    setDatos(null); setError(null)
    api.yaNoAsignados(p.a, p.b, p.v || undefined).then(d => vivo && setDatos(d)).catch(e => vivo && setError(e))
    return () => { vivo = false }
  }, [pedir])

  const pa = pedir?.a || a, pb = pedir?.b || b
  const filas = datos?.filas || []

  return (
    <div className="vt-stack">
      <div className="cl-pagehead">
        <h1>Clientes ya no asignados</h1>
        {filas.length > 0 && <button className="cl-btn" onClick={() => descargarCsv(`ya_no_asignados_${datos.vendedor}_${pa}_vs_${pb}.csv`, [
          { t: 'Zona', v: f => f.zona }, { t: 'Cliente', v: f => f.cliente }, { t: 'Vendedor actual', v: f => f.vendedor_actual }, { t: 'Estado', v: f => f.estado },
          { t: 'Piezas ' + pa, v: f => f.piezas_a }, { t: 'Piezas ' + pb, v: f => f.piezas_b }, { t: 'Monto ' + pa, v: f => f.monto_a }, { t: 'Monto ' + pb, v: f => f.monto_b },
          { t: 'Diferencia', v: f => f.dif_monto }, { t: 'Vendió en ' + pa, v: f => f.vendio_a }, { t: 'Vendió en ' + pb, v: f => f.vendio_b }], filas)}>Exportar CSV</button>}
      </div>
      <p className="cl-hint">Clientes a los que el vendedor les ha vendido alguna vez y que hoy tienen otro vendedor (o ninguno) en Odoo. Los montos suman a todos los vendedores.</p>

      <form className="cl-filters" onSubmit={e => { e.preventDefault(); setPedir({ a, b, v: vendedor.trim() }) }}>
        <div className="cl-field"><label htmlFor="ya">Periodo base</label><input id="ya" type="month" className="cl-input" value={a} onChange={e => e.target.value && setA(e.target.value)} /></div>
        <div className="cl-field"><label htmlFor="yb">Periodo a comparar</label><input id="yb" type="month" className="cl-input" value={b} onChange={e => e.target.value && setB(e.target.value)} /></div>
        <FiltroVendedor f={f0} setF={setF} requerido permitirOtro conEquipo={false} />
        <button className="cl-btn cl-btn--primary">Consultar</button>
      </form>

      {jefe && !pedir && <Vacio titulo="Elige un vendedor" texto="Elige un vendedor de la lista y pulsa Consultar." />}
      {error && <Fallo error={error} />}
      {!datos && !error && (!jefe || pedir) && <Cargando />}

      {datos && datos.zonas.length > 0 && (
        <div className="cl-tablewrap">
          <table className="cl-table">
            <thead><tr><th>Zona</th><th className="cl-num">Clientes</th><th className="cl-num">Activos {pa}</th><th className="cl-num">Activos {pb}</th><th className="cl-num">Pzs {pa}</th><th className="cl-num">Pzs {pb}</th><th className="cl-num">Monto {pa}</th><th className="cl-num">Monto {pb}</th><th className="cl-num">Variación</th></tr></thead>
            <tbody>{datos.zonas.map(z => (
              <tr key={z.zona}><td>{z.zona}</td><td className="cl-num">{z.clientes}</td><td className="cl-num">{z.activos_a}</td><td className="cl-num">{z.activos_b}</td>
                <td className="cl-num">{num(z.piezas_a)}</td><td className="cl-num">{num(z.piezas_b)}</td><td className="cl-num">{pesos(z.monto_a)}</td><td className="cl-num">{pesos(z.monto_b)}</td>
                <td className="cl-num">{z.monto_a ? pct(z.monto_b / z.monto_a - 1) : '-'}</td></tr>))}</tbody>
          </table>
        </div>
      )}

      {datos && filas.length === 0 && <Vacio titulo="Sin clientes para mostrar" texto={`${datos.vendedor} conserva a todos sus clientes.`} />}

      {filas.length > 0 && (
        <div className="cl-tablewrap">
          <table className="cl-table">
            <thead><tr><th>Zona</th><th>Cliente</th><th>Vendedor actual</th><th>Estado</th><th className="cl-num">Monto {pa}</th><th className="cl-num">Monto {pb}</th><th className="cl-num">Diferencia</th><th>Vendió en {nombrePeriodo(pb)}</th></tr></thead>
            <tbody>{filas.map(f => (
              <tr key={f.cliente + f.zona}><td>{f.zona}</td><td>{f.cliente}</td><td>{f.vendedor_actual}</td>
                <td><span className={'cl-badge ' + ESTADO[f.estado]}>{f.estado}</span></td>
                <td className="cl-num">{pesos(f.monto_a)}</td><td className="cl-num">{pesos(f.monto_b)}</td><td className="cl-num">{pesos(f.dif_monto)}</td><td>{f.vendio_b || '-'}</td></tr>))}</tbody>
          </table>
        </div>
      )}
    </div>
  )
}
