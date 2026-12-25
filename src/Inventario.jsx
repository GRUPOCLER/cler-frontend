// ============================================================
//  INVENTARIO Y OPERACIONES
//  Mapa del almacen, buscador de producto (existencias de Odoo, solo lectura), conteos de auditoria y administracion.
//  Rutas: /inventario  /inventario/buscar  /inventario/conteos  /inventario/conteos/:id  /inventario/admin
// ============================================================
import React, { useEffect, useMemo, useState, useCallback } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import * as api from './api'
import { Modal } from './ControlOV'
import ModalCiclico from './InvCiclico'
import Consolidado from './InvConsolidado'
import { useSondeo } from './compartido'
import { nf } from './util'
import ConteoDetalle from './InvConteo'
import { MapaSvg, Leyenda, ESTADO_TXT, fh } from './InvUI'

const inv = api.inv
// Estado de la sincronizacion automatica con Odoo (texto + aviso si fallo)
function EstadoSync({ sync }) {
  if (!sync) return null
  const base = sync.fecha ? `Existencias de Odoo al ${fh(sync.fecha)}` : 'Aun no hay existencias de Odoo.'
  const auto = sync.auto_min ? ` Se actualizan solas cada ${sync.auto_min} min.` : ''
  return (
    <div className="sub-pag">{base}{sync.sincronizando ? ' - actualizando...' : ''}{auto}
      {sync.error && <span className="chip chip-warn" style={{ marginLeft: 8 }}>{sync.error}. Se muestran los datos anteriores.</span>}
    </div>
  )
}
const estadoDe = (i) => (i.t && i.t !== 'rack' ? null : (i.n > 0 ? 'con' : 'vacia'))
// Ocupacion: una linea de producto en la ubicacion = una tarima; capacidad = tarimas por ubicacion (configurable en Recepcion y acomodo)
const estadoOcup = (i) => (i.t && i.t !== 'rack' ? null : (i.n <= 0 ? 'libre' : i.n >= (i.k || 2) ? 'llena' : 'media'))
const tituloOcup = (i) => [i.c, i.b, i.z && 'Zona ' + i.z, `${i.n} de ${i.k || 2} tarima(s)`].filter(Boolean).join(' - ')
const semPct = (p) => (p >= 90 ? 'rojo' : p >= 70 ? 'amarillo' : 'verde')
// Vista frontal del rack: el nivel mas alto arriba (n4) y el 1 abajo, como se ve parado frente al rack
const numNivel = (v) => parseInt(String(v || '').replace(/\D/g, ''), 10) || 0
function FrenteRack({ item, items }) {
  const hermanos = useMemo(() => items.filter(x => x.r && x.r === item.r && x.b === item.b && (x.l || '') === (item.l || '') && x.v), [items, item])
  const niveles = [...new Set(hermanos.map(x => x.v))].sort((a, b) => numNivel(b) - numNivel(a))
  const tramos = [...new Set(hermanos.map(x => x.m || '-'))].sort((a, b) => numNivel(a) - numNivel(b))
  if (niveles.length < 1) return null
  const celda = (v, m) => hermanos.find(x => x.v === v && (x.m || '-') === m)
  return (
    <div className="det-frente">
      <div className="det-frente-t">Vista frontal del rack {item.r}{item.l ? ' - lado ' + item.l : ''}</div>
      <div className="det-frente-g" style={{ gridTemplateColumns: `auto repeat(${tramos.length}, minmax(44px, 1fr))` }}>
        {niveles.map(v => (
          <React.Fragment key={v}>
            <span className="det-frente-n">N{numNivel(v) || v}</span>
            {tramos.map(m => { const c = celda(v, m); const e = c ? estadoOcup(c) : null
              return <span key={m} title={c ? tituloOcup(c) : 'Sin ubicacion'} className={'det-frente-c' + (c ? ' inv-e-' + e : ' det-frente-c--no') + (c && c.c === item.c ? ' det-frente-c--sel' : '')}>{c ? ({ libre: 'Libre', media: 'Espacio', llena: 'Llena' }[e]) : ''}</span> })}
          </React.Fragment>
        ))}
        <span />{tramos.map(m => <span key={m} className="det-frente-n det-frente-n--tr">T{m}</span>)}
      </div>
    </div>
  )
}
function DetalleUbicacion({ det, items, onClose }) {
  const [q, setQ] = useState('')
  const prods = det.productos || []
  const k = det._i?.k || 2
  const piezas = prods.reduce((a, p) => a + (Number(p.cantidad) || 0), 0)
  const reservado = prods.reduce((a, p) => a + (Number(p.reservado) || 0), 0)
  const sem = prods.length <= 0 ? 'verde' : prods.length >= k ? 'rojo' : 'amarillo'
  const lista = useMemo(() => {
    const t = q.trim().toLowerCase()
    return t ? prods.filter(p => (p.clave + ' ' + p.descripcion).toLowerCase().includes(t)) : prods
  }, [prods, q])
  const kpi = (t, v, extra) => (
    <div className="col-6 col-md-3"><div className="det-kpi"><div className="det-kpi-t">{t}</div><div className="det-kpi-v">{v}</div>{extra}</div></div>
  )
  return (
    <Modal ancho="lg" titulo={det.codigo} sub={[det.bodega, det.zona && 'Zona ' + det.zona].filter(Boolean).join(' - ')} onClose={onClose}>
      <div className="row g-2 mb-3">
        {kpi('Productos', nf(prods.length))}
        {kpi('Piezas', nf(piezas))}
        {kpi('Reservado', nf(reservado))}
        {kpi('Ocupación', `${prods.length} de ${k}`, <span className={'chip ' + { verde: 'chip-ok', amarillo: 'chip-warn', rojo: 'chip-mal' }[sem]}>{{ verde: 'Libre', amarillo: 'Con espacio', rojo: 'Llena' }[sem]}</span>)}
      </div>
      {det._i && det._i.v && <FrenteRack item={det._i} items={items} />}
      {(det.fuera_odoo || []).length > 0 && (
        <div className="ov-aviso" role="status">
          <b>Ocupada por algo fuera de Odoo:</b>
          {det.fuera_odoo.map(e => (
            <div key={e.folio}>{e.fuente} · {e.folio} · {e.modelo}{e.serie && ` · serie ${e.serie}`}{e.grado && ` · clase ${e.grado}`}{e.tarima && ` · tarima ${e.tarima}`}</div>
          ))}
        </div>
      )}
      {prods.length === 0 ? <div className="sub-pag">{(det.fuera_odoo || []).length > 0 ? 'Sin existencias de Odoo en esta ubicación.' : 'Sin existencias registradas en esta ubicación.'}</div> : (
        <>
          {prods.length > 8 && <input className="inp mb-2 w-100" placeholder="Filtrar por clave o descripción" value={q} onChange={e => setQ(e.target.value)} />}
          <div className="det-tabla">
            <div className="det-fila det-fila--cab"><span>Clave</span><span>Descripción</span><span className="num">Cantidad</span><span className="num">Reservado</span></div>
            {lista.map(p => (
              <div className="det-fila" key={p.clave}>
                <span className="det-clave" data-et="Clave">{p.clave}</span>
                <span className="det-desc" data-et="Descripción">{p.descripcion}</span>
                <span className="num" data-et="Cantidad">{nf(p.cantidad)}</span>
                <span className="num" data-et="Reservado">{nf(p.reservado)}</span>
              </div>
            ))}
            {lista.length === 0 && <div className="sub-pag">Ningún producto coincide.</div>}
          </div>
        </>
      )}
    </Modal>
  )
}
function TablaOcupacion({ items }) {
  const filas = useMemo(() => {
    const m = new Map()
    for (const i of items) {
      if (i.t && i.t !== 'rack') continue
      const k = (i.b || '-') + '|' + (i.r || '-')
      const g = m.get(k) || { b: i.b || '-', r: i.r || '-', cap: 0, uso: 0, llenas: 0, n: 0 }
      const cap = i.k || 2
      g.cap += cap; g.uso += Math.min(cap, i.n); g.n += 1; if (i.n >= cap) g.llenas += 1
      m.set(k, g)
    }
    return [...m.values()].map(g => ({ ...g, pct: g.cap ? Math.round(100 * g.uso / g.cap) : 0 })).sort((a, b) => b.pct - a.pct)
  }, [items])
  return (
    <div className="lista-scroll inv-ocup-tabla"><table className="tabla"><thead><tr><th>Bodega</th><th>Rack</th><th>Ubicaciones</th><th>Ocupadas</th><th>Libre</th><th>Estado</th></tr></thead>
      <tbody>{filas.map(g => (
        <tr key={g.b + g.r}><td>{g.b}</td><td>{g.r}</td><td>{g.n}</td><td>{g.pct}%</td><td>{nf(g.cap - g.uso)} de {nf(g.cap)} lugares</td>
          <td><span className={'chip ' + { verde: 'chip-ok', amarillo: 'chip-warn', rojo: 'chip-mal' }[semPct(g.pct)]}>{{ verde: 'Espacio suficiente', amarillo: 'Ajustado', rojo: 'Casi lleno' }[semPct(g.pct)]}</span></td></tr>
      ))}</tbody></table></div>
  )
}
const tituloDe = (i) => [i.c, i.b, i.z && 'Zona ' + i.z, i.n > 0 ? `${i.n} producto(s)${i.s == null ? '' : ', ' + nf(i.s) + ' pzas'}` : (!i.t || i.t === 'rack' ? 'Vacia' : '')].filter(Boolean).join(' - ')
// ---------- MAPA con existencias ----------
function Mapa({ toast }) {
  const [d, setD] = useState(null)
  const [sel, setSel] = useState(null)
  const [det, setDet] = useState(null)
  const [prod, setProd] = useState('')
  const [resalta, setResalta] = useState(null)
  const [vista, setVista] = useState('existencias')
  const recarga = useCallback(() => inv.get('/mapa').then(setD).catch(e => toast(e.message, 'error')), [toast])
  useEffect(() => { recarga() }, [recarga])
  useSondeo(recarga, 60000)  // casi tiempo real: relee cada minuto mientras la pestana esta visible
  const buscaProd = async (e) => {
    e.preventDefault()
    if (prod.trim().length < 2) { setResalta(null); return }
    try { const r = await inv.get('/listar?limite=5000&producto=' + encodeURIComponent(prod.trim())); setResalta(new Set(r.filas.map(x => x.codigo))) } catch (er) { toast(er.message, 'error') }
  }
  const abre = async (i) => {
    setSel(i.c)
    try { setDet({ ...(await inv.get('/ubicacion/' + encodeURIComponent(i.c))), _i: i }) } catch { setDet({ codigo: i.c, productos: [], sinDato: true, _i: i }) }
  }
  if (!d) return <div className="cargando">Cargando mapa...</div>
  const clase = (i) => (i.t && i.t !== 'rack' ? '' : (i.n > 0 ? 'inv-e-con' : 'inv-e-vacia'))
  return (
    <div className="panel">
      <div className="panel-titulo">Mapa del almacen</div>
      <EstadoSync sync={d.sync} />
      <form className="inv-fila" onSubmit={buscaProd} style={{ marginTop: 10 }}>
        <input className="inp" placeholder="Resaltar donde esta un producto (clave o descripcion)" value={prod} onChange={e => setProd(e.target.value)} />
        <button className="btn-sec" type="submit">Resaltar</button>
        {resalta && <button className="btn-sec" type="button" onClick={() => { setResalta(null); setProd('') }}>Quitar</button>}
      </form>
      {resalta && <div className="sub-pag">{resalta.size ? `${nf(resalta.size)} ubicacion(es) con ese producto.` : 'Ninguna ubicacion tiene ese producto.'}</div>}
      <div className="tabs" role="tablist" style={{ marginTop: 10 }}>
        {[['existencias', 'Existencias'], ['ocupacion', 'Ocupación']].map(([k, t]) => <button key={k} role="tab" aria-selected={vista === k} className={'tab' + (vista === k ? ' tab--activo' : '')} onClick={() => setVista(k)}>{t}</button>)}
      </div>
      {vista === 'ocupacion'
        ? <MapaSvg items={d.items} claseDe={(i) => (estadoOcup(i) ? 'inv-e-' + estadoOcup(i) : '')} estadoDe={estadoOcup} leyenda={['libre', 'media', 'llena']} onClick={abre} sel={sel} resaltar={resalta} tituloDe={tituloOcup} />
        : <MapaSvg items={d.items} claseDe={clase} estadoDe={estadoDe} leyenda={['con', 'vacia']} onClick={abre} sel={sel} resaltar={resalta} tituloDe={tituloDe} />}
      {vista === 'ocupacion' && <><div className="panel-titulo" style={{ marginTop: 14 }}>Ocupación por rack</div><TablaOcupacion items={d.items} /><p className="sub-pag">Verde: libre. Amarillo: con espacio. Rojo: llena (tarimas por ubicación según Recepción y acomodo). Se estima con las existencias de Odoo.</p></>}
      {det && <DetalleUbicacion det={det} items={d.items} onClose={() => { setDet(null); setSel(null) }} />}
    </div>
  )
}

