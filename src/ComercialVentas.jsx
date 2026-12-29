// Ventas y Seguimiento: precios de venta (por código y por grupo de producto), valor por tarima y venta de rehabilitados.
// El ingreso, la validación y el inventario viven en Rehabilitados; aquí se asignan precios y se comercializa.
import React, { useEffect, useState, useCallback, useMemo } from 'react'
import * as api from './api'
import { Modal } from './compartido'
import { fh, dinero } from './InvUI'
import { nf } from './util'
import { Grado, GRADOS } from './Rehab.jsx'

const com = api.com
const DOC_TIPOS = { factura: 'Factura', nota_venta: 'Nota de venta' }
const Err = ({ t }) => t ? <div className="ov-aviso ov-aviso--mal" role="alert">{t}</div> : null
const Cargando = () => <div className="cargando">Cargando...</div>

export function PreciosCodigo({ toast }) {
  const [d, setD] = useState(null)
  const [err, setErr] = useState('')
  const [grado, setGrado] = useState('')
  const [ocupado, setOcupado] = useState(false)
  const cargar = useCallback(() => com.get('/lista-precios?grado=' + encodeURIComponent(grado)).then(setD).catch(e => setErr(e.message)), [grado])
  useEffect(() => { cargar() }, [cargar])
  if (err) return <Err t={err} />
  if (!d) return <Cargando />
  const actualizar = async () => {
    setOcupado(true)
    try {
      const r = await com.post('/costos/actualizar', {})
      if (r.ok) toast(`Costos actualizados desde Odoo (${r.con_costo} con costo, ${r.sin_costo} sin costo)`, 'ok'); else toast(r.error || 'No se pudo consultar Odoo', 'error')
      cargar()
    } catch (e) { toast(e.message, 'error') } finally { setOcupado(false) }
  }
  const m = d.descuentos || {}
  const reglas = GRADOS.filter(g => m[g] != null && m[g] >= 0).map(g => `${g}: −${m[g]}%`).join(' · ')
  return (
    <section className="panel">
      <div className="ov-lista-cab"><div className="panel-titulo" style={{ margin: 0 }}>Precios de rehabilitados (costo de Odoo + margen)</div>
        <span className="ov-acc">
          <button className="btn-sec" onClick={() => com.listaPrecios(grado).catch(e => toast(e.message, 'error'))}>Descargar Excel</button>
          <button className="btn-sec" disabled={ocupado} onClick={actualizar}>{ocupado ? 'Consultando Odoo...' : 'Actualizar costos de Odoo'}</button>
        </span></div>
      <div className="sub-pag">El precio ya no se captura: se parte de la lista costo + 15 (costo ÷ 0.85, sin IVA) y se le quita el descuento de la clasificación ({reglas || 'sin descuentos definidos'}). Si queda por debajo del costo se usa costo + 1 % (costo ÷ 0.99). El resultado termina en 5 o 9. Los descuentos por clasificación y el de tarima completa se cambian en Reglas. Los costos se guardan y se renuevan solos cada 12 horas.{d.costos_actualizado ? ` Última lectura de Odoo: ${fh(d.costos_actualizado)}.` : ''}</div>
      {!d.odoo_conectado && <div className="ov-aviso">Sin conexión a Odoo: se usan los últimos costos guardados.</div>}
      {d.odoo_conectado && d.sin_odoo > 0 && <div className="ov-aviso">{d.sin_odoo} código(s) no se encontraron en Odoo (se muestra la descripción de Servicio, marcada con *). Revisa que el modelo coincida con la referencia interna del producto.</div>}
      <div className="reh-fila">
        <select className="inp" value={grado} onChange={e => setGrado(e.target.value)} aria-label="Clasificación"><option value="">Todas las clasificaciones</option>{GRADOS.map(g => <option key={g} value={g}>{g}</option>)}</select>
        <span className="an-nota">{d.filas.length} renglones · {d.sin_precio} sin precio</span>
      </div>
      <div className="lista-scroll"><table className="tabla"><thead><tr><th>Código</th><th>Descripción</th><th>Cantidad</th><th>Clasificación</th><th>Costo (Odoo)</th><th>Descuento</th><th>Precio sin IVA</th><th>IVA</th><th>Precio con IVA</th></tr></thead>
        <tbody>
          {d.filas.map(f => (
            <tr key={f.codigo + '|' + f.clasificacion}><td className="an-folio">{f.codigo}</td><td>{f.descripcion}{!f.en_odoo && d.odoo_conectado ? ' *' : ''}</td><td>{nf(f.cantidad)}</td><td><Grado g={f.clasificacion} /></td>
              <td>{f.costo != null ? mx(f.costo) : <span className="an-nota">sin costo en Odoo</span>}</td>
              <td>{f.descuento != null ? '−' + f.descuento + '%' : <span className="an-nota">{f.origen === 'manual' ? 'precio anterior' : 'sin descuento'}</span>}</td>
              <td>{f.precio_efectivo != null ? <b>{mx(f.precio_efectivo)}</b> : <span className="chip chip-warn">sin precio</span>}</td>
              <td>{f.iva != null ? Math.round(f.iva * 100) + '%' : '-'}</td><td>{f.precio_con_iva != null ? mx(f.precio_con_iva) : '-'}</td></tr>
          ))}
          {d.filas.length === 0 && <tr><td colSpan="9" className="an-nota">No hay equipos validados en almacén.</td></tr>}
        </tbody></table></div>
    </section>
  )
}

