// ============================================================
//  PORTAL DE CONSULTA DE OV
//  Vendedor: busca su OV por numero exacto y ve el avance (sin avisos ni ligas).
//  Sucursal Raiker: confirma lo recibido por partida, adjunta evidencia y reporta diferencias.
// ============================================================
import { useCallback, useEffect, useRef, useState } from 'react'
import * as api from './api'
import { VistaSeguimiento } from './Seguimiento.jsx'
import GuiasLista from './GuiasLista.jsx'
import { nf, fechaHora } from './util'

const TXT_REC = { completa: 'Recibida completa', con_diferencias: 'Recibida con diferencias' }

function Buscar({ toast, onAbrirRecepcion }) {
  const [num, setNum] = useState('')
  const [d, setD] = useState(null)
  const [cargando, setCargando] = useState(false)
  const [err, setErr] = useState('')
  const rol = api.rolEn('portal_ov')
  const actual = useRef('')
  const buscar = useCallback(async (n) => {
    const q = (n || '').trim()
    if (!q) return
    setCargando(true); setErr('')
    try { const r = await api.portalConsultar(q); actual.current = q; setD(r) }
    catch (e) { setD(null); setErr(e.message || 'No se pudo consultar') }
    finally { setCargando(false) }
  }, [])
  useEffect(() => {   // se refresca sola mientras se tiene abierta una OV
    if (!d) return
    const t = setInterval(() => { if (document.visibilityState === 'visible') api.portalConsultar(actual.current).then(setD).catch(() => {}) }, 60000)
    return () => clearInterval(t)
  }, [d && d.num_ov])
  return (
    <div>
      <form className="portal-busca" onSubmit={e => { e.preventDefault(); buscar(num) }}>
        <label className="an-campo portal-busca-c">Número de OV
          <input className="inp" value={num} onChange={e => setNum(e.target.value)} placeholder="Escribe el número completo" inputMode="numeric" autoFocus />
        </label>
        <button className="btn-principal" type="submit" disabled={cargando || !num.trim()}>{cargando ? 'Buscando...' : 'Consultar'}</button>
      </form>
      {err && <p className="portal-error" role="alert">{err}</p>}
      {!d && !err && <p className="an-nota">Escribe el número exacto de tu OV para ver en qué etapa va. No necesitas pedir avisos: consulta cuando quieras.</p>}
      {d && (
        <div className="portal-res">
          {d.raiker && (
            <div className="portal-raiker">
              <span className="chip chip-raiker">Envío a Raiker</span>{' '}
              {d.recepcion
                ? <span className={'chip ' + (d.recepcion.estado === 'completa' ? 'chip-ok' : 'chip-warn')}>{TXT_REC[d.recepcion.estado]} el {fechaHora(d.recepcion.en)}{d.recepcion.incidencia ? ` | ${d.recepcion.incidencia.folio}: ${d.recepcion.incidencia.estado.replace('_', ' ')}` : ''}</span>
                : <span className="an-nota">Pendiente de que la sucursal confirme lo recibido.</span>}
              {d.recibible && !d.recepcion && (rol === 'sucursal' || rol === 'admin') && <button className="btn-sec" onClick={() => onAbrirRecepcion(d.num_ov)}>Capturar recepción</button>}
            </div>
          )}
          <VistaSeguimiento d={d} />
        </div>
      )}
    </div>
  )
}

function Foto({ num, id, onBorrar }) {
  const [u, setU] = useState('')
  useEffect(() => { api.portalFotoUrl(num, id, true).then(setU) }, [num, id])
  return (
    <div className="portal-foto">
      {u ? <img src={u} alt="Evidencia de recepción" /> : <div className="portal-foto-v">...</div>}
      <button type="button" className="btn-mini" onClick={() => onBorrar(id)}>Quitar</button>
    </div>
  )
}