// ---------- BUSCAR producto / listar ubicaciones ----------
function Buscar({ toast }) {
  const [q, setQ] = useState('')
  const [res, setRes] = useState(null)
  const [cod, setCod] = useState('')
  const [lista, setLista] = useState(null)
  const buscar = async () => { try { setRes(await inv.get('/producto?q=' + encodeURIComponent(q))) } catch (e) { toast(e.message, 'error') } }
  const listar = async () => { try { setLista(await inv.get('/listar?limite=200&codigo=' + encodeURIComponent(cod))) } catch (e) { toast(e.message, 'error') } }
  return (
    <>
      <div className="panel">
        <div className="panel-titulo">Donde esta un producto</div>
        <form className="inv-fila" onSubmit={e => { e.preventDefault(); buscar() }}>
          <input className="inp" placeholder="Clave o descripcion (minimo 2 letras)" value={q} onChange={e => setQ(e.target.value)} />
          <button className="btn-principal" type="submit">Buscar</button>
        </form>
        {res && res.length === 0 && <div className="sub-pag" style={{ marginTop: 12 }}>No se encontro ese producto en las existencias sincronizadas.</div>}
        {res && res.map(p => (
          <div key={p.clave} className="inv-prod">
            <div><b>{p.clave}</b> - {p.descripcion}</div>
            <div className="sub-pag">Total {nf(p.total)} en {p.ubicaciones} ubicacion(es). {p.por_bodega.map(b => `${b.bodega}: ${nf(b.cantidad)}`).join(' / ')}</div>
            <div className="lista-scroll"><table className="tabla"><thead><tr><th>Ubicacion</th><th>Bodega</th><th>Zona</th><th>Cantidad</th><th>Reservado</th></tr></thead>
              <tbody>{p.distribucion.map(d => <tr key={d.codigo}><td>{d.codigo}{!d.en_mapa && <span className="chip chip-warn" style={{ marginLeft: 6 }}>sin mapa</span>}</td><td>{d.bodega}</td><td>{d.zona}</td><td>{nf(d.cantidad)}</td><td>{nf(d.reservado)}</td></tr>)}</tbody></table></div>
          </div>
        ))}
      </div>
      <div className="panel">
        <div className="panel-titulo">Listado de ubicaciones</div>
        <form className="inv-fila" onSubmit={e => { e.preventDefault(); listar() }}>
          <input className="inp" placeholder="Parte del codigo de ubicacion" value={cod} onChange={e => setCod(e.target.value)} />
          <button className="btn-sec" type="submit">Ver ubicaciones</button>
          {api.esJefeEn('inventario') && <button className="btn-sec" type="button" onClick={() => inv.csv('/listar/csv').catch(e => toast(e.message, 'error'))}>Descargar CSV</button>}
        </form>
        {lista && (
          <div className="lista-scroll"><table className="tabla"><thead><tr><th>Ubicacion</th><th>Bodega</th><th>Zona</th><th>Productos</th><th>Stock</th></tr></thead>
            <tbody>{lista.filas.map(f => <tr key={f.codigo}><td>{f.codigo}</td><td>{f.bodega}</td><td>{f.zona}</td><td>{f.productos.map(p => p.clave).join(', ') || '-'}</td><td>{nf(f.stock)}</td></tr>)}</tbody></table>
            <div className="sub-pag">{nf(lista.total)} ubicaciones{lista.total > lista.filas.length ? ' (se muestran las primeras ' + lista.filas.length + ')' : ''}</div></div>
        )}
      </div>
    </>
  )
}

