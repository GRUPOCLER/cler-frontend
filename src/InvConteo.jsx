// Detalle de un conteo: avance en el mapa, captura (auditor), incidencias, asignacion y herramientas del gestor.
import { useEffect, useState, useCallback, useRef } from 'react'
import * as api from './api'
import { Modal } from './ControlOV'
import { nf } from './util'
import { MapaSvg, Leyenda, ESTADO_TXT, fh, MenuDesplegable } from './InvUI'
import Gestion, { CargarClasificacion } from './InvGestion'
import * as cola from './invCola'

const inv = api.inv

function Barra({ pct }) {
  const p = Math.max(0, Math.min(100, pct || 0))
  return <div className="ov-barra" role="img" aria-label={`Avance ${Math.round(p)}%`}><div className="ov-barra-pista"><div className="ov-barra-relleno" style={{ width: p + '%' }} /></div><span className="ov-barra-n">{Math.round(p)}%</span></div>
}

const claseAv = (i) => 'inv-e-' + i.e + (i.mia ? ' inv-ub--mia' : '')
const estadoAv = (i) => (i.e === 'fuera' ? 'fuera' : i.e)
const tituloAv = (i) => [i.c, i.b, i.z && 'Zona ' + i.z, ESTADO_TXT[i.e] || i.e, i.mia && 'asignada a ti'].filter(Boolean).join(' - ')
// ---------- AVANCE: mapa coloreado por estado ----------
function Avance({ id, toast }) {
  const [d, setD] = useState(null)
  const [mov, setMov] = useState(false)
  const [det, setDet] = useState(null)
  const cargar = useCallback(() => inv.get(`/conteos/${id}/mapa?movimientos_=${mov}`).then(setD).catch(e => toast(e.message, 'error')), [id, mov, toast])
  useEffect(() => { cargar() }, [cargar])
  if (!d) return <div className="cargando">Cargando mapa...</div>
  const claves = d.gestor ? ['pendiente', 'asignada', 'reconteo', 'ok', 'dif', ...(mov ? ['explicada'] : [])] : ['pendiente', 'asignada', 'reconteo', 'contada']
  const abre = async (i) => { if (i.e === 'fuera') return; try { setDet(await inv.get(`/conteos/${id}/mapa/${encodeURIComponent(i.c)}`)) } catch (e) { toast(e.message, 'error') } }
  return (
    <div className="panel">
      <div className="inv-fila" style={{ justifyContent: 'space-between' }}>
        <div className="panel-titulo" style={{ margin: 0 }}>Avance en el almacen</div>
        <div className="inv-fila">
          {d.gestor && <label className="inv-chk"><input type="checkbox" checked={mov} onChange={e => setMov(e.target.checked)} /> Considerar movimientos de Odoo</label>}
          <button className="btn-sec" onClick={cargar}>Actualizar</button>
        </div>
      </div>
      <MapaSvg items={d.items} claseDe={claseAv} estadoDe={estadoAv} leyenda={claves} onClick={abre} tituloDe={tituloAv} />
      {det && (
        <Modal titulo={det.codigo} sub={ESTADO_TXT[det.estado === 'contada' ? 'contada' : det.estado] || det.estado} onClose={() => setDet(null)}>
          <div className="sub-pag">{[det.bodega, det.zona && 'Zona ' + det.zona, det.grupo, det.asignado_a && 'Asignada a ' + det.asignado_a, det.contada_por && 'Contada por ' + det.contada_por + ' ' + fh(det.fecha_conteo)].filter(Boolean).join(' - ')}</div>
          {det.lineas && (
            <table className="tabla"><thead><tr><th>Clave</th><th>Sistema</th><th>Contado</th><th>Dif.</th></tr></thead>
              <tbody>{det.lineas.map(l => <tr key={l.producto}><td><b>{l.producto}</b>{l.inesperado && <span className="chip chip-warn" style={{ marginLeft: 6 }}>no esperado</span>}<div className="sub-pag" style={{ margin: 0 }}>{l.descripcion}</div>{l.division && <div className="sub-pag" style={{ margin: 0 }}>{l.division}{l.grupo_prod ? ` / ${l.grupo_prod}` : ""}</div>}</td>
                <td>{nf(l.esperado)}</td><td>{l.contado === null ? '-' : nf(l.contado)}</td><td className={l.diferencia ? 'inv-neg' : ''}>{l.diferencia === null ? '-' : nf(l.diferencia)}</td></tr>)}</tbody></table>
          )}
          {det.incidencias && det.incidencias.length > 0 && <div className="sub-pag">Incidencias: {det.incidencias.map(i => i.tipo_txt).join(', ')}</div>}
        </Modal>
      )}
    </div>
  )
}

