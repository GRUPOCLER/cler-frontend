// Mesa de Control E-commerce (fase 1): bandeja por puesto, partidas no enviadas, tablero, parametros, bitacora y diagnostico de Odoo.
// Odoo es solo lectura: aqui no se crea ni modifica nada en Odoo.
import { useEffect, useState, useCallback, useRef } from 'react'
import * as api from './api'
import { Modal } from './compartido.jsx'
import { reducirFoto, fechaHora } from './util'

const mesa = api.mesa
const ESTADOS = ['REPORTADA', 'RESGUARDADA', 'REUTILIZADA', 'DEVOLUCION', 'CERRADA']
const chipAlerta = (a) => a === 'vencida' ? <span className="chip chip-warn">Vencida: pedir devolución</span> : a === 'aviso' ? <span className="chip chip-warn">Aviso: día 4</span> : null
const nf = (n) => new Intl.NumberFormat('es-MX').format(n || 0)

function Foto({ f, onBorrar }) {
  const [url, setUrl] = useState('')
  useEffect(() => { let vivo = true; mesa.fotoUrl(f.id, true).then(u => vivo && setUrl(u)).catch(() => {}); return () => { vivo = false } }, [f.id])
  return <div style={{ display: 'inline-block', margin: 4, textAlign: 'center' }}>{url ? <a href="#abrir" onClick={async e => { e.preventDefault(); window.open(await mesa.fotoUrl(f.id, false)) }}><img src={url} alt={f.nota || 'Evidencia'} style={{ height: 70, borderRadius: 6 }} /></a> : <span className="sub-pag">...</span>}
    <div className="sub-pag">{f.nota}</div>{onBorrar && <button className="btn-sec" onClick={() => onBorrar(f)}>Quitar</button>}</div>
}