// ---------- CONTEOS: lista + nuevo ----------
const ESTATUS_CNT = { abierto: ['En curso', 'chip-ok'], pausado: ['Pausado', 'chip-warn'], cerrado: ['Cerrado', ''] }
const TIPO_CNT = { producto: 'Por producto', externo: 'Externo', ciclico: 'Cíclico' }

function MenuNuevo({ items, principal }) {
  const [abierto, setAbierto] = useState(false)
  useEffect(() => {
    if (!abierto) return
    const cierra = (e) => { if (e.type === 'keydown' ? e.key === 'Escape' : !e.target.closest('.menu-nuevo')) setAbierto(false) }
    document.addEventListener('mousedown', cierra); document.addEventListener('keydown', cierra)
    return () => { document.removeEventListener('mousedown', cierra); document.removeEventListener('keydown', cierra) }
  }, [abierto])
  return (
    <div className="menu-nuevo">
      <button className={principal ? 'btn-principal' : 'btn-sec'} aria-haspopup="menu" aria-expanded={abierto} onClick={() => setAbierto(!abierto)}>Nuevo conteo &#9662;</button>
      {abierto && <div className="menu-lista" role="menu">{items.map(i => <button key={i.t} role="menuitem" className="menu-item" onClick={() => { setAbierto(false); i.f() }}><b>{i.t}</b><span>{i.d}</span></button>)}</div>}
    </div>
  )
}