// ---------- CAPTURA (auditor y gestor) ----------
function Capturar({ id, conteo, toast, onCambio }) {
  const [lista, setLista] = useState(null)
  const [buscar, setBuscar] = useState('')
  const [mias, setMias] = useState(!api.esJefeEn('inventario'))
  const [ver, setVer] = useState('pendiente')
  const [lim, setLim] = useState(300)
  const [abierta, setAbierta] = useState(null)
  const [auto, setAuto] = useState(true)
  const scan = useRef(null)
  const cargar = useCallback(async () => {
    try { setLista(await inv.get(`/conteos/${id}/ubicaciones?mias=${mias}&estado=${ver === 'todas' ? '' : ver}&buscar=${encodeURIComponent(buscar)}&limite=5000`)) } catch (e) { toast(e.message, 'error') }
  }, [id, mias, ver, buscar, toast])
  useEffect(() => { setLim(300) }, [mias, ver, buscar])
  useEffect(() => { const t = setTimeout(cargar, 250); return () => clearTimeout(t) }, [cargar])
  const [pend, setPend] = useState(cola.leer())
  const reenviar = useCallback(async (manual) => {
    if (!cola.leer().length) return
    const r = await cola.enviar(); setPend(cola.leer())
    if (r.enviadas) { toast(r.enviadas + ' captura(s) pendientes enviadas', 'ok'); cargar(); onCambio() } else if (manual) toast('Aun no hay conexion', 'error')
  }, [cargar, onCambio, toast])
  useEffect(() => { const f = () => reenviar(false); window.addEventListener('online', f); const t = setInterval(f, 20000); f(); return () => { window.removeEventListener('online', f); clearInterval(t) } }, [reenviar])
  const abrir = (cod) => { setAbierta(cod) }
  const escaneo = (e) => { e.preventDefault(); const v = buscar.trim().toUpperCase(); if (!v) return; const l = (lista || []).find(x => x.codigo.toUpperCase() === v); abrir(l ? l.codigo : v); setBuscar('') }
  const cerrada = conteo.estatus !== 'abierto'
  return (
    <div className="panel">
      <div className="panel-titulo">Contar ubicaciones</div>
      {pend.length > 0 && <div className="ov-aviso ov-aviso--warn"><b>{pend.length} captura(s) sin enviar</b> ({pend.map(x => x.codigo).join(', ')}). Se guardaron en este equipo por falta de conexion y se envian solas; no cierres la sesion. {pend.filter(x => x.error).map(x => <div key={x.codigo}>{x.codigo}: {x.error} <button type="button" className="btn-sec" onClick={() => { cola.quitar(x.id, x.codigo); setPend(cola.leer()) }}>Descartar</button></div>)} <button type="button" className="btn-sec" onClick={() => reenviar(true)}>Enviar ahora</button></div>}
      {conteo.estatus === 'pausado' && <div className="ov-aviso ov-aviso--warn">El conteo esta en pausa. Un gestor debe reanudarlo para seguir capturando.</div>}
      <form className="inv-fila" onSubmit={escaneo}>
        <input ref={scan} className="inp" autoFocus placeholder="Escanea o escribe la ubicacion" value={buscar} onChange={e => setBuscar(e.target.value)} />
        <button className="btn-principal" type="submit">Abrir</button>
        <select className="inp" style={{ maxWidth: 190 }} value={ver} onChange={e => setVer(e.target.value)}><option value="pendiente">Pendientes de contar</option><option value="contada">Ya contadas</option><option value="todas">Todas</option></select>
        {api.esJefeEn('inventario') && <label className="inv-chk"><input type="checkbox" checked={mias} onChange={e => setMias(e.target.checked)} /> Solo las mias</label>}
        <label className="inv-chk" title="Al guardar una ubicacion se abre la siguiente pendiente de la lista"><input type="checkbox" checked={auto} onChange={e => setAuto(e.target.checked)} /> Abrir la siguiente al guardar</label>
      </form>
      {lista && ver === 'pendiente' && lista.length > 0 && <div className="cap-avance" role="status"><b>{nf(lista.length)}</b> {lista.length === 1 ? 'ubicación pendiente' : 'ubicaciones pendientes'}{mias ? ' tuyas' : ''}</div>}
      {!lista ? <div className="cargando">Cargando...</div> : lista.length === 0 ? <div className="sub-pag" style={{ marginTop: 12 }}>{mias ? 'No tienes ubicaciones asignadas que coincidan.' : ver === 'pendiente' ? 'No hay ubicaciones pendientes.' : 'Sin ubicaciones.'}</div> : (
        <div className="lista-scroll"><table className="tabla"><thead><tr><th>Ubicacion</th><th>Grupo</th><th>Estado</th><th>Asignada a</th></tr></thead>
          <tbody>{lista.slice(0, lim).map(u => (
            <tr key={u.codigo} onClick={() => !cerrada && abrir(u.codigo)}>
              <td><b>{u.codigo}</b></td><td>{u.grupo}</td>
              <td><span className={'chip ' + (u.estado === 'contada' ? 'chip-ok' : u.estado === 'reconteo' ? 'chip-warn' : '')}>{u.estado === 'reconteo' ? 'Reconteo ' + u.ronda : u.estado}</span></td>
              <td>{u.asignado_a || '-'}</td></tr>))}</tbody></table>
          <div className="sub-pag" style={{ padding: '8px 0' }}>Mostrando {Math.min(lim, lista.length)} de {lista.length}{lista.length > lim && <> · <button type="button" className="btn-sec" onClick={() => setLim(lim + 500)}>Mostrar 500 más</button> <button type="button" className="btn-sec" onClick={() => setLim(lista.length)}>Mostrar todas</button></>}. Usa el buscador para ir directo a una ubicación.</div></div>
      )}
      {abierta && <ModalCaptura id={id} codigo={abierta} toast={toast} onClose={() => setAbierta(null)} onGuardada={() => {
        const pendientes = (lista || []).filter(x => x.estado !== 'contada')
        const i = pendientes.findIndex(x => x.codigo === abierta)
        const sig = pendientes.filter(x => x.codigo !== abierta)[Math.max(0, i)] || null
        cargar(); onCambio()
        if (auto && sig && !cerrada) { setAbierta(sig.codigo); toast('Guardada. Sigue: ' + sig.codigo, 'ok') }
        else { setAbierta(null); if (auto && !sig && ver === 'pendiente') toast('Guardada. No quedan ubicaciones pendientes en esta lista', 'ok') }
      }} />}
    </div>
  )
}