// ---------- Detalle y acciones de una partida ----------
function Detalle({ id, yo, toast, onClose, onCambio }) {
  const [d, setD] = useState(null)
  const [fotos, setFotos] = useState([])
  const [guias, setGuias] = useState([])
  const [ref, setRef] = useState(null)
  const [f, setF] = useState({ ubicacion: '', evidencia: '', venta_nueva: '', motivo_fifo: '', motivo: '', tiene_factura_raiker: false })
  const [reut, setReut] = useState([])
  const [ubics, setUbics] = useState([])
  const [fifo, setFifo] = useState('')
  const [ocupado, setOcupado] = useState(false)
  const fileRef = useRef(null)
  const cargar = useCallback(async () => {
    try {
      const x = await mesa.get(`/excepciones/${id}`); setD(x); setF(v => ({ ...v, tiene_factura_raiker: !!x.tiene_factura_raiker }))
      mesa.get(`/excepciones/${id}/fotos`).then(setFotos).catch(() => {})
      if (x.venta_folio) mesa.get(`/guias?venta=${encodeURIComponent(x.venta_folio)}`).then(setGuias).catch(() => {})
      if (x.estado === 'RESGUARDADA') mesa.get(`/excepciones/reutilizables?sku=${encodeURIComponent(x.sku)}`).then(setReut).catch(() => {})
      if (x.estado === 'DEVOLUCION') mesa.get(`/excepciones/${id}/referencia-nc`).then(setRef).catch(() => {})
    } catch (e) { toast(e.message, 'error') }
  }, [id, toast])
  useEffect(() => { cargar() }, [cargar])
  const accion = async (ruta, body, ok) => {
    setOcupado(true)
    try { await mesa.post(`/excepciones/${id}/${ruta}`, body); toast(ok, 'ok'); setFifo(''); await cargar(); onCambio() }
    catch (e) { if (/^FIFO/.test(e.message)) setFifo(e.message); else toast(e.message, 'error') }
    setOcupado(false)
  }
  const subir = async (e) => {
    const arch = e.target.files[0]; e.target.value = ''
    if (!arch) return
    try { await mesa.foto(id, await reducirFoto(arch), f.evidencia); toast('Foto guardada', 'ok'); cargar() } catch (er) { toast(er.message, 'error') }
  }
  const borrar = async (x) => { try { await mesa.del(`/fotos/${x.id}`); cargar() } catch (e) { toast(e.message, 'error') } }
  const buscaUb = (q) => { setF(v => ({ ...v, ubicacion: q })); if (q.length >= 2) mesa.get(`/ubicaciones?q=${encodeURIComponent(q)}`).then(setUbics).catch(() => {}) }
  if (!d) return <Modal titulo={id} onClose={onClose}><div className="cargando">Cargando...</div></Modal>
  const p = yo.permisos
  return (
    <Modal titulo={`${d.id} · ${d.estado}`} sub={`${d.plataforma} · ${d.sku} x${nf(d.piezas)}`} onClose={onClose} ancho="lg">
      <div className="sub-pag">{d.descripcion}</div>
      <div className="inv-fila" style={{ flexWrap: 'wrap', gap: 6, margin: '6px 0' }}>{chipAlerta(d.alerta)}{d.extemporanea && <span className="chip chip-warn">Reportada fuera de día</span>}
        {d.estado === 'RESGUARDADA' && <span className="chip">{d.dias_espera} día(s) en espera</span>}</div>
      <table className="tabla"><tbody>
        <tr><td>Causa</td><td>{d.causa_txt}{d.causa_detalle ? ' · ' + d.causa_detalle : ''}</td></tr>
        <tr><td>Tanda / venta</td><td>{d.tanda_folio || '-'} / {d.venta_folio || '-'}</td></tr>
        <tr><td>No se envió</td><td>{fechaHora(d.fecha_no_envio)} · reportó {d.reportada_por}</td></tr>
        {d.ubicacion_resguardo && <tr><td>Resguardo</td><td>{d.ubicacion_resguardo} · {fechaHora(d.fecha_resguardo)} · {d.resguardada_por}</td></tr>}
        {d.venta_nueva && <tr><td>Reutilizada en</td><td>{d.venta_nueva}</td></tr>}
        {d.motivo_devolucion && <tr><td>Devolución</td><td>{d.motivo_devolucion}</td></tr>}
        {d.nc_encontradas.length > 0 && <tr><td>Notas de crédito en Odoo</td><td>{d.nc_encontradas.map(n => `${n.name} (${n.compania || n.company_id})`).join(', ')}</td></tr>}
        {guias.length > 0 && <tr><td>Guías de la venta</td><td>{guias.map(g => `${g.paqueteria || ''} ${g.guia}${g.estado ? ' (' + g.estado + ')' : ''}`).join(', ')}</td></tr>}
      </tbody></table>
      <div className="panel-titulo" style={{ marginTop: 10 }}>Evidencia</div>
      <div>{fotos.length === 0 ? <span className="sub-pag">Sin fotos.</span> : fotos.map(x => <Foto key={x.id} f={x} onBorrar={p.resguardar_exc ? borrar : null} />)}</div>
      {(p.resguardar_exc || p.reportar_exc) && d.estado !== 'CERRADA' && <><input ref={fileRef} type="file" accept="image/*" capture="environment" hidden onChange={subir} /><button className="btn-sec" style={{ marginTop: 6 }} onClick={() => fileRef.current.click()}>Agregar foto</button></>}

      {d.estado === 'REPORTADA' && p.resguardar_exc && <div className="panel" style={{ marginTop: 10 }}>
        <div className="panel-titulo">Resguardar la partida</div>
        <input className="inp" list="ubics" placeholder="Ubicación de resguardo" value={f.ubicacion} onChange={e => buscaUb(e.target.value)} />
        <datalist id="ubics">{ubics.map(u => <option key={u.codigo} value={u.codigo}>{u.bodega} {u.zona}</option>)}</datalist>
        <input className="inp" style={{ marginTop: 6 }} placeholder="Nota de la recepción (estado de la pieza, caja...)" value={f.evidencia} onChange={e => setF({ ...f, evidencia: e.target.value })} />
        <button className="btn-principal" style={{ marginTop: 8 }} disabled={ocupado} onClick={() => accion('resguardar', { ubicacion: f.ubicacion, evidencia: f.evidencia }, 'Partida resguardada')}>Confirmar resguardo</button>
      </div>}

      {d.estado === 'RESGUARDADA' && p.decidir_exc && <div className="panel" style={{ marginTop: 10 }}>
        <div className="panel-titulo">Decidir qué hacer con la partida</div>
        {reut.length > 1 && <div className="sub-pag">Hay {reut.length} partidas del mismo SKU en espera. Se usa primero la más antigua: {reut[0].id} ({reut[0].dias_espera} días).</div>}
        <div className="inv-fila" style={{ marginTop: 6 }}><input className="inp" placeholder="Folio de la venta nueva" value={f.venta_nueva} onChange={e => setF({ ...f, venta_nueva: e.target.value })} />
          <button className="btn-principal" disabled={ocupado} onClick={() => accion('reutilizar', { venta_nueva: f.venta_nueva, motivo_fifo: f.motivo_fifo }, 'Partida reutilizada')}>Reutilizar</button></div>
        {fifo && <div style={{ marginTop: 6 }}><div className="sub-pag">{fifo}</div><input className="inp" placeholder="Motivo para no usar la más antigua" value={f.motivo_fifo} onChange={e => setF({ ...f, motivo_fifo: e.target.value })} /></div>}
        <hr />
        <label className="sub-pag"><input type="checkbox" checked={f.tiene_factura_raiker} onChange={e => setF({ ...f, tiene_factura_raiker: e.target.checked })} /> Ya tiene factura Raiker (van dos notas de crédito: Raiker y ECOR)</label>
        <input className="inp" style={{ marginTop: 6 }} placeholder="Motivo de la devolución" value={f.motivo} onChange={e => setF({ ...f, motivo: e.target.value })} />
        <button className="btn-sec" style={{ marginTop: 8 }} disabled={ocupado} onClick={() => accion('devolucion', { motivo: f.motivo, tiene_factura_raiker: f.tiene_factura_raiker }, 'Devolución solicitada')}>Solicitar devolución y nota de crédito</button>
      </div>}

      {d.estado === 'DEVOLUCION' && ref && <div className="panel" style={{ marginTop: 10 }}>
        <div className="panel-titulo">Nota(s) de crédito: {ref.companias.join(' y ')}</div>
        <div className="sub-pag">{ref.texto}</div>
        <div className="inv-fila" style={{ marginTop: 6 }}><code>{ref.referencia}</code><button className="btn-sec" onClick={() => { navigator.clipboard && navigator.clipboard.writeText(ref.referencia); toast('Referencia copiada', 'ok') }}>Copiar</button></div>
      </div>}

      <div className="panel-titulo" style={{ marginTop: 10 }}>Historial</div>
      <table className="tabla"><tbody>{d.historial.map((h, i) => <tr key={i}><td style={{ whiteSpace: 'nowrap' }}>{fechaHora(h.fecha)}</td><td>{h.usuario}</td><td><span className="chip">{h.accion}</span></td><td>{h.detalle}</td></tr>)}</tbody></table>
    </Modal>
  )
}