function Conteos({ toast }) {
  const nav = useNavigate()
  const gestor = api.esJefeEn('inventario')
  const [lista, setLista] = useState(null)
  const [nuevo, setNuevo] = useState(false)
  const [ciclico, setCiclico] = useState(false)
  const [otros, setOtros] = useState(false)
  const [ext, setExt] = useState(false)
  const [sel, setSel] = useState([])
  const [cons, setCons] = useState(null)
  const admin = api.esAdmin()
  const [verOcultos, setVerOcultos] = useState(false)
  const cargar = useCallback(() => inv.get('/conteos' + (verOcultos ? '?ocultos=true' : '')).then(setLista).catch(e => toast(e.message, 'error')), [toast, verOcultos])
  useEffect(() => { cargar() }, [cargar])
  if (!lista) return <div className="cargando">Cargando conteos...</div>
  if (cons) return <Consolidado ids={cons} toast={toast} onClose={() => setCons(null)} onCreado={(id) => { setCons(null); nav('/inventario/conteos/' + id) }} />
  const activos = lista.filter(c => c.estatus !== 'cerrado'), cerrados = lista.filter(c => c.estatus === 'cerrado')
  const items = [
    gestor && { t: 'Conteo nuevo', d: 'Por ubicaciones del almacén PT', f: () => setNuevo(true) },
    api.puedeCiclicoInv() && { t: 'Conteo cíclico', d: 'Muestra por familia o aleatoria', f: () => setCiclico(true) },
    gestor && { t: 'Otro almacén', d: 'Un almacén de Odoo distinto de PT', f: () => setOtros(true) },
    gestor && { t: 'Conteo externo', d: 'Excel de otra sociedad o sistema', f: () => setExt(true) },
  ].filter(Boolean)
  const tarjeta = (c) => {
    const mio = !gestor && c.mias && c.mias.total > 0
    const p = mio ? { a: c.mias.contadas, b: c.mias.total } : { a: c.progreso.contadas, b: c.progreso.ubicaciones }
    const pct = p.b ? Math.round(100 * p.a / p.b) : 0
    const est = ESTATUS_CNT[c.estatus] || [c.estatus, '']
    const tipo = c.origenes && c.origenes.length ? 'Consolidado' : TIPO_CNT[c.tipo] || ''
    return (
      <div key={c.id} className={'cnt-card' + (c.oculto ? ' cnt-oculto' : '')} role="link" tabIndex={0} onClick={() => nav('/inventario/conteos/' + c.id)} onKeyDown={e => { if (e.key === 'Enter') nav('/inventario/conteos/' + c.id) }}>
        <div className="cnt-top">
          <div className="cnt-nombre">{c.nombre}</div>
          <span className={'chip ' + est[1]}>{est[0]}</span>
        </div>
        <div className="cnt-meta">{[...new Set([tipo, c.sociedad, c.alcance].filter(Boolean))].join(' · ')}</div>
        <div className="cnt-prog" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label="Avance"><span style={{ width: pct + '%' }} /></div>
        <div className="cnt-cifra"><b>{nf(p.a)}</b> de {nf(p.b)} {mio ? 'ubicaciones tuyas' : 'ubicaciones'} <span className="cnt-pct">{pct}%</span></div>
        <div className="cnt-pie">
          <span>{fh(c.fecha)}{c.oculto ? ' · oculto' : ''}</span>
          <span className="cnt-id">{c.id}</span>
          {gestor && <label className="cnt-sel" onClick={e => e.stopPropagation()} title="Marca 2 o más conteos para consolidarlos"><input type="checkbox" checked={sel.includes(c.id)} onChange={e => setSel(e.target.checked ? [...sel, c.id] : sel.filter(x => x !== c.id))} /> Consolidar</label>}
        </div>
      </div>
    )
  }
  return (
    <div className="panel">
      <div className="inv-fila" style={{ justifyContent: 'space-between' }}>
        <div className="panel-titulo" style={{ margin: 0 }}>Conteos de inventario</div>
        <div className="inv-fila">
          {gestor && sel.length >= 2 && <button className="btn-principal" onClick={() => setCons(sel)}>Consolidar {sel.length} conteos</button>}
          {admin && <label className="inv-chk" title="Conteos marcados como no válidos"><input type="checkbox" checked={verOcultos} onChange={e => { setLista(null); setVerOcultos(e.target.checked) }} /> Ver ocultos</label>}
          {items.length > 0 && <MenuNuevo items={items} principal={sel.length < 2} />}
        </div>
      </div>
      {lista.length === 0 ? <div className="sub-pag" style={{ marginTop: 12 }}>{gestor ? 'Aún no hay conteos. Usa «Nuevo» para crear el primero.' : 'No tienes conteos abiertos por ahora.'}</div> : <>
        {activos.length > 0 && <><div className="cnt-sec">En curso <span>{activos.length}</span></div><div className="cnt-grid">{activos.map(tarjeta)}</div></>}
        {cerrados.length > 0 && <><div className="cnt-sec">Cerrados <span>{cerrados.length}</span></div><div className="cnt-grid">{cerrados.map(tarjeta)}</div></>}
      </>}
      {ciclico && <ModalCiclico toast={toast} onClose={() => setCiclico(false)} onCreado={(id) => { setCiclico(false); nav('/inventario/conteos/' + id) }} />}
      {ext && <ModalExterno toast={toast} onClose={() => setExt(false)} onCreado={(id) => { setExt(false); nav('/inventario/conteos/' + id) }} />}
      {otros && <ModalOtros toast={toast} onClose={() => setOtros(false)} onCreado={(id) => { setOtros(false); nav('/inventario/conteos/' + id) }} />}
      {nuevo && <ModalNuevo toast={toast} onClose={() => setNuevo(false)} onCreado={(id) => { setNuevo(false); nav('/inventario/conteos/' + id) }} />}
    </div>
  )
}

