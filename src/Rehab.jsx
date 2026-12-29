// ============================================================
//  EQUIPOS REHABILITADOS (Inventario y Operaciones)
//  Servicio y Garantia manda equipos rehabilitados al almacen y aun no estan en Odoo.
//  Se precarga la relacion en Excel; el almacen confirma la llegada, califica (AA, A, B, C, D) y ubica con escaneo.
//  Registro propio de la plataforma: Odoo no se modifica.
// ============================================================
import { confirmar } from './Confirmar.jsx'
import React, { useEffect, useState, useCallback, useMemo } from 'react'
import * as api from './api'
import { Modal } from './compartido'
import { fh } from './InvUI'
import { nf } from './util'
import { nombreRol } from './modulos.js'

export const GRADOS = ['AA', 'A', 'B', 'C', 'D']
export const GRADO_TXT = { AA: 'Técnicamente nuevo, caja en buen estado', A: 'Buen estado, posibles detalles estéticos', B: 'Detalles estéticos y rehabilitaciones menores', C: 'Rehabilitaciones mayores', D: 'No apto para venta' }
export const ORIGENES = { devolucion: 'Devolución', rehabilitacion: 'Rehabilitación', servicio: 'Servicio', garantia: 'Garantía', traslado: 'Traslado', otro: 'Otro' }
export const UNIDADES = ['Raiker', 'ECOR', 'Korei', 'TDK Machinery', 'Hyundai Energy', 'Surtidora del Pastelero', 'Reliant']
const DOC_TIPOS = { factura: 'Factura', nota_venta: 'Nota de venta' }
const norm = (s) => String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, '')
const peor = (gs) => gs.filter(Boolean).sort((a, b) => GRADOS.indexOf(b) - GRADOS.indexOf(a))[0] || ''
const ESTADO = { vendido: ['Vendido, por entregar', 'chip chip-warn'], por_recibir: ['Por recibir', 'chip chip-warn'], ubicado: ['En almacén', 'chip chip-ok'], faltante: ['Faltante', 'chip chip-mal'], salido: ['Con salida', 'chip'] }
const reh = api.reh

export const Grado = ({ g }) => g ? <span className={'chip chip-grado chip-grado--' + g.toLowerCase()} title={GRADO_TXT[g]}>Grado {g}</span> : <span className="chip">Sin grado</span>
const VAL = { pendiente: ['Pendiente de auditoría', 'chip chip-warn'], diferencia: ['Con diferencia', 'chip chip-mal'], validado: ['Validado', 'chip chip-ok'] }
const ValChip = ({ v }) => VAL[v] ? <span className={VAL[v][1]}>{VAL[v][0]}</span> : null
const EstadoChip = ({ e }) => { const [t, c] = ESTADO[e] || [e, 'chip']; return <span className={c}>{t}</span> }
const socs = (arr) => [...new Set(arr.map(x => x.unidad_negocio || x.unidad).filter(Boolean))]
const Soc = ({ arr }) => { const l = socs(arr); return l.length ? <span className="chip chip-raiker" title="Sociedad dueña">{l.join(' / ')}</span> : arr.length ? <span className="chip chip-warn" title="Se asigna después; sin ella no se puede vender">Sin sociedad</span> : null }
const Err = ({ t }) => t ? <div className="ov-aviso ov-aviso--mal" role="alert">{t}</div> : null
const Cargando = () => <div className="cargando">Cargando...</div>

// ---------- fotos de la tarima o del equipo (evidencia de como llego) ----------
function FotosRehab({ tarima, equipoId, gestor, toast, onCount, soloVer }) {
  const [lista, setLista] = useState(null)
  const [urls, setUrls] = useState({})
  const [sube, setSube] = useState(false)
  const q = tarima ? { tarima } : { equipo_id: equipoId }
  const cargar = useCallback(() => reh.fotos(q).then(async r => {
    setLista(r.fotos); onCount && onCount(r.fotos.length)
    const u = {}; for (const f of r.fotos) u[f.id] = await reh.fotoUrl(f.id)
    setUrls(u)
  }).catch(() => setLista([])), [tarima, equipoId])
  useEffect(() => { cargar() }, [cargar])
  const subir = async (e) => {
    const arch = [...e.target.files]; e.target.value = ''
    if (!arch.length) return
    setSube(true)
    try { for (const a of arch) await reh.fotoSubir(a, tarima ? { tarima } : { equipo_id: equipoId }); await cargar() } catch (x) { toast(x.message, 'error') } finally { setSube(false) }
  }
  const ver = async (id) => { const u = await reh.fotoUrl(id, false); window.open(u, '_blank') }
  const borrar = async (id) => { if (!(await confirmar({ titulo: 'Borrar foto', mensaje: '¿Borrar esta foto? No se puede deshacer.', textoConfirmar: 'Borrar', peligro: true }))) return; try { await reh.fotoBorrar(id); cargar() } catch (x) { toast(x.message, 'error') } }
  return (
    <div className="reh-fotos">
      <div className="panel-titulo" style={{ marginTop: 10 }}>Fotos {lista ? `(${lista.length})` : ''}</div>
      <div className="reh-fotos-fila">
        {(lista || []).map(f => (
          <div key={f.id} className="reh-foto">
            <img src={urls[f.id]} alt={f.nota || 'Foto'} onClick={() => ver(f.id)} />
            {gestor && <button className="btn-mini" onClick={() => borrar(f.id)} aria-label="Borrar foto">Quitar</button>}
          </div>
        ))}
        {!soloVer && <label className="btn-sec reh-foto-nueva">{sube ? 'Subiendo...' : '+ Tomar o subir foto'}
          <input type="file" accept="image/*" capture="environment" multiple hidden disabled={sube} onChange={subir} /></label>}
      </div>
      {lista && lista.length === 0 && !soloVer && <div className="an-nota">Sin fotos (opcional). Puedes tomar una de cómo llegó la {tarima ? 'tarima' : 'caja o el equipo'}.</div>}
    </div>
  )
}

