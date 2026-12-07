// ============================================================
//  CONTROL DE OV (refacciones)
//  OV de SAP (PDF) -> surtido por escaneo -> preparacion en cajas mixtas -> entrega SAP -> factura
//  Rutas: /ov  /ov/:id  /ov/:id/etiquetas
// ============================================================
import { Fragment, useEffect, useMemo, useRef, useState, useCallback } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import * as api from './api'
import Etiquetas from './Etiquetas'
import ListaEmpaque from './ListaEmpaque'
import BloqueGuias from './Guias.jsx'

import PanelArchivos from './Archivos'
import Visor from './Visor'
import PanelFotos from './Fotos'
import { Modal, useSondeo } from './compartido.jsx'
import {
  ORDEN, NOMBRE, TONO, ES_JEFE, PUEDE_CARGAR, PUEDE_FACTURAR, nf, dur, fechaHora, fechaCorta, useAhora, segDesde, quien, agruparPorSku, ordenRuta,
} from './util'

export { Modal }

export function Chip({ estatus, children }) {
  return <span className={'ov-chip ov-chip--' + (TONO[estatus] || 'neutro')}>{children || NOMBRE[estatus] || estatus}</span>
}
export function Barra({ pct, etiqueta }) {
  const p = Math.max(0, Math.min(100, pct || 0))
  return (
    <div className="ov-barra" role="img" aria-label={`${etiqueta || 'Avance'} ${Math.round(p)}%`}>
      <div className="ov-barra-pista"><div className="ov-barra-relleno" style={{ width: p + '%' }} /></div>
      <span className="ov-barra-n">{Math.round(p)}%</span>
    </div>
  )
}
function Tiempo({ ov, ahora }) {
  const seg = segDesde(ov.estatus_desde, ahora)
  const final = ov.estatus === 'facturada' || ov.estatus === 'cancelada'
  if (final) return <span className="ov-tiempo">{fechaHora(ov.estatus_desde)}</span>
  const atras = ov.umbral_horas && seg > ov.umbral_horas * 3600
  return <span className={'ov-tiempo' + (atras ? ' ov-tiempo--atraso' : '')}>{dur(seg)} en este estatus{atras ? ' | atrasada' : ''}</span>
}

export function SubNav({ activa }) {
  const navigate = useNavigate()
  const rol = api.rolEn('refacciones')
  // Reportes lo ve todo el que tiene acceso (cada quien lo suyo); Asignacion solo el jefe
  const items = [['lista', 'Lista', '/ov'], ...(ES_JEFE(rol) ? [['asignacion', 'Asignación', '/ov/asignacion'], ['cuadrillas', 'Cuadrillas', '/ov/cuadrillas']] : []), ['incidencias', 'Incidencias', '/ov/incidencias'], ['reportes', 'Reportes', '/ov/reportes']]
  return (
    <div className="sub-tabs" role="tablist" aria-label="Secciones de Control de OV">
      {items.map(([id, n, ruta]) => (
        <button key={id} role="tab" aria-selected={activa === id} className={'sub-tab' + (activa === id ? ' on' : '')} onClick={() => navigate(ruta)}>{n}</button>
      ))}
    </div>
  )
}

// responsable de la etapa en la que esta la OV (para la lista)
function responsableDe(o, nombres) {
  const em = ['recibida', 'en_surtido'].includes(o.estatus) ? o.asig_surtido : ['surtida', 'en_preparacion'].includes(o.estatus) ? o.asig_prep : null
  return em ? quien(nombres, em) : ''
}

