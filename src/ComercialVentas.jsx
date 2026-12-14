// Ventas y Seguimiento: precios de venta (por código y por grupo de producto), valor por tarima y venta de rehabilitados.
// El ingreso, la validación y el inventario viven en Rehabilitados; aquí se asignan precios y se comercializa.
import React, { useEffect, useState, useCallback, useMemo } from 'react'
import * as api from './api'
import { Modal } from './compartido'
import { fh } from './InvUI'
import { nf } from './util'
import { Grado, GRADOS } from './Rehab.jsx'

const com = api.com
const DOC_TIPOS = { factura: 'Factura', nota_venta: 'Nota de venta' }
const Err = ({ t }) => t ? <div className="ov-aviso ov-aviso--mal" role="alert">{t}</div> : null
const Cargando = () => <div className="cargando">Cargando...</div>

export function PreciosCodigo({ toast, puedeEditar, onGuardado }) {
  const [d, setD] = useState(null)
  const [err, setErr] = useState('')
  const [grado, setGrado] = useState('')
  const [ed, setEd] = useState({})        // cambios sin guardar: "codigo|grado" -> texto
  const [ocupado, setOcupado] = useState(false)
  const cargar = useCallback(() => com.get('/lista-precios?grado=' + encodeURIComponent(grado)).then(x => { setD(x); setEd({}) }).catch(e => setErr(e.message)), [grado])
  useEffect(() => { cargar() }, [cargar])
  if (err) return <Err t={err} />
  if (!d) return <Cargando />
  const k = (f) => f.codigo + '|' + f.clasificacion
  const cambios = Object.keys(ed).length
  const guardar = async () => {
    setOcupado(true)
    try {
      const items = d.filas.filter(f => ed[k(f)] !== undefined).map(f => ({ codigo: f.codigo, clasificacion: f.clasificacion, precio: ed[k(f)] }))
      const r = await com.put('/precios', { items }); toast(`${r.guardados} precio(s) guardados`, 'ok'); cargar(); onGuardado && onGuardado()
    } catch (e) { toast(e.message, 'error') } finally { setOcupado(false) }
  }
  const importar = async (e) => {
    const a = e.target.files[0]; e.target.value = ''
    if (!a) return
    try { const r = await com.archivo('/precios/importar', a); toast(`${r.guardados} precio(s) cargados`, 'ok'); cargar(); onGuardado && onGuardado() } catch (x) { toast(x.message, 'error') }
  }
  return (
    <section className="panel">
      <div className="ov-lista-cab"><div className="panel-titulo" style={{ margin: 0 }}>Lista de precios de rehabilitados</div>
        <span className="ov-acc">
          <button className="btn-sec" onClick={() => com.listaPrecios(grado).catch(e => toast(e.message, 'error'))}>Descargar Excel</button>
          {puedeEditar && <label className="btn-sec" style={{ cursor: 'pointer' }}>Cargar Excel con precios<input type="file" accept=".xlsx" hidden onChange={importar} /></label>}
        </span></div>
      <div className="sub-pag">Equipos validados por auditoría que hay en almacén, por código y clasificación. Aquí fijas el precio propio de un código (tiene prioridad sobre el del grupo). Para muchos códigos iguales usa la pestaña Por grupo.</div>
      {!d.odoo_conectado && <div className="ov-aviso">Sin conexión a Odoo: las descripciones son las de la relación de Servicio.</div>}
      {d.odoo_conectado && d.sin_odoo > 0 && <div className="ov-aviso">{d.sin_odoo} código(s) no se encontraron en Odoo (se muestra la descripción de Servicio, marcada con *). Revisa que el modelo coincida con la clave del producto en Odoo.</div>}
      <div className="reh-fila">
        <select className="inp" value={grado} onChange={e => setGrado(e.target.value)} aria-label="Clasificación"><option value="">Todas las clasificaciones</option>{GRADOS.map(g => <option key={g} value={g}>Grado {g}</option>)}</select>
        <span className="an-nota">{d.filas.length} renglones · {d.sin_precio} sin precio</span>
        {puedeEditar && <button className="btn-principal" disabled={!cambios || ocupado} onClick={guardar}>{cambios ? `Guardar ${cambios} cambio(s)` : 'Sin cambios'}</button>}
      </div>
      <div className="lista-scroll"><table className="tabla"><thead><tr><th>Código</th><th>Descripción</th><th>Cantidad</th><th>Clasificación</th><th>Precio de venta</th></tr></thead>
        <tbody>
          {d.filas.map(f => (
            <tr key={k(f)}><td className="an-folio">{f.codigo}</td><td>{f.descripcion}{!f.en_odoo && d.odoo_conectado ? ' *' : ''}</td><td>{nf(f.cantidad)}</td><td><Grado g={f.clasificacion} /></td>
              <td>{puedeEditar ? <input className="inp" inputMode="decimal" style={{ width: 130 }} placeholder={f.precio_efectivo != null ? 'Grupo: $ ' + nf(f.precio_efectivo) : '$ 0.00'} aria-label={'Precio de ' + f.codigo} value={ed[k(f)] !== undefined ? ed[k(f)] : (f.precio ?? '')} onChange={e => setEd(x => ({ ...x, [k(f)]: e.target.value }))} /> : (f.precio != null ? '$ ' + nf(f.precio) : f.precio_efectivo != null ? 'Grupo: $ ' + nf(f.precio_efectivo) : '-')}</td></tr>
          ))}
          {d.filas.length === 0 && <tr><td colSpan="5" className="an-nota">No hay equipos con código de modelo en almacén.</td></tr>}
        </tbody></table></div>
    </section>
  )
}

