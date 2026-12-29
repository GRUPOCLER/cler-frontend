// Recepcion y acomodo de maquinaria: sugerido de ubicacion, medidas de racks y avance de clases.
// Todo vive en la plataforma; no se escribe nada en Odoo.
import { useEffect, useMemo, useState } from 'react'
import { Link, Navigate, useSearchParams } from 'react-router-dom'
import * as api from './api'
import { Modal } from './compartido.jsx'
import { PorAcomodar, Supervisor, semOpcion, CHIP_OP, TXT_OP } from './Recepcion.jsx'
import { PorRecibir } from './Rehab.jsx'

const CLASES = ['ORO', 'PLATA', 'BRONCE']
const Clase = ({ c }) => c ? <span className={'chip chip-clase chip-clase--' + c.toLowerCase()}>{c}</span> : <span className="chip chip-warn">Sin clase</span>

function Sugerir({ toast }) {
  const [sku, setSku] = useState('')
  const [piezas, setPiezas] = useState('1')
  const [capas, setCapas] = useState('')
  const [res, setRes] = useState(null)
  const [env, setEnv] = useState(false)
  const [err, setErr] = useState('')
  const buscar = async (e) => {
    e && e.preventDefault()
    if (!sku.trim()) return
    setEnv(true); setErr(''); setRes(null)
    try { setRes(await api.acoSugerir(sku.trim(), parseInt(piezas, 10) || 1, parseInt(capas, 10) || 0)) }
    catch (x) { setErr(x.message) } finally { setEnv(false) }
  }
  return (
    <section className="ov-panel">
      <h2 className="ov-h2">Consultar ubicación</h2>
      <form className="ov-escaner-fila" onSubmit={buscar}>
        <label className="an-campo ov-escaner-cod">SKU o código del equipo
          <input className="inp" value={sku} onChange={e => setSku(e.target.value)} autoFocus autoComplete="off" placeholder="Escanea o escribe el SKU" />
        </label>
        <label className="an-campo">Piezas en la tarima
          <input className="inp" type="number" min="1" value={piezas} onChange={e => setPiezas(e.target.value)} />
        </label>
        <label className="an-campo">Capas (opcional)
          <input className="inp" type="number" min="1" value={capas} onChange={e => setCapas(e.target.value)} />
        </label>
        <button className="btn-principal" type="submit" disabled={env || !sku.trim()}>{env ? 'Buscando...' : 'Sugerir ubicación'}</button>
      </form>
      {err && <div className="ov-aviso ov-aviso--mal" role="alert">{err}</div>}
      {res && (<>
        <div className="ov-lista-cab" style={{ marginTop: 12 }}>
          <div><b className="an-folio">{res.sku}</b> {res.descripcion} <Clase c={res.clase} /></div>
          <span className="an-nota">Altura {res.requisitos.alto_cm || '?'} cm | Peso {res.requisitos.peso_kg || '?'} kg | {res.requisitos.piezas} pieza(s)</span>
        </div>
        {(res.avisos || []).map((a, i) => <div key={i} className="ov-aviso" role="status">{a}</div>)}
        {res.opciones.length === 0 && <div className="ov-aviso ov-aviso--mal">No hay ubicación que cumpla altura, carga y espacio. Revisa con el supervisor.</div>}
        <ol className="aco-opciones">
          {res.opciones.map((o, i) => (
            <li key={o.codigo} className={'aco-op sem-borde--' + semOpcion(o, res.clase) + (i === 0 ? ' aco-op--mejor' : '')}>
              <div className="aco-op-cab">
                <span className="aco-op-cod">{o.codigo}</span>
                <span className={CHIP_OP[semOpcion(o, res.clase)]}>{TXT_OP[semOpcion(o, res.clase)]}</span>
                {i === 0 && <span className="chip chip-raiker">Mejor opción</span>}
                <span className="an-nota">Zona {o.zona || '-'} | Libres {o.libres}</span>
              </div>
              <ul className="aco-razones">{(o.razones || []).map((r, j) => <li key={j}>{r}</li>)}</ul>
            </li>
          ))}
        </ol>
        <p className="an-nota">{res.candidatas} ubicación(es) candidata(s). Es un sugerido: el supervisor puede autorizar otra. No se mueve nada en Odoo.</p>
      </>)}
    </section>
  )
}