// ---------- elegir ubicacion: sugerida + escaneo + motivo ----------
function Ubicar({ grado, espacios, valor, onChange }) {
  const [s, setS] = useState(null)
  const [err, setErr] = useState('')
  useEffect(() => {
    if (!grado) { setS(null); return }
    let vivo = true
    reh.get(`/sugerir?grado=${grado}&espacios_necesarios=${espacios || 1}&maximo=5`).then(x => { if (vivo) { setS(x); setErr('') } }).catch(e => vivo && setErr(e.message))
    return () => { vivo = false }
  }, [grado, espacios])
  const [m, setM] = useState([])
  const qn = norm(valor.escaneada)
  useEffect(() => {
    if (qn.length < 2) { setM([]); return }
    let vivo = true
    const t = setTimeout(() => reh.get(`/ubicaciones?q=${encodeURIComponent(valor.escaneada)}&grado=${grado || ''}&espacios_necesarios=${espacios || 1}`).then(x => vivo && setM(x.opciones)).catch(() => vivo && setM([])), 200)
    return () => { vivo = false; clearTimeout(t) }
  }, [qn, grado, espacios]) // eslint-disable-line
  const exacta = m.find(o => norm(o.codigo) === qn)
  const top = s && s.opciones[0] ? s.opciones[0].codigo : ''
  const distinta = valor.escaneada && top && norm(valor.escaneada) !== norm(top)
  useEffect(() => { onChange({ ...valor, sugerida: top, distinta: !!distinta }) }, [top, distinta]) // eslint-disable-line
  if (!grado) return <p className="sub-pag">Indica el grado para ver la ubicación sugerida.</p>
  return (
    <div className="reh-ubicar">
      <div className="panel-titulo">Ubicación</div>
      <Err t={err} />
      {s && s.avisos.map(a => <div key={a} className="ov-aviso">{a}</div>)}
      {s && s.opciones.length === 0 && <div className="ov-aviso ov-aviso--mal">No hay ubicaciones libres para el grado {grado}. Avisa al supervisor.</div>}
      {s && s.opciones.map((o, i) => (
        <button key={o.codigo} type="button" className={'reh-opcion' + (norm(valor.escaneada) === norm(o.codigo) ? ' reh-opcion--sel' : '')} onClick={() => onChange({ ...valor, escaneada: o.codigo })}>
          <span><b className="an-folio">{o.codigo}</b> <span className="an-nota">{o.bodega}, zona {o.zona}, nivel {o.nivel}</span></span>
          <span className="aco-chips">{i === 0 && <span className="chip chip-ok">Sugerida</span>}{o.razones.slice(0, 3).map(r => <span key={r} className="chip">{r}</span>)}</span>
        </button>
      ))}
      <label className="an-campo">Escanea o escribe el código de la ubicación
        <input className="inp" value={valor.escaneada} onChange={e => onChange({ ...valor, escaneada: e.target.value })} placeholder="Ej. ADIS3R1AC01N01" autoComplete="off" />
      </label>
      {qn.length >= 2 && !exacta && m.length > 0 && <div className="reh-autoc" role="listbox" aria-label="Ubicaciones que coinciden">
        <div className="an-nota">¿Es alguna de estas? Toca para completar:</div>
        {m.map(o => <button key={o.codigo} type="button" role="option" className={'reh-opcion' + (o.ok ? '' : ' reh-opcion--mal')} onClick={() => onChange({ ...valor, escaneada: o.codigo })}>
          <span><b className="an-folio">{o.codigo}</b> <span className="an-nota">zona {o.zona || '-'} · {o.libres} libre(s)</span></span>
          {o.aviso ? <span className="chip chip-warn">{o.aviso}</span> : <span className="chip chip-ok">Disponible</span>}</button>)}
      </div>}
      {qn.length >= 6 && !exacta && m.length === 0 && <div className="ov-aviso ov-aviso--mal">No existe esa ubicación en tus almacenes. Revisa el código o escanea la etiqueta del rack.</div>}
      {exacta && !exacta.ok && <div className="ov-aviso ov-aviso--mal">{exacta.codigo}: {exacta.aviso}. Elige otra.</div>}
      {exacta && exacta.ok && exacta.aviso && <div className="ov-aviso">{exacta.aviso}</div>}
      {distinta && (
        <label className="an-campo">Motivo: no es la ubicación sugerida
          <select className="inp" value={valor.motivo} onChange={e => onChange({ ...valor, motivo: e.target.value })}>
            <option value="">Elige un motivo</option>
            {['Ocupada', 'Dañada', 'Indicación del jefe de almacén', 'Otro'].map(m => <option key={m}>{m}</option>)}
          </select>
        </label>
      )}
    </div>
  )
}
const UB0 = { escaneada: '', motivo: '', sugerida: '', distinta: false }
const ubListo = (u) => norm(u.escaneada).length >= 6 && (!u.distinta || u.motivo.length >= 3)

// ---------- recibir una tarima (o un suelto) de un envio ----------
function Recibir({ envioId, tarima, equipoId, toast, onListo, onVolver }) {
  const [d, setD] = useState(null)
  const [err, setErr] = useState('')
  const [filas, setFilas] = useState({})
  const [ub, setUb] = useState(UB0)
  const [ocupado, setOcupado] = useState(false)
  useEffect(() => {
    reh.get(`/tarima?envio_id=${envioId}&tarima=${encodeURIComponent(tarima || '')}&equipo_id=${equipoId || 0}`).then(x => {
      setD(x)
      const f = {}
      x.equipos.filter(e => e.estado === 'por_recibir' || e.estado === 'faltante').forEach(e => { f[e.id] = { llego: true, grado: e.grado_servicio || '', condicion: '' } })
      setFilas(f)
      const prev = [...new Set(x.equipos.filter(e => f[e.id] && e.ubicacion_prevista).map(e => e.ubicacion_prevista))]
      if (prev.length === 1) setUb(u => ({ ...u, escaneada: prev[0] }))
    }).catch(e => setErr(e.message))
  }, [envioId, tarima, equipoId])
  const pend = useMemo(() => d ? d.equipos.filter(e => filas[e.id]) : [], [d, filas])
  const llegan = pend.filter(e => filas[e.id].llego)
  const gradoRef = peor(llegan.map(e => filas[e.id].grado))
  const espacios = new Set(llegan.filter(e => e.tarima).map(e => e.tarima)).size + llegan.filter(e => !e.tarima).length || 1
  if (err) return <><button className="btn-sec" onClick={onVolver}>Volver</button><Err t={err} /></>
  if (!d) return <Cargando />
  const set = (id, k, v) => setFilas(f => ({ ...f, [id]: { ...f[id], [k]: v } }))
  const sinGrado = llegan.some(e => !filas[e.id].grado)
  const listo = llegan.length === 0 ? pend.length > 0 : (!sinGrado && ubListo(ub))
  const falta = llegan.length === 0 ? '' : sinGrado ? 'Falta elegir el grado de un equipo.'
    : norm(ub.escaneada).length < 6 ? 'Falta la ubicación: elige una opción o escribe/escanea el código.' : (ub.distinta && ub.motivo.length < 3) ? 'La ubicación no es la sugerida: elige el motivo.' : ''
  const ir = async () => {
    setOcupado(true)
    try {
      const r = await reh.post('/recibir', { equipos: pend.map(e => ({ id: e.id, llego: filas[e.id].llego, grado: filas[e.id].grado, condicion: filas[e.id].condicion })), escaneada: ub.escaneada, motivo: ub.motivo })
      toast(r.recibidos ? `${r.recibidos} equipo(s) ubicados en ${r.ubicacion}` + (r.faltantes ? `; ${r.faltantes} faltante(s)` : '') : `${r.faltantes} equipo(s) marcados como faltantes`, 'ok')
      onListo()
    } catch (e) { toast(e.message, 'error') } finally { setOcupado(false) }
  }
  return (
    <section className="panel">
      <button className="btn-sec" onClick={onVolver}>Volver al envío</button>
      <div className="panel-titulo" style={{ marginTop: 10 }}>{d.equipos[0].tarima_nombre ? 'Tarima ' + d.equipos[0].tarima_nombre : 'Equipo suelto'} <Soc arr={d.equipos} /> <span className="an-nota">{d.equipos[0].envio}</span></div>
      {d.avisos.map(a => <div key={a} className="ov-aviso">{a}</div>)}
      <div className="sub-pag">Revisa que lo que llegó coincida, toma una foto de la tarima si quieres dejar evidencia (opcional), confirma el grado, asigna la ubicación y, si hace falta, anota observaciones. Si un equipo no llegó, quítale la marca: queda como faltante.</div>
      <FotosRehab tarima={d.equipos[0].tarima} equipoId={d.equipos[0].id} toast={toast} />
      {llegan.length > 1 && <label className="an-campo" style={{ maxWidth: 280 }}>Mismo grado para todos<select className="inp" value="" onChange={x => x.target.value && setFilas(f => Object.fromEntries(Object.entries(f).map(([id, v]) => [id, { ...v, grado: x.target.value }])))}><option value="">Aplicar a los {llegan.length} equipos...</option>{GRADOS.map(g => <option key={g} value={g}>{g}: {GRADO_TXT[g]}</option>)}</select></label>}
      <div className="reh-equipos">
        {d.equipos.map(e => {
          const f = filas[e.id]
          if (!f) return <div key={e.id} className="reh-equipo"><b className="an-folio">{e.folio}</b> {e.modelo} <EstadoChip e={e.estado} /> {e.ubicacion && <span className="an-nota">en {e.ubicacion}</span>}</div>
          return (
            <div key={e.id} className={'reh-equipo' + (f.llego ? '' : ' reh-equipo--falta')}>
              <label className="reh-llego"><input type="checkbox" checked={f.llego} onChange={x => set(e.id, 'llego', x.target.checked)} /> Llegó</label>
              <div className="reh-equipo-dato"><b>{e.modelo || e.descripcion}</b>{e.modelo && e.descripcion ? ' · ' + e.descripcion : ''}
                <div className="an-nota">{e.unidad_negocio ? e.unidad_negocio + ' · ' : ''}{e.origen_tipo_txt ? e.origen_tipo_txt + ' ' + e.origen_folio + ' · ' : ''}{e.folio}{e.serie ? ' · serie ' + e.serie : ''}{e.referencia ? ' · ' + e.referencia : ''}{e.obs_servicio ? ' · Servicio: ' + e.obs_servicio : ''}</div></div>
              {f.llego && (
                <div className="reh-equipo-campos">
                  <label className="an-campo">Grado{e.grado_servicio ? ` (Servicio propone ${e.grado_servicio})` : ''}
                    <select className="inp" value={f.grado} onChange={x => set(e.id, 'grado', x.target.value)}><option value="">Elige</option>{GRADOS.map(g => <option key={g} value={g}>{g}: {GRADO_TXT[g]}</option>)}</select></label>
                  <label className="an-campo">Observaciones (opcional)
                    <input className="inp" value={f.condicion} onChange={x => set(e.id, 'condicion', x.target.value)} placeholder="Caja, accesorios, golpes, faltantes (opcional)" /></label>
                </div>
              )}
            </div>
          )
        })}
      </div>
      {llegan.length > 0 && <Ubicar grado={gradoRef} espacios={espacios} valor={ub} onChange={setUb} />}
      {falta && <div className="ov-aviso" role="status">{falta}</div>}
      <div className="aco-barra"><button className="btn-principal aco-grande" disabled={!listo || ocupado} onClick={ir}>
        {ocupado ? 'Guardando...' : llegan.length ? `Confirmar y ubicar ${llegan.length} equipo(s)` : 'Marcar como faltantes'}</button></div>
    </section>
  )
}