// ───────────────────────── TABLERO ─────────────────────────
export default function ControlOV({ toast }) {
  const navigate = useNavigate()
  const user = api.getUser()
  const rol = api.rolEn('refacciones')
  const ahora = useAhora()
  const [datos, setDatos] = useState(null)
  const [ver, setVer] = useState('activas')
  const [q, setQ] = useState('')
  const [cuad, setCuad] = useState('')
  const [error, setError] = useState(null)
  const [cargarOV, setCargarOV] = useState(false)
  const [modalCat, setModalCat] = useState(false)
  const yo = user ? String(user.usuario || '').toLowerCase() : ''
  const [soloMias, setSoloMias] = useState(rol === 'operador')

  const ovs = useMemo(() => (datos ? datos.ovs.filter(o => !(soloMias && rol === 'operador' && o.asig_surtido !== yo && o.asig_prep !== yo)) : []),
    [datos, soloMias, rol, yo])

  const cargar = useCallback(() => {
    api.ovListar(ver, q, cuad).then(d => { setDatos(d); setError(null) }).catch(e => setError(e.message))
  }, [ver, q, cuad])
  useEffect(() => { const t = setTimeout(cargar, q ? 250 : 0); return () => clearTimeout(t) }, [cargar])
  useSondeo(cargar, 30000)

  const activos = ORDEN.filter(e => e !== 'facturada')
  return (
    <div className="contenedor ov-pagina">
      <div className="ov-cab">
        <h1 className="an-h1">Control de OV</h1>
        <div className="ov-cab-acc">
          {ES_JEFE(rol) && <button className="btn-sec" onClick={() => setModalCat(true)}>Categorías de productos</button>}
          {PUEDE_CARGAR(rol) && <button className="btn-principal" onClick={() => setCargarOV(true)}>Cargar OV</button>}
        </div>
      </div>
      <SubNav activa="lista" />

      {datos && (
        <div className="ov-resumen" role="group" aria-label="OV por estatus">
          {activos.map(e => (
            <button key={e} className={'ov-resumen-it' + (ver === e ? ' on' : '')} onClick={() => setVer(ver === e ? 'activas' : e)}>
              <span className="ov-resumen-n">{datos.conteo[e] || 0}</span>
              <span className="ov-resumen-t">{NOMBRE[e]}</span>
            </button>
          ))}
        </div>
      )}

      <div className="ov-filtros">
        <label className="an-campo">Ver
          <select className="inp" value={ver} onChange={e => setVer(e.target.value)}>
            <option value="activas">Activas</option>
            <option value="todas">Todas</option>
            {ORDEN.concat(['cancelada']).map(e => <option key={e} value={e}>{NOMBRE[e]}</option>)}
          </select>
        </label>
        {ES_JEFE(rol) && datos?.cuadrillas?.length > 0 && (
          <label className="an-campo">Cuadrilla
            <select className="inp" value={cuad} onChange={e => setCuad(e.target.value)}>
              <option value="">Todas</option>
              {datos.cuadrillas.map(c => <option key={c.id} value={c.id}>{c.nombre}</option>)}
            </select>
          </label>
        )}
        {rol === 'operador' && (
          <label className="ov-check ov-mias"><input type="checkbox" checked={soloMias} onChange={e => setSoloMias(e.target.checked)} /> Solo mis OV</label>
        )}
        <label className="an-campo ov-buscar">Buscar
          <input className="inp" value={q} onChange={e => setQ(e.target.value)} placeholder="OV, cliente, referencia o folio de entrega" />
        </label>
      </div>

      {error && <div className="an-estado an-estado--error">{error} <button className="btn-sec" onClick={cargar}>Reintentar</button></div>}
      {!datos && !error && <div className="cargando">Cargando OV...</div>}
      {datos && ovs.length === 0 && <div className="an-estado">{soloMias && rol === 'operador' ? 'No tienes OV asignadas con ese filtro. Quita "Solo mis OV" para ver todas.' : 'No hay OV con ese filtro.'}{PUEDE_CARGAR(rol) && !(soloMias && rol === 'operador') ? ' Usa "Cargar OV" para adjuntar el PDF de SAP.' : ''}</div>}
      {datos && ovs.length > 0 && (
        <div className="an-tabla-wrap">
          <table className="tabla ov-tabla">
            <thead><tr><th>OV</th><th>Cliente</th><th>Estatus</th><th>Responsable</th><th>Surtido</th><th>Preparado</th><th className="num">Cajas</th><th>Entrega</th></tr></thead>
            <tbody>
              {ovs.map(o => (
                <tr key={o.id} tabIndex={0} onClick={() => navigate(`/ov/${o.id}`)} onKeyDown={e => e.key === 'Enter' && navigate(`/ov/${o.id}`)}>
                  <td className="an-folio">{o.num_ov}{o.referencia && <div className="an-nota">{o.referencia}</div>}{o.complemento_de && <div className="an-nota">Complemento de {o.complemento_de}</div>}{o.cuadrilla_id && datos.cuadrillas?.length > 0 && <div className="an-nota">{datos.cuadrillas.find(c => c.id === o.cuadrilla_id)?.nombre}</div>}</td>
                  <td data-label="Cliente">{o.cliente}<div className="an-nota">{o.destino_ciudad}</div></td>
                  <td data-label="Estatus"><Chip estatus={o.estatus} />{o.entrega_en_revision && <> <span className="ov-chip ov-chip--alerta">En revisión</span></>}<div><Tiempo ov={o} ahora={ahora} /></div></td>
                  <td data-label="Responsable">{responsableDe(o, datos.nombres) || <span className="an-nota">-</span>}</td>
                  <td data-label="Surtido" style={{ minWidth: 120 }}><Barra pct={o.progreso.pct_surtido} etiqueta="Surtido" /></td>
                  <td data-label="Preparado" style={{ minWidth: 120 }}>{['recibida', 'en_surtido', 'surtida'].includes(o.estatus) ? <span className="an-nota">-</span> : <Barra pct={o.progreso.pct_preparado} etiqueta="Preparado" />}</td>
                  <td className="num" data-label="Cajas">{o.cajas || '-'}</td>
                  <td data-label="Entrega">{fechaCorta(o.fecha_entrega)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {cargarOV && <ModalCargarOV toast={toast} onClose={() => setCargarOV(false)} onCreada={(id) => { setCargarOV(false); navigate(`/ov/${id}`) }} />}
      {modalCat && <ModalCategorias toast={toast} onClose={() => setModalCat(false)} />}
    </div>
  )
}

function ModalCargarOV({ toast, onClose, onCreada }) {
  const [prev, setPrev] = useState(null)
  const [archivo, setArchivo] = useState(null)
  const [leyendo, setLeyendo] = useState(false)
  const [guardando, setGuardando] = useState(false)
  const [error, setError] = useState(null)
  const leer = async (f) => {
    if (!f) return
    setError(null); setPrev(null); setArchivo(f); setLeyendo(true)
    try { setPrev(await api.ovLeer(f)) } catch (e) { setError(e.message) } finally { setLeyendo(false) }
  }
  const crear = async () => {
    setGuardando(true)
    try {
      const r = archivo ? await api.ovCrearConPdf(prev, archivo) : await api.ovCrear(prev)   // OV y PDF se guardan juntos
      toast('OV cargada', 'ok')
      onCreada(r.id)
    }
    catch (e) { setError(e.message); setGuardando(false) }
  }
  const piezas = prev ? prev.partidas.reduce((a, p) => a + p.cantidad, 0) : 0
  const bloqueada = prev && prev.ya_existe && !['recibida', 'cancelada'].includes(prev.ya_existe_estatus)
  return (
    <Modal titulo="Cargar OV de SAP" sub="Adjunta el PDF de la confirmación de pedido" onClose={onClose}
      footer={<><button className="btn-sec" onClick={onClose}>Cancelar</button>
        <button className="btn-principal" disabled={!prev || guardando || bloqueada} onClick={crear}>{guardando ? 'Guardando...' : 'Crear OV'}</button></>}>
      <input type="file" accept="application/pdf" className="inp" onChange={e => leer(e.target.files[0])} aria-label="PDF de la OV" />
      {leyendo && <div className="cargando">Leyendo el PDF...</div>}
      {error && <div className="an-estado an-estado--error">{error}</div>}
      {prev && (
        <div className="ov-prev">
          <dl className="ov-datos">
            <div><dt>OV</dt><dd>{prev.num_ov}</dd></div>
            <div><dt>Cliente</dt><dd>{prev.cliente}</dd></div>
            <div><dt>Destino</dt><dd>{prev.destino_ciudad || prev.destino}</dd></div>
            <div><dt>Referencia</dt><dd>{prev.referencia || '-'}</dd></div>
            <div><dt>Partidas</dt><dd>{nf(prev.partidas.length)}</dd></div>
            <div><dt>Piezas</dt><dd>{nf(piezas)}</dd></div>
            <div><dt>Entrega parcial</dt><dd>{prev.permite_parcial ? 'Permitida' : 'No indicada'}</dd></div>
          </dl>
          {prev.ya_existe && <div className="ov-aviso ov-aviso--mal">{bloqueada ? `La OV ya está en el sistema (${NOMBRE[prev.ya_existe_estatus]}). Cancélala antes de volver a cargarla.` : 'La OV ya estaba cargada; se reemplazará con este PDF.'}</div>}
          {prev.avisos.map((a, i) => <div key={i} className="ov-aviso ov-aviso--mal">{a}</div>)}
          {prev.sin_categoria.length > 0 && <div className="ov-aviso">{prev.sin_categoria.length} producto(s) no están en el catálogo de categorías: {prev.sin_categoria.slice(0, 5).join(', ')}{prev.sin_categoria.length > 5 ? '...' : ''}</div>}
        </div>
      )}
    </Modal>
  )
}

function ModalCategorias({ toast, onClose }) {
  const [n, setN] = useState(null)
  const [sub, setSub] = useState(false)
  useEffect(() => { api.ovCatalogoEstado().then(d => setN(d.productos)).catch(() => {}) }, [])
  const subir = async (f) => {
    if (!f) return
    setSub(true)
    try { const r = await api.ovCatalogoImportar(f); setN(r.productos); toast(`Categorías actualizadas: ${nf(r.productos)} productos`, 'ok') }
    catch (e) { toast(e.message, 'error') } finally { setSub(false) }
  }
  return (
    <Modal titulo="Categorías de productos" sub={n === null ? '' : `${nf(n)} productos cargados`} onClose={onClose}
      footer={<button className="btn-sec" onClick={onClose}>Cerrar</button>}>
      <p className="an-nota" style={{ marginTop: 0 }}>Sube el archivo CATEGORIAS (hoja CATEGORIAS, con CODIGO, DESCRIPCION, TIPO, MARCA, DIVISION, GRUPO). Se usa para clasificar las partidas de cada OV.</p>
      <input type="file" accept=".xlsx" className="inp" disabled={sub} onChange={e => subir(e.target.files[0])} aria-label="Archivo de categorías" />
      {sub && <div className="cargando">Importando, puede tardar unos segundos...</div>}
    </Modal>
  )
}

function Responsables({ d, rol, toast, recargar }) {
  const jefe = ES_JEFE(rol)
  const etapas = [['surtido', 'Surtido', ['recibida', 'en_surtido']], ['prep', 'Preparación', ['recibida', 'en_surtido', 'surtida', 'en_preparacion']]]
  const cambiar = async (etapa, email) => {
    try { await api.ovAsignar(d.id, etapa, email); toast('Responsable actualizado', 'ok'); await recargar() } catch (e) { toast(e.message, 'error') }
  }
  const visibles = etapas.filter(([id]) => d['asig_' + id] || (jefe && etapas.find(e => e[0] === id)[2].includes(d.estatus)))
  if (!visibles.length) return null
  return (
    <section className="ov-resp" aria-label="Responsables">
      {visibles.map(([id, nombre, ests]) => {
        const em = d['asig_' + id], editable = jefe && ests.includes(d.estatus), ops = d.operadores || []
        return (
          <div key={id} className="ov-resp-it">
            <div className="an-nota">Responsable de {nombre.toLowerCase()}</div>
            {editable ? (
              <select className="inp" value={em || ''} onChange={e => cambiar(id, e.target.value)} aria-label={'Responsable de ' + nombre.toLowerCase()}>
                <option value="">Sin asignar</option>
                {ops.map(p => <option key={p.email} value={p.email}>{p.nombre}</option>)}
                {em && !ops.some(p => p.email === em) && <option value={em}>{quien(d.nombres, em)}</option>}
              </select>
            ) : <b>{em ? quien(d.nombres, em) : 'Sin asignar'}</b>}
            {em && d['asig_' + id + '_en'] && <div className="an-nota">Asignado {fechaHora(d['asig_' + id + '_en'])}{d['asig_' + id + '_por'] ? ' por ' + quien(d.nombres, d['asig_' + id + '_por']) : ''}</div>}
          </div>
        )
      })}
    </section>
  )
}

// aviso + bloqueo cuando el usuario no es el responsable de la etapa
function Bloqueo({ op, children }) {
  const ok = !op || op.ok
  return (
    <>
      {!ok && <div className="ov-aviso ov-aviso--mal" role="alert">{op.motivo}</div>}
      <fieldset className="ov-fs" disabled={!ok}>{children}</fieldset>
    </>
  )
}

// ───────────────────────── DETALLE ─────────────────────────
// Envio a Raiker: estado de la recepcion en sucursal y su incidencia (el jefe puede activar o quitar la marca a mano)
function ChipRecepcion({ num, toast }) {
  const navigate = useNavigate()
  const jefe = ES_JEFE(api.rolEn('refacciones'))
  const [x, setX] = useState(null)
  const cargar = () => api.incDeOv(num).then(setX).catch(() => {})
  useEffect(() => { cargar() }, [num])
  if (!x) return null
  const marcar = async (v) => { try { await api.incMarcarRaiker(num, v); await cargar() } catch (e) { toast(e.message, 'error') } }
  const r = x.recepcion
  return (
    <div className="ov-rk">
      {x.raiker && <span className="chip chip-raiker">Envío a Raiker</span>}
      {x.raiker && (r
        ? <span className={'chip ' + (r.estado === 'completa' ? 'chip-ok' : 'chip-warn')}>{r.estado === 'completa' ? 'Sucursal: recibida completa' : 'Sucursal: con diferencias'}</span>
        : <span className="an-nota">Sin confirmar por la sucursal</span>)}
      {r && r.incidencia && <button type="button" className="btn-mini" onClick={() => navigate('/ov/incidencias')}>{r.incidencia.folio} ({r.incidencia.estado.replace('_', ' ')})</button>}
      {jefe && (x.raiker
        ? <button type="button" className="btn-mini" onClick={() => marcar(x.manual ? null : false)}>{x.manual ? 'Volver a detección automática' : 'No es Raiker'}</button>
        : <button type="button" className="btn-mini" onClick={() => marcar(true)}>Marcar como envío a Raiker</button>)}
    </div>
  )
}

export function OVDetalle({ toast }) {
  const { id } = useParams()
  const navigate = useNavigate()
  const rol = api.rolEn('refacciones')
  const ahora = useAhora()
  const [d, setD] = useState(null)
  const [error, setError] = useState(null)
  const [modalCancelar, setModalCancelar] = useState(false)
  const [modalLiga, setModalLiga] = useState(false)
  const [modalLigar, setModalLigar] = useState(false)
  const [modalCuad, setModalCuad] = useState(false)
  const [modalPrep, setModalPrep] = useState(false)
  const [modalDesligar, setModalDesligar] = useState(false)
  const [verPdf, setVerPdf] = useState(null)
  const abrirPdf = async () => {
    try {
      const l = await api.adjListar(id)
      const a = l.find(x => x.tipo === 'ov_pdf')
      if (!a) { toast('Esta OV no tiene el PDF guardado.', 'error'); return }
      setVerPdf(a)
    } catch (e) { toast(e.message, 'error') }
  }

  const cargar = useCallback(() => api.ovDetalle(id).then(x => { setD(x); setError(null); return x }).catch(e => { setError(e.message) }), [id])
  useEffect(() => { cargar() }, [cargar])

  if (error && !d) return <div className="contenedor"><div className="an-estado an-estado--error">{error} <button className="btn-sec" onClick={() => navigate('/ov')}>Volver</button></div></div>
  if (!d) return <div className="cargando">Cargando OV...</div>
  const idx = ORDEN.indexOf(d.estatus)
  const abierta = !['facturada', 'cancelada'].includes(d.estatus)
  const p = d.progreso

  return (
    <div className="contenedor ov-pagina">
      <div className="ov-cab">
        <div>
          <button className="btn-sec" onClick={() => navigate('/ov')}>Volver</button>
        </div>
        <div className="ov-cab-acc">
          <button className="btn-sec" onClick={abrirPdf}>Ver OV (PDF)</button>
          {d.estatus !== 'cancelada' && PUEDE_CARGAR(rol) && <button className="btn-sec" onClick={() => setModalLiga(true)}>Compartir seguimiento</button>}
          {abierta && ES_JEFE(rol) && <button className="btn-sec" onClick={() => setModalCancelar(true)}>Cancelar OV</button>}
        </div>
      </div>

      <section className="ov-encab">
        <div>
          <div className="an-nota">Orden de venta</div>
          <h1 className="ov-num">{d.num_ov}</h1>
          <div className="ov-cliente">{d.cliente}</div>
          <div className="an-nota">{[d.destino_ciudad, d.referencia && 'Ref. ' + d.referencia, 'Entrega ' + fechaCorta(d.fecha_entrega)].filter(Boolean).join(' | ')}</div>
        </div>
        <div className="ov-encab-est">
          <Chip estatus={d.estatus} />
          <div><Tiempo ov={d} ahora={ahora} /></div>
          <ChipRecepcion num={d.num_ov} toast={toast} />
          <div className="an-nota">En el sistema desde {fechaHora(d.creado_en)} ({dur(segDesde(d.creado_en, ahora))})</div>
        </div>
      </section>

      {(d.complemento_de || d.complementos?.length > 0 || (ES_JEFE(rol) && d.estatus !== 'cancelada')) && (
        <section className="ov-ligadas">
          {(d.principal || d.complementos?.length > 0) && (() => {
            const fila = (o, esta) => ({ ...o, esta })
            const filas = [
              ...(d.principal ? [fila(d.principal, false)] : []),
              fila({ num_ov: d.num_ov, estatus: d.estatus, piezas: d.progreso.piezas, cuadrilla: d.cuadrilla, prep_cuadrilla: d.prep_cuadrilla,
                asig_surtido: d.asig_surtido ? quien(d.nombres, d.asig_surtido) : '', asig_prep: d.asig_prep ? quien(d.nombres, d.asig_prep) : '' }, true),
              ...(d.complementos || []).map(c => fila(c, false)),
            ]
            return (
              <div>
                <div className="panel-titulo" style={{ margin: '0 0 6px' }}>OV ligadas</div>
                <div className="an-tabla-wrap"><table className="an-tabla ov-ligadas-tabla">
                  <thead><tr><th>OV</th><th>Rol</th><th>Estatus</th><th className="num">Piezas</th><th>Surte</th><th>Surtido por</th><th>Se prepara en</th><th>Prepara</th></tr></thead>
                  <tbody>{filas.map(o => (
                    <tr key={o.num_ov} className={o.esta ? 'ov-ligadas-esta' : ''}>
                      <td>{o.esta ? <b>{o.num_ov}</b> : <button className="btn-link" onClick={() => navigate('/ov/' + o.num_ov)}>{o.num_ov}</button>}</td>
                      <td>{o.esta ? 'Esta OV' : (d.principal && o.num_ov === d.principal.num_ov ? 'Principal' : 'Complemento')}</td>
                      <td>{NOMBRE[o.estatus] || o.estatus}</td>
                      <td className="num">{o.piezas}</td>
                      <td>{o.cuadrilla || '-'}</td>
                      <td>{o.asig_surtido || <span className="an-nota">sin asignar</span>}</td>
                      <td>{o.prep_cuadrilla || '-'}</td>
                      <td>{o.asig_prep || <span className="an-nota">sin asignar</span>}</td>
                    </tr>))}</tbody></table></div>
              </div>
            )
          })()}
          {d.complemento_de && ES_JEFE(rol) && <div><button className="btn-mini" onClick={() => setModalDesligar(true)}>Desligar de la OV {d.complemento_de}</button></div>}
          {ES_JEFE(rol) && d.estatus !== 'cancelada' && !d.complemento_de && !d.complementos?.length && <button className="btn-sec" onClick={() => setModalLigar(true)}>Ligar como complemento de otra OV</button>}
        </section>
      )}

      {(d.cuadrilla || d.prep_cuadrilla || ES_JEFE(rol)) && d.estatus !== 'cancelada' && (
        <div className="an-nota" style={{ margin: '4px 0 10px' }}>Surte: <b>{d.cuadrilla || 'sin cuadrilla'}</b> | Se prepara en: <b>{d.prep_cuadrilla || 'sin cuadrilla'}</b>{d.prep_en_otra ? ' (distinto de donde se surte)' : ''}
          {ES_JEFE(rol) && <>
            <button className="btn-mini" style={{ marginLeft: 8 }} onClick={() => setModalCuad(true)}>Cambiar cuadrilla</button>
            <button className="btn-mini" style={{ marginLeft: 6 }} onClick={() => setModalPrep(true)}>Cambiar dónde se prepara</button></>}</div>
      )}
      {modalPrep && <ModalPreparacion d={d} onClose={() => setModalPrep(false)} onListo={() => { setModalPrep(false); toast('Lugar de preparación actualizado', 'ok'); cargar() }} toast={toast} />}
      {modalCuad && <ModalCuadrilla d={d} onClose={() => setModalCuad(false)} onListo={() => { setModalCuad(false); toast('Cuadrilla actualizada', 'ok'); cargar() }} toast={toast} />}
      {modalLigar && <ModalLigar d={d} onClose={() => setModalLigar(false)} onListo={() => { setModalLigar(false); toast('OV ligada como complemento', 'ok'); cargar() }} toast={toast} />}
      {modalDesligar && <ModalMotivo titulo="Desligar complemento" texto={`La OV ${d.num_ov} dejará de ser complemento de ${d.complemento_de}.`} boton="Desligar" onClose={() => setModalDesligar(false)}
        onOk={async (m) => { try { await api.ovDesligarComplemento(id, m); setModalDesligar(false); toast('OV desligada', 'ok'); cargar() } catch (e) { toast(e.message, 'error') } }} />}

      {(d.guias?.length > 0 || ['preparada', 'entregada_sap', 'facturada'].includes(d.estatus)) && <BloqueGuias guias={d.guias} />}

      {abierta && <Responsables d={d} rol={rol} toast={toast} recargar={cargar} />}

      <ol className="ov-rail" aria-label="Avance de la OV">
        {ORDEN.map((e, i) => (
          <li key={e} className={'ov-rail-it' + (d.estatus === e ? ' on' : i < idx ? ' hecho' : '')} aria-current={d.estatus === e ? 'step' : undefined}>{NOMBRE[e]}</li>
        ))}
      </ol>
      <div className="ov-rail-actual" aria-hidden="true">{NOMBRE[d.estatus] || d.estatus}</div>

      <div className="ov-avances">
        <div><div className="an-nota">Surtido: {nf(p.surtidas)} de {nf(p.piezas)} piezas ({p.lineas_surtidas} de {p.lineas} partidas)</div><Barra pct={p.pct_surtido} etiqueta="Surtido" /></div>
        <div><div className="an-nota">Preparado: {nf(p.empacadas)} de {nf(p.surtidas)} piezas surtidas en {d.cajas} caja(s)</div><Barra pct={p.pct_preparado} etiqueta="Preparado" /></div>
      </div>

      <QueFalta d={d} />
      {['recibida', 'en_surtido'].includes(d.estatus) && <PanelSurtido d={d} rol={rol} toast={toast} recargar={cargar} />}
      {d.estatus === 'surtida' && <PanelListoParaPreparar d={d} toast={toast} recargar={cargar} />}
      {d.estatus === 'en_preparacion' && <PanelPreparacion d={d} rol={rol} toast={toast} recargar={cargar} setD={setD} navigate={navigate} />}
      {d.estatus === 'preparada' && <PanelEntrega d={d} rol={rol} toast={toast} recargar={cargar} navigate={navigate} />}
      {d.estatus === 'entregada_sap' && <PanelFactura d={d} rol={rol} toast={toast} recargar={cargar} />}
      {d.estatus === 'facturada' && <PanelCerrada d={d} />}
      {d.estatus === 'cancelada' && <div className="ov-panel"><div className="ov-aviso ov-aviso--mal">OV cancelada. {(d.eventos.find(e => e.estatus === 'cancelada') || {}).nota}</div></div>}

      {d.cajas_detalle.length > 0 && !['en_preparacion', 'preparada'].includes(d.estatus) && (
        <section className="ov-panel"><h2 className="ov-h2">Cajas</h2><ListaCajas d={d} rol={rol} navigate={navigate} /></section>
      )}

      {(['en_preparacion', 'preparada'].includes(d.estatus) || (d.fotos || []).length > 0) && <PanelFotos d={d} rol={rol} toast={toast} recargar={cargar} puedeSubir={['en_preparacion', 'preparada'].includes(d.estatus)} />}
      <PanelCorreccion d={d} rol={rol} toast={toast} recargar={cargar} />
      <Bitacora d={d} />
      <PanelArchivos d={d} rol={rol} toast={toast} />
      {verPdf && <Visor adj={verPdf} onClose={() => setVerPdf(null)} />}
      {modalLiga && <ModalLiga d={d} toast={toast} onClose={() => setModalLiga(false)} />}

      <section className="ov-panel">
        <h2 className="ov-h2">Historial y tiempos</h2>
        <div className="an-tabla-wrap">
          <table className="an-tabla">
            <thead><tr><th>Estatus</th><th>Desde</th><th className="num">Duración</th><th>Usuario</th><th>Nota</th></tr></thead>
            <tbody>
              {d.eventos.map((e, i) => (
                <tr key={i}><td>{NOMBRE[e.estatus]}</td><td>{fechaHora(e.desde)}</td>
                  <td className="num">{e.en_curso ? dur(segDesde(e.desde, ahora)) + ' (en curso)' : dur(e.segundos)}</td><td>{e.por}</td><td>{e.nota}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="ov-panel">
        <h2 className="ov-h2">Partidas</h2>
        <TablaPartidas lineas={d.lineas} />
      </section>

      {modalCancelar && <ModalMotivo titulo="Cancelar OV" texto="La OV quedará cancelada. Escribe el motivo." onClose={() => setModalCancelar(false)}
        onOk={async (m) => { try { await api.ovCancelar(id, m); setModalCancelar(false); toast('OV cancelada', 'ok'); cargar() } catch (e) { toast(e.message, 'error') } }} />}
    </div>
  )
}

function ModalLiga({ d, toast, onClose }) {
  const [en, setEn] = useState(undefined)
  const [env, setEnv] = useState(false)
  const url = en ? window.location.origin + '/seguimiento/' + en.token : ''
  useEffect(() => { api.ovEnlaceVer(d.id).then(r => setEn(r.enlace)).catch(e => { toast(e.message, 'error'); setEn(null) }) }, [d.id]) // eslint-disable-line
  const crear = async (regen) => { setEnv(true); try { setEn((await api.ovEnlaceCrear(d.id, regen)).enlace) } catch (e) { toast(e.message, 'error') } finally { setEnv(false) } }
  const revocar = async () => { setEnv(true); try { await api.ovEnlaceRevocar(d.id); setEn(null); toast('Liga desactivada', 'ok') } catch (e) { toast(e.message, 'error') } finally { setEnv(false) } }
  const copiar = async () => { try { await navigator.clipboard.writeText(url); toast('Liga copiada', 'ok') } catch { toast('Selecciona la liga y cópiala', 'error') } }
  return (
    <Modal titulo="Seguimiento para el cliente" sub={'OV ' + d.num_ov} onClose={onClose}>
      <p className="an-nota">Con esta liga, el cliente ve en qué etapa va su pedido, el avance de surtido y las partidas con sus cantidades. No ve precios, folios internos ni nombres del personal. No necesita usuario.</p>
      {en === undefined && <div className="cargando">Cargando...</div>}
      {en === null && <div className="ov-acc"><button className="btn-principal" disabled={env} onClick={() => crear(false)}>Crear liga</button></div>}
      {en && (
        <div className="ov-form">
          <label className="an-campo">Liga para enviar <input className="inp" readOnly value={url} onFocus={e => e.target.select()} /></label>
          <div className="ov-acc"><button className="btn-principal" onClick={copiar}>Copiar liga</button></div>
          <div className="an-nota">Creada {fechaHora(en.creado_en)} por {en.creado_por}. {en.vistas ? `Vista ${en.vistas} vez/veces, la última ${fechaHora(en.ultima_vista)}.` : 'Aún no la han abierto.'}</div>
          <div className="ov-acc">
            <button className="btn-sec" disabled={env} onClick={() => crear(true)}>Generar liga nueva</button>
            <button className="btn-sec" disabled={env} onClick={revocar}>Desactivar liga</button>
          </div>
          <div className="an-nota">Si generas una liga nueva o la desactivas, la anterior deja de funcionar.</div>
        </div>
      )}
    </Modal>
  )
}

function ModalPreparacion({ d, onClose, onListo, toast }) {
  const [lista, setLista] = useState(null)
  const [sel, setSel] = useState(d.prep_cuadrilla_id ? String(d.prep_cuadrilla_id) : (d.cuadrilla_id ? String(d.cuadrilla_id) : ''))
  const [conPares, setConPares] = useState(!!(d.principal || d.complementos?.length))
  const [env, setEnv] = useState(false)
  const hayPares = !!(d.principal || d.complementos?.length)
  useEffect(() => { api.cuadrillasListar().then(x => setLista(x.cuadrillas.filter(c => c.activa))).catch(e => toast(e.message, 'error')) }, [])
  const ir = async () => {
    setEnv(true)
    try {
      const r = await api.ovLugarPreparacion(d.id, sel ? Number(sel) : null, conPares)
      if (r.asignaciones_quitadas?.length) toast('Se quitó la asignación de preparación de: ' + r.asignaciones_quitadas.join(', '), 'ok')
      onListo()
    } catch (e) { toast(e.message, 'error') } finally { setEnv(false) }
  }
  const actual = d.prep_cuadrilla_id || d.cuadrilla_id || null
  return (
    <Modal titulo="Dónde se prepara y embala" sub={`OV ${d.num_ov}. Puede ser distinto de donde se surte, por ejemplo todo en Mezzanine.`} onClose={onClose}
      footer={<><button className="btn-sec" onClick={onClose} disabled={env}>Cancelar</button><button className="btn-principal" disabled={!sel || (String(actual) === sel && !conPares) || env} onClick={ir}>Guardar</button></>}>
      {!lista ? <div className="cargando">Cargando...</div> : (
        <>
          <label className="an-campo">Cuadrilla que prepara
            <select className="inp" value={sel} onChange={e => setSel(e.target.value)}>
              <option value="">Elige una cuadrilla</option>
              {lista.map(c => <option key={c.id} value={c.id}>{c.nombre}</option>)}
            </select>
          </label>
          {hayPares && <label className="ov-check" style={{ marginTop: 8 }}><input type="checkbox" checked={conPares} onChange={e => setConPares(e.target.checked)} /> Aplicar también a las OV ligadas (se preparan juntas)</label>}
          <p className="an-nota">Si quien tenía asignada la preparación no es de esa cuadrilla, se le quita la asignación y se avisa al nuevo equipo.</p>
        </>
      )}
    </Modal>
  )
}

function ModalCuadrilla({ d, onClose, onListo, toast }) {
  const [lista, setLista] = useState(null)
  const [sel, setSel] = useState(d.cuadrilla_id ? String(d.cuadrilla_id) : '')
  const [motivo, setMotivo] = useState('')
  const [env, setEnv] = useState(false)
  useEffect(() => { api.cuadrillasListar().then(x => setLista(x.cuadrillas.filter(c => c.activa))).catch(e => toast(e.message, 'error')) }, [])
  const ir = async () => {
    setEnv(true)
    try { const r = await api.ovMoverCuadrilla(d.id, sel ? Number(sel) : null, motivo.trim()); if (r.asignaciones_quitadas?.length) toast('Se quitó la asignación de: ' + r.asignaciones_quitadas.join(', '), 'ok'); onListo() }
    catch (e) { toast(e.message, 'error') } finally { setEnv(false) }
  }
  const cambio = (sel || '') !== (d.cuadrilla_id ? String(d.cuadrilla_id) : '')
  return (
    <Modal titulo="Cambiar de cuadrilla" sub={`OV ${d.num_ov}. Si sus responsables no son del nuevo equipo, se les quita la asignación.`} onClose={onClose}
      footer={<><button className="btn-sec" onClick={onClose} disabled={env}>Cancelar</button><button className="btn-principal" disabled={!cambio || env} onClick={ir}>Guardar</button></>}>
      {!lista ? <div className="cargando">Cargando...</div> : (
        <>
          <label className="an-campo">Cuadrilla
            <select className="inp" value={sel} onChange={e => setSel(e.target.value)}>
              <option value="">Sin cuadrilla</option>
              {lista.map(c => <option key={c.id} value={c.id}>{c.nombre}</option>)}
            </select>
          </label>
          <label className="an-campo">Motivo (opcional)<input className="inp" value={motivo} onChange={e => setMotivo(e.target.value)} /></label>
        </>
      )}
    </Modal>
  )
}

function ModalLigar({ d, onClose, onListo, toast }) {
  const [ppal, setPpal] = useState('')
  const [aviso, setAviso] = useState('')
  const [env, setEnv] = useState(false)
  const ir = async (forzar) => {
    setEnv(true)
    try { await api.ovLigarComplemento(d.id, ppal.trim(), forzar); onListo() }
    catch (e) { if (/no coinciden/.test(e.message)) setAviso(e.message); else toast(e.message, 'error') }
    finally { setEnv(false) }
  }
  return (
    <Modal titulo="Ligar como complemento" sub={`La OV ${d.num_ov} será complemento de otra OV. Cada una conserva sus partidas y su flujo.`} onClose={onClose}
      footer={<><button className="btn-sec" onClick={onClose} disabled={env}>Cancelar</button>
        <button className="btn-principal" disabled={!ppal.trim() || env} onClick={() => ir(!!aviso)}>{aviso ? 'Ligar de todos modos' : 'Ligar'}</button></>}>
      <label className="an-campo">Número de la OV principal<input className="inp" value={ppal} onChange={e => { setPpal(e.target.value); setAviso('') }} autoFocus placeholder="Ej. 100061510" /></label>
      {aviso && <div className="ov-aviso ov-aviso--mal" role="alert">{aviso}</div>}
    </Modal>
  )
}

function ModalMotivo({ titulo, texto, onClose, onOk, boton = 'Confirmar' }) {
  const [m, setM] = useState('')
  const [env, setEnv] = useState(false)
  const ok = m.trim().length >= 3
  return (
    <Modal titulo={titulo} sub={texto} onClose={onClose}
      footer={<><button className="btn-sec" onClick={onClose} disabled={env}>Cancelar</button>
        <button className="btn-principal" disabled={!ok || env} onClick={async () => { setEnv(true); try { await onOk(m.trim()) } finally { setEnv(false) } }}>{boton}</button></>}>
      <label className="an-campo">Motivo<textarea className="inp" rows={3} value={m} onChange={e => setM(e.target.value)} autoFocus /></label>
    </Modal>
  )
}

function TablaPartidas({ lineas }) {
  return (
    <div className="an-tabla-wrap">
      <table className="an-tabla">
        <thead><tr><th>#</th><th>Código</th><th>Descripción</th><th>Categoría</th><th className="num">Pedido</th><th className="num">Surtido</th><th className="num">Empacado</th><th className="num">En entrega</th></tr></thead>
        <tbody>
          {lineas.map(l => (
            <tr key={l.id}>
              <td>{l.linea}</td><td className="an-folio">{l.codigo}</td><td>{l.descripcion}{l.motivo_faltante && <div className="an-nota">Faltante: {l.motivo_faltante}</div>}</td>
              <td>{l.division}{l.marca && <div className="an-nota">{l.marca}</div>}</td>
              <td className="num">{nf(l.cantidad)}</td><td className="num">{nf(l.surtida)}</td><td className="num">{nf(l.empacada)}</td>
              <td className="num">{l.entrega_cantidad === null || l.entrega_cantidad === undefined ? '-' : nf(l.entrega_cantidad)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

// ── Entrada de escaneo reutilizable ──
function Escaner({ onScan, etiqueta, deshabilitado }) {
  const ref = useRef(null)
  const [cod, setCod] = useState('')
  const [cant, setCant] = useState(1)
  const [fb, setFb] = useState(null)   // { ok, texto }
  const [env, setEnv] = useState(false)
  useEffect(() => { ref.current && ref.current.focus() }, [])
  const enviar = async () => {
    const c = cod.trim()
    if (!c || env) return
    setEnv(true)
    try {
      const r = await onScan(c, Math.max(1, parseInt(cant) || 1))
      setFb({ ok: true, texto: r || 'Listo' }); setCod(''); setCant(1)
    } catch (e) { setFb({ ok: false, texto: e.message }); setCod('') }
    finally { setEnv(false); ref.current && ref.current.focus() }
  }
  return (
    <div className="ov-escaner">
      <div className="ov-escaner-fila">
        <label className="an-campo ov-escaner-cod">{etiqueta}
          <input ref={ref} className="inp ov-escaner-inp" value={cod} onChange={e => setCod(e.target.value)} disabled={deshabilitado}
            onKeyDown={e => e.key === 'Enter' && enviar()} placeholder="Escanea o escribe el código" autoComplete="off" inputMode="text" />
        </label>
        <label className="an-campo ov-escaner-cant">Piezas
          <input className="inp" type="number" min="1" value={cant} onChange={e => setCant(e.target.value)} onKeyDown={e => e.key === 'Enter' && enviar()} disabled={deshabilitado} />
        </label>
        <button className="btn-principal" onClick={enviar} disabled={!cod.trim() || env || deshabilitado}>Agregar</button>
      </div>
      <div className={'ov-fb' + (fb ? (fb.ok ? ' ov-fb--ok' : ' ov-fb--mal') : '')} role="status" aria-live="polite">{fb ? fb.texto : ' '}</div>
    </div>
  )
}

// ── Surtido ──
// Lista siempre visible de lo que falta para avanzar de etapa y quien lo hace (viene calculada del servidor).
function QueFalta({ d }) {
  const sg = d.siguiente
  if (!sg || !sg.pasos || !sg.pasos.length) return null
  return (
    <div className="ov-quefalta" role="status">
      <div className="ov-quefalta-cab"><b>{sg.titulo}</b><span className="an-nota">Lo hace: {sg.quien}</span></div>
      <ul>{sg.pasos.map((p, i) => <li key={i} className={p.ok ? 'ok' : 'falta'}><span className="ov-quefalta-marca" aria-hidden="true">{p.ok ? 'Listo' : 'Falta'}</span>{p.texto}</li>)}</ul>
    </div>
  )
}

function PanelSurtido({ d, rol, toast, recargar }) {
  const [soloPend, setSoloPend] = useState(true)
  const [modalFalt, setModalFalt] = useState(false)
  const [abiertos, setAbiertos] = useState({})
  const grupos = useMemo(() => ordenRuta(agruparPorSku(d.lineas)), [d.lineas])
  const falt = grupos.filter(g => g.surtida < g.cantidad)
  const lista = soloPend ? falt : grupos
  const hayUbic = grupos.some(g => g.ubicacion)
  const escanear = async (cod, cant) => {
    const r = await api.ovSurtirEscanear(d.id, cod, cant)
    await recargar()
    return `${r.linea.codigo}: ${r.sku.surtida} de ${r.sku.pedida}`
  }
  const fijar = async (g, n) => { try { await api.ovSurtirSku(d.id, g.codigo_norm, n); await recargar() } catch (e) { toast(e.message, 'error') } }
  const terminar = async (motivo) => {
    try { await api.ovSurtidoTerminar(d.id, motivo); setModalFalt(false); toast('Surtido terminado', 'ok'); await recargar() } catch (e) { toast(e.message, 'error') }
  }
  return (
    <section className="ov-panel">
      <h2 className="ov-h2">Surtido</h2>
      <Bloqueo op={d.operar && d.operar.surtido}>
      <Escaner etiqueta="Código del producto" onScan={escanear} />
      <div className="ov-lista-cab">
        <label className="ov-check"><input type="checkbox" checked={soloPend} onChange={e => setSoloPend(e.target.checked)} /> Mostrar solo lo pendiente ({falt.length} SKU)</label>
        {falt.length > 0
          ? (ES_JEFE(rol)
            ? <button className="btn-sec" onClick={() => setModalFalt(true)}>Terminar con faltantes</button>
            : <span className="an-nota">Para cerrar con faltantes se requiere un gerente.</span>)
          : <button className="btn-principal" onClick={() => terminar('')}>Terminar surtido</button>}
      </div>
      <p className="an-nota">{hayUbic ? 'En orden de ruta: de la ubicación más al fondo (Z) al frente (A); al final, lo que no tiene ubicación por SKU.' : 'Sin ubicaciones cargadas: en orden alfabético por SKU.'} Los SKU repetidos en varias partidas se suman.</p>
      <div className="an-tabla-wrap">
        <table className="an-tabla">
          <thead><tr><th>Ubicación</th><th>Código</th><th>Descripción</th><th className="num">Pedido</th><th>Surtido</th><th /></tr></thead>
          <tbody>
            {lista.map(g => (<Fragment key={g.key}>
              <tr className={g.surtida >= g.cantidad ? 'ov-fila-ok' : ''}>
                <td className="an-folio">{g.ubicacion || '-'}</td>
                <td className="an-folio">{g.codigo}{g.en_mezanine && <div className="an-nota">Mezanine</div>}
                  {g.partidas.length > 1 && <div><button type="button" className="btn-mini" aria-expanded={!!abiertos[g.key]} onClick={() => setAbiertos(a => ({ ...a, [g.key]: !a[g.key] }))}>{g.partidas.length} partidas</button></div>}</td>
                <td>{g.descripcion}<div className="an-nota">{[g.division, g.marca].filter(Boolean).join(' | ')}</div></td>
                <td className="num"><b>{nf(g.cantidad)}</b></td>
                <td style={{ minWidth: 130 }}><Barra pct={100 * g.surtida / (g.cantidad || 1)} etiqueta={g.codigo} /><span className="an-nota">{nf(g.surtida)} de {nf(g.cantidad)}</span></td>
                <td className="ov-acc">
                  {g.surtida < g.cantidad && <button className="btn-mini" onClick={() => fijar(g, g.cantidad)}>Confirmar total</button>}
                  {g.surtida > 0 && <button className="btn-mini" onClick={() => fijar(g, 0)} aria-label={`Reiniciar ${g.codigo}`}>Reiniciar</button>}
                </td>
              </tr>
              {abiertos[g.key] && g.partidas.map(l => (
                <tr key={g.key + '-' + l.id} className="ov-fila-sub"><td /><td className="an-nota">Partida {l.linea}</td><td /><td className="num an-nota">{nf(l.cantidad)}</td><td className="an-nota">{nf(l.surtida)} de {nf(l.cantidad)}</td><td /></tr>
              ))}
            </Fragment>))}
          </tbody>
        </table>
      </div>
      </Bloqueo>
      {modalFalt && <ModalMotivo titulo="Terminar surtido con faltantes" texto={`${falt.length} SKU quedan incompletos.`} boton="Terminar surtido" onClose={() => setModalFalt(false)} onOk={terminar} />}
    </section>
  )
}

function PanelListoParaPreparar({ d, toast, recargar }) {
  const falt = d.lineas.filter(l => l.surtida < l.cantidad)
  return (
    <section className="ov-panel">
      <h2 className="ov-h2">Lista para preparar</h2>
      <p>El surtido terminó{d.nota_faltantes ? ' con faltantes' : ' completo'}.</p>
      {d.nota_faltantes && <div className="ov-aviso">Faltantes ({falt.length} partidas): {d.nota_faltantes}</div>}
      <Bloqueo op={d.operar && d.operar.prep}>
        <button className="btn-principal" onClick={async () => { try { await api.ovPrepIniciar(d.id); await recargar() } catch (e) { toast(e.message, 'error') } }}>Iniciar preparación</button>
      </Bloqueo>
    </section>
  )
}

// ── Preparacion ──
function ListaCajas({ d, rol, navigate, toast, recargar }) {
  // Reabrir una caja cerrada para corregirla: solo gerente/admin, con motivo, mientras la OV siga en preparacion o en entrega pendiente
  const puedeReabrir = !!(toast && recargar) && (ES_JEFE(rol) || d.correccion?.estatus === 'aprobada') && ['en_preparacion', 'preparada'].includes(d.estatus)
  const [reabrir, setReabrir] = useState(null)
  const [motivo, setMotivo] = useState('')
  const [env, setEnv] = useState(false)
  const cerradas = d.cajas_detalle.filter(c => c.estatus === 'cerrada')
  const cerrar = () => { setReabrir(null); setMotivo('') }
  const confirmar = async () => {
    setEnv(true)
    try { await api.ovCajaReabrir(d.id, reabrir.id, motivo.trim()); toast(`Caja ${reabrir.numero} reabierta`, 'ok'); cerrar(); await recargar() }
    catch (e) { toast(e.message, 'error') } finally { setEnv(false) }
  }
  return (
    <div className="ov-cajas">
      {cerradas.map(c => (
        <div key={c.id} className="ov-caja">
          <div className="ov-caja-cab"><b>Caja {c.numero}</b><span className="an-nota">{nf(c.piezas)} piezas | {c.items.length} producto(s){c.peso_kg ? ` | ${c.peso_kg} kg` : (c.peso_calc_completo ? ` | ${c.peso_calc_kg} kg calc.` : '')}</span></div>
          <div className="an-nota">{c.impresa_veces ? `Impresa ${c.impresa_veces} ${c.impresa_veces === 1 ? "vez" : "veces"}, última ${fechaHora(c.ultima_impresion_en)} (${c.ultima_impresion_por})` : 'Sin imprimir'}</div>
          <div className="ov-acc">
            <button className="btn-mini" onClick={() => navigate(`/ov/${d.id}/etiquetas?caja=${c.id}`)}>{c.impresa_veces ? 'Reimprimir etiqueta' : 'Imprimir etiqueta'}</button>
            {puedeReabrir && <button className="btn-mini" onClick={() => setReabrir(c)}>Reabrir</button>}
          </div>
        </div>
      ))}
      {cerradas.length > 0 && <div className="ov-acc"><button className="btn-sec" onClick={() => navigate(`/ov/${d.id}/packing`)}>Lista de empaque</button></div>}
      {reabrir && (
        <Modal titulo={`Reabrir caja ${reabrir.numero}`} sub="Queda registrado en el historial de la OV con tu usuario." onClose={cerrar}
          footer={<><button className="btn-sec" onClick={cerrar}>Cancelar</button><button className="btn-principal" disabled={env || motivo.trim().length < 5} onClick={confirmar}>{env ? 'Reabriendo...' : 'Reabrir caja'}</button></>}>
          <p className="an-nota" style={{ marginTop: 0 }}>La caja vuelve a quedar abierta para agregar o quitar piezas. Al cerrarla de nuevo, su etiqueta debe reimprimirse.</p>
          <label className="an-campo" style={{ width: '100%' }}>Motivo de la reapertura
            <textarea className="inp" rows={3} value={motivo} onChange={e => setMotivo(e.target.value)} placeholder="Ej. faltó agregar una pieza" autoFocus />
          </label>
        </Modal>
      )}
    </div>
  )
}

const ETIQ_BIT = {
  cuadrilla: (x) => 'Cuadrilla: ' + (x.motivo || ''),
  ligar_complemento: (x) => x.motivo || 'OV ligada como complemento',
  desligar_complemento: (x) => x.motivo || 'OV desligada',
  reabrir_caja: (x) => `Reapertura de la caja ${x.caja}`,
  solicitar_correccion: () => 'Corrección de preparación solicitada',
  autorizar_correccion: () => 'Corrección de preparación autorizada',
  rechazar_correccion: () => 'Corrección de preparación rechazada',
  retirar_correccion: () => 'Solicitud de corrección retirada',
  cerrar_correccion: () => 'Corrección de preparación terminada',
  reimpresion: (x) => (x.caja ? `Reimpresión de la etiqueta de la caja ${x.caja}` : 'Reimpresión de la lista de empaque'),
  regresar_paso: () => 'Paso regresado por el administrador',
}
const ATRAS = { en_surtido: 'recibida', surtida: 'en_surtido', en_preparacion: 'surtida', preparada: 'en_preparacion', entregada_sap: 'preparada', facturada: 'entregada_sap' }

// Corregir preparacion (cualquiera lo pide, un gerente lo autoriza) y regresar un paso (solo administrador)
function PanelCorreccion({ d, rol, toast, recargar }) {
  const [modal, setModal] = useState(null)       // 'pedir' | 'rechazar' | 'regresar'
  const [texto, setTexto] = useState('')
  const [env, setEnv] = useState(false)
  const c = d.correccion
  const jefe = ES_JEFE(rol), admin = rol === 'admin'
  const yo = api.getUser()?.usuario
  const puedePedir = !c && ['preparada', 'entregada_sap'].includes(d.estatus)
  const puedeRegresar = admin && !!ATRAS[d.estatus]
  if (!c && !puedePedir && !puedeRegresar) return null
  const cerrar = () => { setModal(null); setTexto('') }
  const hacer = async (fn, ok) => { setEnv(true); try { await fn(); toast(ok, 'ok'); cerrar(); await recargar() } catch (e) { toast(e.message, 'error') } finally { setEnv(false) } }
  const largo = texto.trim().length >= 5
  return (
    <section className="ov-panel">
      <h2 className="ov-h2">Correcciones</h2>
      {c?.estatus === 'pendiente' && (
        <div className="ov-aviso ov-aviso--warn">
          <b>Corrección de preparación pendiente de autorización.</b>
          <div>La pidió {quien(d.nombres, c.solicitado_por)} el {fechaHora(c.solicitado_en)}: {c.motivo}</div>
          <div className="ov-acc">
            {jefe && <button className="btn-principal" disabled={env} onClick={() => hacer(() => api.ovCorreccionResolver(d.id, true), 'Corrección autorizada: la OV vuelve a preparación')}>Autorizar corrección</button>}
            {jefe && <button className="btn-sec" disabled={env} onClick={() => setModal('rechazar')}>Rechazar</button>}
            {(jefe || c.solicitado_por === yo) && <button className="btn-sec" disabled={env} onClick={() => hacer(() => api.ovCorreccionRetirar(d.id), 'Solicitud retirada')}>Retirar solicitud</button>}
          </div>
          {!jefe && <p className="an-nota">Un gerente debe autorizarla para que puedas reabrir las cajas.</p>}
        </div>
      )}
      {c?.estatus === 'aprobada' && (
        <div className="ov-aviso ov-aviso--ok">
          <b>Corrección autorizada por {quien(d.nombres, c.resuelto_por)}.</b>
          <div>Motivo: {c.motivo}</div>
          <p className="an-nota">Reabre las cajas que necesites, reacomoda la mercancía y vuelve a cerrarlas. Al quedar todo cerrado imprime las etiquetas nuevas y la lista de empaque.</p>
        </div>
      )}
      <div className="ov-acc">
        {puedePedir && <button className="btn-sec" onClick={() => setModal('pedir')}>Corregir preparación</button>}
        {puedeRegresar && <button className="btn-sec" onClick={() => setModal('regresar')}>Regresar un paso</button>}
      </div>
      {modal === 'pedir' && (
        <Modal titulo="Corregir preparación" sub={jefe ? 'Como gerente se autoriza al momento.' : 'Un gerente debe autorizarla.'} onClose={cerrar}
          footer={<><button className="btn-sec" onClick={cerrar}>Cancelar</button><button className="btn-principal" disabled={env || !largo} onClick={() => hacer(() => api.ovCorreccionSolicitar(d.id, texto.trim()), jefe ? 'Corrección autorizada: la OV vuelve a preparación' : 'Solicitud enviada a un gerente')}>{jefe ? 'Autorizar y reabrir' : 'Enviar solicitud'}</button></>}>
          <p className="an-nota" style={{ marginTop: 0 }}>La OV vuelve a preparación para reacomodar las cajas.{d.estatus === 'entregada_sap' ? ' La entrega en sistema registrada se anula y habrá que volver a registrarla.' : ''} Todo queda en el historial.</p>
          <label className="an-campo" style={{ width: '100%' }}>Motivo de la corrección
            <textarea className="inp" rows={3} value={texto} onChange={e => setTexto(e.target.value)} placeholder="Ej. la mercancía quedó mal acomodada en las cajas" autoFocus />
          </label>
        </Modal>
      )}
      {modal === 'rechazar' && (
        <Modal titulo="Rechazar corrección" onClose={cerrar}
          footer={<><button className="btn-sec" onClick={cerrar}>Cancelar</button><button className="btn-principal" disabled={env} onClick={() => hacer(() => api.ovCorreccionResolver(d.id, false, texto.trim()), 'Solicitud rechazada')}>Rechazar</button></>}>
          <label className="an-campo" style={{ width: '100%' }}>Comentario (opcional)
            <textarea className="inp" rows={3} value={texto} onChange={e => setTexto(e.target.value)} autoFocus />
          </label>
        </Modal>
      )}
      {modal === 'regresar' && (
        <Modal titulo="Regresar un paso" sub={`De «${NOMBRE[d.estatus]}» a «${NOMBRE[ATRAS[d.estatus]]}»`} onClose={cerrar}
          footer={<><button className="btn-sec" onClick={cerrar}>Cancelar</button><button className="btn-principal" disabled={env || !largo} onClick={() => hacer(() => api.ovRegresar(d.id, texto.trim()), 'La OV regresó un paso')}>Regresar paso</button></>}>
          <p className="an-nota" style={{ marginTop: 0 }}>Solo el administrador puede regresar pasos.{d.estatus === 'entregada_sap' ? ' Se anula la entrega en sistema registrada.' : ''}{d.estatus === 'facturada' ? ' Se anula la factura registrada.' : ''} Queda registrado con tu usuario y el motivo.</p>
          <label className="an-campo" style={{ width: '100%' }}>Motivo
            <textarea className="inp" rows={3} value={texto} onChange={e => setTexto(e.target.value)} autoFocus />
          </label>
        </Modal>
      )}
    </section>
  )
}

function Bitacora({ d }) {
  if (!(d.bitacora || []).length) return null
  return (
    <section className="ov-panel">
      <h2 className="ov-h2">Historial de correcciones</h2>
      <ul className="ov-bitacora">
        {d.bitacora.map((x, i) => (
          <li key={i}><b>{ETIQ_BIT[x.accion] ? ETIQ_BIT[x.accion](x) : x.accion}</b> <span className="an-nota">{fechaHora(x.en)} | {quien(d.nombres, x.por)}</span><div>{x.motivo}</div></li>
        ))}
      </ul>
    </section>
  )
}

// Partidas pendientes de empacar: pasar a la caja abierta todo, una parte o varias partidas a la vez.
function PorEmpacar({ lineas, abierta, onAsignar }) {
  const [sel, setSel] = useState({})        // linea_id -> true
  const [cant, setCant] = useState({})      // linea_id -> texto (cantidad parcial)
  const [fb, setFb] = useState(null)
  const [env, setEnv] = useState(false)
  const [filtro, setFiltro] = useState('')
  const pend = (l) => l.surtida - l.empacada
  const f = filtro.trim().toUpperCase()
  const vis = f ? lineas.filter(l => (l.codigo + ' ' + (l.descripcion || '')).toUpperCase().includes(f)) : lineas
  const ids = vis.map(l => l.id)
  const marcadas = lineas.filter(l => sel[l.id])
  const todasMarcadas = ids.length > 0 && ids.every(id => sel[id])
  const tot = lineas.reduce((a, l) => a + pend(l), 0)
  const q = (l) => { const n = parseInt(cant[l.id]); return Number.isFinite(n) && n > 0 ? Math.min(n, pend(l)) : null }
  const go = async (items, todo, texto) => {
    if (env) return
    setEnv(true)
    try { await onAsignar(items, todo); setFb({ ok: true, texto }); setSel({}); setCant({}) } catch (e) { setFb({ ok: false, texto: e.message }) } finally { setEnv(false) }
  }
  const marca = (id, v) => setSel(s => ({ ...s, [id]: v }))
  return (
    <div className="ov-porempacar">
      <div className="ov-lista-cab">
        <h3 className="ov-h3" style={{ margin: 0 }}>Por empacar ({lineas.length} partidas, {nf(tot)} piezas)</h3>
        {abierta && lineas.length > 0 && <button className="btn-sec" disabled={env} onClick={() => go([], true, `Todo lo pendiente pasó a la caja ${abierta.numero}`)}>Pasar todo a la caja {abierta.numero}</button>}
      </div>
      {lineas.length === 0 ? <p className="an-nota">Nada pendiente.</p> : (<>
        {!abierta && <p className="an-nota">Abre una caja para pasar piezas a ella.</p>}
        {abierta && (
          <div className="ov-pe-barra">
            <input className="inp" placeholder="Filtrar por código o descripción" value={filtro} onChange={e => setFiltro(e.target.value)} aria-label="Filtrar partidas" />
            <button className="btn-sec" disabled={env || marcadas.length === 0} onClick={() => go(marcadas.map(l => ({ linea_id: l.id, cantidad: q(l) })), false, `${marcadas.length} partida(s) pasaron a la caja ${abierta.numero}`)}>
              Pasar {marcadas.length ? marcadas.length + ' seleccionada(s)' : 'seleccionadas'}
            </button>
          </div>
        )}
        <div className={'ov-fb' + (fb ? (fb.ok ? ' ov-fb--ok' : ' ov-fb--mal') : '')} role="status" aria-live="polite">{fb ? fb.texto : ' '}</div>
        <div className="an-tabla-wrap">
          <table className="an-tabla">
            <thead><tr>
              {abierta && <th style={{ width: 40 }}><input type="checkbox" checked={todasMarcadas} onChange={e => setSel(Object.fromEntries(ids.map(id => [id, e.target.checked])))} aria-label="Seleccionar todas" /></th>}
              <th>Ubicación</th><th>Código</th><th>Descripción</th><th>Categoría</th><th className="num">Por empacar</th>{abierta && <th className="num">Cantidad</th>}{abierta && <th />}
            </tr></thead>
            <tbody>
              {vis.map(l => (
                <tr key={l.id}>
                  {abierta && <td><input type="checkbox" checked={!!sel[l.id]} onChange={e => marca(l.id, e.target.checked)} aria-label={'Seleccionar ' + l.codigo} /></td>}
                  <td className="an-folio">{l.ubicacion || '-'}</td><td className="an-folio">{l.codigo}</td><td>{l.descripcion}</td><td>{l.division}</td><td className="num">{nf(pend(l))}</td>
                  {abierta && <td className="num"><input className="inp ov-pe-cant" type="number" min="1" max={pend(l)} placeholder={String(pend(l))} value={cant[l.id] || ''} onChange={e => { setCant(c => ({ ...c, [l.id]: e.target.value })); if (e.target.value) marca(l.id, true) }} aria-label={'Cantidad de ' + l.codigo} /></td>}
                  {abierta && <td className="ov-acc">
                    <button className="btn-mini" disabled={env} onClick={() => go([{ linea_id: l.id, cantidad: 1 }], false, `${l.codigo}: +1`)}>+1</button>
                    <button className="btn-mini" disabled={env} onClick={() => go([{ linea_id: l.id, cantidad: q(l) }], false, `${l.codigo}: ${nf(q(l) || pend(l))} pieza(s) a la caja ${abierta.numero}`)}>{q(l) ? 'Pasar ' + q(l) : 'Pasar todo'}</button>
                  </td>}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </>)}
    </div>
  )
}

function PanelPreparacion({ d, rol, toast, recargar, setD, navigate }) {
  const abierta = d.cajas_detalle.find(c => c.estatus === 'abierta')
  const [peso, setPeso] = useState('')
  const [modalTerm, setModalTerm] = useState(false)
  const porEmpacar = ordenRuta(agruparPorSku(d.lineas.filter(l => l.surtida > l.empacada))).flatMap(g => g.partidas)
  const run = async (fn, ok) => { try { const r = await fn(); if (ok) toast(ok, 'ok'); await recargar(); return r } catch (e) { toast(e.message, 'error'); try { await recargar() } catch (_) { /* la pantalla se re-sincroniza aunque falle */ } } }
  const escanear = async (cod, cant) => {
    const r = await api.ovCajaEscanear(d.id, abierta.id, cod, cant)
    setD(r)
    const l = r.lineas.find(x => x.codigo.replace(/[\s_]/g, '').toUpperCase() === cod.replace(/[*\s_]/g, '').toUpperCase())
    return l ? `${l.codigo}: ${nf(l.empacada)} de ${nf(l.surtida)} empacadas` : 'Agregado'
  }
  const asignar = async (items, todo) => {
    const r = await api.ovCajaAsignar(d.id, abierta.id, items, todo)
    setD(r)
    return r
  }
  return (
    <section className="ov-panel">
      <h2 className="ov-h2">Preparación</h2>
      <Bloqueo op={d.operar && d.operar.prep}>
      {!abierta && (
        <div className="ov-lista-cab">
          <span>{porEmpacar.length ? `Faltan ${nf(porEmpacar.reduce((a, l) => a + l.surtida - l.empacada, 0))} piezas por empacar.` : 'Todo está empacado.'}</span>
          <button className="btn-principal" onClick={() => run(() => api.ovCajaNueva(d.id))}>Abrir caja {d.cajas_detalle.length + 1}</button>
        </div>
      )}
      {abierta && (
        <div className="ov-caja-actual">
          <div className="ov-caja-cab"><b>Caja {abierta.numero} (abierta)</b><span className="an-nota">{nf(abierta.piezas)} piezas</span></div>
          <Escaner etiqueta="Código del producto" onScan={escanear} />
          {abierta.items.length > 0 && (
            <div className="an-tabla-wrap">
              <table className="an-tabla">
                <thead><tr><th>Código</th><th>Descripción</th><th className="num">Piezas</th><th /></tr></thead>
                <tbody>
                  {abierta.items.map(i => (
                    <tr key={i.linea_id}><td className="an-folio">{i.codigo}</td><td>{i.descripcion}</td><td className="num">{nf(i.cantidad)}</td>
                      <td className="ov-acc"><button className="btn-mini" onClick={() => run(async () => setD(await api.ovCajaQuitar(d.id, abierta.id, i.linea_id, 1)))}>Quitar 1</button>
                        <button className="btn-mini" onClick={() => run(async () => setD(await api.ovCajaQuitar(d.id, abierta.id, i.linea_id, i.cantidad)))}>Quitar todo</button></td></tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <div className="ov-escaner-fila">
            <label className="an-campo">Peso real en kg (opcional)
              <input className="inp" type="number" min="0" step="0.1" value={peso} onChange={e => setPeso(e.target.value)} />
            </label>
            {abierta.piezas > 0 && <button className="btn-sec" onClick={() => run(async () => setD(await api.ovCajaVaciar(d.id, abierta.id)), 'Caja vaciada')}>Vaciar caja</button>}
            {porEmpacar.length > 0 && <button className="btn-sec" disabled={abierta.piezas < 1} onClick={() => run(async () => { const r = await api.ovCajaCerrar(d.id, abierta.id, parseFloat(peso) || null); setPeso(''); if (r.estatus === 'en_preparacion') { await api.ovCajaNueva(d.id); setD(await api.ovDetalle(d.id)) } else setD(r) }, `Caja ${abierta.numero} cerrada`)}>Cerrar y abrir siguiente</button>}
            <button className="btn-principal" disabled={abierta.piezas < 1} onClick={() => run(async () => { setD(await api.ovCajaCerrar(d.id, abierta.id, parseFloat(peso) || null)); setPeso('') }, `Caja ${abierta.numero} cerrada`)}>Cerrar caja {abierta.numero}</button>
          </div>
        </div>
      )}

      {d.cajas_detalle.some(c => c.estatus === 'cerrada') && (<>
        <h3 className="ov-h3">Cajas cerradas</h3>
        <ListaCajas d={d} rol={rol} navigate={navigate} toast={toast} recargar={recargar} />
        <div className="ov-acc"><button className="btn-sec" onClick={() => navigate(`/ov/${d.id}/etiquetas`)}>Etiquetas de todas las cajas</button></div>
      </>)}

      {!abierta && d.cajas_detalle.length > 0 && porEmpacar.length > 0 && (
        ES_JEFE(rol) ? <div className="ov-acc"><button className="btn-sec" onClick={() => setModalTerm(true)}>Terminar con piezas sin empacar</button></div>
          : <p className="an-nota">Para terminar con piezas sin empacar se requiere un gerente.</p>
      )}

      <PorEmpacar lineas={porEmpacar} abierta={abierta} onAsignar={asignar} />
      </Bloqueo>
      {modalTerm && <ModalMotivo titulo="Terminar preparación" texto="Quedan piezas surtidas sin empacar." boton="Terminar" onClose={() => setModalTerm(false)}
        onOk={async (m) => { try { await api.ovPrepTerminar(d.id, m); setModalTerm(false); await recargar() } catch (e) { toast(e.message, 'error') } }} />}
    </section>
  )
}

// ── Entrega SAP ──
function Conciliacion({ v }) {
  const c = v.conciliacion
  return (
    <div className="ov-conc">
      <div className={'ov-aviso' + (c.limpia ? ' ov-aviso--ok' : ' ov-aviso--mal')}>
        Entrega {v.folio}: {c.coinciden} partida(s) coinciden con lo preparado{c.limpia ? '. Todo cuadra.' : `; ${c.diferencias.length + c.no_en_ov.length} con diferencia.`}
      </div>
      {v.avisos.map((a, i) => <div key={i} className="ov-aviso ov-aviso--mal">{a}</div>)}
      {c.diferencias.length > 0 && (
        <div className="an-tabla-wrap"><table className="an-tabla">
          <thead><tr><th>Código</th><th>Descripción</th><th className="num">Pedido</th><th className="num">Preparado</th><th className="num">En entrega SAP</th></tr></thead>
          <tbody>{c.diferencias.map((x, i) => <tr key={i}><td className="an-folio">{x.codigo}</td><td>{x.descripcion}</td><td className="num">{nf(x.pedida)}</td><td className="num">{nf(x.empacada)}</td><td className="num"><b>{nf(x.entrega)}</b></td></tr>)}</tbody>
        </table></div>
      )}
      {c.no_en_ov.length > 0 && <div className="ov-aviso ov-aviso--mal">En la entrega y no en la OV: {c.no_en_ov.map(x => `${x.codigo} (${x.entrega})`).join(', ')}</div>}
    </div>
  )
}

function PanelEntrega({ d, rol, toast, recargar, navigate }) {
  const [folio, setFolio] = useState('')
  const [arch, setArch] = useState(null)
  const [val, setVal] = useState(null)
  const [conf, setConf] = useState(false)
  const [motivo, setMotivo] = useState('')
  const [nota, setNota] = useState('')
  const [sinPdf, setSinPdf] = useState(false)
  const [env, setEnv] = useState(false)
  const [desdeSol, setDesdeSol] = useState(false)
  const [errPdf, setErrPdf] = useState('')
  const [clave, setClave] = useState(0)
  const puede = PUEDE_CARGAR(rol)
  const jefe = ES_JEFE(rol)
  const sol = d.entrega_solicitud
  const limpiar = () => { setVal(null); setConf(false); setMotivo(''); setNota(''); setDesdeSol(false); setErrPdf('') }
  const validar = async (f) => {
    setArch(f); limpiar()
    if (!f) return
    try { const v = await api.ovEntregaValidar(d.id, f); setVal(v); setFolio(v.folio) }
    catch (e) { setErrPdf(e.message) }   // el archivo se conserva: se puede enviar a revision o probar con otro
  }
  const revisarSolicitud = async () => {
    setArch(null); limpiar()
    try { const v = await api.ovEntregaValidar(d.id, null, true); setVal(v); setFolio(v.folio); setDesdeSol(true) } catch (e) { setDesdeSol(true); setErrPdf(e.message) }
  }
  const registrar = async () => {
    setEnv(true)
    try {
      await api.ovEntregaRegistrar(d.id, { folio, archivo: sinPdf || desdeSol ? null : arch, confirmar: conf, motivo, usarSolicitud: desdeSol })
      toast('Entrega generada. La OV queda en espera de facturación.', 'ok'); await recargar()
    }
    catch (e) { toast(e.message, 'error', 8000); await recargar() } finally { setEnv(false) }
  }
  const enviarRevision = async () => {
    setEnv(true)
    try { await api.ovEntregaSolicitar(d.id, arch, nota); toast('Enviada a revisión del gerente. La OV sigue en Entrega en sistema pendiente.', 'ok'); limpiar(); setArch(null); setClave(k => k + 1); await recargar() }
    catch (e) { toast(e.message, 'error') } finally { setEnv(false) }
  }
  const retirar = async () => { try { await api.ovEntregaSolicitudRetirar(d.id); toast('Solicitud retirada', 'ok'); await recargar() } catch (e) { toast(e.message, 'error') } }
  const necesitaAut = val && !val.corresponde
  const autorizada = conf && motivo.trim().length >= 5
  const ilegibleJefe = !!errPdf && jefe && folio.trim() && motivo.trim().length >= 5
  const listo = errPdf ? ilegibleJefe : sinPdf ? (jefe && folio.trim() && motivo.trim().length >= 5) : (val && (val.corresponde || (val.puede_autorizar && autorizada)))
  return (
    <section className="ov-panel">
      <h2 className="ov-h2">Entrega en sistema pendiente</h2>
      <p>La mercancía está preparada en {d.cajas} caja(s). Para continuar, adjunta el PDF de la entrega ya generada en SAP: se valida contra lo preparado y, si corresponde, la OV pasa a espera de facturación.</p>
      <div className="ov-acc"><button className="btn-sec" onClick={() => navigate(`/ov/${d.id}/etiquetas`)}>Etiquetas de cajas</button></div>
      <ListaCajas d={d} rol={rol} navigate={navigate} toast={toast} recargar={recargar} />
      {sol && (
        <div className="ov-aviso ov-aviso--mal">
          <b>Solicitud en revisión.</b> {sol.por} envió la entrega {sol.folio || '(sin folio legible)'} el {fechaHora(sol.en)}{sol.nota ? `: «${sol.nota}»` : ''}.
          {jefe && !val && <> <button className="btn-mini" type="button" onClick={revisarSolicitud}>Revisar y autorizar</button></>}
          {puede && <> <button className="btn-mini" type="button" onClick={retirar}>Retirar solicitud</button></>}
        </div>
      )}
      {!puede && !sol && <div className="ov-aviso">Pendiente: el encargado de SAP debe generar la entrega y adjuntar su PDF.</div>}
      {puede && !(sol && !jefe) && (
        <div className="ov-form">
          {!sinPdf && !desdeSol && <label className="an-campo">PDF de la entrega (informe de lotes de SAP) <input key={clave} type="file" accept="application/pdf" className="inp" onChange={e => validar(e.target.files[0])} /></label>}
          {!sinPdf && errPdf && (<>
            <div className="ov-aviso ov-aviso--mal" role="alert">{errPdf}</div>
            <button className="btn-mini" type="button" onClick={() => { setArch(null); limpiar(); setClave(k => k + 1) }}>Probar con otro archivo</button>
            {!jefe && arch && (<>
              <label className="an-campo">Nota para el gerente (qué pasó) <input className="inp" value={nota} onChange={e => setNota(e.target.value)} placeholder="Ej. El PDF no se lee, es la entrega 107810" /></label>
              <button className="btn-principal" disabled={env || nota.trim().length < 3} onClick={enviarRevision}>{env ? 'Enviando...' : 'Enviar a revisión del gerente'}</button>
            </>)}
            {jefe && (<>
              <p className="an-nota">Como gerente puedes registrarla con este PDF aunque no se lea: se guarda el archivo y queda asentado quién la autorizó y por qué.</p>
              <label className="an-campo">Folio de la entrega <input className="inp" value={folio} onChange={e => setFolio(e.target.value)} placeholder="Ej. 107810" /></label>
              <label className="an-campo">Motivo <input className="inp" value={motivo} onChange={e => setMotivo(e.target.value)} placeholder="Por qué se registra sin lectura automática" /></label>
            </>)}
          </>)}
          {!sinPdf && !errPdf && val && <Conciliacion v={val} />}
          {!sinPdf && val && !val.cliente_coincide && <div className="ov-aviso ov-aviso--mal">El cliente de la entrega ({val.cliente}) no es el de la OV.</div>}
          {!sinPdf && !errPdf && necesitaAut && !val.puede_autorizar && (<>
            <div className="ov-aviso ov-aviso--mal">La entrega no corresponde a la OV. Corrige la entrega en SAP y vuelve a adjuntarla, o envíala a revisión del gerente (queda guardada y el gerente la autoriza sin que tengas que volver a subirla).</div>
            <label className="an-campo">Nota para el gerente (qué pasó) <input className="inp" value={nota} onChange={e => setNota(e.target.value)} placeholder="Ej. El cliente pidió dejar 2 piezas para la siguiente entrega" /></label>
            <button className="btn-principal" disabled={env || nota.trim().length < 3} onClick={enviarRevision}>{env ? 'Enviando...' : 'Enviar a revisión del gerente'}</button>
          </>)}
          {!sinPdf && !errPdf && necesitaAut && val.puede_autorizar && (<>
            <label className="ov-check"><input type="checkbox" checked={conf} onChange={e => setConf(e.target.checked)} /> Revisé las diferencias y autorizo registrar la entrega</label>
            <label className="an-campo">Motivo de la autorización <input className="inp" value={motivo} onChange={e => setMotivo(e.target.value)} placeholder="Ej. El cliente aceptó entrega parcial" /></label>
          </>)}
          {sinPdf && (<>
            <div className="ov-aviso ov-aviso--mal">Excepción de gerente: se registra sin PDF y queda asentado en el historial.</div>
            <label className="an-campo">Folio de la entrega <input className="inp" value={folio} onChange={e => setFolio(e.target.value)} placeholder="Ej. 107810" /></label>
            <label className="an-campo">Motivo <input className="inp" value={motivo} onChange={e => setMotivo(e.target.value)} placeholder="Por qué no se adjunta el PDF" /></label>
          </>)}
          {(errPdf ? jefe : (jefe || !necesitaAut)) && <button className="btn-principal" disabled={!listo || env} onClick={registrar}>{env ? 'Guardando...' : 'Registrar entrega generada'}</button>}
          {jefe && <button className="btn-mini" type="button" onClick={() => { setSinPdf(v => !v); setArch(null); limpiar(); setFolio('') }}>{sinPdf ? 'Volver a adjuntar el PDF' : 'Registrar sin PDF (excepción)'}</button>}
        </div>
      )}
    </section>
  )
}

function PanelFactura({ d, rol, toast, recargar }) {
  const [folio, setFolio] = useState('')
  const [arch, setArch] = useState(null)
  const [env, setEnv] = useState(false)
  const [aviso, setAviso] = useState(null)
  const [conf, setConf] = useState(false)
  const [xml, setXml] = useState(null)
  const [cfdi, setCfdi] = useState(null)
  const puede = PUEDE_FACTURAR(rol)
  const faltaPdf = !d.entrega_pdf && !d.entrega_sin_pdf
  const [subiendo, setSubiendo] = useState(false)
  const subirEntrega = async (f) => {
    if (!f) return
    setSubiendo(true)
    try { await api.adjSubir(d.id, 'entrega_pdf', f); toast('PDF de la entrega adjunto. Facturación ya puede continuar.', 'ok'); await recargar() }
    catch (e) { toast(e.message, 'error') } finally { setSubiendo(false) }
  }
  const elegirXml = async (f) => {
    setXml(f); setCfdi(null); setAviso(null); setConf(false)
    if (!f) return
    try { setCfdi(await api.leerCFDI(f)) } catch (e) { toast(e.message, 'error'); setXml(null) }
  }
  const registrar = async () => {
    setEnv(true); setAviso(null)
    try {
      await api.ovFacturaRegistrar(d.id, { folio, archivo: arch, xml, confirmar: conf })
      const fallas = []
      if (arch) { try { await api.adjSubir(d.id, 'factura_pdf', arch) } catch (e) { fallas.push('PDF: ' + e.message) } }
      if (xml) { try { await api.adjSubir(d.id, 'factura_xml', xml) } catch (e) { fallas.push('XML: ' + e.message) } }
      if (fallas.length) toast('La factura se registró, pero no se guardó el archivo (' + fallas.join('; ') + ').', 'error'); else toast('Factura registrada', 'ok')
      await recargar()
    }
    catch (e) { if (/no coincide/i.test(e.message)) setAviso(e.message); else toast(e.message, 'error') } finally { setEnv(false) }
  }
  return (
    <section className="ov-panel">
      <h2 className="ov-h2">En espera de facturación</h2>
      <dl className="ov-datos">
        <div><dt>Entrega SAP</dt><dd>{d.entrega_folio}</dd></div>
        <div><dt>Registrada</dt><dd>{fechaHora(d.entrega_en)} ({d.entrega_por})</dd></div>
      </dl>
      {faltaPdf && (
        <div className="ov-aviso ov-aviso--mal">
          Falta el PDF de la entrega {d.entrega_folio}: sin él no se puede facturar.
          {PUEDE_CARGAR(rol)
            ? <label className="an-campo">Adjuntar el PDF de la entrega {d.entrega_folio} <input type="file" accept="application/pdf" className="inp" disabled={subiendo} onChange={e => subirEntrega(e.target.files[0])} /></label>
            : <> Avisa al encargado de SAP para que lo adjunte aquí mismo.</>}
        </div>
      )}
      {!puede && <div className="ov-aviso">Pendiente: Facturación debe generar la factura con la entrega {d.entrega_folio}.</div>}
      {puede && (
        <div className="ov-form">
          <label className="an-campo">PDF de la factura <input type="file" accept="application/pdf" className="inp" onChange={e => { setArch(e.target.files[0]); setAviso(null); setConf(false) }} /></label>
          <label className="an-campo">XML de la factura (CFDI) <input type="file" accept=".xml,text/xml,application/xml" className="inp" onChange={e => elegirXml(e.target.files[0])} /></label>
          {cfdi && <div className="ov-aviso ov-aviso--ok">XML leído: folio fiscal {cfdi.uuid || 'no encontrado'} | {(cfdi.serie + cfdi.folio) || 'sin folio'} | total ${new Intl.NumberFormat('es-MX', { minimumFractionDigits: 2 }).format(cfdi.total)} {cfdi.moneda}</div>}
          <label className="an-campo">Folio de la factura <input className="inp" value={folio} onChange={e => setFolio(e.target.value)} placeholder="Si adjuntas el PDF o el XML se llena solo" /></label>
          {aviso && <div className="ov-aviso ov-aviso--mal">{aviso}</div>}
          {aviso && <label className="ov-check"><input type="checkbox" checked={conf} onChange={e => setConf(e.target.checked)} /> Confirmo que es la factura correcta</label>}
          <button className="btn-principal" disabled={faltaPdf || (!folio.trim() && !arch && !xml) || env || (aviso && !conf)} onClick={registrar}>{env ? 'Guardando...' : 'Registrar factura'}</button>
        </div>
      )}
    </section>
  )
}

function PanelCerrada({ d }) {
  return (
    <section className="ov-panel">
      <h2 className="ov-h2">OV facturada</h2>
      <dl className="ov-datos">
        <div><dt>Entrega SAP</dt><dd>{d.entrega_folio}</dd></div>
        <div><dt>Factura</dt><dd>{d.factura_folio}</dd></div>
        <div><dt>Fecha de factura</dt><dd>{fechaCorta(d.factura_fecha)}</dd></div>
        <div><dt>Folio fiscal</dt><dd className="ov-mono">{d.factura_uuid || '-'}</dd></div>
        <div><dt>Registró</dt><dd>{d.factura_por} ({fechaHora(d.factura_en)})</dd></div>
      </dl>
    </section>
  )
}

// ───────────────────────── ETIQUETAS ─────────────────────────
export function OVPacking({ toast }) {
  const { id } = useParams()
  const navigate = useNavigate()
  const [datos, setDatos] = useState(null)
  const volver = () => navigate(`/ov/${id}`)
  const cargar = () => api.ovPacking(id).then(setDatos)
  useEffect(() => { cargar().catch(e => { toast(e.message, 'error'); volver() }) }, [id])
  if (!datos) return <div className="cargando">Generando lista de empaque...</div>
  const yaImpresa = (datos.entrega.packing_impreso_veces || 0) > 0
  const imprimir = async () => {
    try {
      await api.ovPackingImpresion(id)
      await cargar()
      setTimeout(() => window.print(), 150)
    } catch (e) {
      toast(/permiso/i.test(e.message) ? 'Para reimprimir pide autorización a un gerente.' : e.message, 'error')
    }
  }
  return (
    <div>
      <div className="contenedor" style={{ marginBottom: 12 }}>
        <div className="acciones" style={{ marginLeft: 0 }}>
          <button className="btn-sec" onClick={volver}>Volver</button>
          <button className="btn-principal" onClick={imprimir}>{yaImpresa ? 'Reimprimir' : 'Imprimir'}</button>
        </div>
        {datos.faltan_por_cerrar > 0 && <p className="an-nota">Hay {datos.faltan_por_cerrar} caja(s) sin cerrar: no aparecen en esta lista.</p>}
      </div>
      <ListaEmpaque datos={datos} />
    </div>
  )
}

export function OVEtiquetas({ toast }) {
  const { id } = useParams()
  const [sp] = useSearchParams()
  const caja = sp.get('caja')
  const navigate = useNavigate()
  const [datos, setDatos] = useState(null)
  const volver = () => navigate(`/ov/${id}`)
  const cargar = () => api.ovEtiquetas(id, caja).then(setDatos)
  useEffect(() => { cargar().catch(e => { toast(e.message, 'error'); volver() }) }, [id, caja])
  if (!datos) return <div className="cargando">Generando etiqueta(s)...</div>
  const yaImpresa = datos.some(x => (x.impresa_veces || 0) > 0)
  const imprimir = async () => {
    try {
      await api.ovMarcarImpresas(id, datos.map(x => x.id_caja))
      await cargar()
      setTimeout(() => window.print(), 150)
    } catch (e) {
      toast(/permiso/i.test(e.message) ? 'Para reimprimir pide autorización a un gerente.' : e.message, 'error')
    }
  }
  return (
    <div>
      <div className="contenedor" style={{ marginBottom: 12 }}>
        <div className="acciones" style={{ marginLeft: 0 }}>
          <button className="btn-sec" onClick={volver}>Volver</button>
          <button className="btn-principal" onClick={imprimir}>{yaImpresa ? 'Reimprimir' : 'Imprimir'}</button>
        </div>
      </div>
      <Etiquetas datos={datos} />
    </div>
  )
}