// ---------- Reportar ----------
function Reportar({ yo, toast, onClose, onHecho }) {
  const [f, setF] = useState({ plataforma: (yo.plataformas || yo.plataformas_todas)[0] || '', tanda_folio: '', venta_folio: '', sku: '', descripcion: '', piezas: 1, causa: 'guia_sin_escaneo', causa_detalle: '', fecha_no_envio: '', tiene_factura_raiker: false })
  const [sug, setSug] = useState([])
  const plats = yo.plataformas || yo.plataformas_todas
  const buscaSku = (q) => { setF(v => ({ ...v, sku: q })); if (q.length >= 2) mesa.get(`/catalogo?q=${encodeURIComponent(q)}`).then(r => { setSug(r); const x = r.find(i => i.sku.toUpperCase() === q.toUpperCase()); if (x) setF(v => ({ ...v, descripcion: v.descripcion || x.descripcion })) }).catch(() => {}) }
  const guardar = async () => { try { const r = await mesa.post('/excepciones', f); toast('Excepción ' + r.id + ' registrada', 'ok'); onHecho() } catch (e) { toast(e.message, 'error') } }
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value })
  return (
    <Modal titulo="Reportar partida no enviada" sub="Regístrala el mismo día. Avisa a Devoluciones." onClose={onClose}
      footer={<><button className="btn-sec" onClick={onClose}>Cancelar</button><button className="btn-principal" onClick={guardar}>Registrar</button></>}>
      <div className="inv-fila" style={{ flexWrap: 'wrap', gap: 8 }}>
        <select className="inp" value={f.plataforma} onChange={set('plataforma')}>{plats.length === 0 && <option value="">Sin plataformas asignadas</option>}{plats.map(p => <option key={p}>{p}</option>)}</select>
        <input className="inp" placeholder="Folio de tanda (opcional)" value={f.tanda_folio} onChange={set('tanda_folio')} />
        <input className="inp" placeholder="Folio de venta" value={f.venta_folio} onChange={set('venta_folio')} />
      </div>
      <input className="inp" style={{ marginTop: 8 }} list="skus" placeholder="SKU (busca en el catálogo)" value={f.sku} onChange={e => buscaSku(e.target.value)} />
      <datalist id="skus">{sug.map(s => <option key={s.sku} value={s.sku}>{s.descripcion}</option>)}</datalist>
      <input className="inp" style={{ marginTop: 8 }} placeholder="Descripción" value={f.descripcion} onChange={set('descripcion')} />
      <div className="inv-fila" style={{ marginTop: 8, gap: 8, flexWrap: 'wrap' }}>
        <input className="inp inv-cant" type="number" min="1" value={f.piezas} onChange={set('piezas')} aria-label="Piezas" />
        <select className="inp" value={f.causa} onChange={set('causa')}>{Object.entries(yo.causas).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
        <input className="inp" type="date" value={f.fecha_no_envio} onChange={set('fecha_no_envio')} aria-label="Día en que no se envió (vacío = hoy)" />
      </div>
      {f.causa === 'otra' && <input className="inp" style={{ marginTop: 8 }} placeholder="Explica qué pasó" value={f.causa_detalle} onChange={set('causa_detalle')} />}
      <label className="sub-pag" style={{ display: 'block', marginTop: 8 }}><input type="checkbox" checked={f.tiene_factura_raiker} onChange={e => setF({ ...f, tiene_factura_raiker: e.target.checked })} /> La venta ya tiene factura Raiker</label>
    </Modal>
  )
}