// ---------- detalle de un envio ----------
function Envio({ id, toast, onVolver, puedeRecibir }) {
  const [d, setD] = useState(null)
  const [err, setErr] = useState('')
  const [rec, setRec] = useState(null)
  const cargar = useCallback(() => reh.get('/envios/' + id).then(setD).catch(e => setErr(e.message)), [id])
  useEffect(() => { cargar() }, [cargar])
  if (rec) return <Recibir envioId={id} tarima={rec.tarima} equipoId={rec.equipoId} toast={toast} onVolver={() => setRec(null)} onListo={() => { setRec(null); cargar() }} />
  if (err) return <><button className="btn-sec" onClick={onVolver}>Volver</button><Err t={err} /></>
  if (!d) return <Cargando />
  const pend = d.tarimas.filter(t => t.pendiente)
  return (
    <section className="panel">
      <button className="btn-sec" onClick={onVolver}>Volver a los envíos</button>
      <div className="panel-titulo" style={{ marginTop: 10 }}>{d.envio.folio} <span className="an-nota">{d.envio.archivo}{d.envio.entrega ? ' · entrega ' + d.envio.entrega : ''} · {fh(d.envio.creado_en)}</span></div>
      <div className="aco-chips"><span className="chip chip-warn">Por recibir {pend.length}</span><span className="chip chip-ok">Recibidas {d.tarimas.length - pend.length}</span></div>
      <div className="aco-lista">
        {d.tarimas.map((t, i) => (
          <button key={i} type="button" className={'aco-recibo' + (t.pendiente ? '' : ' aco-recibo--hecha')} onClick={() => t.pendiente && puedeRecibir && setRec({ tarima: t.tarima, equipoId: t.tarima ? 0 : t.equipos[0].id })} disabled={!t.pendiente || !puedeRecibir}>
            <span className="aco-recibo-cab"><b className="an-folio">{t.bulto === 'tarima' ? 'Tarima ' + t.nombre : 'Equipo suelto'}</b>
              {t.pendiente ? <span className="chip chip-warn">Por recibir</span> : <span className="chip chip-ok">En {t.ubicacion || 'almacén'}</span>}</span>
            <span>{t.equipos.length} equipo(s): {[...new Set(t.equipos.map(e => e.modelo || e.descripcion))].join(', ')}</span>
            <span className="aco-chips">{t.equipos.some(e => e.estado === 'faltante') && <span className="chip chip-mal">Faltante</span>}{[...new Set(t.equipos.map(e => e.grado || e.grado_servicio))].filter(Boolean).map(g => <Grado key={g} g={g} />)}</span>
          </button>
        ))}
      </div>
    </section>
  )
}

// ---------- alta sin relacion (suelto, sobrante) ----------
function AltaManual({ toast, onListo, onVolver }) {
  const vacio = () => ({ modelo: '', descripcion: '', serie: '', grado: '', condicion: '', cantidad: 1 })
  const [orig, setOrig] = useState({ unidad_negocio: '' })
  const [bulto, setBulto] = useState('suelto')
  const [tarima, setTarima] = useState('')
  const [entrega, setEntrega] = useState('')
  const [filas, setFilas] = useState([vacio()])
  const [ub, setUb] = useState(UB0)
  const [ocupado, setOcupado] = useState(false)
  const set = (i, k, v) => setFilas(f => f.map((x, j) => j === i ? { ...x, [k]: v } : x))
  const gradoRef = peor(filas.map(f => f.grado))
  const esp = bulto === 'tarima' ? 1 : filas.reduce((a, f) => a + (f.serie ? 1 : Math.max(1, Number(f.cantidad) || 1)), 0)
  const okFilas = filas.every(f => (f.modelo.trim() || f.descripcion.trim()) && f.grado) && !!orig.unidad_negocio 
  const ir = async () => {
    setOcupado(true)
    try { const r = await reh.post('/equipos', { bulto, tarima, entrega, ...orig, equipos: filas, escaneada: ub.escaneada, motivo: ub.motivo }); toast(`${r.creados} equipo(s) ubicados en ${r.ubicacion}`, 'ok'); onListo() }
    catch (e) { toast(e.message, 'error') } finally { setOcupado(false) }
  }
  return (
    <section className="panel">
      <button className="btn-sec" onClick={onVolver}>Volver</button>
      <div className="panel-titulo" style={{ marginTop: 10 }}>Recibir equipos sin relación</div>
      <div className="sub-pag">Para equipos sueltos o que llegaron sin estar en el Excel de Servicio.</div>
      <div className="reh-fila">
        <div className="seg-ctl" role="group" aria-label="Tipo de bulto">{[['suelto', 'Sueltos'], ['tarima', 'En tarima']].map(([k, t]) => <button key={k} type="button" className={'seg-btn' + (bulto === k ? ' on' : '')} aria-pressed={bulto === k} onClick={() => setBulto(k)}>{t}</button>)}</div>
        {bulto === 'tarima' && <label className="an-campo">Nombre de la tarima<input className="inp" value={tarima} onChange={e => setTarima(e.target.value)} placeholder="T1" /></label>}
        <label className="an-campo">Quién entrega<input className="inp" value={entrega} onChange={e => setEntrega(e.target.value)} placeholder="Servicio y Garantía" /></label>
      </div>
      <div className="reh-fila">
        <label className="an-campo">Unidad de negocio dueña (sociedad)<select className="inp" value={orig.unidad_negocio} onChange={e => setOrig(o => ({ ...o, unidad_negocio: e.target.value }))}><option value="">Elige</option>{UNIDADES.map(u => <option key={u}>{u}</option>)}</select></label>
      </div>
      {filas.map((f, i) => (
        <div key={i} className="reh-equipo">
          <div className="reh-equipo-campos">
            <label className="an-campo">Modelo<input className="inp" value={f.modelo} onChange={e => set(i, 'modelo', e.target.value)} /></label>
            <label className="an-campo">Descripción<input className="inp" value={f.descripcion} onChange={e => set(i, 'descripcion', e.target.value)} /></label>
            <label className="an-campo">Serie<input className="inp" value={f.serie} onChange={e => set(i, 'serie', e.target.value)} /></label>
            {!f.serie && <label className="an-campo">Cantidad<input className="inp" type="number" min="1" max="200" value={f.cantidad} onChange={e => set(i, 'cantidad', e.target.value)} /></label>}
            <label className="an-campo">Grado<select className="inp" value={f.grado} onChange={e => set(i, 'grado', e.target.value)}><option value="">Elige</option>{GRADOS.map(g => <option key={g} value={g}>{g}: {GRADO_TXT[g]}</option>)}</select></label>
            <label className="an-campo">Observaciones (opcional)<input className="inp" value={f.condicion} onChange={e => set(i, 'condicion', e.target.value)} /></label>
          </div>
          {filas.length > 1 && <button type="button" className="btn-mini" onClick={() => setFilas(x => x.filter((_, j) => j !== i))}>Quitar equipo</button>}
        </div>
      ))}
      <button type="button" className="btn-sec" onClick={() => setFilas(f => [...f, vacio()])}>Agregar otro equipo</button>
      <Ubicar grado={gradoRef} espacios={esp} valor={ub} onChange={setUb} />
      <div className="aco-barra"><button className="btn-principal aco-grande" disabled={!okFilas || !ubListo(ub) || ocupado} onClick={ir}>{ocupado ? 'Guardando...' : 'Guardar y ubicar'}</button></div>
    </section>
  )
}