const socs = (arr) => [...new Set(arr.map(x => x.unidad_negocio || x.unidad).filter(Boolean))]
const Soc = ({ arr }) => { const l = socs(arr); return l.length ? <span className="chip chip-raiker" title="Sociedad dueña">{l.join(' / ')}</span> : arr.length ? <span className="chip chip-warn" title="Se asigna después; sin ella no se puede vender">Sin sociedad</span> : null }
const mx = (n) => '$ ' + new Intl.NumberFormat('es-MX', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(n || 0)
const pct = (v) => { const n = parseFloat(String(v ?? '').replace(',', '.')); return isNaN(n) ? 0 : Math.min(100, Math.max(0, n)) }

// valor de cada tarima a precio de lista; llevarse la tarima completa lleva el descuento de las Reglas (sin captura)
export function ValorTarimas() {
  const [d, setD] = useState(null)
  const [err, setErr] = useState('')
  const [q, setQ] = useState('')
  useEffect(() => { com.get('/valor-tarimas').then(setD).catch(e => setErr(e.message)) }, [])
  if (err) return <Err t={err} />
  if (!d) return <Cargando />
  const filas = d.filas.filter(t => !q || (t.tarima || 'sin tarima').toLowerCase().includes(q.toLowerCase()))
  const tot = filas.reduce((a, t) => a + t.valor, 0)
  const totD = filas.reduce((a, t) => a + t.valor_con_descuento, 0)
  return (
    <>
      <div className="sub-pag">Valor de cada tarima a precio de lista (costo de Odoo + margen de cada equipo). Si se compra la tarima completa se aplica {d.descuento_tarima}% sobre el total de la tarima; ese porcentaje se cambia en Reglas.</div>
      <div className="reh-fila">
        <input className="inp" placeholder="Buscar tarima" value={q} onChange={e => setQ(e.target.value)} aria-label="Buscar tarima" />
        <span className="an-nota">{filas.length} tarima(s) · lista {mx(tot)} · tarimas completas <b>{mx(totD)}</b></span>
      </div>
      <div className="lista-scroll"><table className="tabla"><thead><tr><th>Tarima</th><th>Sociedad</th><th>Equipos</th><th>Ubicación</th><th>Valor de lista</th><th>Tarima completa (−{d.descuento_tarima}%)</th></tr></thead>
        <tbody>
          {filas.map(t => (
            <tr key={t.tarima || '_'}><td className="an-folio">{t.tarima || 'Sin tarima'}</td><td>{(t.unidades || []).join(' / ') || '-'}</td><td>{nf(t.equipos)}</td><td>{t.ubicaciones.join(', ') || '-'}</td>
              <td>{mx(t.valor)}{t.sin_precio > 0 && <span className="an-nota"> · {t.sin_precio} sin precio</span>}</td>
              <td>{t.tarima ? <><b>{mx(t.valor_con_descuento)}</b><span className="an-nota"> (−{mx(t.valor - t.valor_con_descuento)})</span></> : <span className="an-nota">sin tarima: sin descuento</span>}</td></tr>
          ))}
          {filas.length === 0 && <tr><td colSpan="6" className="an-nota">No hay tarimas validadas en almacén.</td></tr>}
        </tbody></table></div>
    </>
  )
}

function HistorialPrecios() {
  const [d, setD] = useState(null)
  const [err, setErr] = useState('')
  const [q, setQ] = useState('')
  const cargar = useCallback(() => com.get('/precios/historial?q=' + encodeURIComponent(q)).then(r => setD(r.cambios)).catch(e => setErr(e.message)), [q])
  useEffect(() => { cargar() }, [cargar])
  if (err) return <Err t={err} />
  return (
    <section className="panel">
      <div className="ov-lista-cab"><div className="panel-titulo" style={{ margin: 0 }}>Historial de precios</div>
        <input className="inp" placeholder="Buscar código o grupo" value={q} onChange={e => setQ(e.target.value)} aria-label="Buscar en el historial" /></div>
      {!d ? <Cargando /> : (
        <div className="lista-scroll"><table className="tabla"><thead><tr><th>Fecha</th><th>Código o grupo</th><th>Clasif.</th><th>Anterior</th><th>Nuevo</th><th>Quién</th></tr></thead>
          <tbody>
            {d.map((c, i) => <tr key={i}><td>{fh(c.fecha)}</td><td>{c.modelo}</td><td><Grado g={c.clasificacion} /></td><td>{c.anterior != null ? '$ ' + nf(c.anterior) : '-'}</td><td>{c.nuevo != null ? '$ ' + nf(c.nuevo) : 'quitado'}</td><td>{c.usuario}</td></tr>)}
            {d.length === 0 && <tr><td colSpan="6" className="an-nota">Aún no hay cambios de precio.</td></tr>}
          </tbody></table></div>
      )}
    </section>
  )
}

export function Precios({ toast }) {
  const [v, setV] = useState('codigo')
  return (
    <>
      <div className="seg-ctl reh-tabs" role="tablist">{[['codigo', 'Precios por costo'], ['tarima', 'Valor por tarima'], ['historial', 'Historial']].map(([k, x]) => <button key={k} role="tab" aria-selected={v === k} className={'seg-btn' + (v === k ? ' on' : '')} onClick={() => setV(k)}>{x}</button>)}</div>
      {v === 'codigo' ? <PreciosCodigo toast={toast} />
        : v === 'historial' ? <HistorialPrecios />
        : <section className="panel"><div className="panel-titulo">Valor por tarima</div><ValorTarimas /></section>}
    </>
  )
}


// ---------- venta: equipos o tarimas completas, con precio de lista o descuento; la baja exige folio de factura/nota ----------
export function Venta({ toast, puedeCancelar }) {
  const [canc, setCanc] = useState(null)
  const [motivoC, setMotivoC] = useState('')
  const [abiertas, setAbiertas] = useState({})
  const [d, setD] = useState(null)
  const [hist, setHist] = useState([])
  const [err, setErr] = useState('')
  const [modo, setModo] = useState('tarima')
  const [q, setQ] = useState('')
  const [sel, setSel] = useState({})
  const [dTar, setDTar] = useState(0)
  const [f, setF] = useState({ tipo: 'factura', folio: '', cliente: '' })
  const [arch, setArch] = useState(null)
  const [ocupado, setOcupado] = useState(false)
  const cargar = useCallback(() => {
    setSel({})
    com.get('/venta/disponibles').then(r => setD(r.equipos)).catch(e => setErr(e.message))
    com.get('/ventas').then(r => setHist(r.ventas)).catch(() => {})
    com.get('/config').then(c => setDTar(c.desc_tarima || 0)).catch(() => {})
  }, [])
  useEffect(() => { cargar() }, [cargar])
  const tarimas = useMemo(() => {
    const m = new Map()
    ;(d || []).forEach(e => { const k = e.tarima || ''; if (!m.has(k)) m.set(k, []); m.get(k).push(e) })
    return [...m.entries()].map(([tarima, eqs]) => ({ tarima, eqs, valor: eqs.reduce((a, e) => a + (e.precio_lista || 0), 0), sinPrecio: eqs.filter(e => e.precio_lista == null).length }))
  }, [d])
  if (err) return <Err t={err} />
  if (!d) return <Cargando />
  const ql = q.toLowerCase()
  const lista = d.filter(e => !ql || [e.tarima, e.modelo, e.descripcion, e.folio, e.ubicacion].some(x => (x || '').toLowerCase().includes(ql)))
  const tarFil = tarimas.filter(t => !ql || (t.tarima || 'sin tarima').toLowerCase().includes(ql) || t.eqs.some(e => [e.modelo, e.descripcion].some(x => (x || '').toLowerCase().includes(ql))))
  const elegidos = d.filter(e => sel[e.id])
  const lis = elegidos.reduce((a, e) => a + (e.precio_lista || 0), 0)
  // la tarima completa lleva el descuento de las Reglas; equipos sueltos o tarima incompleta, precio de lista
  const completa = (t) => !!t.tarima && t.eqs.length > 0 && t.eqs.every(e => sel[e.id])
  const tarCompletas = tarimas.filter(completa)
  const idsCompl = new Set(tarCompletas.flatMap(t => t.eqs.map(e => e.id)))
  const descMonto = elegidos.reduce((a, e) => a + (idsCompl.has(e.id) ? (e.precio_lista || 0) * dTar / 100 : 0), 0)
  const dsc = descMonto > 0 ? dTar : 0
  const fin = lis - descMonto
  const sinPrecio = elegidos.filter(e => e.precio_lista == null)
  const toggleTarima = (t) => { const todos = t.eqs.every(e => sel[e.id]); setSel(s => { const n = { ...s }; t.eqs.forEach(e => { if (todos) delete n[e.id]; else n[e.id] = true }); return n }) }
  const toggleEq = (e) => setSel(s => { const n = { ...s }; if (n[e.id]) delete n[e.id]; else n[e.id] = true; return n })
  const sociedades = socs(elegidos)
  const sinSoc = elegidos.filter(e => !e.unidad)
  const listo = elegidos.length > 0 && f.folio.trim().length >= 2 && sinPrecio.length === 0 && sociedades.length <= 1 && sinSoc.length === 0
  const vender = async () => {
    setOcupado(true)
    try {
      const r = await com.venta(elegidos.map(e => e.id), f, arch)
      toast(`Venta registrada: ${r.vendidos} equipo(s) por ${mx(r.total)}`, 'ok'); setF(x => ({ ...x, folio: '', cliente: '' })); setArch(null); cargar()
    } catch (e) { toast(e.message, 'error') } finally { setOcupado(false) }
  }
  const verDoc = async (id) => window.open(await com.documentoUrl(id), '_blank')
  return (
    <>
      <section className="panel">
        <div className="panel-titulo">Registrar una venta</div>
        <div className="sub-pag">Elige las tarimas completas o los equipos vendidos, el precio sale del costo de Odoo; la tarima completa lleva el descuento de las Reglas. Captura el folio de la factura o nota de venta. Al registrar, los equipos salen del inventario.</div>
        <div className="reh-fila">
          <div className="seg-ctl" role="tablist">{[['tarima', 'Por tarima'], ['equipo', 'Por equipo']].map(([k, x]) => <button key={k} role="tab" aria-selected={modo === k} className={'seg-btn' + (modo === k ? ' on' : '')} onClick={() => setModo(k)}>{x}</button>)}</div>
          <input className="inp" placeholder="Buscar tarima, código o descripción" value={q} onChange={e => setQ(e.target.value)} aria-label="Buscar" />
          <span className="an-nota">{d.length} equipo(s) disponibles · {elegidos.length} elegidos</span>
        </div>
        <div className="lista-scroll" style={{ maxHeight: 360 }}>
          {modo === 'tarima' ? (
            <table className="tabla"><thead><tr><th></th><th>Tarima</th><th>Sociedad</th><th>Equipos</th><th>Valor de lista</th><th>Descuento</th><th>Total</th></tr></thead>
              <tbody>
                {tarFil.map(t => {
                  const todos = t.eqs.every(e => sel[e.id]); const k = t.tarima || '_'; const ab = !!abiertas[k]
                  const piezas = Object.values(t.eqs.reduce((m, e) => { const c = e.modelo + '|' + e.grado; (m[c] = m[c] || { modelo: e.modelo, descripcion: e.descripcion, grado: e.grado, precio: e.precio_lista, n: 0 }).n++; return m }, {}))
                  const nombre = t.tarima || 'Sin tarima'
                  return (
                    <React.Fragment key={k}>
                      <tr><td><input type="checkbox" checked={todos} onChange={() => toggleTarima(t)} aria-label={'Elegir ' + nombre} /></td>
                        <td className="an-folio"><button className="btn-sec" aria-expanded={ab} onClick={() => setAbiertas(a => ({ ...a, [k]: !a[k] }))}>{ab ? '▾' : '▸'} {nombre}</button></td>
                        <td><Soc arr={t.eqs} /></td><td>{nf(t.eqs.length)}</td><td>{mx(t.valor)}{t.sinPrecio > 0 && <span className="an-nota"> · {t.sinPrecio} sin precio</span>}</td>
                        <td>{t.tarima ? `${dTar}% si se lleva completa (−${mx(t.valor * dTar / 100)})` : '-'}</td><td><b>{mx(t.tarima ? t.valor * (1 - dTar / 100) : t.valor)}</b></td></tr>
                      {ab && <tr><td></td><td colSpan="6">
                        <div className="an-nota"><b>{nombre}</b>{socs(t.eqs).length ? ` (sociedad ${socs(t.eqs).join(' / ')})` : ''} conformada por {nf(t.eqs.length)} equipo(s), valor de lista {mx(t.valor)}{dsc > 0 ? `, con descuento de ${dsc}% queda en ${mx(t.valor * (1 - dsc / 100))}` : ''}</div>
                        <table className="tabla"><thead><tr><th>Cant.</th><th>Código</th><th>Descripción</th><th>Grado</th><th>Precio unitario</th><th>Subtotal</th></tr></thead>
                          <tbody>{piezas.map(c => <tr key={c.modelo + c.grado}><td>{c.n}</td><td className="an-folio">{c.modelo}</td><td>{c.descripcion}</td><td><Grado g={c.grado} /></td>
                            <td>{c.precio != null ? mx(c.precio) : <span className="an-nota">sin precio</span>}</td><td>{c.precio != null ? mx(c.precio * c.n) : '-'}</td></tr>)}</tbody></table></td></tr>}
                    </React.Fragment>) })}
                {tarFil.length === 0 && <tr><td colSpan="7" className="an-nota">No hay tarimas validadas disponibles.</td></tr>}
              </tbody></table>
          ) : (
            <table className="tabla"><thead><tr><th></th><th>Folio</th><th>Tarima</th><th>Sociedad</th><th>Código</th><th>Descripción</th><th>Grado</th><th>Precio de lista</th></tr></thead>
              <tbody>
                {lista.map(e => (
                  <tr key={e.id}><td><input type="checkbox" checked={!!sel[e.id]} onChange={() => toggleEq(e)} aria-label={'Elegir ' + e.folio} /></td>
                    <td className="an-folio">{e.folio}</td><td>{e.tarima || '-'}</td><td>{e.unidad || '-'}</td><td>{e.modelo}</td><td>{e.descripcion}</td><td><Grado g={e.grado} /></td><td>{e.precio_lista != null ? mx(e.precio_lista) : <span className="an-nota">sin precio</span>}</td></tr>
                ))}
                {lista.length === 0 && <tr><td colSpan="8" className="an-nota">No hay equipos validados disponibles.</td></tr>}
              </tbody></table>
          )}
        </div>
      </section>
      <section className="panel">
        <div className="panel-titulo">Datos de la venta</div>
        <div className="reh-fila">
            <label className="an-campo">Respaldo<select className="inp" value={f.tipo} onChange={e => setF(x => ({ ...x, tipo: e.target.value }))}>{Object.entries(DOC_TIPOS).map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select></label>
          <label className="an-campo">Folio de la {DOC_TIPOS[f.tipo].toLowerCase()} *<input className="inp" value={f.folio} onChange={e => setF(x => ({ ...x, folio: e.target.value }))} /></label>
          <label className="an-campo">Cliente (opcional)<input className="inp" value={f.cliente} onChange={e => setF(x => ({ ...x, cliente: e.target.value }))} /></label>
        </div>
        <div className="reh-fila">
          <label className="btn-sec inv-archivo" style={{ cursor: 'pointer' }}>{arch ? 'Archivo: ' + arch.name : 'Adjuntar PDF o foto (opcional)'}
            <input type="file" accept="application/pdf,image/*" hidden onChange={e => setArch(e.target.files[0] || null)} /></label>
          {arch && <button className="btn-sec" onClick={() => setArch(null)}>Quitar archivo</button>}
        </div>
        <div className="an-nota">{elegidos.length} equipo(s) · lista {mx(lis)}{dsc > 0 ? ` · tarima completa ${dsc}% (−${mx(lis - fin)})` : ''} · <b>total {mx(fin)}</b></div>
        {sociedades.length > 1 && <div className="ov-aviso ov-aviso--mal">Elegiste productos de {sociedades.join(' y ')}: una factura o nota es de una sola sociedad. Registra una venta por sociedad.</div>}
        {sinSoc.length > 0 && <div className="ov-aviso ov-aviso--mal">{sinSoc.length} equipo(s) no tienen sociedad asignada. Asígnala en Inventario (detalle del equipo) antes de venderlos.</div>}
        {sociedades.length === 1 && <div className="an-nota">Sociedad de la venta: <b>{sociedades[0]}</b></div>}
        {sinPrecio.length > 0 && <div className="ov-aviso ov-aviso--mal">{sinPrecio.length} equipo(s) no tienen precio de lista; falta el costo en Odoo o el descuento de su clasificación (Reglas).</div>}
        <div className="reh-fila"><button className="btn-principal" disabled={!listo || ocupado} onClick={vender}>{ocupado ? 'Guardando...' : 'Registrar venta y dar de baja'}</button></div>
      </section>
      <section className="panel">
        <div className="panel-titulo">Ventas registradas</div>
        <div className="lista-scroll"><table className="tabla"><thead><tr><th>Fecha</th><th>Folio</th><th>Cliente</th><th>Equipos</th><th>Desc.</th><th>Total</th><th>Respaldo</th><th>Estatus</th>{puedeCancelar && <th></th>}</tr></thead>
          <tbody>
            {hist.map(v => (
              <tr key={v.folio + v.tipo}><td>{fh(v.fecha)}</td><td className="an-folio">{DOC_TIPOS[v.tipo] || v.tipo} {v.folio}</td><td>{v.cliente || '-'}</td><td>{nf(v.equipos)}</td><td>{v.descuento ? v.descuento + '%' : '-'}</td><td>{mx(v.total)}</td>
                <td>{v.documento ? <button className="btn-sec" onClick={() => verDoc(v.documento)}>Ver archivo</button> : <span className="an-nota">solo folio</span>}</td>
                <td>{v.por_entregar > 0 ? <span className="chip chip-warn" title="Almacén aún no confirma la salida física">Por entregar</span> : <span className="chip chip-ok">Entregada</span>}</td>{puedeCancelar && <td>{v.por_entregar > 0 && <button className="btn-sec" onClick={() => { setCanc(v); setMotivoC('') }}>Cancelar venta</button>}</td>}</tr>
            ))}
            {hist.length === 0 && <tr><td colSpan="7" className="an-nota">Aún no hay ventas registradas.</td></tr>}
          </tbody></table></div>
      </section>
      {canc && (
        <Modal titulo={`Cancelar ${DOC_TIPOS[canc.tipo] || canc.tipo} ${canc.folio}`} sub={`${canc.equipos} equipo(s) regresan al inventario`} onClose={() => setCanc(null)}
          footer={<><button className="btn-sec" onClick={() => setCanc(null)}>No cancelar</button><button className="btn-principal" disabled={motivoC.trim().length < 5 || ocupado} onClick={async () => {
            setOcupado(true)
            try { const r = await com.post('/venta/cancelar', { folio: canc.folio, tipo: canc.tipo, motivo: motivoC }); toast(`Venta cancelada: ${r.regresados} equipo(s) regresaron al inventario`, 'ok'); setCanc(null); cargar() } catch (e) { toast(e.message, 'error') } finally { setOcupado(false) }
          }}>{ocupado ? 'Cancelando...' : 'Cancelar venta'}</button></>}>
          <label className="an-campo">Motivo de la cancelación<input className="inp" value={motivoC} onChange={e => setMotivoC(e.target.value)} autoFocus /></label>
        </Modal>
      )}
    </>
  )
}



// ---------- cotizador: estimar el precio de venta de un codigo para una clasificacion (no guarda nada) ----------
export function Cotizador() {
  const [q, setQ] = useState(''), [lista, setLista] = useState([]), [sel, setSel] = useState(null), [clase, setClase] = useState('B')
  const [r, setR] = useState(null), [err, setErr] = useState(''), [oc, setOc] = useState(false), [buscando, setBuscando] = useState(false)
  useEffect(() => {
    const t = q.trim()
    if (sel || t.length < 2) { setLista([]); return }
    setBuscando(true)
    const h = setTimeout(() => { com.get('/cotizador/productos?q=' + encodeURIComponent(t)).then(d => setLista(d.productos || [])).catch(e => setErr(e.message)).finally(() => setBuscando(false)) }, 350)
    return () => clearTimeout(h)
  }, [q, sel])
  const calcula = useCallback(async (modelo, cl, actualizar) => {
    if (!modelo) return
    setOc(true); setErr('')
    try { setR(await com.post('/cotizador', { modelo, clase: cl, actualizar: !!actualizar })) } catch (e) { setR(null); setErr(e.message) }
    setOc(false)
  }, [])
  const elige = (p) => { setSel(p); setQ(p.codigo); setLista([]); calcula(p.codigo, clase) }
  const cambiaClase = (g) => { setClase(g); if (sel) calcula(sel.codigo, g) }
  const limpia = () => { setSel(null); setQ(''); setR(null); setErr('') }
  const fila = (t, v, sub) => <tr><td>{t}{sub && <div className="sub-pag" style={{ margin: 0 }}>{sub}</div>}</td><td style={{ textAlign: 'right' }}>{v}</td></tr>
  return (
    <section className="panel">
      <div className="panel-titulo">Cotizador de rehabilitados</div>
      <div className="sub-pag">Escribe el código o el nombre del producto, elige la clasificación y obtén el precio de venta estimado con las mismas reglas de la lista de precios. No guarda nada.</div>
      <Err t={err} />
      <div className="inv-fila" style={{ flexWrap: 'wrap', alignItems: 'flex-end' }}>
        <label className="an-campo" style={{ minWidth: 280, flex: 1, maxWidth: 420 }}>Producto (código o nombre)
          <input className="inp" style={{ minHeight: 36 }} value={q} onChange={e => { setQ(e.target.value); if (sel) { setSel(null); setR(null) } }} placeholder="Ej. RMW150" aria-label="Producto" autoComplete="off" /></label>
        <div><div className="sub-pag" style={{ margin: '0 0 4px' }}>Clasificación</div>
          <div className="seg-ctl" role="group" aria-label="Clasificación">{['AA', 'A', 'B', 'C'].map(g => <button key={g} className={'seg-btn' + (clase === g ? ' on' : '')} aria-pressed={clase === g} onClick={() => cambiaClase(g)}>{g}</button>)}</div></div>
        {sel && <button className="btn-sec" onClick={limpia}>Otro producto</button>}
      </div>
      {!sel && q.trim().length >= 2 && <div className="lista-scroll" style={{ maxHeight: 260 }}>
        {buscando && <div className="sub-pag">Buscando en Odoo...</div>}
        {!buscando && lista.length === 0 && <div className="sub-pag">Sin coincidencias en Odoo.</div>}
        {lista.map(p => <button key={p.codigo} className="btn-sec" style={{ display: 'block', width: '100%', textAlign: 'left', minHeight: 36, marginBottom: 4 }} onClick={() => elige(p)}><b>{p.codigo}</b> · {p.descripcion}</button>)}
      </div>}
      {oc && <Cargando />}
      {r && !oc && <div style={{ marginTop: 12 }}>
        <div className="panel-titulo" style={{ margin: '0 0 4px' }}>{r.modelo} · clase {r.clase}</div>
        {r.aviso && <div className="ov-aviso ov-aviso--warn">{r.aviso}</div>}
        <table className="tabla" style={{ maxWidth: 520 }}><tbody>
          {fila('Costo (Odoo)', dinero(r.costo), r.costo_actualizado ? 'Actualizado ' + fh(r.costo_actualizado) : '')}
          {fila('Lista (costo + 15 %)', dinero(r.lista))}
          {fila('Descuento de la clase ' + r.clase, r.descuento_clase + ' %', dinero(r.con_descuento))}
          {r.bajo_costo && <tr><td colSpan={2}><span className="chip chip-warn">Quedaba bajo el costo: se usa costo + 1 %</span></td></tr>}
          {fila(<b>Precio de venta (sin IVA)</b>, <b>{dinero(r.precio)}</b>)}
          {fila('Precio con IVA (' + Math.round(r.iva * 100) + ' %)', dinero(r.precio_con_iva))}
          {fila('Tarima completa (-' + r.descuento_tarima + ' %), sin IVA', dinero(r.precio_tarima), 'Con IVA ' + dinero(r.precio_tarima_con_iva))}
        </tbody></table>
        <div className="inv-fila" style={{ marginTop: 8 }}><button className="btn-sec" disabled={oc} onClick={() => calcula(r.modelo, r.clase, true)}>Actualizar costo desde Odoo</button></div>
      </div>}
    </section>
  )
}