function ModalExterno({ toast, onClose, onCreado }) {
  const [f, setF] = useState({ nombre: '', sociedad: '', texto: '' })
  const [modo, setModo] = useState('archivo')
  const [arch, setArch] = useState(null)
  const [hojas, setHojas] = useState(null)
  const [hoja, setHoja] = useState('')
  const [ocupado, setOcupado] = useState('')
  const [err, setErr] = useState('')
  const elige = async (e) => {
    const a = e.target.files && e.target.files[0]; setArch(a || null); setHojas(null); setHoja(''); setErr('')
    if (!a) return
    setOcupado('h')
    try {
      const r = await inv.archivo('/conteos-externos/hojas', a); setHojas(r.hojas)
      if (r.hojas.length === 1) setHoja(r.hojas[0].hoja)
      if (!r.hojas.length) setErr('No encontré hojas con encabezados de conteo (Número de artículo / clave y Total Físico / contado).')
      if (!f.nombre) setF(x => ({ ...x, nombre: a.name.replace(/\.xlsx?$/i, '') }))
    } catch (x) { setErr(x.message) } finally { setOcupado('') }
  }
  const crear = async () => {
    setOcupado('c'); setErr('')
    try {
      const r = modo === 'archivo' ? await inv.archivo('/conteos-externos/archivo', arch, { hoja, nombre: f.nombre, sociedad: f.sociedad }) : await inv.post('/conteos-externos', f)
      toast(`Conteo externo creado: ${r.renglones} renglones en ${r.ubicaciones} ubicaciones`, 'ok'); onCreado(r.id)
    } catch (x) { setErr(x.message); setOcupado('') }
  }
  const listo = f.nombre.trim() && (modo === 'archivo' ? arch && hoja : f.texto.trim())
  return (
    <Modal titulo="Importar conteo externo" sub="Para lo que se contó fuera del sistema (por ejemplo el Excel de otra sociedad). Queda como un conteo cerrado que puedes consolidar con los demás; ahí se calcula por sociedad y se compensa entre sociedades." onClose={onClose}>
      <div className="inv-form">
        <div className="seg-ctl" role="tablist"><button role="tab" aria-selected={modo === 'archivo'} className={'seg-btn' + (modo === 'archivo' ? ' on' : '')} onClick={() => setModo('archivo')}>Subir Excel</button><button role="tab" aria-selected={modo === 'texto'} className={'seg-btn' + (modo === 'texto' ? ' on' : '')} onClick={() => setModo('texto')}>Pegar tabla</button></div>
        <label>Nombre<input className="inp" value={f.nombre} onChange={e => setF({ ...f, nombre: e.target.value })} placeholder="Ej. TDK Machinery - dic 2026" /></label>
        <label>Sociedad dueña de esta mercancía<select className="inp" value={f.sociedad} onChange={e => setF({ ...f, sociedad: e.target.value })}><option value="">Raiker (base)</option>{['ECOR', 'Korei', 'TDK Machinery', 'Hyundai Energy', 'Hyundai Potencia', 'Surtidora del Pastelero', 'Reliant', 'Hotel Fragata', 'Otra'].map(o => <option key={o} value={o}>{o}</option>)}</select></label>
        {modo === 'archivo' ? <>
          <label>Archivo de Excel (.xlsx)<input className="inp" type="file" accept=".xlsx" onChange={elige} /></label>
          {ocupado === 'h' && <div className="sub-pag" style={{ margin: 0 }}>Leyendo el archivo... (si es muy grande puede tardar)</div>}
          {hojas && hojas.length > 0 && <label>Hoja a importar<select className="inp" value={hoja} onChange={e => setHoja(e.target.value)}><option value="">Elige la hoja</option>{hojas.map(h => <option key={h.hoja} value={h.hoja}>{h.hoja} ({h.renglones.toLocaleString('es-MX')} renglones con existencia o conteo)</option>)}</select></label>}
          <div className="sub-pag" style={{ margin: 0 }}>Se busca el encabezado en las primeras filas. Sistema = «Stock actualizado» (o «stock físico» si el primero viene vacío); contado = «Total Físico». Una hoja por importación: repite para cada sociedad.</div>
        </> : <>
          <label>Pega la tabla desde Excel<textarea className="inp" rows={8} value={f.texto} onChange={e => setF({ ...f, texto: e.target.value })} placeholder={'Número de artículo [tab] Descripción [tab] Stock actualizado [tab] Total Fisico [tab] Ubicación\n\nSin encabezados el orden es: clave, sistema, contado, ubicación'} /></label>
        </>}
        {err && <div className="inv-aviso" style={{ color: '#b91c1c' }}>{err}</div>}
        <div className="inv-fila" style={{ justifyContent: 'flex-end' }}><button className="btn-sec" onClick={onClose}>Cancelar</button><button className="btn-principal" disabled={!!ocupado || !listo} onClick={crear}>{ocupado === 'c' ? 'Importando...' : 'Importar'}</button></div>
      </div>
    </Modal>
  )
}