// ---------- Bandeja y lista ----------
function Lista({ yo, toast, modo, onAbrir, refrescar, recarga }) {
  const [rows, setRows] = useState(null)
  const [filtro, setFiltro] = useState({ estado: '', q: '', plataforma: '' })
  const [rep, setRep] = useState(false)
  const cargar = useCallback(() => {
    const url = modo === 'bandeja' ? '/bandeja' : `/excepciones?${Object.entries(filtro).filter(([, v]) => v).map(([k, v]) => `${k}=${encodeURIComponent(v)}`).join('&')}`
    mesa.get(url).then(r => setRows(modo === 'bandeja' ? r : { pendientes: r })).catch(e => toast(e.message, 'error'))
  }, [modo, filtro, toast])
  useEffect(() => { cargar() }, [cargar, recarga])
  if (!rows) return <div className="cargando">Cargando...</div>
  const lista = rows.pendientes
  return (
    <div className="panel">
      <div className="inv-fila" style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
        <div className="panel-titulo" style={{ margin: 0 }}>{modo === 'bandeja' ? `Lo que te toca (${lista.length})` : `Partidas no enviadas (${lista.length})`}</div>
        <div className="inv-fila" style={{ gap: 6, flexWrap: 'wrap' }}>
          {modo !== 'bandeja' && <><select className="inp" value={filtro.estado} onChange={e => setFiltro({ ...filtro, estado: e.target.value })}><option value="">Todos los estados</option>{ESTADOS.map(e => <option key={e}>{e}</option>)}</select>
            <input className="inp" placeholder="Buscar folio, SKU o venta" value={filtro.q} onChange={e => setFiltro({ ...filtro, q: e.target.value })} /></>}
          {yo.permisos.reportar_exc && <button className="btn-principal" onClick={() => setRep(true)}>Reportar partida no enviada</button>}
        </div>
      </div>
      {modo === 'bandeja' && (rows.vencidas > 0 || rows.avisos > 0) && <div className="sub-pag" style={{ marginTop: 6 }}>{rows.vencidas} vencida(s) y {rows.avisos} con aviso.</div>}
      {lista.length === 0 ? <div className="sub-pag" style={{ marginTop: 10 }}>{modo === 'bandeja' ? 'No tienes pendientes.' : 'Sin resultados.'}</div> :
        <div className="lista-scroll"><table className="tabla"><thead><tr><th>Folio</th><th>Estado</th><th>Plataforma</th><th>SKU</th><th>Piezas</th><th>Causa</th><th>Espera</th>{modo === 'bandeja' && <th>Qué hacer</th>}</tr></thead>
          <tbody>{lista.map(x => <tr key={x.id} onClick={() => onAbrir(x.id)} style={{ cursor: 'pointer' }}><td><b>{x.id}</b></td><td><span className="chip">{x.estado}</span></td><td>{x.plataforma}</td><td>{x.sku}</td><td>{nf(x.piezas)}</td><td>{x.causa_txt}</td>
            <td>{x.estado === 'RESGUARDADA' ? `${x.dias_espera} d ` : ''}{chipAlerta(x.alerta)}</td>{modo === 'bandeja' && <td>{x.accion}</td>}</tr>)}</tbody></table></div>}
      {rep && <Reportar yo={yo} toast={toast} onClose={() => setRep(false)} onHecho={() => { setRep(false); cargar(); refrescar() }} />}
    </div>
  )
}