function ModalNivel({ ini, onClose, onOk, toast }) {
  const [f, setF] = useState({ bodega: ini.bodega || '', rack: ini.rack || '*', nivel: ini.nivel || '*', alto_libre_cm: ini.alto_libre_cm ?? '', carga_max_kg: ini.carga_max_kg ?? '', tarimas_max: ini.tarimas_max ?? 2 })
  const [env, setEnv] = useState(false)
  const [err, setErr] = useState('')
  const set = (k) => (e) => setF(x => ({ ...x, [k]: e.target.value }))
  const guardar = async () => {
    setEnv(true); setErr('')
    try { await api.acoNivelGuardar({ ...f, alto_libre_cm: f.alto_libre_cm === '' ? null : Number(f.alto_libre_cm), carga_max_kg: f.carga_max_kg === '' ? null : Number(f.carga_max_kg), tarimas_max: f.tarimas_max === '' ? null : Number(f.tarimas_max) }); toast('Medida guardada', 'ok'); await onOk(); onClose() }
    catch (e) { setErr(e.message) } finally { setEnv(false) }
  }
  return (
    <Modal titulo="Medidas del nivel" sub="Usa * en rack o nivel para que aplique a todos." onClose={onClose}
      footer={<><button className="btn-sec" onClick={onClose}>Cancelar</button><button className="btn-principal" disabled={env || !f.bodega} onClick={guardar}>{env ? 'Guardando...' : 'Guardar'}</button></>}>
      <div className="ov-form">
        <label className="an-campo">Bodega<input className="inp" value={f.bodega} onChange={set('bodega')} /></label>
        <label className="an-campo">Rack<input className="inp" value={f.rack} onChange={set('rack')} /></label>
        <label className="an-campo">Nivel<input className="inp" value={f.nivel} onChange={set('nivel')} /></label>
        <label className="an-campo">Altura libre (cm)<input className="inp" type="number" min="0" value={f.alto_libre_cm} onChange={set('alto_libre_cm')} /></label>
        <label className="an-campo">Carga máxima (kg)<input className="inp" type="number" min="0" value={f.carga_max_kg} onChange={set('carga_max_kg')} /></label>
        <label className="an-campo">Tarimas por ubicación<input className="inp" type="number" min="1" max="6" value={f.tarimas_max} onChange={set('tarimas_max')} /></label>
        {err && <div className="ov-aviso ov-aviso--mal" role="alert">{err}</div>}
      </div>
    </Modal>
  )
}

function Racks({ toast, gestor }) {
  const [d, setD] = useState(null)
  const [solo, setSolo] = useState(false)
  const [edit, setEdit] = useState(null)
  const [err, setErr] = useState('')
  const cargar = async () => { try { setD(await api.acoNiveles()) } catch (e) { setErr(e.message) } }
  useEffect(() => { cargar() }, [])
  const nn = (v) => parseInt(String(v || '').replace(/\D/g, ''), 10) || 0
  // como se ve el rack de frente: por rack, el nivel mas alto arriba (N4 ... N1)
  const filas = useMemo(() => d ? d.plano.filter(p => !solo || !p.con_medida).sort((a, b) => String(a.bodega).localeCompare(String(b.bodega)) || String(a.rack).localeCompare(String(b.rack), undefined, { numeric: true }) || nn(b.nivel) - nn(a.nivel)) : [], [d, solo])
  if (err) return <div className="ov-aviso ov-aviso--mal" role="alert">{err}</div>
  if (!d) return <div className="cargando">Cargando racks...</div>
  return (
    <section className="ov-panel">
      <div className="ov-lista-cab">
        <h2 className="ov-h2" style={{ margin: 0 }}>Medidas de racks</h2>
        {gestor && <button className="btn-principal" onClick={() => setEdit({})}>Nueva medida</button>}
      </div>
      <p className="an-nota">{d.sin_altura} de {d.plano.length} niveles sin altura. Cambia las alturas aquí cuando se muevan; también puedes cargarlas por CSV en <Link to="/cargas">Cargas masivas</Link>.</p>
      <label className="ov-check"><input type="checkbox" checked={solo} onChange={e => setSolo(e.target.checked)} /> Solo niveles sin altura</label>
      <div className="an-tabla-wrap">
        <table className="an-tabla">
          <thead><tr><th>Bodega</th><th>Rack</th><th>Nivel</th><th className="num">Ubic.</th><th className="num">Alto (cm)</th><th className="num">Carga (kg)</th><th className="num">Tarimas</th><th /></tr></thead>
          <tbody>
            {filas.map(p => (
              <tr key={`${p.bodega}|${p.rack}|${p.nivel}`} className={p.con_medida ? '' : 'ov-fila-alerta'}>
                <td>{p.bodega}</td><td>{p.rack}</td><td>{p.nivel}</td><td className="num">{p.ubicaciones}</td>
                <td className="num">{p.alto_libre_cm ?? '-'}</td><td className="num">{p.carga_max_kg ?? '-'}</td><td className="num">{p.tarimas_max}</td>
                <td className="ov-acc">{gestor && <button className="btn-mini" onClick={() => setEdit(p)}>Editar</button>}</td>
              </tr>
            ))}
            {filas.length === 0 && <tr><td colSpan="8" className="an-nota">No hay niveles para mostrar.</td></tr>}
          </tbody>
        </table>
      </div>
      {edit && <ModalNivel ini={edit} onClose={() => setEdit(null)} onOk={cargar} toast={toast} />}
    </section>
  )
}