const socs = (arr) => [...new Set(arr.map(x => x.unidad_negocio || x.unidad).filter(Boolean))]
const Soc = ({ arr }) => { const l = socs(arr); return l.length ? <span className="chip chip-raiker" title="Sociedad dueña">{l.join(' / ')}</span> : arr.length ? <span className="chip chip-warn" title="Se asigna después; sin ella no se puede vender">Sin sociedad</span> : null }
const mx = (n) => '$ ' + new Intl.NumberFormat('es-MX', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(n || 0)
const pct = (v) => { const n = parseFloat(String(v ?? '').replace(',', '.')); return isNaN(n) ? 0 : Math.min(100, Math.max(0, n)) }

// valor de cada tarima a precio de lista y simulación del descuento (el % se captura a mano, no se guarda)
export function ValorTarimas() {
  const [d, setD] = useState(null)
  const [err, setErr] = useState('')
  const [q, setQ] = useState('')
  const [g, setG] = useState('')                 // % general
  const [ed, setEd] = useState({})               // % propio de una tarima
  useEffect(() => { com.get('/valor-tarimas').then(setD).catch(e => setErr(e.message)) }, [])
  if (err) return <Err t={err} />
  if (!d) return <Cargando />
  const filas = d.filas.filter(t => !q || (t.tarima || 'sin tarima').toLowerCase().includes(q.toLowerCase()))
  const dsc = (t) => ed[t.tarima] !== undefined && ed[t.tarima] !== '' ? pct(ed[t.tarima]) : pct(g)
  const conDesc = (t) => t.valor * (1 - dsc(t) / 100)
  const tot = filas.reduce((a, t) => a + t.valor, 0)
  const totD = filas.reduce((a, t) => a + conDesc(t), 0)
  return (
    <>
      <div className="sub-pag">Valor de cada tarima a precio de lista (suma de sus equipos en almacén). Escribe un % general o uno por tarima para ver con cuánto quedaría; es solo una simulación.</div>
      <div className="reh-fila">
        <input className="inp" placeholder="Buscar tarima" value={q} onChange={e => setQ(e.target.value)} aria-label="Buscar tarima" />
        <label className="an-campo" style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>% de descuento general<input className="inp" inputMode="decimal" style={{ width: 80 }} placeholder="0" value={g} onChange={e => setG(e.target.value)} /></label>
        <span className="an-nota">{filas.length} tarima(s) · lista {mx(tot)} · con descuento <b>{mx(totD)}</b></span>
      </div>
      <div className="lista-scroll"><table className="tabla"><thead><tr><th>Tarima</th><th>Sociedad</th><th>Equipos</th><th>Ubicación</th><th>Valor de lista</th><th>% desc.</th><th>Con descuento</th></tr></thead>
        <tbody>
          {filas.map(t => (
            <tr key={t.tarima || '_'}><td className="an-folio">{t.tarima || 'Sin tarima'}</td><td>{(t.unidades || []).join(' / ') || '-'}</td><td>{nf(t.equipos)}</td><td>{t.ubicaciones.join(', ') || '-'}</td>
              <td>{mx(t.valor)}{t.sin_precio > 0 && <span className="an-nota"> · {t.sin_precio} sin precio</span>}</td>
              <td><input className="inp" inputMode="decimal" style={{ width: 80 }} placeholder={g || '0'} aria-label={'Descuento de ' + (t.tarima || 'sin tarima')} value={ed[t.tarima] ?? ''} onChange={e => setEd(x => ({ ...x, [t.tarima]: e.target.value }))} /></td>
              <td><b>{mx(conDesc(t))}</b>{dsc(t) > 0 && <span className="an-nota"> (−{mx(t.valor - conDesc(t))})</span>}</td></tr>
          ))}
          {filas.length === 0 && <tr><td colSpan="7" className="an-nota">No hay tarimas validadas en almacén.</td></tr>}
        </tbody></table></div>
    </>
  )
}

// precio por grupo de producto (misma descripción) y clasificación: un solo precio vale para todos sus códigos y todas las tarimas
function PreciosGrupo({ toast, puedeEditar, onGuardado }) {
  const [d, setD] = useState(null)
  const [err, setErr] = useState('')
  const [ed, setEd] = useState({})
  const [q, setQ] = useState('')
  const [ocupado, setOcupado] = useState(false)
  const cargar = useCallback(() => com.get('/precios-grupo').then(r => { setD(r.grupos); setEd({}) }).catch(e => setErr(e.message)), [])
  useEffect(() => { cargar() }, [cargar])
  if (err) return <Err t={err} />
  if (!d) return <Cargando />
  const k = (g) => g.grupo + '|' + g.clasificacion
  const cambios = Object.keys(ed).length
  const guardar = async () => {
    setOcupado(true)
    try {
      const items = d.filter(g => ed[k(g)] !== undefined).map(g => ({ grupo: g.grupo, clasificacion: g.clasificacion, precio: ed[k(g)] }))
      const r = await com.put('/precios-grupo', { items }); toast(`${r.guardados} precio(s) de grupo guardados`, 'ok'); cargar(); onGuardado && onGuardado()
    } catch (e) { toast(e.message, 'error') } finally { setOcupado(false) }
  }
  const f = q.trim().toLowerCase()
  const lista = d.filter(g => !f || (g.descripcion + ' ' + g.grupo).toLowerCase().includes(f))
  return (
    <section className="panel">
      <div className="ov-lista-cab"><div className="panel-titulo" style={{ margin: 0 }}>Precio por grupo de producto</div>
        <input className="inp" placeholder="Buscar producto" value={q} onChange={e => setQ(e.target.value)} aria-label="Buscar producto" /></div>
      <div className="sub-pag">Los códigos con la misma descripción y clasificación forman un grupo. El precio del grupo se aplica a todos sus códigos y a todas las tarimas, también a los que lleguen después. Un código con precio propio lo conserva.</div>
      {puedeEditar && <div className="reh-fila"><button className="btn-principal" disabled={!cambios || ocupado} onClick={guardar}>{cambios ? `Guardar ${cambios} cambio(s)` : 'Sin cambios'}</button></div>}
      <div className="lista-scroll"><table className="tabla"><thead><tr><th>Producto</th><th>Clasif.</th><th>Códigos</th><th>Cantidad</th><th>Con precio propio</th><th>Sin precio</th><th>Precio del grupo</th></tr></thead>
        <tbody>
          {lista.map(g => (
            <tr key={k(g)}><td>{g.descripcion}</td><td><Grado g={g.clasificacion} /></td><td>{nf(g.codigos)}</td><td>{nf(g.cantidad)}</td><td>{nf(g.propios)}</td>
              <td>{g.sin_precio ? <span className="chip chip-warn">{nf(g.sin_precio)}</span> : '0'}</td>
              <td>{puedeEditar ? <input className="inp" inputMode="decimal" style={{ width: 130 }} placeholder="$ 0.00" aria-label={'Precio del grupo ' + g.descripcion} value={ed[k(g)] !== undefined ? ed[k(g)] : (g.precio ?? '')} onChange={e => setEd(x => ({ ...x, [k(g)]: e.target.value }))} /> : (g.precio != null ? '$ ' + nf(g.precio) : '-')}</td></tr>
          ))}
          {lista.length === 0 && <tr><td colSpan="7" className="an-nota">No hay productos en almacén.</td></tr>}
        </tbody></table></div>
    </section>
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

export function Precios({ toast, puedeEditar, onGuardado }) {
  const [v, setV] = useState('grupo')
  return (
    <>
      <div className="seg-ctl reh-tabs" role="tablist">{[['grupo', 'Por grupo'], ['codigo', 'Por código'], ['tarima', 'Valor por tarima'], ['historial', 'Historial']].map(([k, x]) => <button key={k} role="tab" aria-selected={v === k} className={'seg-btn' + (v === k ? ' on' : '')} onClick={() => setV(k)}>{x}</button>)}</div>
      {v === 'grupo' ? <PreciosGrupo toast={toast} puedeEditar={puedeEditar} onGuardado={onGuardado} />
        : v === 'codigo' ? <PreciosCodigo toast={toast} puedeEditar={puedeEditar} onGuardado={onGuardado} />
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
  const [f, setF] = useState({ descuento: '', tipo: 'factura', folio: '', cliente: '' })
  const [arch, setArch] = useState(null)
  const [ocupado, setOcupado] = useState(false)
  const cargar = useCallback(() => {
    setSel({})
    com.get('/venta/disponibles').then(r => setD(r.equipos)).catch(e => setErr(e.message))
    com.get('/ventas').then(r => setHist(r.ventas)).catch(() => {})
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
  const dsc = pct(f.descuento)
  const fin = lis * (1 - dsc / 100)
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
        <div className="sub-pag">Elige las tarimas completas o los equipos vendidos, captura el % de descuento si lo hubo y el folio de la factura o nota de venta. Al registrar, los equipos salen del inventario.</div>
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
                        <td>{dsc > 0 ? `${dsc}% (−${mx(t.valor * dsc / 100)})` : '-'}</td><td><b>{mx(t.valor * (1 - dsc / 100))}</b></td></tr>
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
          <label className="an-campo">% de descuento (vacío = precio de lista)<input className="inp" inputMode="decimal" style={{ width: 110 }} placeholder="0" value={f.descuento} onChange={e => setF(x => ({ ...x, descuento: e.target.value }))} /></label>
          <label className="an-campo">Respaldo<select className="inp" value={f.tipo} onChange={e => setF(x => ({ ...x, tipo: e.target.value }))}>{Object.entries(DOC_TIPOS).map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select></label>
          <label className="an-campo">Folio de la {DOC_TIPOS[f.tipo].toLowerCase()} *<input className="inp" value={f.folio} onChange={e => setF(x => ({ ...x, folio: e.target.value }))} /></label>
          <label className="an-campo">Cliente (opcional)<input className="inp" value={f.cliente} onChange={e => setF(x => ({ ...x, cliente: e.target.value }))} /></label>
        </div>
        <div className="reh-fila">
          <label className="btn-sec inv-archivo" style={{ cursor: 'pointer' }}>{arch ? 'Archivo: ' + arch.name : 'Adjuntar PDF o foto (opcional)'}
            <input type="file" accept="application/pdf,image/*" hidden onChange={e => setArch(e.target.files[0] || null)} /></label>
          {arch && <button className="btn-sec" onClick={() => setArch(null)}>Quitar archivo</button>}
        </div>
        <div className="an-nota">{elegidos.length} equipo(s) · lista {mx(lis)}{dsc > 0 ? ` · descuento ${dsc}% (−${mx(lis - fin)})` : ''} · <b>total {mx(fin)}</b></div>
        {sociedades.length > 1 && <div className="ov-aviso ov-aviso--mal">Elegiste productos de {sociedades.join(' y ')}: una factura o nota es de una sola sociedad. Registra una venta por sociedad.</div>}
        {sinSoc.length > 0 && <div className="ov-aviso ov-aviso--mal">{sinSoc.length} equipo(s) no tienen sociedad asignada. Asígnala en Inventario (detalle del equipo) antes de venderlos.</div>}
        {sociedades.length === 1 && <div className="an-nota">Sociedad de la venta: <b>{sociedades[0]}</b></div>}
        {sinPrecio.length > 0 && <div className="ov-aviso ov-aviso--mal">{sinPrecio.length} equipo(s) no tienen precio de lista; Comercial debe capturarlo en Lista de precios antes de venderlos.</div>}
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