function ModalOtros({ toast, onClose, onCreado }) {
  const [lista, setLista] = useState(null)
  const [aviso, setAviso] = useState('')
  const [f, setF] = useState({ sociedad: '', almacen: '', nombre: '', prefijo: '', incluir_vacias: false, ciego: true, generica: false, ubicacion_generica: '', lotes: 1 })
  const [res, setRes] = useState(null)
  const [ocupado, setOcupado] = useState('')
  const [err, setErr] = useState('')
  const cargar = (r = false) => inv.get('/otros-almacenes' + (r ? '?refrescar=true' : '')).then(d => { setLista(d.almacenes); setAviso(d.aviso || '') }).catch(e => { setLista([]); setAviso(e.message) })
  useEffect(() => { cargar() }, [])
  const set = (k, v) => { setF(x => ({ ...x, [k]: v })); setRes(null); setErr('') }
  const cuerpo = () => ({ ...f, almacen: f.almacen.trim() })
  const resumen = async () => {
    setOcupado('r'); setErr('')
    try { setRes(await inv.post('/otros-almacenes/resumen', cuerpo())) } catch (e) { setErr(e.message); setRes(null) } finally { setOcupado('') }
  }
  const crear = async () => {
    setOcupado('c'); setErr('')
    try { const r = await inv.post('/otros-almacenes/conteo', cuerpo()); toast('Conteo creado con ' + r.progreso.ubicaciones + ' ubicaciones', 'ok'); onCreado(r.id) }
    catch (e) { setErr(e.message); setOcupado('') }
  }
  return (
    <Modal titulo="Contar otro almacén (no PT)" sub="Se leen de Odoo las ubicaciones y existencias del almacén elegido (solo lectura) y se crea un conteo nuevo e independiente." onClose={onClose}>
      <div className="inv-form">
        {!lista ? <div className="cargando">Leyendo almacenes de Odoo...</div> : <>
          {aviso && <div className="inv-aviso">{aviso} <button className="btn-sec" type="button" onClick={() => cargar(true)}>Reintentar</button></div>}
          <label>Almacén<select className="inp" value={f.almacen} onChange={e => set('almacen', e.target.value)}><option value="">Elige un almacén</option>{lista.map(a => <option key={a.id} value={a.nombre}>{a.nombre}{a.codigo ? ' (' + a.codigo + ')' : ''}</option>)}</select></label>
          <label>Sociedad dueña de esta mercancía (opcional)<select className="inp" value={f.sociedad} onChange={e => set('sociedad', e.target.value)}><option value="">Raiker (base)</option>{['ECOR', 'Korei', 'TDK Machinery', 'Hyundai Energy', 'Hyundai Potencia', 'Surtidora del Pastelero', 'Reliant', 'Hotel Fragata', 'Otra'].map(o => <option key={o} value={o}>{o}</option>)}</select></label>
          <label>Nombre del conteo (opcional)<input className="inp" value={f.nombre} onChange={e => set('nombre', e.target.value)} placeholder="Se arma con el nombre del almacén y la fecha" /></label>
          <label>Solo ubicaciones que empiecen con (opcional)<input className="inp" value={f.prefijo} onChange={e => set('prefijo', e.target.value)} /></label>
          <label className="inv-chk"><input type="checkbox" checked={f.generica} onChange={e => set('generica', e.target.checked)} /> Este almacén no tiene ubicaciones: contar todo en la ubicación genérica (Exis / Stock)</label>
          {f.generica && <label>Nombre de la ubicación genérica (opcional)<input className="inp" value={f.ubicacion_generica} onChange={e => set('ubicacion_generica', e.target.value)} placeholder="Vacío = la ubicación de Odoo con más existencia (ej. ALM-X/Exis)" /></label>}
          {f.generica && <label>Auditores que van a contar (lotes)<input className="inp" type="number" min="1" max="20" value={f.lotes} onChange={e => set('lotes', Math.max(1, Math.min(20, Number(e.target.value) || 1)))} /><span className="sub-pag" style={{ margin: 0 }}>Con 2 o más, los productos se reparten en lotes parejos (por clave) y a cada lote le asignas un auditor.</span></label>}
          <label className="inv-chk"><input type="checkbox" checked={f.incluir_vacias} onChange={e => set('incluir_vacias', e.target.checked)} /> Incluir ubicaciones vacías (para encontrar producto no registrado)</label>
          <label className="inv-chk"><input type="checkbox" checked={f.ciego} onChange={e => set('ciego', e.target.checked)} /> Conteo ciego</label>
        </>}
        {err && <div className="inv-aviso" style={{ color: '#b91c1c' }}>{err}</div>}
        {res && <div className="inv-aviso"><b>{res.almacen}</b>: {nf(res.ubicaciones)} ubicaciones ({nf(res.con_existencia)} con existencia), {nf(res.productos)} productos, {nf(res.piezas)} piezas.{res.ubicaciones > res.maximo && <b style={{ color: '#b91c1c' }}> Excede el máximo de {nf(res.maximo)}: usa el prefijo.</b>}
          <div className="sub-pag" style={{ margin: 0 }}>Ej.: {res.ejemplos.map(e => e.codigo).join(', ')}</div></div>}
        <div className="inv-fila" style={{ justifyContent: 'flex-end' }}>
          <button className="btn-sec" onClick={onClose}>Cancelar</button>
          <button className="btn-sec" disabled={!f.almacen || !!ocupado} onClick={resumen}>{ocupado === 'r' ? 'Leyendo...' : 'Ver resumen'}</button>
          <button className="btn-principal" disabled={!f.almacen || !!ocupado} onClick={crear}>{ocupado === 'c' ? 'Creando...' : 'Crear conteo'}</button>
        </div>
      </div>
    </Modal>
  )
}