// ---------- por recibir ----------
export function PorRecibir({ toast, puedeRecibir }) {
  const [d, setD] = useState(null)
  const [err, setErr] = useState('')
  const [id, setId] = useState(null)
  const [manual, setManual] = useState(false)
  const cargar = useCallback(() => reh.get('/envios').then(setD).catch(e => setErr(e.message)), [])
  useEffect(() => { cargar() }, [cargar])
  if (manual) return <AltaManual toast={toast} onVolver={() => setManual(false)} onListo={() => { setManual(false); cargar() }} />
  if (id) return <Envio id={id} toast={toast} puedeRecibir={puedeRecibir} onVolver={() => { setId(null); cargar() }} />
  if (err) return <Err t={err} />
  if (!d) return <Cargando />
  const abiertos = d.envios.filter(e => e.abierto)
  return (
    <section className="panel">
      <div className="ov-lista-cab"><div className="panel-titulo" style={{ margin: 0 }}>Envíos de Servicio y Garantía</div>{puedeRecibir && <button className="btn-sec" onClick={() => setManual(true)}>Recibir equipos sin relación</button>}</div>
      <div className="aco-chips"><span className="chip chip-warn">Con equipos por recibir {abiertos.length}</span><span className="chip">Envíos {d.envios.length}</span></div>
      {d.envios.length === 0 && <p className="sub-pag">Todavía no hay envíos. Servicio y Garantía carga la relación en la pestaña Cargar relación.</p>}
      <div className="aco-lista">
        {d.envios.map(e => (
          <button key={e.id} type="button" className={'aco-recibo' + (e.abierto ? '' : ' aco-recibo--hecha')} onClick={() => setId(e.id)}>
            <span className="aco-recibo-cab"><b className="an-folio">{e.folio}</b>{e.abierto ? <span className="chip chip-warn">Por recibir {e.por_recibir + e.faltantes}</span> : <span className="chip chip-ok">Completo</span>}</span>
            <span>{e.total} equipo(s): {e.ubicados} en almacén{e.faltantes ? `, ${e.faltantes} faltante(s)` : ''}{e.salidos ? `, ${e.salidos} con salida` : ''}</span>
            <span className="an-nota">{e.archivo}{e.entrega ? ' · entrega ' + e.entrega : ''} · {fh(e.creado_en)}</span>
          </button>
        ))}
      </div>
    </section>
  )
}