function Clases({ toast, gestor }) {
  const [r, setR] = useState(null)
  const [err, setErr] = useState('')
  const [sku, setSku] = useState('')
  const [clase, setClase] = useState('ORO')
  const cargar = async () => { try { setR(await api.acoResumen()) } catch (e) { setErr(e.message) } }
  useEffect(() => { cargar() }, [])
  const poner = async (s, c) => { try { await api.acoClasePoner(s, c); toast(`${s}: ${c}`, 'ok'); setSku(''); await cargar() } catch (e) { toast(e.message, 'error') } }
  if (err) return <div className="ov-aviso ov-aviso--mal" role="alert">{err}</div>
  if (!r) return <div className="cargando">Cargando...</div>
  return (
    <section className="ov-panel">
      <h2 className="ov-h2">Clases y datos que faltan</h2>
      <p>{r.con_clase} de {r.productos_catalogo} productos del catálogo tienen clase ({CLASES.map(c => `${c} ${r.por_clase[c] || 0}`).join(' | ')}). Sin medidas o peso: <b>{r.sin_medidas}</b>. Niveles sin altura: <b>{r.niveles_sin_altura}</b> de {r.niveles_total}.</p>
      {gestor && (
        <div className="ov-escaner-fila ov-adjuntar">
          <label className="an-campo ov-escaner-cod">SKU<input className="inp" value={sku} onChange={e => setSku(e.target.value)} /></label>
          <label className="an-campo">Clase<select className="inp" value={clase} onChange={e => setClase(e.target.value)}>{CLASES.map(c => <option key={c}>{c}</option>)}</select></label>
          <button className="btn-sec" disabled={!sku.trim()} onClick={() => poner(sku.trim(), clase)}>Asignar clase</button>
          <Link className="btn-sec" to="/cargas">Cargar CSV de clases</Link>
        </div>
      )}
      {r.existencias_sin_clase.length > 0 && <>
        <h3 className="ov-h3">Existencias en Odoo sin clase ({r.existencias_sin_clase.length}{r.existencias_sin_clase.length >= 50 ? '+' : ''})</h3>
        <div className="aco-chips">{r.existencias_sin_clase.map(s => <span key={s} className="chip">{s}</span>)}</div>
      </>}
    </section>
  )
}

export default function Acomodo({ toast }) {
  // La pestaña vive en la URL (?tab=racks) para que el refresh no regrese al inicio
  const [sp, setSp] = useSearchParams()
  const veInv = api.tieneModulo('inventario')                       // mercancía nueva: traslados y compras
  const rr = api.rolEn('rehab')
  const veReh = rr === 'admin' || rr === 'almacen'                  // equipos rehabilitados que llegan de Servicio y Garantía
  const TABS_OK = [...(veInv ? ['operar', 'supervisor', 'sugerir', 'racks', 'clases'] : []), ...(veReh ? ['rehab'] : [])]
  const porDefecto = veInv ? 'operar' : 'rehab'
  const tab = TABS_OK.includes(sp.get('tab')) ? sp.get('tab') : porDefecto
  const setTab = (k) => setSp(k === porDefecto ? {} : { tab: k })
  const gestor = api.nivelInv() >= 3
  const [alc, setAlc] = useState(null)
  useEffect(() => { if (veInv) api.acoAlcance().then(setAlc).catch(() => {}) }, [veInv])
  useEffect(() => { document.title = 'Recepción y acomodo' }, [])
  if (!veInv && !veReh) return <Navigate to="/" replace />
  return (
    <div className="contenedor">
      <h1 className="ov-num" style={{ fontSize: 22 }}>Recepción y acomodo</h1>
      {alc && alc.restringido && <div className="ov-aviso" role="status">Estás viendo solo tus almacenes: <b>{alc.almacenes.join(', ') || 'sin nombre'}</b>.</div>}
      <div className="tabs" role="tablist">
        {[...(veInv ? [['operar', 'Mercancía nueva'], ['sugerir', 'Consultar ubicación'], ...(gestor ? [['supervisor', 'Supervisor']] : []), ['racks', 'Racks'], ['clases', 'Clases']] : []), ...(veReh ? [['rehab', 'Rehabilitados']] : [])].map(([k, t]) => (
          <button key={k} role="tab" aria-selected={tab === k} className={'tab' + (tab === k ? ' tab--activo' : '')} onClick={() => setTab(k)}>{t}</button>
        ))}
      </div>
      {tab === 'operar' && <PorAcomodar toast={toast} />}
      {tab === 'rehab' && veReh && <PorRecibir toast={toast} puedeRecibir />}
      {tab === 'supervisor' && gestor && <Supervisor toast={toast} ir={setTab} />}
      {tab === 'sugerir' && <Sugerir toast={toast} />}
      {tab === 'racks' && <Racks toast={toast} gestor={gestor} />}
      {tab === 'clases' && <Clases toast={toast} gestor={gestor} />}
    </div>
  )
}