function ModalCaptura({ id, codigo, toast, onClose, onGuardada }) {
  const [u, setU] = useState(null)
  const [vals, setVals] = useState({})
  const [extras, setExtras] = useState([])
  const [nota, setNota] = useState('')
  const [ocupado, setOcupado] = useState(false)
  const [confirma, setConfirma] = useState(null)
  const [incid, setIncid] = useState(false)
  useEffect(() => {
    inv.get(`/conteos/${id}/ubicacion/${encodeURIComponent(codigo)}`).then(x => {
      setU(x); setNota(x.nota || '')
      const v = {}; x.lineas.forEach(l => { v[l.producto] = l.contado === null || l.contado === undefined ? '' : String(l.contado) }); setVals(v)
    }).catch(e => { toast(e.message, 'error'); onClose() })
  }, [id, codigo, toast, onClose])
  if (!u) return null
  const guardar = async (extra = {}) => {
    const lineas = u.lineas.filter(l => !l.inesperado || vals[l.producto] !== '').map(l => ({ producto: l.producto, contado: vals[l.producto] === '' ? undefined : Number(vals[l.producto]) }))
    for (const x of extras) if (x.producto.trim() && x.contado !== '') lineas.push({ producto: x.producto.trim(), descripcion: x.descripcion, contado: Number(x.contado), otra_un: x.otra_un })
    setOcupado(true)
    try {
      await inv.post(`/conteos/${id}/capturar`, { codigo, lineas, nota, ...extra })
      toast(codigo + ' guardada', 'ok'); onGuardada()
    } catch (e) {
      if (cola.esRed(e)) {
        cola.agregar(id, codigo, { codigo, lineas, nota, ...extra })
        toast('Sin conexion: la captura de ' + codigo + ' quedo guardada en este equipo y se enviara sola. No cierres la sesion.', 'ok'); onGuardada(); return
      }
      if (e.message.startsWith('CONFIRMAR:')) setConfirma(e.message.slice(10).replace(/\n\n¿Guardar tal cual.*$/s, ''))
      else toast(e.message, 'error')
      setOcupado(false)
    }
  }
  const faltaAlgo = u.lineas.some(l => !l.inesperado && vals[l.producto] === '')
  const addExtra = () => setExtras(x => [...x, { producto: '', descripcion: '', contado: '', otra_un: false }])
  const setEx = (i, k, v) => setExtras(x => x.map((e, j) => j === i ? { ...e, [k]: v } : e))
  return (
    <Modal titulo={codigo} sub={[u.grupo, u.estado === 'reconteo' ? `Reconteo ${u.ronda}${u.modo_reco === 'previo' ? ' (con cuenta previa)' : ' (a ciegas)'}` : ''].filter(Boolean).join(' - ')} onClose={onClose}>
      {u.lineas.length === 0 && <div className="sub-pag">El sistema no tiene productos en esta ubicacion. Si encuentras algo, agregalo abajo.</div>}
      <div className="inv-lineas">
        {u.lineas.map(l => (
          <div key={l.producto} className="inv-linea">
            <div><b>{l.producto}</b>{l.inesperado && <span className="chip chip-warn" style={{ marginLeft: 6 }}>no esperado</span>}<div className="sub-pag" style={{ margin: 0 }}>{l.descripcion}{l.esperado !== null && l.esperado !== undefined ? ` - sistema ${nf(l.esperado)}` : ''}</div>{l.division && <div className="sub-pag" style={{ margin: 0 }}>{l.division}{l.grupo_prod ? ` / ${l.grupo_prod}` : ''}</div>}</div>
            <input className="inp inv-cant" inputMode="decimal" type="number" min="0" aria-label={'Cantidad contada de ' + l.producto} value={vals[l.producto] ?? ''} onChange={e => setVals(v => ({ ...v, [l.producto]: e.target.value }))} />
          </div>
        ))}
        {extras.map((x, i) => (
          <div key={i} className="inv-linea inv-linea--extra">
            <div className="inv-extra-campos">
              <input className="inp" placeholder="Clave del producto" value={x.producto} onChange={e => setEx(i, 'producto', e.target.value)} />
              <input className="inp" placeholder="Descripcion (opcional)" value={x.descripcion} onChange={e => setEx(i, 'descripcion', e.target.value)} />
              <label className="inv-chk"><input type="checkbox" checked={x.otra_un} onChange={e => setEx(i, 'otra_un', e.target.checked)} /> Es de otra unidad de negocio</label>
            </div>
            <input className="inp inv-cant" inputMode="decimal" type="number" min="0" aria-label="Cantidad" value={x.contado} onChange={e => setEx(i, 'contado', e.target.value)} />
          </div>
        ))}
      </div>
      <div className="inv-fila" style={{ marginTop: 10 }}>
        <button className="btn-sec" onClick={addExtra}>Agregar producto no esperado</button>
        <button className="btn-sec" onClick={() => setIncid(true)}>Reportar incidencia</button>
      </div>
      <label className="inv-form" style={{ marginTop: 10 }}>Nota (opcional)<input className="inp" value={nota} onChange={e => setNota(e.target.value)} /></label>
      <div className="inv-fila" style={{ justifyContent: 'space-between', marginTop: 14 }}>
        <button className="btn-sec" disabled={ocupado} onClick={() => guardar({ vacia: true, confirmar: true })}>Ubicacion vacia</button>
        <button className="btn-principal" disabled={ocupado || faltaAlgo} onClick={() => guardar()}>{ocupado ? 'Guardando...' : 'Guardar conteo'}</button>
      </div>
      {faltaAlgo && <div className="sub-pag">Captura todas las cantidades. Si no hay nada de un producto, escribe 0.</div>}
      {confirma && (
        <Modal titulo="Revisa antes de guardar" onClose={() => setConfirma(null)}>
          <div style={{ whiteSpace: 'pre-line', marginBottom: 14 }}>{confirma}</div>
          <div className="inv-fila" style={{ justifyContent: 'flex-end' }}>
            <button className="btn-sec" onClick={() => setConfirma(null)}>Corregir</button>
            <button className="btn-principal" onClick={() => { setConfirma(null); guardar({ confirmar: true }) }}>Si, es correcto: guardar</button>
          </div>
        </Modal>
      )}
      {incid && <ModalIncidencia id={id} codigo={codigo} toast={toast} onClose={() => setIncid(false)} />}
    </Modal>
  )
}