function Checklist({ num, toast, onVolver }) {
  const [d, setD] = useState(null)
  const [err, setErr] = useState('')
  const [rec, setRec] = useState({})     // linea_id -> cantidad recibida (undefined = sin contestar)
  const [notas, setNotas] = useState({})
  const [obs, setObs] = useState('')
  const [guardando, setGuardando] = useState(false)
  const [subiendo, setSubiendo] = useState(false)
  const [aviso, setAviso] = useState(null)
  const cargar = useCallback(() => api.portalChecklist(num).then(x => {
    setD(x)
    setRec(r => { const o = { ...r }; x.partidas.forEach(p => { if (p.recibida !== null && o[p.linea_id] === undefined) o[p.linea_id] = p.recibida }); return o })
    setNotas(n => { const o = { ...n }; x.partidas.forEach(p => { if (p.nota && o[p.linea_id] === undefined) o[p.linea_id] = p.nota }); return o })
    if (x.recepcion) setObs(o => o || x.recepcion.observaciones || '')
  }).catch(e => setErr(e.message)), [num])
  useEffect(() => { cargar() }, [cargar])
  if (err) return <div><button className="btn-sec" onClick={onVolver}>Volver</button><p className="portal-error">{err}</p></div>
  if (!d) return <p className="an-nota">Cargando...</p>
  const bloqueada = d.incidencia && d.incidencia.estado === 'resuelta'
  const sin = d.partidas.filter(p => rec[p.linea_id] === undefined)
  const faltan = d.partidas.reduce((s, p) => s + Math.max(p.enviada - (rec[p.linea_id] ?? p.enviada), 0), 0)
  const sobran = d.partidas.reduce((s, p) => s + Math.max((rec[p.linea_id] ?? p.enviada) - p.enviada, 0), 0)
  const set = (id, v) => setRec(r => ({ ...r, [id]: v }))
  const guardar = async () => {
    setGuardando(true)
    try {
      const lineas = d.partidas.map(p => ({ linea_id: p.linea_id, recibida: rec[p.linea_id], nota: notas[p.linea_id] || '' }))
      const r = await api.portalConfirmar(num, lineas, obs)
      setAviso(r)
      toast(r.estado === 'completa' ? 'Recepción registrada: llegó completo.' : `Recepción registrada. Se abrió ${r.incidencia ? r.incidencia.folio : 'una incidencia'}.`, 'ok')
      await cargar()
    } catch (e) { toast(e.message, 'error') }
    finally { setGuardando(false) }
  }
  const subir = async (archivos, lineaId) => {
    setSubiendo(true)
    try { for (const a of archivos) await api.portalFotoSubir(num, a, lineaId, ''); await cargar() }
    catch (e) { toast(e.message, 'error') }
    finally { setSubiendo(false) }
  }
  const quitar = async (id) => { try { await api.portalFotoBorrar(num, id); await cargar() } catch (e) { toast(e.message, 'error') } }
  return (
    <div className="portal-check">
      <div className="portal-check-cab">
        <button className="btn-sec" onClick={onVolver}>Volver</button>
        <div><div className="an-nota">Recepción de la OV</div><h2 className="portal-num">{d.num_ov}</h2><div className="an-nota">{[d.cliente, d.destino].filter(Boolean).join(' | ')}</div></div>
        {d.recepcion && <span className={'chip ' + (d.recepcion.estado === 'completa' ? 'chip-ok' : 'chip-warn')}>{TXT_REC[d.recepcion.estado]}{d.incidencia ? ` | ${d.incidencia.folio}` : ''}</span>}
      </div>
      {bloqueada && <p className="an-nota">La incidencia ya fue resuelta por Refacciones; la recepción no se puede modificar.</p>}
      <div className="portal-acciones">
        <button className="btn-sec" disabled={bloqueada} onClick={() => setRec(Object.fromEntries(d.partidas.map(p => [p.linea_id, p.enviada])))}>Todo llegó completo</button>
      </div>
      <div className="portal-lista">
        {d.partidas.map(p => {
          const v = rec[p.linea_id]
          const dif = v !== undefined && v !== p.enviada
          return (
            <div key={p.linea_id} className={'portal-partida' + (dif ? ' portal-partida--dif' : '')}>
              <div className="portal-p-info">
                <b className="portal-cod">{p.codigo}</b>
                <span>{p.descripcion}</span>
                <span className="an-nota">Enviadas: <b>{nf(p.enviada)}</b></span>
              </div>
              <div className="portal-p-ctl">
                <button type="button" className={'btn-sec' + (v === p.enviada ? ' portal-on' : '')} disabled={bloqueada} onClick={() => set(p.linea_id, p.enviada)}>Completo</button>
                <button type="button" className={'btn-sec' + (v === 0 ? ' portal-on portal-on--mal' : '')} disabled={bloqueada} onClick={() => set(p.linea_id, 0)}>No llegó</button>
                <label className="an-campo">Recibidas
                  <input className="inp portal-cant" type="number" min="0" inputMode="numeric" disabled={bloqueada} value={v === undefined ? '' : v}
                    onChange={e => set(p.linea_id, e.target.value === '' ? undefined : Math.max(0, parseInt(e.target.value, 10) || 0))} />
                </label>
              </div>
              {dif && <input className="inp portal-nota" placeholder="¿Qué pasó? (opcional)" maxLength={200} disabled={bloqueada} value={notas[p.linea_id] || ''} onChange={e => setNotas(n => ({ ...n, [p.linea_id]: e.target.value }))} />}
            </div>
          )
        })}
      </div>
      <label className="an-campo">Observaciones
        <textarea className="inp" rows={2} maxLength={1000} disabled={bloqueada} value={obs} onChange={e => setObs(e.target.value)} placeholder="Caja dañada, empaque abierto, etc." />
      </label>
      <div className="portal-resumen" role="status">
        {sin.length > 0 ? <span>Faltan {sin.length} partida(s) por contestar.</span>
          : faltan + sobran === 0 ? <span className="portal-ok">Todo coincide con lo enviado.</span>
          : <span className="portal-dif">Se reportará: {faltan} pieza(s) faltante(s) y {sobran} sobrante(s).</span>}
        <button className="btn-principal" disabled={guardando || bloqueada || sin.length > 0} onClick={guardar}>{guardando ? 'Guardando...' : d.recepcion ? 'Actualizar recepción' : 'Confirmar recepción'}</button>
      </div>
      <section className="portal-evid">
        <h3 className="portal-h3">Evidencia (fotos)</h3>
        {!d.recepcion ? <p className="an-nota">Confirma la recepción y después podrás adjuntar fotos de lo recibido.</p> : (
          <>
            {d.recepcion.estado === 'con_diferencias' && d.fotos.length === 0 && <p className="portal-dif">Hay diferencias: adjunta fotos de la caja y de las piezas para que Refacciones pueda revisar.</p>}
            <label className="btn-sec portal-subir">
              {subiendo ? 'Subiendo...' : 'Tomar o elegir fotos'}
              <input type="file" accept="image/*" capture="environment" multiple hidden disabled={subiendo || bloqueada} onChange={e => { const f = [...e.target.files]; e.target.value = ''; if (f.length) subir(f) }} />
            </label>
            <div className="portal-fotos">{d.fotos.map(f => <Foto key={f.id} num={num} id={f.id} onBorrar={quitar} />)}</div>
          </>
        )}
      </section>
    </div>
  )
}

