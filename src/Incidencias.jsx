// ============================================================
//  INCIDENCIAS DE RECEPCION (malos surtidos) - Refacciones
//  Compara lo pedido / surtido / empacado / entrega SAP contra lo que la sucursal dice haber recibido.
// ============================================================
import { useCallback, useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import * as api from './api'
import { Modal } from './compartido'
import { SubNav } from './ControlOV.jsx'
import { nf, fechaHora } from './util'

const ESTADO = { abierta: ['Abierta', 'chip chip-mal'], en_revision: ['En revisión', 'chip chip-warn'], resuelta: ['Resuelta', 'chip chip-ok'] }
const CAUSAS = [['mal_surtido', 'Mal surtido'], ['faltante_origen', 'Faltante de origen'], ['error_recepcion', 'Error de recepción'], ['dano_transporte', 'Daño en transporte'], ['otra', 'Otra']]
const EstadoChip = ({ e }) => <span className={(ESTADO[e] || ['', 'chip'])[1]}>{(ESTADO[e] || [e])[0]}</span>

function Foto({ incId, f, onVer }) {
  const [u, setU] = useState('')
  useEffect(() => { api.incFotoUrl(incId, f.id, true).then(setU) }, [incId, f.id])
  return u ? <img src={u} alt="Evidencia de la sucursal" onClick={() => onVer(f.id)} /> : <div className="portal-foto-v">...</div>
}

function Detalle({ id, toast }) {
  const navigate = useNavigate()
  const jefe = api.esJefeEn('refacciones')
  const [d, setD] = useState(null)
  const [err, setErr] = useState('')
  const [texto, setTexto] = useState('')
  const [causa, setCausa] = useState('')
  const [res, setRes] = useState('')
  const [grande, setGrande] = useState(null)
  const cargar = useCallback(() => api.incDetalle(id).then(x => { setD(x); setCausa(c => c || x.causa || '') }).catch(e => setErr(e.message)), [id])
  useEffect(() => { cargar() }, [cargar])
  useEffect(() => { if (grande) api.incFotoUrl(id, grande, false).then(u => setGrande(g => g && g.split('|')[0] === grande ? grande + '|' + u : g)) }, [grande && grande.split('|')[0]])
  if (err) return <div><button className="btn-sec" onClick={() => navigate('/ov/incidencias')}>Volver</button><p className="portal-error">{err}</p></div>
  if (!d) return <p className="an-nota">Cargando...</p>
  const accion = async (fn, ok) => { try { await fn(); toast(ok, 'ok'); await cargar() } catch (e) { toast(e.message, 'error') } }
  return (
    <div>
      <div className="ov-cab">
        <button className="btn-sec" onClick={() => navigate('/ov/incidencias')}>Volver</button>
        <div className="ov-cab-acc"><button className="btn-sec" onClick={() => navigate('/ov/' + d.num_ov)}>Abrir OV {d.num_ov}</button></div>
      </div>
      <div className="ov-encab">
        <div>
          <div className="an-nota">Incidencia</div>
          <h1 className="ov-num">{d.folio}</h1>
          <div className="ov-cliente">OV {d.num_ov} | {d.cliente}</div>
          <div className="an-nota">{[d.destino, `Reportada por ${d.creada_por} el ${fechaHora(d.creada_en)}`, d.entrega_folio && 'Entrega SAP ' + d.entrega_folio].filter(Boolean).join(' | ')}</div>
        </div>
        <div className="ov-encab-est"><EstadoChip e={d.estado} />{d.causa_txt && <div className="an-nota">Causa: {d.causa_txt}</div>}</div>
      </div>
      <div className="inc-grid">
        <div className="inc-kpi"><span className="an-nota">Piezas faltantes</span><b>{nf(d.faltan)}</b></div>
        <div className="inc-kpi"><span className="an-nota">Piezas sobrantes</span><b>{nf(d.sobran)}</b></div>
        <div className="inc-kpi"><span className="an-nota">Surtió</span><b className="inc-nom">{d.asig_surtido || 'Sin asignar'}</b></div>
        <div className="inc-kpi"><span className="an-nota">Preparó</span><b className="inc-nom">{d.asig_prep || 'Sin asignar'}</b></div>
      </div>
      {d.observaciones && <p className="an-nota">Observaciones de la sucursal: {d.observaciones}</p>}

      <h2 className="portal-h3">Comparación por partida</h2>
      <div className="tabla-wrap" style={{ overflowX: 'auto' }}>
        <table className="tabla" style={{ cursor: 'default' }}>
          <thead><tr><th>Código</th><th>Descripción</th><th className="num">Pedida</th><th className="num">Surtida</th><th className="num">Empacada</th><th className="num">Entrega SAP</th><th className="num">Recibida</th><th className="num">Diferencia</th><th>Surtió / Preparó</th></tr></thead>
          <tbody>
            {d.partidas.map(p => (
              <tr key={p.linea_id}>
                <td><b>{p.codigo}</b></td><td>{p.descripcion}{p.nota && <div className="an-nota">Sucursal: {p.nota}</div>}</td>
                <td className="num">{nf(p.pedida)}</td><td className="num">{nf(p.surtida)}</td><td className="num">{nf(p.empacada)}</td>
                <td className="num">{p.entrega_sap == null ? '-' : nf(p.entrega_sap)}</td><td className="num">{p.recibida == null ? '-' : nf(p.recibida)}</td>
                <td className={'num' + (p.diferencia ? ' inc-dif-mal' : '')}>{p.diferencia == null ? '-' : (p.diferencia > 0 ? '+' : '') + p.diferencia}</td>
                <td className="an-nota">{[p.surtio.join(', '), p.preparo.join(', ')].map(x => x || '-').join(' / ')}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <h2 className="portal-h3">Evidencia de la sucursal ({d.fotos.length})</h2>
      {d.fotos.length === 0 ? <p className="an-nota">La sucursal no adjuntó fotos.</p> : <div className="inc-fotos">{d.fotos.map(f => <Foto key={f.id} incId={d.id} f={f} onVer={setGrande} />)}</div>}

      <h2 className="portal-h3">Seguimiento</h2>
      {d.comentarios.length === 0 && <p className="an-nota">Sin comentarios.</p>}
      {d.comentarios.map(c => <div key={c.id} className="inc-com"><b>{c.por}</b> <span className="an-nota">{fechaHora(c.en)}</span><div>{c.texto}</div></div>)}
      <div className="portal-busca">
        <label className="an-campo portal-busca-c">Agregar comentario<input className="inp" value={texto} maxLength={1000} onChange={e => setTexto(e.target.value)} /></label>
        <button className="btn-sec" disabled={!texto.trim()} onClick={() => accion(() => api.incComentar(d.id, texto).then(() => setTexto('')), 'Comentario agregado')}>Agregar</button>
      </div>

      {jefe && d.estado !== 'resuelta' && (
        <section className="portal-evid">
          <h2 className="portal-h3">Resolver</h2>
          <div className="portal-busca">
            <label className="an-campo">Causa
              <select className="inp" value={causa} onChange={e => setCausa(e.target.value)}>
                <option value="">Elige la causa</option>{CAUSAS.map(([k, n]) => <option key={k} value={k}>{n}</option>)}
              </select>
            </label>
            <label className="an-campo portal-busca-c">Resolución<input className="inp" value={res} maxLength={1000} onChange={e => setRes(e.target.value)} placeholder="Qué se hará o se hizo (reenvío, nota de crédito, etc.)" /></label>
          </div>
          <div className="portal-acciones" style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            {d.estado === 'abierta' && <button className="btn-sec" onClick={() => accion(() => api.incCambiar(d.id, 'en_revision', causa, ''), 'Incidencia en revisión')}>Marcar en revisión</button>}
            <button className="btn-principal" disabled={!causa} onClick={() => accion(() => api.incCambiar(d.id, 'resuelta', causa, res), 'Incidencia resuelta')}>Resolver incidencia</button>
          </div>
        </section>
      )}
      {d.estado === 'resuelta' && <p className="an-nota">Resuelta por {d.resuelta_por} el {fechaHora(d.resuelta_en)}. {d.resolucion}</p>}
      {jefe && d.estado === 'resuelta' && <button className="btn-sec" onClick={() => accion(() => api.incCambiar(d.id, 'en_revision', d.causa, ''), 'Incidencia reabierta')}>Reabrir</button>}

      {grande && (
        <Modal titulo="Evidencia" onClose={() => setGrande(null)} ancho="lg">
          {grande.includes('|') ? <img src={grande.split('|')[1]} alt="Evidencia ampliada" style={{ maxWidth: '100%' }} /> : <p className="an-nota">Cargando...</p>}
        </Modal>
      )}
    </div>
  )
}

function ModalConfig({ onClose, toast }) {
  const [pat, setPat] = useState('')
  const [suc, setSuc] = useState([])
  const [cargado, setCargado] = useState(false)
  useEffect(() => { api.incConfig().then(c => { setPat(c.patrones); setSuc(c.sucursales); setCargado(true) }).catch(e => toast(e.message, 'error')) }, [])
  const admin = api.rolEn('refacciones') === 'admin'
  const guardar = async () => { try { await api.incConfigGuardar(pat, suc); toast('Configuración guardada', 'ok'); onClose() } catch (e) { toast(e.message, 'error') } }
  return (
    <Modal titulo="Detección de envíos a Raiker" sub="Una OV se considera de Raiker si su cliente o destino contiene alguno de estos textos" onClose={onClose}
      footer={<><button className="btn-sec" onClick={onClose}>Cerrar</button>{admin && <button className="btn-principal" disabled={!cargado} onClick={guardar}>Guardar</button>}</>}>
      <label className="an-campo">Textos (separados por coma)
        <input className="inp" value={pat} disabled={!admin} onChange={e => setPat(e.target.value)} />
      </label>
      <h3 className="portal-h3">Usuarios de sucursal</h3>
      <p className="an-nota">Si un usuario de sucursal no aparece aquí, ve todas las OV de Raiker. Si aparece, solo las que en su destino o ciudad contienen el texto indicado.</p>
      {suc.map((s, i) => (
        <div key={i} className="portal-busca">
          <label className="an-campo">Usuario<input className="inp" value={s.usuario} disabled={!admin} onChange={e => setSuc(l => l.map((x, j) => j === i ? { ...x, usuario: e.target.value } : x))} /></label>
          <label className="an-campo portal-busca-c">Destino contiene<input className="inp" value={s.patron} disabled={!admin} onChange={e => setSuc(l => l.map((x, j) => j === i ? { ...x, patron: e.target.value } : x))} /></label>
          {admin && <button className="btn-sec" onClick={() => setSuc(l => l.filter((_, j) => j !== i))}>Quitar</button>}
        </div>
      ))}
      {admin && <button className="btn-sec" onClick={() => setSuc(l => [...l, { usuario: '', patron: '' }])}>Agregar usuario de sucursal</button>}
    </Modal>
  )
}

export default function Incidencias({ toast }) {
  const { id } = useParams()
  const navigate = useNavigate()
  const jefe = api.esJefeEn('refacciones')
  const [estado, setEstado] = useState('')
  const [lista, setLista] = useState(null)
  const [res, setRes] = useState(null)
  const [cfg, setCfg] = useState(false)
  const [err, setErr] = useState('')
  useEffect(() => {
    if (id) return
    api.incListar(estado).then(setLista).catch(e => setErr(e.message))
    api.incResumen().then(setRes).catch(() => {})
  }, [estado, id])
  return (
    <div className="contenedor ov-pagina">
      <SubNav activa="incidencias" />
      {id ? <Detalle id={id} toast={toast} /> : (
        <>
          <div className="ov-cab">
            <h1 className="an-h1">Incidencias de recepción</h1>
            <div className="ov-cab-acc">{jefe && <button className="btn-sec" onClick={() => setCfg(true)}>Envíos a Raiker</button>}</div>
          </div>
          {res && (
            <>
              <div className="inc-grid">
                <div className="inc-kpi"><span className="an-nota">Abiertas</span><b>{res.abiertas}</b></div>
                <div className="inc-kpi"><span className="an-nota">Total registradas</span><b>{res.total}</b></div>
                {res.por_causa.slice(0, 3).map(c => <div key={c.causa} className="inc-kpi"><span className="an-nota">{c.texto}</span><b>{c.cantidad}</b></div>)}
              </div>
              {res.mal_surtido_por_surtidor.length > 0 && <p className="an-nota">Mal surtido por surtidor: {res.mal_surtido_por_surtidor.map(x => `${x.usuario} (${x.incidencias})`).join(', ')}</p>}
              {res.mal_surtido_por_preparador.length > 0 && <p className="an-nota">Mal surtido por preparador: {res.mal_surtido_por_preparador.map(x => `${x.usuario} (${x.incidencias})`).join(', ')}</p>}
            </>
          )}
          <div className="filtros" style={{ display: 'flex', gap: 8, margin: '8px 0', flexWrap: 'wrap' }}>
            {[['', 'Todas'], ['abierta', 'Abiertas'], ['en_revision', 'En revisión'], ['resuelta', 'Resueltas']].map(([k, n]) => (
              <button key={k} className={'btn-sec' + (estado === k ? ' portal-on' : '')} onClick={() => setEstado(k)}>{n}</button>
            ))}
          </div>
          {err && <p className="portal-error">{err}</p>}
          {!lista ? <p className="an-nota">Cargando...</p> : lista.length === 0 ? <p className="an-nota">No hay incidencias en este filtro.</p> : (
            <div className="tabla-wrap" style={{ overflowX: 'auto' }}>
              <table className="tabla">
                <thead><tr><th>Folio</th><th>OV</th><th>Cliente</th><th className="num">Faltan</th><th className="num">Sobran</th><th>Causa</th><th>Estado</th><th>Reportada</th></tr></thead>
                <tbody>
                  {lista.map(i => (
                    <tr key={i.id} onClick={() => navigate('/ov/incidencias/' + i.id)}>
                      <td><b>{i.folio}</b></td><td>{i.num_ov}</td><td>{i.cliente}</td><td className="num">{nf(i.faltan)}</td><td className="num">{nf(i.sobran)}</td>
                      <td>{i.causa_txt || '-'}</td><td><EstadoChip e={i.estado} /></td><td>{fechaHora(i.creada_en)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
      {cfg && <ModalConfig onClose={() => setCfg(false)} toast={toast} />}
    </div>
  )
}