// ---------- salida con factura o nota de venta (obligatoria) ----------
function SalidaModal({ equipos, toast, onClose, onListo }) {
  const [f, setF] = useState({ motivo: '', tipo: 'factura', folio: '' })
  const [arch, setArch] = useState(null)
  const [ocupado, setOcupado] = useState(false)
  const listo = f.motivo.trim().length >= 3 && f.folio.trim().length >= 2 && arch
  const ir = async () => {
    setOcupado(true)
    try {
      const r = await reh.salida(equipos.map(e => e.id), f, arch)
      toast(`${r.salidas} equipo(s) con salida respaldada por ${DOC_TIPOS[f.tipo].toLowerCase()} ${f.folio}`, 'ok'); onListo()
    } catch (e) { toast(e.message, 'error') } finally { setOcupado(false) }
  }
  return (
    <Modal titulo={equipos.length === 1 ? `Dar salida a ${equipos[0].folio}` : `Dar salida a ${equipos.length} equipos`} sub="Todo equipo que sale necesita su factura o nota de venta" onClose={onClose}
      footer={<><button className="btn-sec" onClick={onClose}>Cancelar</button><button className="btn-principal" disabled={!listo || ocupado} onClick={ir}>{ocupado ? 'Guardando...' : 'Registrar salida'}</button></>}>
      <div className="an-nota">{equipos.slice(0, 6).map(e => e.modelo || e.descripcion).join(', ')}{equipos.length > 6 ? ` y ${equipos.length - 6} más` : ''}</div>
      <label className="an-campo">Motivo de la salida<select className="inp" value={f.motivo} onChange={e => setF(x => ({ ...x, motivo: e.target.value }))} autoFocus><option value="">Elige</option>{['Regreso a Servicio', 'Baja', 'Traslado'].map(m => <option key={m}>{m}</option>)}</select></label>
      <div className="an-nota">Las ventas con precio y descuento se registran en Ventas de rehabilitados; aquí solo salidas que no son venta.</div>
      <div className="reh-fila">
        <label className="an-campo">Respaldo<select className="inp" value={f.tipo} onChange={e => setF(x => ({ ...x, tipo: e.target.value }))}>{Object.entries(DOC_TIPOS).map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select></label>
        <label className="an-campo">Folio de la {DOC_TIPOS[f.tipo].toLowerCase()}<input className="inp" value={f.folio} onChange={e => setF(x => ({ ...x, folio: e.target.value }))} /></label>
      </div>
      <label className="btn-sec inv-archivo" style={{ cursor: 'pointer' }}>{arch ? 'Archivo: ' + arch.name : 'Adjuntar PDF o foto del documento'}
        <input type="file" accept="application/pdf,image/*" hidden onChange={e => setArch(e.target.files[0] || null)} /></label>
      {!arch && <div className="an-nota">Sin el archivo no se puede registrar la salida.</div>}
    </Modal>
  )
}

// ---------- detalle de un equipo (datos de origen, historial y acciones del jefe de almacen) ----------
function DetalleEquipo({ eq, puedeAlm, puedeSoc, esAdmin, toast, onClose, onCambio }) {
  const [soc, setSoc] = useState('')
  const [h, setH] = useState(null)
  const [modo, setModo] = useState('')
  const [salida, setSalida] = useState(false)
  const [f, setF] = useState({ grado: '', motivo: '', escaneada: '' })
  const [ocupado, setOcupado] = useState(false)
  useEffect(() => { reh.get(`/equipos/${eq.id}/historial`).then(setH).catch(() => setH({ historial: [] })) }, [eq.id])
  const cambia = (k, v) => setF(x => ({ ...x, [k]: v }))
  const ir = async () => {
    setOcupado(true)
    try {
      if (modo === 'grado') await reh.put(`/equipos/${eq.id}/grado`, { grado: f.grado, motivo: f.motivo })
      else await reh.put(`/equipos/${eq.id}/ubicacion`, { escaneada: f.escaneada, motivo: f.motivo })
      toast('Listo', 'ok'); onCambio(); onClose()
    } catch (e) { toast(e.message, 'error') } finally { setOcupado(false) }
  }
  const asignarSoc = async () => {
    setOcupado(true)
    try { const r = await reh.put('/unidad', { ids: [eq.id], unidad: soc }); toast(`Sociedad ${soc} asignada a ${r.actualizados} equipo(s)${eq.tarima ? ' de la tarima' : ''}`, 'ok'); onCambio(); onClose() } catch (e) { toast(e.message, 'error') } finally { setOcupado(false) }
  }
  const verDoc = async () => window.open(await reh.documentoUrl(eq.salida_doc_id), '_blank')
  const listo = f.motivo.trim().length >= 3 && (modo !== 'grado' || f.grado) && (modo !== 'ubicacion' || norm(f.escaneada).length >= 6)
  const activo = eq.estado === 'ubicado' || eq.estado === 'por_recibir' || eq.estado === 'faltante'
  if (salida) return <SalidaModal equipos={[eq]} toast={toast} onClose={() => setSalida(false)} onListo={() => { onCambio(); onClose() }} />
  return (
    <Modal titulo={`${eq.folio} · ${eq.modelo || eq.descripcion}`} sub={(eq.serie ? 'Serie ' + eq.serie + ' · ' : '') + 'ID ' + eq.folio} onClose={onClose}
      footer={modo ? <><button className="btn-sec" onClick={() => setModo('')}>Volver</button><button className="btn-principal" disabled={!listo || ocupado} onClick={ir}>Guardar</button></> : <button className="btn-sec" onClick={onClose}>Cerrar</button>}>
      <div className="aco-chips"><Grado g={eq.grado} /><EstadoChip e={eq.estado} />{eq.ubicacion && <span className="chip">{eq.ubicacion}</span>}{eq.tarima_nombre && <span className="chip">Tarima {eq.tarima_nombre}</span>}{eq.unidad_negocio && <span className="chip chip-raiker">{eq.unidad_negocio}</span>}</div>
      {!modo && puedeSoc && eq.estado !== 'salido' && (!eq.unidad_negocio || esAdmin) && <div className="reh-fila"><label className="an-campo">{eq.unidad_negocio ? 'Cambiar sociedad' : 'Asignar sociedad'}{eq.tarima ? ' (aplica a toda la tarima)' : ''}<select className="inp" value={soc} onChange={e => setSoc(e.target.value)}><option value="">Elige</option>{UNIDADES.filter(u => u !== eq.unidad_negocio).map(u => <option key={u}>{u}</option>)}</select></label><button className="btn-sec" disabled={!soc || ocupado} onClick={asignarSoc}>Guardar sociedad</button></div>}
      {eq.origen_tipo && <p className="an-nota">Origen: {eq.origen_tipo_txt} · folio {eq.origen_folio}</p>}
      {eq.condicion && <p>Observaciones: {eq.condicion}</p>}
      {eq.validacion && <p className="an-nota"><ValChip v={eq.validacion} /> {eq.validado_por ? `por ${eq.validado_por} · ${fh(eq.validado_en)}` : 'Aún no lo valida un auditor: no se puede vender ni dar salida.'}{eq.validacion_nota ? ' · ' + eq.validacion_nota : ''}</p>}
      {eq.estado === 'salido' && <p className="an-nota">Salida: {eq.salida_motivo} · {DOC_TIPOS[eq.salida_tipo] || 'Documento'} {eq.salida_ref} {eq.salida_doc_id && <button className="btn-mini" onClick={verDoc}>Ver documento</button>}</p>}
      {!modo && puedeAlm && eq.estado !== 'salido' && <FotosRehab tarima={eq.tarima} equipoId={eq.id} gestor={puedeAlm} toast={toast} />}
      {eq.grado_servicio && eq.grado_servicio !== eq.grado && <p className="an-nota">Servicio propuso grado {eq.grado_servicio}.</p>}
      {modo === 'grado' && <><label className="an-campo">Nuevo grado<select className="inp" value={f.grado} onChange={e => cambia('grado', e.target.value)}><option value="">Elige</option>{GRADOS.filter(g => g !== eq.grado).map(g => <option key={g} value={g}>{g}: {GRADO_TXT[g]}</option>)}</select></label>
        <label className="an-campo">Motivo<input className="inp" value={f.motivo} onChange={e => cambia('motivo', e.target.value)} autoFocus /></label></>}
      {modo === 'ubicacion' && <><Ubicar grado={eq.grado} espacios={1} valor={{ escaneada: f.escaneada, motivo: '', sugerida: '', distinta: false }} onChange={v => cambia('escaneada', v.escaneada)} />
        <label className="an-campo">Motivo del cambio<input className="inp" value={f.motivo} onChange={e => cambia('motivo', e.target.value)} /></label></>}
      {!modo && puedeAlm && activo && <div className="ov-acc">
        {eq.estado === 'ubicado' && <button className="btn-sec" onClick={() => setModo('grado')}>Cambiar grado</button>}
        {eq.estado === 'ubicado' && <button className="btn-sec" onClick={() => setModo('ubicacion')}>Cambiar ubicación</button>}
        <button className="btn-sec" onClick={() => setSalida(true)}>Dar salida (con factura)</button></div>}
      {!modo && <><div className="panel-titulo" style={{ marginTop: 14 }}>Historial</div>
        {!h ? <Cargando /> : <div className="reh-historial">{h.historial.map((x, i) => <div key={i}><b>{x.accion}</b> <span className="an-nota">{fh(x.fecha)} · {x.usuario}</span><div>{x.detalle}</div></div>)}</div>}</>}
    </Modal>
  )
}

// ---------- lista de precios (Comercial): codigo, descripcion de Odoo, cantidad, clasificacion y precio de venta ----------
// ---------- lo que Comercial ya vendió: Almacén confirma la salida física y se da de baja del inventario
function PorEntregar({ toast, onCambio }) {
  const [d, setD] = useState(null)
  const [err, setErr] = useState('')
  const [ocupado, setOcupado] = useState('')
  const cargar = useCallback(() => reh.get('/por-entregar').then(r => setD(r.ventas)).catch(e => setErr(e.message)), [])
  useEffect(() => { cargar() }, [cargar])
  if (err) return <Err t={err} />
  if (!d) return <Cargando />
  const entregar = async (v) => {
    if (!(await confirmar({ titulo: 'Confirmar salida', mensaje: `¿Confirmas que ya salieron físicamente los ${v.equipos.length} equipo(s) de ${v.tipo_txt} ${v.folio}?`, textoConfirmar: 'Sí, ya salieron' }))) return
    setOcupado(v.folio + v.tipo)
    try { const r = await reh.post('/entregar', { folio: v.folio, tipo: v.tipo }); toast(`${r.entregados} equipo(s) dados de baja`, 'ok'); cargar(); onCambio && onCambio() } catch (e) { toast(e.message, 'error') } finally { setOcupado('') }
  }
  return (
    <section className="panel">
      <div className="panel-titulo">Ventas por entregar · {d.length}</div>
      <div className="sub-pag">Comercial ya registró estas ventas. Cuando el equipo salga del almacén, confirma la salida: se da de baja del inventario y libera su ubicación. Hasta entonces sigue ocupando su lugar.</div>
      {d.length === 0 && <div className="sub-pag">No hay ventas pendientes de entregar.</div>}
      {d.map(v => (
        <div key={v.folio + v.tipo} className="panel" style={{ marginTop: 8 }}>
          <div className="ov-lista-cab">
            <div><b>{v.tipo_txt} {v.folio}</b> · {v.cliente || 'Sin cliente'} · {fh(v.vendida)}</div>
            <button type="button" className="btn-principal" disabled={ocupado === v.folio + v.tipo} onClick={() => entregar(v)}>Confirmar salida</button>
          </div>
          <table className="tabla"><thead><tr><th>Folio</th><th>Tarima</th><th>Código</th><th>Descripción</th><th>Grado</th><th>Ubicación</th></tr></thead>
            <tbody>{v.equipos.map(e => <tr key={e.id}><td className="an-folio">{e.folio}</td><td>{e.tarima || '-'}</td><td>{e.modelo}</td><td>{e.descripcion}</td><td><Grado g={e.grado} /></td><td>{e.ubicacion || '-'}</td></tr>)}</tbody></table>
        </div>
      ))}
    </section>
  )
}

// ---------- equipos cargados sin sociedad: Servicio y Garantía los completa (sin sociedad no se puede vender) ----------
function SinSociedad({ toast, onCambio }) {
  const [d, setD] = useState(null)
  const [err, setErr] = useState('')
  const [sel, setSel] = useState({})
  const [un, setUn] = useState('')
  const [ocupado, setOcupado] = useState(false)
  const cargar = useCallback(() => { setSel({}); reh.get('/equipos?sin_sociedad=true&limite=1000').then(r => setD(r.equipos)).catch(e => setErr(e.message)) }, [])
  useEffect(() => { cargar() }, [cargar])
  const grupos = useMemo(() => {
    const m = new Map()
    ;(d || []).forEach(e => { const k = e.tarima || 'S' + e.id; if (!m.has(k)) m.set(k, { k, tarima: e.tarima_nombre, eqs: [] }); m.get(k).eqs.push(e) })
    return [...m.values()]
  }, [d])
  if (err) return <Err t={err} />
  if (!d) return <Cargando />
  const ids = grupos.filter(g => sel[g.k]).flatMap(g => g.eqs.map(e => e.id))
  const asignar = async () => {
    setOcupado(true)
    try { const r = await reh.put('/unidad', { ids, unidad: un }); toast(`Sociedad ${un} asignada a ${r.actualizados} equipo(s)`, 'ok'); cargar(); onCambio && onCambio() } catch (e) { toast(e.message, 'error') } finally { setOcupado(false) }
  }
  return (
    <section className="panel">
      <div className="panel-titulo">Equipos sin sociedad</div>
      <div className="sub-pag">Estos equipos se cargaron sin unidad de negocio. Servicio y Garantía debe asignarla: mientras no la tengan no se pueden vender. La sociedad se asigna a la tarima completa (una tarima no mezcla sociedades).</div>
      {grupos.length === 0 ? <p className="sub-pag">No hay equipos pendientes: todo tiene sociedad.</p> : (
        <>
          <div className="reh-fila">
            <select className="inp" value={un} onChange={e => setUn(e.target.value)} aria-label="Sociedad"><option value="">Elige la sociedad</option>{UNIDADES.map(u => <option key={u}>{u}</option>)}</select>
            <button className="btn-principal" disabled={!un || !ids.length || ocupado} onClick={asignar}>{ocupado ? 'Guardando...' : `Asignar a ${ids.length} equipo(s)`}</button>
            <button className="btn-sec" onClick={() => setSel(Object.fromEntries(grupos.map(g => [g.k, true])))}>Elegir todo</button>
          </div>
          <div className="lista-scroll"><table className="tabla"><thead><tr><th></th><th>Tarima</th><th>Equipos</th><th>Contenido</th></tr></thead>
            <tbody>{grupos.map(g => (
              <tr key={g.k}><td><input type="checkbox" checked={!!sel[g.k]} onChange={() => setSel(x => ({ ...x, [g.k]: !x[g.k] }))} aria-label={'Elegir ' + (g.tarima || g.eqs[0].folio)} /></td>
                <td className="an-folio">{g.tarima || 'Suelto ' + g.eqs[0].folio}</td><td>{nf(g.eqs.length)}</td>
                <td>{[...new Set(g.eqs.map(e => e.modelo || e.descripcion))].slice(0, 5).join(', ')}{new Set(g.eqs.map(e => e.modelo || e.descripcion)).size > 5 ? '...' : ''}</td></tr>))}</tbody></table></div>
        </>
      )}
    </section>
  )
}

// ---------- bitácora: quién hizo qué, cuándo y sobre qué equipo ----------
const ACCIONES_BIT = { '': 'Todo', PRECARGA: 'Carga de Servicio', RECARGA: 'Recarga', UBICADO: 'Recepción y ubicación', ALTA: 'Alta manual', FALTANTE: 'Faltante', GRADO: 'Cambio de grado', REUBICA: 'Cambio de ubicación',
  VALIDADO: 'Validado', DIFERENCIA: 'Diferencia', REVALIDAR: 'Revalidar', SOCIEDAD: 'Sociedad', VENTA: 'Venta', CANCELAR_VENTA: 'Venta cancelada', SALIDA: 'Salida', PRECIOS: 'Precios', IMPORTA: 'Archivo cargado', FOTO: 'Fotos' }
function Bitacora({ toast }) {
  const [f, setF] = useState({ accion: '', usuario: '', q: '', desde: '', hasta: '' })
  const [d, setD] = useState(null)
  const [err, setErr] = useState('')
  const qs = () => new URLSearchParams(Object.fromEntries(Object.entries(f).filter(([, v]) => v))).toString()
  useEffect(() => { const t = setTimeout(() => reh.get('/bitacora?' + qs()).then(r => { setD(r.registros); setErr('') }).catch(e => setErr(e.message)), 300); return () => clearTimeout(t) }, [f]) // eslint-disable-line
  const set = (k, v) => setF(x => ({ ...x, [k]: v }))
  if (err) return <Err t={err} />
  return (
    <section className="panel">
      <div className="ov-lista-cab"><div className="panel-titulo" style={{ margin: 0 }}>Bitácora de Rehabilitados</div>
        <button className="btn-sec" onClick={() => reh.csv('/bitacora/exportar?' + qs()).catch(e => toast(e.message, 'error'))}>Descargar CSV</button></div>
      <div className="sub-pag">Registro de cada movimiento: cargas, recepciones, cambios de grado, ubicación o sociedad, validaciones, precios, ventas, cancelaciones y salidas, con quién lo hizo y cuándo.</div>
      <div className="reh-fila">
        <select className="inp" value={f.accion} onChange={e => set('accion', e.target.value)} aria-label="Tipo de movimiento">{Object.entries(ACCIONES_BIT).map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select>
        <input className="inp" placeholder="Usuario" value={f.usuario} onChange={e => set('usuario', e.target.value)} aria-label="Usuario" />
        <input className="inp" placeholder="Buscar equipo, modelo, tarima, folio..." value={f.q} onChange={e => set('q', e.target.value)} aria-label="Buscar" />
        <label className="an-campo" style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>Desde<input className="inp" type="date" value={f.desde} onChange={e => set('desde', e.target.value)} /></label>
        <label className="an-campo" style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>Hasta<input className="inp" type="date" value={f.hasta} onChange={e => set('hasta', e.target.value)} /></label>
      </div>
      {!d ? <Cargando /> : (
        <div className="lista-scroll"><table className="tabla"><thead><tr><th>Fecha</th><th>Usuario</th><th>Movimiento</th><th>Equipo</th><th>Tarima</th><th>Sociedad</th><th>Detalle</th></tr></thead>
          <tbody>
            {d.map((r, i) => <tr key={i}><td>{fh(r.fecha)}</td><td>{r.usuario}</td><td><span className="chip">{ACCIONES_BIT[r.accion] || r.accion}</span></td><td className="an-folio">{r.equipo}{r.modelo ? ' · ' + r.modelo : ''}</td><td>{r.tarima || '-'}</td><td>{r.sociedad || '-'}</td><td>{r.detalle}</td></tr>)}
            {d.length === 0 && <tr><td colSpan="7" className="an-nota">No hay movimientos con esos filtros.</td></tr>}
          </tbody></table></div>
      )}
      {d && d.length >= 500 && <div className="an-nota">Se muestran los 500 más recientes; afina los filtros o descarga el CSV (hasta 2000).</div>}
    </section>
  )
}

// ---------- inventario ----------
function Inventario({ toast, puedeAlm, puedeSoc, esAdmin }) {
  const [res, setRes] = useState(null)
  const [d, setD] = useState(null)
  const [err, setErr] = useState('')
  const [q, setQ] = useState('')
  const [grado, setGrado] = useState('')
  const [estado, setEstado] = useState('ubicado')
  const [bodega, setBodega] = useState('')
  const [sel, setSel] = useState(null)
  const [marcados, setMarcados] = useState({})
  const [salida, setSalida] = useState(false)
  const cargar = useCallback(() => {
    setMarcados({})
    const p = new URLSearchParams({ q, grado, estado, bodega })
    reh.get('/equipos?' + p).then(setD).catch(e => setErr(e.message))
    reh.get('/resumen').then(setRes).catch(() => {})
  }, [q, grado, estado, bodega])
  useEffect(() => { const t = setTimeout(cargar, 250); return () => clearTimeout(t) }, [cargar])
  if (err) return <Err t={err} />
  return (
    <section className="panel">
      <div className="ov-lista-cab"><div className="panel-titulo" style={{ margin: 0 }}>Equipos rehabilitados en almacén</div><button className="btn-sec" onClick={() => reh.csv('/exportar').catch(e => toast(e.message, 'error'))}>Descargar CSV</button></div>
      {res && (
        <div className="aco-kpis">
          <div className="aco-kpi"><span className="an-nota">En almacén</span><b>{nf(res.ubicados)}</b><span className="an-nota">{res.dias_promedio != null ? res.dias_promedio + ' días en promedio' : 'sin equipos'}</span></div>
          <div className={'aco-kpi' + (res.por_recibir ? ' sem-borde--amarillo' : '')}><span className="an-nota">Por recibir</span><b>{nf(res.por_recibir)}</b>{res.por_recibir > 0 && <span className="chip chip-warn" style={{ alignSelf: 'flex-start' }}>Atención</span>}</div>
          <div className={'aco-kpi' + (res.faltantes ? ' sem-borde--rojo' : '')}><span className="an-nota">Faltantes</span><b>{nf(res.faltantes)}</b>{res.faltantes > 0 && <span className="chip chip-mal" style={{ alignSelf: 'flex-start' }}>Urgente</span>}</div>
          <div className={'aco-kpi' + (res.mas_de_30_dias ? ' sem-borde--amarillo' : '')}><span className="an-nota">Más de 30 días</span><b>{nf(res.mas_de_30_dias)}</b></div>
        </div>
      )}
      {res && <div className="aco-chips">{GRADOS.map(g => <Grado key={g} g={g} />).map((c, i) => <span key={i} className="reh-gcont">{c} <b>{res.por_grado[GRADOS[i]] || 0}</b></span>)}</div>}
      <div className="reh-fila">
        <input className="inp" placeholder="Buscar por modelo, serie, folio, unidad o ubicación" value={q} onChange={e => setQ(e.target.value)} aria-label="Buscar" />
        <select className="inp" value={grado} onChange={e => setGrado(e.target.value)} aria-label="Grado"><option value="">Todos los grados</option>{GRADOS.map(g => <option key={g} value={g}>Grado {g}</option>)}</select>
        <select className="inp" value={estado} onChange={e => setEstado(e.target.value)} aria-label="Estado"><option value="ubicado">En almacén</option><option value="por_recibir">Por recibir</option><option value="faltante">Faltantes</option><option value="salido">Con salida</option></select>
        {res && Object.keys(res.por_bodega).length > 1 && <select className="inp" value={bodega} onChange={e => setBodega(e.target.value)} aria-label="Bodega"><option value="">Todas las bodegas</option>{Object.keys(res.por_bodega).map(b => <option key={b}>{b}</option>)}</select>}
      </div>
      {puedeAlm && Object.values(marcados).filter(Boolean).length > 0 && <div className="aco-barra"><button className="btn-principal" onClick={() => setSalida(true)}>Dar salida a {Object.values(marcados).filter(Boolean).length} equipo(s) con una factura</button></div>}
      {!d ? <Cargando /> : (
        <div className="lista-scroll"><table className="tabla"><thead><tr>{puedeAlm && estado === 'ubicado' && <th />}<th>Folio</th><th>Modelo</th><th>Unidad</th><th>Tarima</th><th>Fecha de carga</th><th>Grado</th><th>Estado</th><th>Ubicación</th><th>Días</th><th /></tr></thead>
          <tbody>
            {d.equipos.map(e => (
              <tr key={e.id}>{puedeAlm && estado === 'ubicado' && <td><input type="checkbox" aria-label={'Elegir ' + e.folio} disabled={!['', 'validado'].includes(e.validacion || '')} title={['', 'validado'].includes(e.validacion || '') ? '' : 'Falta la validación de auditoría'} checked={!!marcados[e.id]} onChange={x => setMarcados(m => ({ ...m, [e.id]: x.target.checked }))} /></td>}<td className="an-folio">{e.folio}</td><td>{e.modelo || e.descripcion}</td><td>{e.unidad_negocio || <span className="chip chip-warn">Sin sociedad</span>}</td><td>{e.tarima_nombre || 'Suelto'}</td><td>{e.fecha_carga ? fh(e.fecha_carga).split(' ')[0] : '-'}</td><td><Grado g={e.grado} /></td><td><EstadoChip e={e.estado} /> {e.estado === 'ubicado' && e.validacion && e.validacion !== 'validado' && <ValChip v={e.validacion} />}</td>
                <td>{e.ubicacion || '-'}{e.bodega ? <span className="an-nota"> {e.bodega}</span> : ''}</td><td>{e.dias != null ? e.dias : '-'}</td><td><button className="btn-mini" onClick={() => setSel(e)}>Ver</button></td></tr>
            ))}
            {d.equipos.length === 0 && <tr><td colSpan="11" className="an-nota">No hay equipos con esos filtros.</td></tr>}
          </tbody></table></div>
      )}
      {salida && <SalidaModal equipos={d.equipos.filter(e => marcados[e.id])} toast={toast} onClose={() => setSalida(false)} onListo={() => { setSalida(false); cargar() }} />}
      {sel && <DetalleEquipo eq={sel} puedeAlm={puedeAlm} puedeSoc={puedeSoc} esAdmin={esAdmin} toast={toast} onClose={() => setSel(null)} onCambio={cargar} />}
    </section>
  )
}

// ---------- cargar la relacion de Servicio (Excel) ----------
function Cargar({ toast }) {
  const [archivo, setArchivo] = useState(null)
  const [entrega, setEntrega] = useState('')
  const [vista, setVista] = useState(null)
  const [ocupado, setOcupado] = useState(false)
  const [hecho, setHecho] = useState(null)
  const q = (c) => `/envios/importar?confirmar=${c}&entrega=${encodeURIComponent(entrega)}`
  const elegir = async (e) => {
    const a = e.target.files[0]; e.target.value = ''
    if (!a) return
    setArchivo(a); setVista(null); setHecho(null); setOcupado(true)
    try { setVista(await reh.archivo(q(false), a)) } catch (er) { toast(er.message, 'error'); setArchivo(null) } finally { setOcupado(false) }
  }
  const importar = async () => {
    setOcupado(true)
    try { const r = await reh.archivo(q(true), archivo); setHecho(r); setVista(null); setArchivo(null); toast(r.nuevos ? `Envío ${r.folio}: ${r.nuevos} nuevos` + (r.actualizados ? `, ${r.actualizados} actualizados` : '') : `${r.actualizados} equipo(s) actualizados, nada duplicado`, 'ok') } catch (er) { toast(er.message, 'error') } finally { setOcupado(false) }
  }
  return (
    <section className="panel">
      <div className="panel-titulo">Cargar la relación de Servicio y Garantía</div>
      <div className="sub-pag">Servicio y Garantía carga aquí el Excel de los equipos rehabilitados que entrega al almacén. Descarga la plantilla: solo se llenan modelo, descripción, cantidad, tarima (si vienen en tarima) y la unidad de negocio (sociedad dueña, obligatoria: sin ella no se puede vender; una tarima no puede mezclar sociedades). Serie, ubicación y observaciones no se capturan aquí: el almacén asigna la ubicación y anota las observaciones al recibir. La plataforma genera el ID de cada equipo; si vuelves a cargar el mismo archivo, los equipos que aún no se reciben se actualizan y no se duplican.</div>
      <div className="reh-fila">
        <button className="btn-sec" onClick={() => reh.plantilla().catch(e => toast(e.message, 'error'))}>Descargar plantilla</button>
        <label className="an-campo">Quién entrega (opcional)<input className="inp" value={entrega} onChange={e => setEntrega(e.target.value)} placeholder="Servicio y Garantía" /></label>
        <label className={'btn-sec inv-archivo'}>{ocupado && !vista ? 'Leyendo...' : 'Elegir Excel de la relación'}<input type="file" accept=".xlsx,.xlsm,.csv" onChange={elegir} hidden /></label>
      </div>
      {vista && (
        <div className="reh-vista">
          <div className="panel-titulo">Vista previa de {archivo && archivo.name}</div>
          <div className="aco-chips"><span className="chip chip-ok">{nf(vista.nuevos)} nuevos</span>{vista.actualizados > 0 && <span className="chip chip-warn">{nf(vista.actualizados)} se actualizan (mismo ID)</span>}{vista.ya_recibidos > 0 && <span className="chip">{nf(vista.ya_recibidos)} ya recibidos (no se tocan)</span>}<span className="chip">{vista.tarimas} tarimas</span><span className="chip">{vista.sueltos} sueltos</span>
            {vista.total_errores > 0 ? <span className="chip chip-mal">{vista.total_errores} fila(s) con error</span> : <span className="chip chip-ok">Sin errores</span>}</div>
          {vista.total_errores > 0 && <div className="lista-scroll"><table className="tabla"><thead><tr><th>Fila</th><th>Problema</th></tr></thead><tbody>{vista.errores.map(e => <tr key={e.fila}><td>{e.fila}</td><td>{e.motivo}</td></tr>)}</tbody></table>
            <p className="sub-pag">Corrige esas filas en el Excel y vuelve a elegirlo. No se carga nada hasta que no haya errores.</p></div>}
          <div className="lista-scroll"><table className="tabla"><thead><tr><th>Acción</th><th>Tarima</th><th>Modelo</th><th>Descripción</th><th>Cant.</th><th>Grado propuesto</th><th>Unidad</th></tr></thead>
            <tbody>{vista.muestra.map((m, i) => <tr key={i}><td>{m.accion === 'nuevo' ? 'Nuevo' : m.accion === 'actualizar' ? 'Actualiza' : 'Ya recibido'}</td><td>{m.tarima || 'Suelto'}</td><td>{m.modelo}</td><td>{m.descripcion}</td><td>{m.cantidad}</td><td>{m.grado || '-'}</td><td>{m.unidad}</td></tr>)}</tbody></table></div>
          <div className="aco-barra"><button className="btn-principal aco-grande" disabled={vista.total_errores > 0 || ocupado || (!vista.nuevos && !vista.actualizados)} onClick={importar}>{ocupado ? 'Cargando...' : (vista.nuevos || vista.actualizados) ? `Cargar ${vista.nuevos} nuevos` + (vista.actualizados ? ` y actualizar ${vista.actualizados}` : '') : 'Nada que cargar'}</button></div>
        </div>
      )}
      {hecho && <div className="ov-aviso" role="status">{hecho.folio ? `Se creó el envío ${hecho.folio}` + (hecho.actualizados ? ` y se actualizaron ${hecho.actualizados} equipos` : '') + '. Ya aparece en Por recibir.' : `Se actualizaron ${hecho.actualizados} equipos que ya estaban cargados. No se duplicó nada.`}</div>}
    </section>
  )
}

// ---------- auditoria como testigo de la recepcion ----------
function Validacion({ toast, puedeAud, onCambio }) {
  const [est, setEst] = useState('pendiente')
  const [d, setD] = useState(null)
  const [err, setErr] = useState('')
  const [dif, setDif] = useState(null)       // grupo al que se le reporta diferencia
  const [nota, setNota] = useState('')
  const [ocupado, setOcupado] = useState(false)
  const cargar = useCallback(() => reh.get('/validaciones?estado=' + est).then(setD).catch(e => setErr(e.message)), [est])
  useEffect(() => { setD(null); cargar() }, [cargar])
  const enviar = async (g, resultado) => {
    setOcupado(true)
    try { await reh.post('/validar', { ids: g.equipos.map(e => e.id), resultado, nota }); toast(resultado === 'ok' ? 'Validado: ya se puede vender' : 'Diferencia reportada al jefe de almacén', 'ok'); setDif(null); setNota(''); cargar(); onCambio && onCambio() }
    catch (e) { toast(e.message, 'error') } finally { setOcupado(false) }
  }
  if (err) return <Err t={err} />
  return (
    <section className="panel">
      <div className="panel-titulo">Validación de auditoría</div>
      <div className="sub-pag">Auditoría es testigo de lo que recibe el almacén: ve a la ubicación, confirma que modelo, serie, grado y foto coinciden, y valida. Mientras no se valida, el equipo no se puede vender ni sale en la lista de precios. Quien recibió un equipo no puede validarlo.</div>
      <div className="seg-ctl" role="group" aria-label="Estado">{[['pendiente', 'Por validar'], ['diferencia', 'Con diferencia']].map(([k, t]) => <button key={k} type="button" className={'seg-btn' + (est === k ? ' on' : '')} aria-pressed={est === k} onClick={() => setEst(k)}>{t}</button>)}</div>
      {!d ? <Cargando /> : d.grupos.length === 0 ? <p className="sub-pag">{est === 'pendiente' ? 'No hay nada pendiente de validar.' : 'No hay diferencias abiertas.'}</p> : (
        <div className="aco-lista">
          {d.grupos.map((g, i) => (
            <div key={i} className="aco-recibo">
              <span className="aco-recibo-cab"><b className="an-folio">{g.ubicacion || 'Sin ubicación'}</b><span className="an-nota">{g.bodega}</span><b>{g.tarima ? 'Tarima ' + g.tarima_nombre : 'Equipo suelto'}</b><Soc arr={g.equipos} /></span>
              <span className="an-nota">Recibió {g.recibido_por} · {fh(g.recibido_en)}</span>
              {g.equipos.map(e => <span key={e.id}>{e.modelo || e.descripcion} · {e.serie ? 'serie ' + e.serie + ' · ' : ''}<Grado g={e.grado} />{e.validacion_nota ? <span className="an-nota"> · Diferencia: {e.validacion_nota}</span> : ''}</span>)}
              <FotosRehab tarima={g.tarima} equipoId={g.equipos[0].id} soloVer toast={toast} />
              {puedeAud && (g.propio ? <span className="chip">Lo recibiste tú: lo valida otra persona de auditoría</span>
                : dif === g ? <>
                  <label className="an-campo">¿Qué diferencia encontraste?<input className="inp" value={nota} onChange={e => setNota(e.target.value)} autoFocus placeholder="Serie distinta, falta un equipo, no está en esa ubicación..." /></label>
                  <span className="ov-acc"><button className="btn-sec" onClick={() => setDif(null)}>Cancelar</button><button className="btn-principal" disabled={nota.trim().length < 3 || ocupado} onClick={() => enviar(g, 'diferencia')}>Reportar diferencia</button></span></>
                : <span className="ov-acc"><button className="btn-principal" disabled={ocupado} onClick={() => enviar(g, 'ok')}>Todo coincide: validar</button><button className="btn-sec" onClick={() => { setDif(g); setNota('') }}>Hay una diferencia</button></span>)}
            </div>
          ))}
        </div>
      )}
    </section>
  )
}

// ---------- panel: cada rol ve lo suyo ----------
export default function Rehab({ toast }) {
  const rol = api.rolEn('rehab')
  const admin = rol === 'admin'
  const puedeSY = admin || rol === 'sy'
  const puedeAlm = admin || rol === 'almacen'
  const puedeAud = admin || rol === 'auditor'
  const [pend, setPend] = useState(null)
  const [sinSoc, setSinSoc] = useState(0)
  const [porEntregar, setPorEntregar] = useState(0)
  const contar = useCallback(() => { if (puedeAud || puedeAlm || puedeSY) reh.get('/resumen').then(r => { setPend((r.por_validar || 0) + (r.con_diferencia || 0)); setSinSoc(r.sin_sociedad || 0); setPorEntregar(r.por_entregar || 0) }).catch(() => {}) }, [puedeAud, puedeAlm, puedeSY])
  useEffect(() => { contar() }, [contar])
  const tabs = [
    ...(puedeSY ? [['cargar', 'Cargar relación']] : []),
    ...(puedeSY && sinSoc > 0 ? [['sinsoc', `Sin sociedad (${sinSoc})`]] : []),
    ...(puedeAud || puedeAlm ? [['validacion', 'Validación' + (pend ? ` (${pend})` : '')]] : []),
    ...(rol === 'auditor' || puedeAlm ? [] : [['recibir', 'Envíos']]),   // el almacén recibe desde Recepción y acomodo
    ['inventario', 'Inventario'],
    ...(puedeAlm ? [['entregar', 'Por entregar' + (porEntregar ? ` (${porEntregar})` : '')]] : []),
    ...(admin || rol === 'auditor' ? [['bitacora', 'Bitácora']] : []),
  ]
  const [t, setT] = useState(rol === 'auditor' ? 'validacion' : puedeSY && !puedeAlm ? 'cargar' : puedeAlm ? 'validacion' : 'inventario')
  return (
    <div className="contenedor inv-pag">
      <div className="titulo-pag">Rehabilitados <span className="chip chip-raiker">{admin ? 'Administrador' : nombreRol(rol)}</span></div>
      <div className="seg-ctl reh-tabs" role="tablist">{tabs.map(([k, x]) => <button key={k} role="tab" aria-selected={t === k} className={'seg-btn' + (t === k ? ' on' : '')} onClick={() => setT(k)}>{x}</button>)}</div>
      {t === 'validacion' ? <Validacion toast={toast} puedeAud={puedeAud} onCambio={contar} />
        : t === 'recibir' ? <PorRecibir toast={toast} puedeRecibir={puedeAlm} />
        : t === 'inventario' ? <Inventario toast={toast} puedeAlm={puedeAlm} puedeSoc={admin || puedeSY} esAdmin={admin} />
        : t === 'sinsoc' ? <SinSociedad toast={toast} onCambio={contar} />
        : t === 'bitacora' ? <Bitacora toast={toast} />
        : t === 'entregar' ? <PorEntregar toast={toast} onCambio={contar} />
        : <Cargar toast={toast} />}
    </div>
  )
}