function Tablero({ toast }) {
  const [r, setR] = useState(null)
  useEffect(() => { mesa.get('/excepciones/resumen').then(setR).catch(e => toast(e.message, 'error')) }, [toast])
  if (!r) return <div className="cargando">Cargando...</div>
  return (
    <div className="panel"><div className="panel-titulo">Partidas no enviadas</div>
      <div className="inv-kpis">
        {ESTADOS.map(e => <div key={e} className="kpi"><div className="kpi-t">{e}</div><div className="kpi-v">{r.por_estado[e]}</div></div>)}
        <div className="kpi"><div className="kpi-t">Piezas en espera</div><div className="kpi-v">{nf(r.piezas_en_espera)}</div><div className="sub-pag">{r.dias_promedio_espera} días promedio</div></div>
        <div className="kpi"><div className="kpi-t">Por vencer / vencidas</div><div className="kpi-v">{r.avisos} / {r.vencidas}</div></div>
      </div>
      <div className="sub-pag" style={{ marginTop: 8 }}>Los indicadores de tandas llegan en la siguiente fase.</div>
    </div>
  )
}

function Parametros({ yo, toast }) {
  const [p, setP] = useState(null)
  const [vals, setVals] = useState({})
  const [us, setUs] = useState([])
  const [diag, setDiag] = useState(null)
  const admin = yo.rol === 'admin'
  const cargar = useCallback(() => {
    mesa.get('/parametros').then(r => { setP(r); setVals(Object.fromEntries(r.map(x => [x.clave, x.valor]))) }).catch(e => toast(e.message, 'error'))
    if (admin) mesa.get('/usuarios-plataformas').then(setUs).catch(() => {})
  }, [admin, toast])
  useEffect(() => { cargar() }, [cargar])
  const guardar = async () => { try { const cambios = Object.fromEntries(p.filter(x => vals[x.clave] !== x.valor).map(x => [x.clave, vals[x.clave]])); const r = await mesa.put('/parametros', cambios); toast(`${r.cambiados} parámetro(s) guardados`, 'ok'); cargar() } catch (e) { toast(e.message, 'error') } }
  const plat = async (u, nuevas) => { try { await mesa.put('/usuarios-plataformas', { usuario: u, plataformas: nuevas }); cargar() } catch (e) { toast(e.message, 'error') } }
  const probar = async () => { try { setDiag(await mesa.get('/odoo/diagnostico')) } catch (e) { toast(e.message, 'error') } }
  if (!p) return <div className="cargando">Cargando...</div>
  return (
    <>
      <div className="panel"><div className="panel-titulo">Parámetros</div><div className="sub-pag">{admin ? 'Cada cambio queda en la bitácora. Las credenciales de Odoo y BASE no se guardan aquí: van en las variables de Railway.' : 'Solo lectura.'}</div>
        <table className="tabla"><tbody>{p.map(x => <tr key={x.clave}><td><b>{x.clave}</b><div className="sub-pag">{x.descripcion}</div></td><td><input className="inp" style={{ width: '100%' }} disabled={!admin} value={vals[x.clave] ?? ''} onChange={e => setVals({ ...vals, [x.clave]: e.target.value })} /></td></tr>)}</tbody></table>
        {admin && <button className="btn-principal" style={{ marginTop: 8 }} onClick={guardar}>Guardar cambios</button>}
      </div>
      {admin && <div className="panel"><div className="panel-titulo">Plataformas por Coordinador/a</div>
        {us.length === 0 ? <div className="sub-pag">Aún no hay usuarios con el puesto Coord. de Plataforma (se dan de alta en Administración).</div> :
          us.map(u => <div key={u.usuario} className="inv-fila" style={{ gap: 8, flexWrap: 'wrap', margin: '6px 0' }}><b>{u.usuario}</b>
            {yo.plataformas_todas.map(pl => <label key={pl} className="sub-pag"><input type="checkbox" checked={u.plataformas.includes(pl)} onChange={e => plat(u.usuario, e.target.checked ? [...u.plataformas, pl] : u.plataformas.filter(x => x !== pl))} /> {pl}</label>)}</div>)}</div>}
      {admin && <div className="panel"><div className="panel-titulo">Diagnóstico de Odoo</div><div className="sub-pag">Verifica que existan los modelos y campos que usa la herramienta y lista compañías y almacenes visibles. Solo lee.</div>
        <button className="btn-sec" style={{ marginTop: 6 }} onClick={probar}>Probar conexión y campos</button>
        {diag && <><div className="sub-pag" style={{ marginTop: 8 }}>{diag.ok ? 'Todo en orden.' : 'Hay observaciones.'} {diag.errores.join(' · ')}</div>
          <table className="tabla"><thead><tr><th>Modelo</th><th>Existe</th><th>Campos que faltan</th></tr></thead><tbody>{diag.modelos.map(m => <tr key={m.modelo}><td>{m.modelo}</td><td>{m.existe ? 'Sí' : 'No'}</td><td>{m.faltan.join(', ') || '-'}</td></tr>)}</tbody></table>
          <div className="sub-pag" style={{ marginTop: 6 }}>Compañías: {diag.companias.map(c => `${c.nombre} (${c.id})`).join(', ') || '-'}</div>
          <div className="sub-pag">Almacenes: {diag.almacenes.map(a => `${a.nombre} (${a.id}${a.codigo ? ', ' + a.codigo : ''})`).join(', ') || '-'}</div></>}
      </div>}
    </>
  )
}

