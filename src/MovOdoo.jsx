// Reporte interno (solo lectura): historial de movimientos de Odoo por SKU, para revisar cómo se remueve la mercancía.
import { useState } from 'react'
import * as api from './api'
import { fechaHora, nf } from './util'

const iso = (s) => (s ? String(s).replace(' ', 'T') + 'Z' : '')
const hoy = () => new Date().toISOString().slice(0, 10)
const hace = (d) => new Date(Date.now() - d * 864e5).toISOString().slice(0, 10)

export default function MovOdoo({ toast }) {
  const [sku, setSku] = useState('')
  const [desde, setDesde] = useState(hace(30))
  const [hasta, setHasta] = useState(hoy())
  const [r, setR] = useState(null)
  const [cargando, setCargando] = useState(false)
  const [solo, setSolo] = useState('salidas')

  async function buscar(e) {
    e && e.preventDefault()
    if (!sku.trim()) return
    setCargando(true); setR(null)
    try { setR(await api.movOdoo(sku.trim(), desde, hasta)) }
    catch (err) { toast && toast(err.message || 'No se pudo consultar Odoo', 'error') }
    finally { setCargando(false) }
  }

  const filas = r ? r.movimientos.filter(m => solo === 'todo' || m.orig_int) : []
  return (
    <div className="contenedor">
      <div className="panel">
        <div className="panel-titulo">Movimientos de Odoo</div>
        <p className="an-nota">Solo lectura. Reconstruye las existencias por ubicación y marca las salidas que tomaron de una ubicación mientras otra anterior en la nomenclatura todavía tenía mercancía (se debe agotar una ubicación antes de pasar a la siguiente).</p>
        <form className="cg-barra" onSubmit={buscar}>
          <input className="inp" placeholder="SKU completo" value={sku} onChange={e => setSku(e.target.value)} />
          <input className="inp" type="date" value={desde} onChange={e => setDesde(e.target.value)} />
          <input className="inp" type="date" value={hasta} onChange={e => setHasta(e.target.value)} />
          <button className="btn-principal" disabled={cargando || !sku.trim()}>{cargando ? 'Consultando…' : 'Consultar'}</button>
        </form>
      </div>

      {r && (
        <>
          <div className="panel">
            <div className="panel-titulo">{r.sku} · {r.descripcion}</div>
            <div className="cg-nota">
              {nf(r.resumen.salidas)} salidas en el periodo · <b>{nf(r.resumen.avisos)}</b> con aviso · historia revisada: {r.ventana_dias} días
              {r.truncado && ' · se muestran solo los últimos 5,000 movimientos'}
            </div>
            {r.resumen.por_ubicacion && r.resumen.por_ubicacion.length > 0 && (
              <p className="an-nota">Salió de: {r.resumen.por_ubicacion.map(([u, q]) => `${u} (${nf(q)})`).join(' · ')}</p>
            )}
            {r.existencias.length > 0 && (
              <>
                <div className="panel-titulo">Existencia calculada por ubicación (en orden de nomenclatura)</div>
                <table className="tabla">
                  <thead><tr><th>Ubicación</th><th>Cantidad</th></tr></thead>
                  <tbody>{r.existencias.map(x => <tr key={x.ubicacion}><td className="cg-mono">{x.ubicacion}</td><td>{nf(x.cantidad)}</td></tr>)}</tbody>
                </table>
              </>
            )}
          </div>

          {((r.rehabilitados && r.rehabilitados.length > 0) || (r.rehab_movimientos && r.rehab_movimientos.length > 0)) && (
            <div className="panel">
              <div className="panel-titulo">Rehabilitados (ubicación asignada en la plataforma, fuera de Odoo)</div>
              {r.rehabilitados.length > 0 && (
                <table className="tabla">
                  <thead><tr><th>Folio</th><th>Serie</th><th>Clase</th><th>Estado</th><th>Ubicación</th><th>Asignada desde</th><th>Por / cuándo</th></tr></thead>
                  <tbody>{r.rehabilitados.map(e => (
                    <tr key={e.folio}><td>{e.folio}</td><td>{e.serie}</td><td>{e.grado}</td><td>{e.estado}</td><td className="cg-mono">{e.ubicacion}</td>
                      <td>{e.asignada_desde}</td><td>{e.asignada_por}{e.asignada_en && <div className="an-nota">{fechaHora(e.asignada_en)}</div>}</td></tr>
                  ))}</tbody>
                </table>
              )}
              {r.rehab_movimientos.length > 0 && (
                <>
                  <div className="panel-titulo">Movimientos de Rehabilitados en el periodo</div>
                  <table className="tabla">
                    <thead><tr><th>Fecha</th><th>Folio</th><th>Acción</th><th>Detalle</th><th>Usuario</th></tr></thead>
                    <tbody>{r.rehab_movimientos.map((m, i) => <tr key={i}><td>{fechaHora(m.fecha)}</td><td>{m.folio}</td><td>{m.accion}</td><td>{m.detalle}</td><td>{m.usuario}</td></tr>)}</tbody>
                  </table>
                </>
              )}
            </div>
          )}

          {r.documentos && r.documentos.length > 0 && (
            <div className="panel">
              <div className="panel-titulo">Por OV: de dónde se tomó</div>
              <table className="tabla">
                <thead><tr><th>Fecha</th><th>Documento</th><th>OV / cliente</th><th>Ubicaciones usadas (en orden)</th><th>Avisos</th></tr></thead>
                <tbody>{r.documentos.map(d => (
                  <tr key={d.documento}><td>{fechaHora(iso(d.fecha))}</td><td>{d.documento}</td><td>{d.ov}{d.cliente && <div className="an-nota">{d.cliente}</div>}</td>
                    <td className="cg-mono">{d.ubicaciones.map(([u, q]) => `${u} (${nf(q)})`).join(' → ')}</td>
                    <td>{d.avisos > 0 ? <span className="chip">{d.avisos}</span> : <span className="chip chip-ok">0</span>}</td></tr>
                ))}</tbody>
              </table>
            </div>
          )}

          <div className="panel">
            <div className="seg-ctl">
              <button type="button" className={solo === 'salidas' ? 'activo' : ''} onClick={() => setSolo('salidas')}>Salidas</button>
              <button type="button" className={solo === 'todo' ? 'activo' : ''} onClick={() => setSolo('todo')}>Todos los movimientos</button>
            </div>
            {filas.length === 0 ? <div className="vacio">Sin movimientos en este periodo</div> : (
              <table className="tabla">
                <thead><tr><th>Fecha</th><th>Tipo</th><th>Cant.</th><th>Origen</th><th>Destino</th><th>Documento</th><th>OV / cliente</th><th>Revisión</th></tr></thead>
                <tbody>
                  {filas.map(m => (
                    <tr key={m.id}>
                      <td>{fechaHora(iso(m.fecha))}</td><td>{m.tipo}</td><td>{nf(m.cantidad)}</td>
                      <td className="cg-mono">{m.origen}</td>
                      <td className="cg-mono">{m.destino}</td><td>{m.picking}</td><td>{m.ov}{m.cliente && <div className="an-nota">{m.cliente}</div>}</td>
                      <td>
                        {m.aviso === 'otra_mas_antigua' && <span className="chip">Antes debía agotar {m.antes_en} (tenía {nf(m.antes_cant)})</span>}
                        {m.aviso === 'sin_existencia' && <span className="chip">Sin existencia calculada (historia incompleta)</span>}
                        {!m.aviso && m.orig_int && <span className="chip chip-ok">Sin observaciones</span>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </>
      )}
    </div>
  )
}