// ---------- INCIDENCIAS ----------
function reduceFoto(archivo) {
  return new Promise((ok, mal) => {
    const r = new FileReader()
    r.onload = () => {
      const im = new Image()
      im.onload = () => {
        const k = Math.min(1, 1000 / Math.max(im.width, im.height)); const c = document.createElement('canvas')
        c.width = Math.round(im.width * k); c.height = Math.round(im.height * k); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height)
        ok(c.toDataURL('image/jpeg', 0.7))
      }
      im.onerror = () => mal(new Error('No se pudo leer la foto')); im.src = r.result
    }
    r.onerror = () => mal(new Error('No se pudo leer la foto')); r.readAsDataURL(archivo)
  })
}

function ModalIncidencia({ id, codigo, tipo0, toast, onClose, onCreada }) {
  const [op, setOp] = useState(null)
  const [items, setItems] = useState([{ producto: '', cantidad: '', ya: false }])
  const [confirma, setConfirma] = useState(null)
  const [alms, setAlms] = useState(null)
  const [alm, setAlm] = useState('')
  const [f, setF] = useState({ tipo: tipo0 || '', codigo: codigo || '', producto: '', cantidad: '', impacto: 'No aplica', accion: 'Pendiente de definir', detalle: '', foto: null })
  const [ocupado, setOcupado] = useState(false)
  useEffect(() => { inv.get('/incidencias/opciones').then(setOp).catch(() => {}) }, [])
  useEffect(() => { if (tipo0 === 'virtual_fisico') inv.get('/almacenes-odoo').then(setAlms).catch(() => setAlms({ almacenes: [], aviso: 'No se pudo leer la lista de almacenes de Odoo; escribe el nombre del almacen.' })) }, [tipo0])
  const set = (k, v) => setF(x => ({ ...x, [k]: v }))
  const foto = async (e) => { const a = e.target.files[0]; if (!a) return; try { set('foto', { data: await reduceFoto(a), tipo: 'image/jpeg' }) } catch (er) { toast(er.message, 'error') } }
  const enviar = async () => {
    setOcupado(true)
    try { await inv.post(`/conteos/${id}/incidencias`, { ...f, cantidad: Number(f.cantidad) }); toast('Incidencia registrada', 'ok'); onCreada && onCreada(); onClose() }
    catch (e) { toast(e.message, 'error'); setOcupado(false) }
  }
  const virtual = f.tipo === 'virtual_fisico'
  const recarga = () => { setAlms(null); inv.get('/almacenes-odoo?refrescar=true').then(setAlms).catch(e => setAlms({ almacenes: [], aviso: 'No se pudo leer la lista: ' + e.message })) }
  const agrega = f.tipo === 'productos_agregados' || virtual
  const setIt = (i, k, v) => setItems(x => x.map((e, j) => j === i ? { ...e, [k]: v } : e))
  const listos = items.filter(x => x.producto.trim() && Number(x.cantidad) > 0)
  const agregar = async (confirmar) => {
    setOcupado(true)
    try {
      const r = await inv.post(`/conteos/${id}/incidencias/agregar-productos`, { tipo: f.tipo, almacen_virtual: virtual ? alm : undefined, codigo: f.codigo, productos: listos.map(x => ({ producto: x.producto.trim(), cantidad: Number(x.cantidad), ya_contado: virtual && x.ya ? true : undefined })), detalle: f.detalle, confirmar: confirmar || undefined })
      toast(virtual ? `${r.agregados} producto(s) registrados como del almacen ${alm}` : `${r.agregados} producto(s) agregados a ${f.codigo.toUpperCase()}`, 'ok'); onCreada && onCreada(); onClose()
    } catch (e) {
      if (e.message.startsWith('CONFIRMAR:')) setConfirma(e.message.slice(10).replace(/\n\n¿Guardar tal cual.*$/s, ''))
      else toast(e.message, 'error')
      setOcupado(false)
    }
  }
  if (!op) return null
  return (
    <Modal titulo={virtual ? 'Producto de almacen virtual en el fisico' : agrega ? 'Agregar productos no contados' : 'Reportar incidencia'} onClose={onClose}>
      {agrega ? (
        <div className="inv-form">
          <div className="sub-pag">{virtual ? 'Producto que en Odoo pertenece a otro almacen pero esta fisicamente aqui (por ejemplo apartado para despachar). Cuenta en el conteo y queda identificado con su almacen.' : 'Se agregan los productos de la lista a la ubicación indicada: quedan sumados al conteo y registrados como incidencia, con tu nombre y la hora.'}</div>
          {virtual && (!alms ? <div className="cargando">Leyendo almacenes de Odoo...</div> : <>
            <label>Almacen de Odoo al que pertenece el producto
              <input className="inp" list="lista-almacenes" value={alm} onChange={e => setAlm(e.target.value)} placeholder={alms.almacenes.length ? `Escribe para buscar entre ${alms.almacenes.length} almacenes...` : 'Nombre del almacen'} autoComplete="off" />
              <datalist id="lista-almacenes">{alms.almacenes.map(a => <option key={a.nombre} value={a.nombre}>{[a.codigo, a.tipo === 'ubicacion' ? 'ubicacion raiz' : '', a.activo === false ? 'archivado' : ''].filter(Boolean).join(' · ')}</option>)}</datalist></label>
            {alms.aviso ? <div className="ov-aviso ov-aviso--warn">{alms.aviso} <button type="button" className="btn-sec" onClick={recarga}>Reintentar</button></div>
              : <div className="sub-pag">{alms.almacenes.length} almacenes leidos de Odoo. <button type="button" className="btn-sec" onClick={recarga}>Actualizar lista</button></div>}</>)}
          <label>Ubicacion<input className="inp" value={f.codigo} onChange={e => set('codigo', e.target.value)} placeholder="Ej. ADISR1AC01N01" /></label>
          {items.map((x, i) => <div key={i} className="inv-fila" style={{ alignItems: 'flex-end' }}>
            <label style={{ flex: 2 }}>Producto (clave o numero de parte)<input className="inp" value={x.producto} onChange={e => setIt(i, 'producto', e.target.value)} /></label>
            <label style={{ flex: 1 }}>Cantidad<input className="inp" type="number" min="0" inputMode="decimal" value={x.cantidad} onChange={e => setIt(i, 'cantidad', e.target.value)} /></label>
            {virtual && <label className="inv-chk" style={{ flex: 1 }}><input type="checkbox" checked={x.ya} onChange={e => setIt(i, 'ya', e.target.checked)} /> Ya estaba contado (solo identificar)</label>}
            {items.length > 1 && <button type="button" className="btn-sec" aria-label="Quitar producto" onClick={() => setItems(a => a.filter((_, j) => j !== i))}>Quitar</button>}
          </div>)}
          <button type="button" className="btn-sec" onClick={() => setItems(a => [...a, { producto: '', cantidad: '', ya: false }])}>+ Otro producto</button>
          <label>Detalle (opcional)<input className="inp" value={f.detalle} onChange={e => set('detalle', e.target.value)} placeholder="Ej. estaban detrás de la tarima" /></label>
          <div className="inv-fila" style={{ justifyContent: 'flex-end' }}>
            <button className="btn-sec" onClick={onClose}>Cancelar</button>
            <button className="btn-principal" disabled={ocupado || !f.codigo.trim() || listos.length === 0 || (virtual && !alm.trim())} onClick={() => agregar(false)}>{ocupado ? 'Guardando...' : virtual ? `Registrar ${listos.length || ''} producto(s)` : `Agregar ${listos.length || ''} producto(s) al conteo`}</button>
          </div>
          {confirma && <div className="ov-aviso ov-aviso--warn"><div style={{ whiteSpace: 'pre-line', marginBottom: 10 }}>{confirma}</div>
            <div className="inv-fila"><button className="btn-sec" onClick={() => setConfirma(null)}>Corregir</button><button className="btn-principal" onClick={() => { setConfirma(null); agregar(true) }}>Si, es correcto: agregar</button></div></div>}
        </div>
      ) : (
      <div className="inv-form">
        <label>Tipo<select className="inp" value={f.tipo} onChange={e => set('tipo', e.target.value)}><option value="">Elige...</option>{Object.entries(op.tipos).filter(([k]) => k !== 'productos_agregados' && k !== 'virtual_fisico').map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select></label>
        <label>Ubicacion<input className="inp" value={f.codigo} onChange={e => set('codigo', e.target.value)} /></label>
        <label>Numero de parte o descripcion<input className="inp" value={f.producto} onChange={e => set('producto', e.target.value)} /></label>
        <label>Cantidad afectada<input className="inp" type="number" min="0" inputMode="decimal" value={f.cantidad} onChange={e => set('cantidad', e.target.value)} /></label>
        <label>Impacto<select className="inp" value={f.impacto} onChange={e => set('impacto', e.target.value)}>{op.impactos.map(x => <option key={x}>{x}</option>)}</select></label>
        <label>Accion tomada<select className="inp" value={f.accion} onChange={e => set('accion', e.target.value)}>{op.acciones.map(x => <option key={x}>{x}</option>)}</select></label>
        <label>Detalle<input className="inp" value={f.detalle} onChange={e => set('detalle', e.target.value)} /></label>
        <label className="btn-sec inv-archivo">{f.foto ? 'Foto lista (cambiar)' : 'Tomar o elegir foto'}<input type="file" accept="image/*" capture="environment" hidden onChange={foto} /></label>
        <div className="inv-fila" style={{ justifyContent: 'flex-end' }}>
          <button className="btn-sec" onClick={onClose}>Cancelar</button>
          <button className="btn-principal" disabled={ocupado || !f.tipo || !f.producto || !(Number(f.cantidad) > 0)} onClick={enviar}>{ocupado ? 'Enviando...' : 'Registrar incidencia'}</button>
        </div>
      </div>
      )}
    </Modal>
  )
}

function Incidencias({ id, toast, gestor }) {
  const [lista, setLista] = useState(null)
  const [nueva, setNueva] = useState(false)
  const [agr, setAgr] = useState(false)
  const [vir, setVir] = useState(false)
  const [pasar, setPasar] = useState(null)
  const [pasando, setPasando] = useState(false)
  const cargar = useCallback(() => inv.get(`/conteos/${id}/incidencias`).then(setLista).catch(e => toast(e.message, 'error')), [id, toast])
  useEffect(() => { cargar() }, [cargar])
  const resolver = async (i, reabrir) => { try { await inv.post(`/incidencias/${i.id}/resolver`, { reabrir, nota: '' }); cargar() } catch (e) { toast(e.message, 'error') } }
  const confirmaPasar = async () => {
    setPasando(true)
    try { await inv.post(`/incidencias/${pasar.id}/pasar-al-conteo`, {}); toast(`${pasar.producto}: ${nf(pasar.cantidad)} pzs pasadas al conteo`, 'ok'); setPasar(null); cargar() }
    catch (e) { toast(e.message, 'error') } finally { setPasando(false) }
  }
  return (
    <div className="panel">
      <div className="inv-fila" style={{ justifyContent: 'space-between' }}>
        <div className="panel-titulo" style={{ margin: 0 }}>Incidencias</div>
        <div className="inv-fila">
          {gestor && <button className="btn-sec" onClick={() => inv.csv(`/conteos/${id}/incidencias/csv`).catch(e => toast(e.message, 'error'))}>Descargar CSV</button>}
          <button className="btn-sec" onClick={() => setAgr(true)}>Agregar productos no contados</button>
          <button className="btn-sec" onClick={() => setVir(true)}>Virtual en físico</button>
          <button className="btn-principal" onClick={() => setNueva(true)}>Nueva incidencia</button>
        </div>
      </div>
      {!lista ? <div className="cargando">Cargando...</div> : lista.length === 0 ? <div className="sub-pag" style={{ marginTop: 12 }}>Sin incidencias.</div> : (
        <div className="lista-scroll"><table className="tabla"><thead><tr><th>Fecha</th><th>Ubicacion</th><th>Producto</th><th>Tipo</th><th>Cant.</th><th>Estado</th>{gestor && <th />}</tr></thead>
          <tbody>{lista.map(i => (
            <tr key={i.id} style={{ cursor: 'default' }}>
              <td>{fh(i.fecha)}</td><td>{i.codigo}</td><td>{i.producto}{i.almacen_virtual && <span className="chip" style={{ marginLeft: 6 }}>{i.almacen_virtual}</span>}{i.tipo === 'virtual_fisico' && <span className={'chip ' + (i.validacion_odoo === 'ok' ? 'chip-ok' : ['sin_existencia', 'no_en_odoo', 'parcial'].includes(i.validacion_odoo) ? 'chip-warn' : '')} style={{ marginLeft: 6 }}>{{ ok: 'Hay en Odoo', parcial: 'Parcial en Odoo', sin_existencia: 'Sin existencia en Odoo', no_en_odoo: 'No existe en Odoo' }[i.validacion_odoo] || 'Sin validar'}</span>}<div className="sub-pag" style={{ margin: 0 }}>{i.detalle}</div></td><td>{i.tipo_txt}</td><td>{nf(i.cantidad)}</td>
              <td><span className={'chip ' + (i.estado === 'resuelta' ? 'chip-ok' : 'chip-warn')}>{i.estado}</span></td>
              {gestor && <td><div className="inv-fila">{i.tipo === 'sobrante' && !i.pasada_fecha && <button className="btn-principal" onClick={() => setPasar(i)}>Pasar al conteo</button>}{i.pasada_fecha && <span className="chip chip-ok" title={'Por ' + i.pasada_por}>Ya está en el conteo</span>}<button className="btn-sec" onClick={() => resolver(i, i.estado === 'resuelta')}>{i.estado === 'resuelta' ? 'Reabrir' : 'Resolver'}</button></div></td>}
            </tr>))}</tbody></table></div>
      )}
      {pasar && (
        <Modal titulo="Pasar sobrante al conteo" sub="Suma estas piezas a lo contado en esa ubicación. Odoo no se modifica." onClose={() => setPasar(null)}>
          <div className="inv-form">
            <div><b>{pasar.producto}</b> · {nf(pasar.cantidad)} pzs en <b>{pasar.codigo}</b></div>
            <div className="sub-pag" style={{ margin: 0 }}>Reportó: {pasar.auditor || pasar.reportado_por} · {fh(pasar.fecha)}</div>
            <div className="inv-aviso"><b>Por qué está ahí:</b> {pasar.detalle || 'El auditor no escribió el motivo.'}<div className="sub-pag" style={{ margin: 0 }}>Impacto: {pasar.impacto || '-'} · Acción: {pasar.accion || '-'}</div></div>
            <div className="sub-pag" style={{ margin: 0 }}>La incidencia quedará resuelta y conservará este motivo en su nota. No se puede pasar dos veces.</div>
            <div className="inv-fila" style={{ justifyContent: 'flex-end' }}>
              <button className="btn-sec" onClick={() => setPasar(null)}>Cancelar</button>
              <button className="btn-principal" disabled={pasando} onClick={confirmaPasar}>{pasando ? 'Pasando...' : 'Pasar al conteo'}</button>
            </div>
          </div>
        </Modal>)}
      {nueva && <ModalIncidencia id={id} toast={toast} onClose={() => setNueva(false)} onCreada={cargar} />}
      {vir && <ModalIncidencia id={id} tipo0="virtual_fisico" toast={toast} onClose={() => setVir(false)} onCreada={cargar} />}
      {agr && <ModalIncidencia id={id} tipo0="productos_agregados" toast={toast} onClose={() => setAgr(false)} onCreada={cargar} />}
    </div>
  )
}

// ---------- ASIGNAR (gestor) ----------
function Asignar({ id, toast, onCambio }) {
  const [grupos, setGrupos] = useState(null)
  const [us, setUs] = useState([])
  const [sel, setSel] = useState({})
  const [quien, setQuien] = useState('')
  const [div, setDiv] = useState('')
  const cargar = useCallback(() => inv.get(`/conteos/${id}/grupos`).then(setGrupos).catch(e => toast(e.message, 'error')), [id, toast])
  useEffect(() => { cargar(); inv.get('/usuarios').then(setUs).catch(() => {}) }, [cargar])
  const asignar = async () => {
    const gs = Object.keys(sel).filter(k => sel[k])
    try { const r = await inv.post(`/conteos/${id}/asignar`, { grupos: gs, email: quien }); toast(`${r.cambiadas} ubicaciones ${quien ? 'asignadas' : 'sin asignar'}`, 'ok'); setSel({}); cargar(); onCambio() }
    catch (e) { toast(e.message, 'error') }
  }
  if (!grupos) return <div className="cargando">Cargando...</div>
  const nombresDiv = [...new Set(grupos.flatMap(g => (g.divisiones || []).map(d => d.nombre)))].sort()
  const vis = div ? grupos.filter(g => (g.divisiones || []).some(d => d.nombre === div)) : grupos
  const todos = vis.length > 0 && vis.every(g => sel[g.grupo])
  return (
    <div className="panel">
      <div className="panel-titulo">Asignar por rack</div>
      <div className="inv-fila">
        <select className="inp" value={quien} onChange={e => setQuien(e.target.value)}><option value="">Sin asignar</option>{us.map(u => <option key={u.usuario} value={u.usuario}>{u.nombre} ({u.rol})</option>)}</select>
        <button className="btn-principal" disabled={!Object.values(sel).some(Boolean)} onClick={asignar}>Aplicar a los seleccionados</button>
        {nombresDiv.length > 0 && <label className="inv-chk">Ver racks con <select className="inp" value={div} onChange={e => setDiv(e.target.value)} aria-label="Filtrar por división"><option value="">Todas las divisiones</option>{nombresDiv.map(n => <option key={n} value={n}>{n}</option>)}</select></label>}
      </div>
      <div className="lista-scroll"><table className="tabla"><thead><tr><th style={{ width: 40 }}><input type="checkbox" aria-label="Seleccionar todos" checked={todos} onChange={e => setSel(s => ({ ...s, ...Object.fromEntries(vis.map(g => [g.grupo, e.target.checked])) }))} /></th><th>Grupo</th><th>Divisiones de sus productos</th><th>Ubicaciones</th><th>Contadas</th><th>Asignado a</th></tr></thead>
        <tbody>{vis.map(g => (
          <tr key={g.grupo} style={{ cursor: 'default' }}>
            <td><input type="checkbox" aria-label={'Seleccionar ' + g.grupo} checked={!!sel[g.grupo]} onChange={e => setSel(s => ({ ...s, [g.grupo]: e.target.checked }))} /></td>
            <td><b>{g.grupo}</b></td><td>{(g.divisiones || []).slice(0, 3).map(d => d.nombre + ' (' + d.productos + ')').join(' · ')}{(g.divisiones || []).length > 3 ? ` · +${g.divisiones.length - 3} más` : ''}</td><td>{g.total}</td><td>{g.contadas}</td><td>{g.asignado_a || '-'}</td></tr>))}</tbody></table></div>
    </div>
  )
}

// ---------- contenedor ----------
const ESTATUS_DET = { abierto: ['En curso', 'chip-ok'], pausado: ['Pausado', 'chip-warn'], cerrado: ['Cerrado', ''] }

export default function ConteoDetalle({ id, toast }) {
  const gestor = api.esJefeEn('inventario')
  const [c, setC] = useState(null)
  const [tab, setTab] = useState(gestor ? 'avance' : 'contar')
  const [modal, setModal] = useState(null)
  const [clasif, setClasif] = useState(false)
  const [motivo, setMotivo] = useState('')
  useEffect(() => { const f = (e) => { if (e.detail && e.detail.tab) setTab(e.detail.tab); window.scrollTo({ top: 0, behavior: 'smooth' }) }; window.addEventListener('inv-ir', f); return () => window.removeEventListener('inv-ir', f) }, [])
  const cargar = useCallback(() => inv.get('/conteos/' + id).then(setC).catch(e => toast(e.message, 'error')), [id, toast])
  useEffect(() => { cargar() }, [cargar])
  if (!c) return <div className="cargando">Cargando conteo...</div>
  const accion = async (ruta, body, msg) => {
    try { await inv.post(`/conteos/${id}/${ruta}`, body); toast(msg, 'ok'); setModal(null); setMotivo(''); cargar() } catch (e) { toast(e.message, 'error') }
  }
  const tabs = gestor
    ? [['avance', 'Avance'], ['contar', 'Contar'], ['asignar', 'Asignar'], ['incidencias', 'Incidencias'], ['gestion', 'Reportes y revisión']]
    : [['contar', 'Contar'], ['avance', 'Avance'], ['incidencias', 'Incidencias']]
  return (
    <>
      <div className="panel">
        <div className="inv-fila" style={{ justifyContent: 'space-between' }}>
          <div><div className="panel-titulo" style={{ margin: 0 }}>{c.nombre}</div><div className="sub-pag" style={{ margin: 0 }}>{[c.alcance, c.ciego ? 'conteo ciego' : 'con cantidad del sistema', 'creado ' + fh(c.fecha) + ' por ' + c.creado_por].filter(Boolean).join(' · ')} · <span className="cnt-id">{c.id}</span></div></div>
          <span className={'chip ' + (ESTATUS_DET[c.estatus] || ['', ''])[1]}>{(ESTATUS_DET[c.estatus] || [c.estatus])[0]}</span>
        </div>
        <Barra pct={c.progreso.pct} />
        <div className="sub-pag">{nf(c.progreso.contadas)} de {nf(c.progreso.ubicaciones)} ubicaciones contadas{c.progreso.pendientes > 0 ? ` · faltan ${nf(c.progreso.pendientes)}` : ''}</div>
        {c.origenes && <div className="ov-aviso"><b>Conteo consolidado de {c.origenes.split(',').length} conteos.</b> Es una copia de lo contado en ellos (los originales no cambian). Aquí revisas, ajustas y generas los reportes de todo el conjunto.
          <details><summary>Ver los conteos que lo forman</summary><div className="cnt-id" style={{ marginTop: 4 }}>{c.origenes.split(',').join(', ')}</div></details></div>}
        {c.oculto && <div className="ov-aviso ov-aviso--warn"><b>Conteo oculto</b> (no valido) por {c.oculto_por} el {fh(c.oculto_fecha)}: {c.oculto_motivo}. Sigue guardado; solo los administradores lo ven.</div>}
        {c.pausa && <div className="ov-aviso ov-aviso--warn">En pausa desde {fh(c.pausa.inicio)} por {c.pausa.pausado_por}{c.pausa.motivo ? ': ' + c.pausa.motivo : ''}</div>}
        {gestor && (
          <div className="inv-fila">
            {c.estatus === 'abierto' && <button className="btn-sec" onClick={() => setModal('pausar')}>Pausar</button>}
            {c.estatus === 'pausado' && <button className="btn-principal" onClick={() => accion('reanudar', {}, 'Conteo reanudado')}>Reanudar</button>}
            {c.estatus !== 'cerrado' && <button className="btn-sec" onClick={() => setModal('cerrar')}>Cerrar conteo</button>}
            {c.estatus === 'cerrado' && <button className="btn-sec" onClick={() => setModal('reabrir')}>Reabrir</button>}
            {gestor && <MenuDesplegable etiqueta="Más" alinear="izq" items={[{ t: 'Cargar clasificación de productos', d: 'Excel con división y grupo (DF CATEGORIAS)', f: () => setClasif(true) }, ...(api.esAdmin() ? [c.oculto ? { t: 'Mostrar conteo', d: 'Vuelve a aparecer en la lista para todos', f: () => accion('mostrar', {}, 'Conteo visible de nuevo') } : { t: 'Ocultar conteo', d: 'Para conteos no válidos; no se borra nada', f: () => setModal('ocultar') }] : [])]} />}
            {clasif && <CargarClasificacion onClose={() => setClasif(false)} onListo={cargar} />}
          </div>
        )}
      </div>
      <div className="seg-ctl inv-tabs" role="tablist">
        {tabs.map(([k, t]) => <button key={k} role="tab" aria-selected={tab === k} className={'seg-btn' + (tab === k ? ' on' : '')} onClick={() => setTab(k)}>{t}</button>)}
      </div>
      {tab === 'avance' && <Avance id={id} toast={toast} />}
      {tab === 'contar' && <Capturar id={id} conteo={c} toast={toast} onCambio={cargar} />}
      {tab === 'asignar' && gestor && <Asignar id={id} toast={toast} onCambio={cargar} />}
      {tab === 'incidencias' && <Incidencias id={id} toast={toast} gestor={gestor} />}
      {tab === 'gestion' && gestor && <Gestion id={id} conteo={c} toast={toast} onCambio={cargar} />}
      {modal === 'pausar' && (
        <Modal titulo="Pausar conteo" sub="Nadie podra capturar hasta que lo reanudes. El tiempo en pausa queda registrado." onClose={() => setModal(null)}>
          <label className="inv-form">Motivo<input className="inp" value={motivo} onChange={e => setMotivo(e.target.value)} placeholder="Ej. fin de turno" /></label>
          <div className="inv-fila" style={{ justifyContent: 'flex-end', marginTop: 12 }}><button className="btn-sec" onClick={() => setModal(null)}>Cancelar</button><button className="btn-principal" onClick={() => accion('pausar', { motivo }, 'Conteo en pausa')}>Pausar</button></div>
        </Modal>
      )}
      {modal === 'ocultar' && (
        <Modal titulo="Ocultar conteo no válido" sub="No se borra nada: capturas, incidencias y reportes siguen guardados. Deja de aparecer en la lista para todos menos para ti (Ver ocultos) y puedes mostrarlo de nuevo." onClose={() => setModal(null)}>
          <label className="inv-form">Motivo (obligatorio)<input className="inp" value={motivo} onChange={e => setMotivo(e.target.value)} placeholder="Ej. se creó con el almacén equivocado" /></label>
          <div className="inv-fila" style={{ justifyContent: 'flex-end', marginTop: 12 }}><button className="btn-sec" onClick={() => setModal(null)}>Cancelar</button><button className="btn-principal" disabled={motivo.trim().length < 5} onClick={() => accion('ocultar', { motivo }, 'Conteo oculto')}>Ocultar</button></div>
        </Modal>
      )}
      {modal === 'cerrar' && (
        <Modal titulo="Cerrar conteo" sub={`Hay ${c.progreso.pendientes} ubicaciones sin contar. Al cerrar se guarda una foto de las cifras para comparar despues.`} onClose={() => setModal(null)}>
          <div className="inv-fila" style={{ justifyContent: 'flex-end' }}><button className="btn-sec" onClick={() => setModal(null)}>Cancelar</button><button className="btn-principal" onClick={() => accion('cerrar', {}, 'Conteo cerrado')}>Cerrar conteo</button></div>
        </Modal>
      )}
      {modal === 'reabrir' && (
        <Modal titulo="Reabrir conteo" sub="Queda en pausa hasta que lo reanudes." onClose={() => setModal(null)}>
          <label className="inv-form">Motivo<input className="inp" value={motivo} onChange={e => setMotivo(e.target.value)} /></label>
          <div className="inv-fila" style={{ justifyContent: 'flex-end', marginTop: 12 }}><button className="btn-sec" onClick={() => setModal(null)}>Cancelar</button><button className="btn-principal" onClick={() => accion('reabrir', { motivo }, 'Conteo reabierto (en pausa)')}>Reabrir</button></div>
        </Modal>
      )}
    </>
  )
}