function Bitacora({ toast }) {
  const [rows, setRows] = useState(null)
  const [f, setF] = useState({ folio: '', usuario: '', entidad: '', q: '' })
  useEffect(() => { mesa.get(`/bitacora?${Object.entries(f).filter(([, v]) => v).map(([k, v]) => `${k}=${encodeURIComponent(v)}`).join('&')}`).then(setRows).catch(e => toast(e.message, 'error')) }, [f, toast])
  return (
    <div className="panel"><div className="panel-titulo">Bitácora {rows ? `(${rows.length})` : ''}</div>
      <div className="inv-fila" style={{ gap: 6, flexWrap: 'wrap', margin: '8px 0' }}>
        <input className="inp" placeholder="Folio" value={f.folio} onChange={e => setF({ ...f, folio: e.target.value })} />
        <input className="inp" placeholder="Usuario" value={f.usuario} onChange={e => setF({ ...f, usuario: e.target.value })} />
        <select className="inp" value={f.entidad} onChange={e => setF({ ...f, entidad: e.target.value })}><option value="">Todo</option>{['EXCEPCION', 'PARAMETRO', 'USUARIO', 'SISTEMA'].map(x => <option key={x}>{x}</option>)}</select>
        <input className="inp" placeholder="Buscar texto" value={f.q} onChange={e => setF({ ...f, q: e.target.value })} /></div>
      {rows && <div className="lista-scroll"><table className="tabla"><thead><tr><th>Fecha</th><th>Usuario</th><th>Folio</th><th>Acción</th><th>Detalle</th></tr></thead>
        <tbody>{rows.map((b, i) => <tr key={i} style={{ cursor: 'default' }}><td style={{ whiteSpace: 'nowrap' }}>{fechaHora(b.fecha)}</td><td>{b.usuario}</td><td>{b.folio}</td><td><span className="chip">{b.accion}</span></td><td>{b.detalle}</td></tr>)}</tbody></table></div>}
    </div>
  )
}