function ModalNuevo({ toast, onClose, onCreado }) {
  const [f, setF] = useState({ nombre: '', bodega: '', zona: '', prefijo: '', productos: '', ciego: true, solo_con_existencia: true })
  const [filtros, setFiltros] = useState({ bodegas: [], zonas: [] })
  const [ocupado, setOcupado] = useState(false)
  useEffect(() => { inv.get('/filtros').then(setFiltros).catch(() => {}) }, [])
  const set = (k, v) => setF(x => ({ ...x, [k]: v }))
  const crear = async () => {
    setOcupado(true)
    try {
      let r
      try { r = await inv.post('/conteos', f) }
      catch (e) {
        if (!String(e.message).startsWith('SYNC:')) throw e
        if (!window.confirm(e.message.slice(5) + '\n\n¿Crear el conteo de todos modos? (Aceptar = sí, con las existencias que hay · Cancelar = esperar a que Odoo responda)')) { setOcupado(false); return }
        r = await inv.post('/conteos', { ...f, forzar: true })
      }
      toast('Conteo creado con ' + r.progreso.ubicaciones + ' ubicaciones', 'ok'); onCreado(r.id)
    } catch (e) { toast(e.message, 'error'); setOcupado(false) }
  }
  return (
    <Modal titulo="Nuevo conteo" sub="Al crearlo se sincronizan las existencias de Odoo y de ahi sale lo esperado. Odoo no se modifica." onClose={onClose}>
      <div className="inv-form">
        <label>Nombre<input className="inp" value={f.nombre} onChange={e => set('nombre', e.target.value)} placeholder="Ej. Conteo ciclico bodega 1" /></label>
        <label>Bodega<select className="inp" value={f.bodega} onChange={e => set('bodega', e.target.value)}><option value="">Todas</option>{(filtros.bodegas || []).map(b => <option key={b}>{b}</option>)}</select></label>
        <label>Zona<select className="inp" value={f.zona} onChange={e => set('zona', e.target.value)}><option value="">Todas</option>{(filtros.zonas || []).map(b => <option key={b}>{b}</option>)}</select></label>
        <label>Prefijo de ubicacion (opcional)<input className="inp" value={f.prefijo} onChange={e => set('prefijo', e.target.value)} placeholder="Ej. ADISR1" /></label>
        <label>Solo estos productos (opcional, claves separadas por coma)<input className="inp" value={f.productos} onChange={e => set('productos', e.target.value)} /></label>
        <label className="inv-chk"><input type="checkbox" checked={f.ciego} onChange={e => set('ciego', e.target.checked)} /> Conteo ciego (el auditor no ve la cantidad del sistema)</label>
        <label className="inv-chk"><input type="checkbox" checked={f.solo_con_existencia} onChange={e => set('solo_con_existencia', e.target.checked)} /> Solo ubicaciones con existencia</label>
        <div className="inv-fila" style={{ justifyContent: 'flex-end' }}>
          <button className="btn-sec" onClick={onClose}>Cancelar</button>
          <button className="btn-principal" disabled={ocupado || f.nombre.trim().length < 3} onClick={crear}>{ocupado ? 'Creando...' : 'Crear conteo'}</button>
        </div>
      </div>
    </Modal>
  )
}