function Recepciones({ toast, abrir, setAbrir }) {
  const [d, setD] = useState(null)
  const [err, setErr] = useState('')
  const cargar = useCallback(() => api.portalPendientes().then(setD).catch(e => setErr(e.message)), [])
  useEffect(() => { if (!abrir) cargar() }, [abrir, cargar])
  if (abrir) return <Checklist num={abrir} toast={toast} onVolver={() => setAbrir(null)} />
  if (err) return <p className="portal-error">{err}</p>
  if (!d) return <p className="an-nota">Cargando...</p>
  const fila = (o, rec) => (
    <button key={o.num_ov} type="button" className="portal-fila" onClick={() => setAbrir(o.num_ov)}>
      <b>{o.num_ov}</b><span>{o.cliente}{o.destino ? ' | ' + o.destino : ''}</span>
      {rec ? <span className={'chip ' + (o.estado === 'completa' ? 'chip-ok' : 'chip-warn')}>{TXT_REC[o.estado]}</span> : <span className="chip chip-warn">Por recibir</span>}
      <span className="an-nota">{fechaHora(rec ? o.en : o.desde)}</span>
    </button>
  )
  return (
    <div>
      <h3 className="portal-h3">Por recibir ({d.pendientes.length})</h3>
      {d.pendientes.length === 0 ? <p className="an-nota">No hay envíos pendientes de confirmar.</p> : <div className="portal-filas">{d.pendientes.map(o => fila(o, false))}</div>}
      <h3 className="portal-h3">Recibidas recientemente</h3>
      {d.recibidas.length === 0 ? <p className="an-nota">Aún no has confirmado ninguna.</p> : <div className="portal-filas">{d.recibidas.map(o => fila(o, true))}</div>}
    </div>
  )
}

export default function Portal({ toast }) {
  const rol = api.rolEn('portal_ov')
  const captura = rol === 'sucursal' || rol === 'admin'
  const guias = rol === 'vendedor' || rol === 'seguimiento' || rol === 'admin'
  const tabs = [['consulta', 'Consultar OV'], ...(guias ? [['guias', 'Guías']] : []), ...(captura ? [['recepcion', 'Recepción Raiker']] : [])]
  const [tab, setTab] = useState(rol === 'sucursal' ? 'recepcion' : 'consulta')
  const [abrir, setAbrir] = useState(null)
  const ir = (n) => { setAbrir(n); setTab('recepcion') }
  return (
    <div className="contenedor portal-pag">
      <h1 className="an-h1">Seguimiento de OV y guías</h1>
      {tabs.length > 1 && (
        <div className="sub-tabs" role="tablist" aria-label="Secciones">
          {tabs.map(([id, n]) => (
            <button key={id} role="tab" aria-selected={tab === id} className={'sub-tab' + (tab === id ? ' on' : '')} onClick={() => setTab(id)}>{n}</button>
          ))}
        </div>
      )}
      {tab === 'consulta' && <Buscar toast={toast} onAbrirRecepcion={ir} />}
      {tab === 'guias' && guias && <GuiasLista gerencia={rol !== 'vendedor'} />}
      {tab === 'recepcion' && captura && <Recepciones toast={toast} abrir={abrir} setAbrir={setAbrir} />}
    </div>
  )
}