export default function MesaEcommerce({ toast }) {
  const [yo, setYo] = useState(null)
  const [s, setS] = useState('bandeja')
  const [abierta, setAbierta] = useState('')
  const [n, setN] = useState(0)
  useEffect(() => { mesa.get('/yo').then(setYo).catch(e => toast(e.message, 'error')) }, [toast])
  if (!yo) return <div className="cargando">Cargando...</div>
  const p = yo.permisos
  const tabs = [['bandeja', 'Mi bandeja'], ['partidas', 'Partidas no enviadas'], ...(p.ver_tablero ? [['tablero', 'Tablero']] : []), ...(p.ver_bitacora ? [['bitacora', 'Bitácora']] : []), ...(p.ver_bitacora ? [['param', 'Parámetros']] : [])]
  const sinc = async () => { try { const r = await mesa.post('/sincronizar'); toast(r.cerradas.length ? `${r.cerradas.length} excepción(es) cerradas por nota de crédito` : `Revisadas ${r.revisadas}: sin cierres nuevos`, 'ok'); setN(n + 1) } catch (e) { toast(e.message, 'error') } }
  return (
    <>
      <div className="inv-fila" style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
        <div className="seg-ctl inv-tabs" role="tablist">{tabs.map(([k, t]) => <button key={k} role="tab" aria-selected={s === k} className={'seg-btn' + (s === k ? ' on' : '')} onClick={() => setS(k)}>{t}</button>)}</div>
        {p.sincronizar && <button className="btn-sec" onClick={sinc}>Buscar notas de crédito en Odoo</button>}
      </div>
      {s === 'bandeja' && <Lista yo={yo} toast={toast} modo="bandeja" onAbrir={setAbierta} refrescar={() => setN(n + 1)} recarga={n} />}
      {s === 'partidas' && <Lista yo={yo} toast={toast} modo="lista" onAbrir={setAbierta} refrescar={() => setN(n + 1)} recarga={n} />}
      {s === 'tablero' && <Tablero toast={toast} />}
      {s === 'bitacora' && <Bitacora toast={toast} />}
      {s === 'param' && <Parametros yo={yo} toast={toast} />}
      {abierta && <Detalle id={abierta} yo={yo} toast={toast} onClose={() => setAbierta('')} onCambio={() => setN(x => x + 1)} />}
    </>
  )
}