// ---------- ADMIN: sincronizar + plano ----------
function Admin({ toast }) {
  const [sync, setSync] = useState(null)
  const [ocupado, setOcupado] = useState('')
  const [res, setRes] = useState(null)
  const lee = useCallback(() => inv.get('/sync').then(setSync).catch(() => {}), [])
  useEffect(() => { lee() }, [lee])
  useSondeo(lee, 30000)
  const sincronizar = async () => {
    setOcupado('sync')
    try { const r = await inv.post('/sincronizar'); setSync(r); toast(`Sincronizado: ${nf(r.quants)} existencias en ${nf(r.ubicaciones)} ubicaciones`, 'ok') }
    catch (e) { toast(e.message, 'error') } finally { setOcupado('') }
  }
  const plano = async (e) => {
    const a = e.target.files[0]; if (!a) return
    setOcupado('plano')
    try { const r = await inv.archivo('/ubicaciones/importar', a); setRes(r); toast('Plano importado: ' + r.ubicaciones + ' ubicaciones', 'ok') }
    catch (er) { toast(er.message, 'error') } finally { setOcupado(''); e.target.value = '' }
  }
  return (
    <>
      <div className="panel">
        <div className="panel-titulo">Existencias de Odoo</div>
        <div className="sub-pag">Se leen de Odoo (solo lectura) y se actualizan solas. Usa el boton solo si necesitas el dato de este instante, por ejemplo justo antes de crear un conteo.</div>
        <EstadoSync sync={sync} />
        {sync && sync.fecha && <div className="inv-datos"><div>Ultima sincronizacion: <b>{fh(sync.fecha)}</b> {sync.usuario === 'auto' ? '(automatica)' : 'por ' + sync.usuario}</div>
          <div>{nf(sync.quants)} existencias en {nf(sync.ubicaciones)} ubicaciones</div>
          {sync.sin_mapa > 0 && <div className="chip chip-warn">{sync.sin_mapa} ubicaciones de Odoo no estan en el plano: {sync.detalle}</div>}</div>}
        <button className="btn-principal" disabled={!!ocupado} onClick={sincronizar}>{ocupado === 'sync' ? 'Actualizando...' : 'Actualizar ahora'}</button>
      </div>
      <div className="panel">
        <div className="panel-titulo">Plano de ubicaciones</div>
        <div className="sub-pag">Sube el CSV del plano (codigo, bodega, rack, lado, tramo, nivel, zona, capacidad, x, y, ancho, alto, tipo). Reemplaza el plano actual; los conteos ya hechos no cambian.</div>
        <label className="btn-sec inv-archivo">{ocupado === 'plano' ? 'Importando...' : 'Elegir CSV del plano'}<input type="file" accept=".csv,text/csv" onChange={plano} hidden /></label>
        {res && <div className="sub-pag" style={{ marginTop: 10 }}>Se importaron {res.ubicaciones} ubicaciones.</div>}
      </div>
    </>
  )
}

// ---------- contenedor con pestanas ----------
export default function Inventario({ toast }) {
  const nav = useNavigate()
  const { id, seccion } = useParams()
  const gestor = api.esJefeEn('inventario')
  const nivel = api.nivelInv()
  const tab = id ? 'conteos' : (seccion || 'mapa')
  const tabs = [['mapa', 'Mapa'], ['buscar', 'Buscar'], ...(nivel >= 2 ? [['conteos', 'Conteos']] : []), ...(gestor ? [['admin', 'Administrar']] : [])]
  return (
    <div className="contenedor inv-pag">
      <div className="titulo-pag">Inventario y Operaciones</div>
      <div className="seg-ctl inv-tabs" role="tablist">
        {tabs.map(([k, t]) => <button key={k} role="tab" aria-selected={tab === k} className={'seg-btn' + (tab === k ? ' on' : '')} onClick={() => nav(k === 'mapa' ? '/inventario' : '/inventario/' + k)}>{t}</button>)}
      </div>
      {id ? <ConteoDetalle id={id} toast={toast} />
        : tab === 'buscar' ? <Buscar toast={toast} />
        : tab === 'conteos' && nivel >= 2 ? <Conteos toast={toast} />
        : tab === 'admin' && gestor ? <Admin toast={toast} />
        : <Mapa toast={toast} />}
    </div>
  )
}
