// Operador: recibos por acomodar -> armado de tarimas -> destino sugerido -> confirmar con escaneo.
// Supervisor: tablero. Todo es registro propio; en Odoo solo se lee (el traspaso lo hace el supervisor).
import React, { useEffect, useState, useCallback } from 'react'
import { useSearchParams } from 'react-router-dom'
import * as api from './api'
import { fechaHora } from './util'
import { Modal } from './compartido.jsx'

export const Clase = ({ c }) => c && c !== 'SIN CLASE' ? <span className={'chip chip-clase chip-clase--' + c.toLowerCase()}>{c}</span> : <span className="chip chip-sinclase">Sin clase</span>
// Semaforo: verde = en orden, amarillo = atencion, rojo = urgente. Siempre con palabra, no solo color.
const semDias = (d, max) => d > max ? 'rojo' : d >= 2 ? 'amarillo' : 'verde'
const CHIP = { verde: 'chip chip-ok', amarillo: 'chip chip-warn', rojo: 'chip chip-mal' }
const textoDias = (d, max = 3) => (d > max ? 'Urgente: ' : d >= 2 ? 'Atención: ' : 'En tiempo: ') + (d === 0 ? 'llegó hoy' : d === 1 ? '1 día en genérica' : `${d} días en genérica`)
const semKpi = (v, verde, amarillo, alReves) => v == null ? '' : (alReves ? (v >= verde ? 'verde' : v >= amarillo ? 'amarillo' : 'rojo') : (v <= verde ? 'verde' : v <= amarillo ? 'amarillo' : 'rojo'))
const PALABRA = { verde: 'En orden', amarillo: 'Atención', rojo: 'Urgente' }
const MOTIVOS = ['Ocupada', 'Dañada', 'Indicación del jefe de almacén', 'Otro']

// Semaforo de una opcion sugerida: verde = en su zona y con holgura; amarillo = cumple pero con reservas; rojo = no recomendable
export const semOpcion = (o, clase) => {
  if (o.libres <= 0) return 'rojo'
  const otraZona = clase && o.zona && String(o.zona).toUpperCase() !== String(clase).toUpperCase()
  const rz = o.razones || []
  const hol = rz.map(r => /Holgura de altura (-?\d+)/.exec(r)).find(Boolean)
  const justa = (hol && Number(hol[1]) < 10) || rz.some(r => /sin altura/i.test(r))
  return otraZona || justa || !clase ? 'amarillo' : 'verde'
}
export const CHIP_OP = CHIP
export const TXT_OP = { verde: 'Recomendada', amarillo: 'Con reservas', rojo: 'No recomendable' }

function Cargando() { return <div className="cargando">Cargando...</div> }
const Err = ({ t }) => t ? <div className="ov-aviso ov-aviso--mal" role="alert">{t}</div> : null

// ---------- 1) lista de recibos ----------
function Lista({ onElegir, toast }) {
  const [d, setD] = useState(null)
  const [err, setErr] = useState('')
  const [sel, setSel] = useState('')
  const cargar = useCallback(async (r) => { try { const x = await api.recLista(r); setD(x); setSel(s => s || (x.recibos[0] && x.recibos[0].picking) || '') } catch (e) { setErr(e.message) } }, [])
  useEffect(() => { cargar(false) }, [cargar])
  if (err) return <Err t={err} />
  if (!d) return <Cargando />
  return (
    <section className="ov-panel">
      <div className="ov-lista-cab"><h2 className="ov-h2" style={{ margin: 0 }}>Por acomodar</h2><button className="btn-sec" onClick={() => cargar(true)}>Actualizar</button></div>
      <div className="aco-chips"><span className="chip chip-in">Por acomodar {d.recibos.length}</span><span className="chip">Acomodadas hoy {d.acomodadas_hoy}</span></div>
      <Err t={d.error} />
      {d.recibos.length === 0 && !d.error && <p className="an-nota">No hay recibos pendientes de acomodar.</p>}
      <div className="aco-lista">
        {d.recibos.map(r => (
          <button key={r.picking} type="button" className={'aco-recibo sem-borde--' + semDias(r.dias, d.dias_max) + (sel === r.picking ? ' aco-recibo--sel' : '')} onClick={() => setSel(r.picking)} aria-pressed={sel === r.picking}>
            <span className="aco-recibo-cab"><b className="an-folio">{r.picking}</b><span className={CHIP[semDias(r.dias, d.dias_max)]}>{textoDias(r.dias, d.dias_max)}</span></span>
            <span>Maquinaria agrícola · {r.equipos} equipo(s), {r.piezas} pieza(s)</span>
            <span className="aco-chips">{Object.entries(r.clases).map(([c, n]) => <span key={c} className={'chip ' + (c === 'SIN CLASE' ? 'chip-sinclase' : 'chip-clase chip-clase--' + c.toLowerCase())}>{c === 'SIN CLASE' ? 'Sin clase' : c} {n}</span>)}</span>
            <span className="an-nota">Recibido {fechaHora(r.fecha)}{r.recibido_por ? ' por ' + r.recibido_por : ''}</span>
          </button>
        ))}
      </div>
      {sel && <div className="aco-barra"><button className="btn-principal aco-grande" onClick={() => onElegir(sel)}>Acomodar {sel}</button></div>}
    </section>
  )
}

// ---------- 2) equipos y tarimas del recibo ----------
function Recibo({ picking, onTarima, onVolver }) {
  const [d, setD] = useState(null)
  const [err, setErr] = useState('')
  useEffect(() => { api.recDetalle(picking).then(setD).catch(e => setErr(e.message)) }, [picking])
  if (err) return <><button className="btn-sec" onClick={onVolver}>Volver</button><Err t={err} /></>
  if (!d) return <Cargando />
  const sig = d.lineas.flatMap(l => l.tarimas.filter(t => !t.registro).map(t => ({ l, t })))[0]
  return (
    <section className="ov-panel">
      <button className="btn-sec" onClick={onVolver}>Volver a la lista</button>
      <h2 className="ov-h2" style={{ marginTop: 10 }}>{d.picking}</h2>
      <div className="aco-chips"><span className={CHIP[semDias(d.dias, 3)]}>{textoDias(d.dias)}</span><span className="an-nota">Recibido {fechaHora(d.fecha)}</span></div>
      {d.lineas.map(l => (
        <div key={l.clave} className="aco-equipo">
          <div className="aco-recibo-cab"><b className="an-folio">{l.clave}</b><Clase c={l.clase} /></div>
          <div>{l.nombre} · {l.cantidad} pieza(s)</div>
          {!l.en_catalogo && <div className="ov-aviso ov-aviso--mal">No está en el catálogo de pesos y medidas. Avisa al supervisor.</div>}
          {l.en_catalogo && <div className="an-nota">Máximo por tarima: {l.piezas_max} ({l.piezas_max_origen === 'capturado' ? 'capturado' : 'calculado con pesos y medidas'})</div>}
          <div className="aco-tarimas">
            {l.tarimas.map(t => (
              <button key={t.n} type="button" className="aco-tarima-btn" disabled={!!t.registro} onClick={() => onTarima(l.clave, t.n)}>
                <span>Tarima {t.n} de {t.total} · {t.piezas} pz</span>
                {t.registro ? <span className={'chip ' + (t.registro.estado === 'completado' ? 'chip-ok' : 'chip-warn')}>{t.registro.estado === 'completado' ? 'Completado' : 'Pendiente de traspaso'}</span> : <span className="chip chip-in">Armar</span>}
              </button>
            ))}
          </div>
        </div>
      ))}
      {sig ? <div className="aco-barra"><button className="btn-principal aco-grande" onClick={() => onTarima(sig.l.clave, sig.t.n)}>Armar tarima {sig.t.n} de {sig.t.total} de {sig.l.clave}</button></div>
        : <p className="ov-aviso" role="status">Todas las tarimas de este recibo están registradas.</p>}
    </section>
  )
}

// ---------- 3) armado + destino sugerido ----------
// Vista frontal del rack: N1 es la base y los niveles suben; por eso el nivel mas alto se dibuja arriba y N1 abajo
const numN = (v) => parseInt(String(v || '').replace(/\D/g, ''), 10) || 0
function MiniMapa({ mapa }) {
  if (!mapa || !mapa.length) return null
  const niveles = [...new Set(mapa.map(m => m.nivel))].sort((a, b) => numN(b) - numN(a))
  const tramos = [...new Set(mapa.map(m => m.tramo))].sort((a, b) => numN(a) - numN(b))
  const celda = (v, t) => mapa.find(m => m.nivel === v && m.tramo === t)
  return (
    <div>
      <div className="aco-mapa" style={{ gridTemplateColumns: `auto repeat(${tramos.length}, minmax(0,1fr))` }}>
        {niveles.map(v => (
          <React.Fragment key={v}>
            <span className="aco-mapa-n">N{numN(v) || v}</span>
            {tramos.map(t => { const m = celda(v, t)
              return m ? <div key={t} className={'aco-celda aco-celda--' + m.estado} title={m.codigo}>{m.estado === 'sugerida' ? 'Aquí' : ''}</div> : <div key={t} className="aco-celda aco-celda--no" /> })}
          </React.Fragment>
        ))}
        <span />{tramos.map(t => <span key={t} className="aco-mapa-n aco-mapa-n--t">T{t}</span>)}
      </div>
      <div className="aco-leyenda"><span>Azul oscuro: sugerida</span><span>Punteado: alternativa</span><span>Verde: libre</span><span>Rojo: ocupada</span></div>
    </div>
  )
}

function Tarima({ picking, sku, n, onConfirmar, onVolver }) {
  const [d, setD] = useState(null)
  const [err, setErr] = useState('')
  const [otra, setOtra] = useState(false)
  const [elegida, setElegida] = useState(null)
  useEffect(() => { setD(null); api.recTarima(picking, sku, n).then(x => { setD(x); setElegida(x.sugerencia.opciones[0] || null) }).catch(e => setErr(e.message)) }, [picking, sku, n])
  if (err) return <><button className="btn-sec" onClick={onVolver}>Volver</button><Err t={err} /></>
  if (!d) return <Cargando />
  const t = d.tarima, ops = d.sugerencia.opciones
  const mejor = ops[0]
  return (
    <section className="ov-panel">
      <button className="btn-sec" onClick={onVolver}>Volver al recibo</button>
      <div className="aco-equipo" style={{ marginTop: 10 }}>
        <div className="aco-recibo-cab"><b className="an-folio">{d.equipo}</b><Clase c={d.clase} /></div>
        <div>{d.nombre} · {d.cantidad} pieza(s) en total</div>
      </div>
      <div className="aco-equipo">
        <div className="aco-recibo-cab"><h3 className="ov-h3" style={{ margin: 0 }}>Armado de tarima {t.n} de {t.total}</h3></div>
        <div className="aco-datos">
          <div><span className="an-nota">Piezas</span><b>{t.piezas}</b></div>
          <div><span className="an-nota">Peso</span><b>{t.peso_kg != null ? t.peso_kg + ' kg' : '-'}</b></div>
          <div><span className="an-nota">Alto</span><b>{t.alto_m != null ? t.alto_m.toFixed(2) + ' m' : '-'}</b></div>
        </div>
        <p className="an-nota">{t.capas} capa(s). Cada ubicación admite 2 tarimas. No mezclar productos en una tarima, salvo con aprobación del supervisor.</p>
      </div>
      {(d.sugerencia.avisos || []).map((a, i) => <div key={i} className="ov-aviso" role="status">{a}</div>)}
      {!mejor && <Err t="No hay ubicación que cumpla altura, carga y espacio. Avisa al supervisor." />}
      {elegida && (
        <div className="aco-equipo">
          <span className="an-nota">Destino {elegida === mejor ? 'sugerido' : 'elegido'}</span>
          <div className="aco-destino">{elegida.codigo}</div>
          <div className="aco-chips"><span className={CHIP[semOpcion(elegida, d.clase)]}>{TXT_OP[semOpcion(elegida, d.clase)]}</span>{(elegida.razones || []).map((r, i) => <span key={i} className="chip chip-in">{r}</span>)}</div>
          {elegida === mejor && <MiniMapa mapa={d.mapa} />}
        </div>
      )}
      {otra && (
        <div className="aco-equipo"><span className="an-nota">Otras opciones</span>
          {ops.map(o => <button key={o.codigo} type="button" className={'aco-tarima-btn sem-borde--' + semOpcion(o, d.clase)} onClick={() => { setElegida(o); setOtra(false) }}><b>{o.codigo}</b><span className="an-nota">{TXT_OP[semOpcion(o, d.clase)]} · Zona {o.zona} · libres {o.libres}</span></button>)}
        </div>
      )}
      {elegida && <div className="aco-barra">
        <button className="btn-principal aco-grande" onClick={() => onConfirmar({ destino: elegida, sugerida: mejor ? mejor.codigo : '', total: t.total, n: t.n, piezas: t.piezas, peso: t.peso_kg })}>Ir a {elegida.codigo} y confirmar</button>
        {ops.length > 1 && <button className="btn-sec aco-grande" onClick={() => setOtra(o => !o)}>Elegir otra ubicación</button>}
      </div>}
    </section>
  )
}

// ---------- 4) confirmar con escaneo ----------
const norm = (s) => String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, '')
function Confirmar({ picking, sku, ctx, toast, onSiguiente, onVolver }) {
  const [esc, setEsc] = useState('')
  const [motivo, setMotivo] = useState('')
  const [otro, setOtro] = useState('')
  const [env, setEnv] = useState(false)
  const [err, setErr] = useState('')
  const [hecho, setHecho] = useState(null)
  const coincide = esc && norm(esc) === norm(ctx.destino.codigo)
  const motivoFinal = motivo === 'Otro' ? otro.trim() : motivo
  const registrar = async () => {
    setEnv(true); setErr('')
    try { setHecho(await api.recRegistrar({ picking, sku, tarima_no: ctx.n, escaneada: esc, motivo: coincide ? '' : motivoFinal })) }
    catch (e) { setErr(e.message) } finally { setEnv(false) }
  }
  const avisar = async () => { try { await api.recAvisar(hecho.id); toast('Se avisó al supervisor', 'ok'); setHecho(h => ({ ...h, aviso: true })) } catch (e) { toast(e.message, 'error') } }
  const hayMas = ctx.n < ctx.total
  return (
    <section className="ov-panel">
      {!hecho && <button className="btn-sec" onClick={onVolver}>Volver</button>}
      <h2 className="ov-h2" style={{ marginTop: 10 }}>Escanea la etiqueta del piso</h2>
      <div className="an-nota">Tarima {ctx.n} de {ctx.total} · destino {ctx.destino.codigo}</div>
      {!hecho && (<>
        <label className="an-campo">Ubicación escaneada
          <input className="inp" autoFocus value={esc} onChange={e => setEsc(e.target.value)} onKeyDown={e => { if (e.key === 'Enter' && coincide && !env) registrar() }} placeholder="Escanea o escribe la etiqueta" autoComplete="off" />
        </label>
        {esc && <div className={'aco-equipo ' + (coincide ? 'aco-ok' : 'aco-warn')} role="status">
          <div className="aco-recibo-cab"><span className="an-nota">Ubicación escaneada</span><span className={'chip ' + (coincide ? 'chip-ok' : 'chip-warn')}>{coincide ? 'Coincide' : 'Distinta a la sugerida'}</span></div>
          <b className="aco-destino" style={{ fontSize: 20 }}>{esc.toUpperCase()}</b>
          <span className="an-nota">{ctx.piezas} pieza(s){ctx.peso != null ? ' · ' + ctx.peso + ' kg' : ''}</span>
        </div>}
        {esc && !coincide && (<>
          <label className="an-campo">Motivo
            <select className="inp" value={motivo} onChange={e => setMotivo(e.target.value)}><option value="">Elige un motivo</option>{MOTIVOS.map(m => <option key={m}>{m}</option>)}</select>
          </label>
          {motivo === 'Otro' && <label className="an-campo">Describe el motivo<input className="inp" value={otro} onChange={e => setOtro(e.target.value)} /></label>}
          <p className="an-nota">Queda en la bitácora con tu usuario.</p>
        </>)}
        <Err t={err} />
        <div className="aco-barra"><button className="btn-principal aco-grande" disabled={env || !esc || (!coincide && motivoFinal.length < 3)} onClick={registrar}>{env ? 'Registrando...' : 'Registrar acomodo'}</button></div>
      </>)}
      {hecho && (<>
        <div className={'aco-equipo ' + (hecho.coincide ? 'aco-ok' : 'aco-warn')} role="status"><b>Acomodo registrado en {hecho.real}</b><span className="an-nota">{hecho.coincide ? 'Siguió la sugerencia.' : 'Desvío registrado: ' + hecho.motivo}</span></div>
        <div className="aco-equipo"><h3 className="ov-h3" style={{ margin: 0 }}>Qué sigue</h3>
          <div className="aco-paso"><span className="chip chip-ok">1</span>Acomodo registrado en el sistema con tu usuario y la hora.</div>
          <div className="aco-paso"><span className="chip chip-warn">2</span>El supervisor hace el traspaso de la genérica a {hecho.real} en Odoo con Warehouse Transfer.</div>
          <div className="aco-paso"><span className="chip chip-in">3</span>El sistema lee Odoo solo y marca el acomodo como Completado cuando la existencia aparece en la ubicación.</div>
        </div>
        <div className="aco-equipo aco-recibo-cab"><div><span className="an-nota">Estado del acomodo</span><div><b>Pendiente de traspaso del supervisor</b></div></div><span className="chip chip-warn">Pendiente</span></div>
        <div className="aco-barra">
          <button className="btn-principal aco-grande" onClick={onSiguiente}>{hayMas ? `Siguiente tarima (${ctx.n + 1} de ${ctx.total})` : 'Terminar este equipo'}</button>
          <button className="btn-sec aco-grande" disabled={hecho.aviso} onClick={avisar}>{hecho.aviso ? 'Supervisor avisado' : 'Avisar al supervisor'}</button>
        </div>
      </>)}
    </section>
  )
}

export function PorAcomodar({ toast }) {
  // El paso en que va el operador vive en la URL (?p=recibo&r=...&sku=...&n=2): al refrescar se queda donde estaba
  const [sp, setSp] = useSearchParams()
  const [conf, setConf] = useState(null)
  const p = sp.get('p') || 'lista', picking = sp.get('r') || '', sku = sp.get('sku') || '', n = Number(sp.get('n')) || 1
  const ir = (o) => {
    const x = new URLSearchParams(sp)
    ;['p', 'r', 'sku', 'n'].forEach(k => x.delete(k))
    Object.entries(o).forEach(([k, v]) => { if (v !== undefined && v !== '') x.set(k, String(v)) })
    setSp(x)
  }
  const aLista = () => ir({})
  const aRecibo = () => ir({ p: 'recibo', r: picking })
  const aTarima = (nn) => ir({ p: 'tarima', r: picking, sku, n: nn })
  if (p === 'recibo' && picking) return <Recibo picking={picking} onVolver={aLista} onTarima={(s2, nn) => ir({ p: 'tarima', r: picking, sku: s2, n: nn })} />
  if ((p === 'tarima' || p === 'confirmar') && picking && sku) {
    if (p === 'confirmar' && conf && conf.n === n) {
      return <Confirmar picking={picking} sku={sku} ctx={conf} toast={toast} onVolver={() => aTarima(n)}
        onSiguiente={() => conf.n < conf.total ? aTarima(conf.n + 1) : aRecibo()} />
    }
    return <Tarima picking={picking} sku={sku} n={n} onVolver={aRecibo} onConfirmar={(ctx) => { setConf(ctx); ir({ p: 'confirmar', r: picking, sku, n: ctx.n }) }} />
  }
  return <Lista toast={toast} onElegir={(r) => ir({ p: 'recibo', r })} />
}

// ---------- Supervisor ----------
function ModalCancelar({ r, onClose, onOk, toast }) {
  const [m, setM] = useState('')
  const ir = async () => { try { await api.recCancelar(r.id, m.trim()); toast('Acomodo cancelado', 'ok'); await onOk(); onClose() } catch (e) { toast(e.message, 'error') } }
  return (
    <Modal titulo="Cancelar acomodo" onClose={onClose}
      footer={<><button className="btn-sec" onClick={onClose}>Volver</button><button className="btn-principal" disabled={m.trim().length < 3} onClick={ir}>Cancelar acomodo</button></>}>
      <p>{r.picking} · {r.sku} · tarima {r.tarima_no}. La tarima vuelve a quedar por acomodar.</p>
      <label className="an-campo">Motivo<input className="inp" value={m} onChange={e => setM(e.target.value)} autoFocus /></label>
    </Modal>
  )
}

export function Supervisor({ toast, ir }) {
  const [d, setD] = useState(null)
  const [err, setErr] = useState('')
  const [cancelar, setCancelar] = useState(null)
  const cargar = useCallback(async () => { try { setD(await api.recTablero()) } catch (e) { setErr(e.message) } }, [])
  useEffect(() => { cargar(); const t = setInterval(cargar, 60000); return () => clearInterval(t) }, [cargar])
  if (err) return <Err t={err} />
  if (!d) return <Cargando />
  const k = d.kpi
  return (
    <div>
      <Err t={d.odoo_error} />
      {!d.generica_configurada && <div className="ov-aviso">Falta definir la variable ACOMODO_GENERICA (nombre de la ubicación genérica en Odoo) para listar solo lo que está en genérica.</div>}
      <div className="aco-leyenda" style={{ marginBottom: 6 }}><span className="chip chip-ok">Verde: en orden</span><span className="chip chip-warn">Amarillo: atención</span><span className="chip chip-mal">Rojo: urgente</span></div>
      <div className="aco-kpis">
        {[
          ['Por acomodar', k.por_acomodar, 'recibos en genérica', semKpi(k.por_acomodar, 5, 10)],
          ['Más de 3 días en genérica', k.mas_de_3_dias, 'regla del almacén: máximo 3 días', semKpi(k.mas_de_3_dias, 0, 2)],
          ['Siguieron la sugerencia', k.siguieron_sugerencia_pct == null ? '-' : k.siguieron_sugerencia_pct + '%', k.acomodos_semana + ' acomodos de la semana', semKpi(k.siguieron_sugerencia_pct, 85, 60, true)],
          ['Recepción a ubicado', k.horas_a_ubicado == null ? '-' : k.horas_a_ubicado + ' h', 'promedio de la semana', semKpi(k.horas_a_ubicado, 8, 24)],
        ].map(([t, v, sub, sem]) => (
          <div key={t} className={'aco-kpi' + (sem ? ' sem-borde--' + sem : '')}>
            <span className="an-nota">{t}</span><b>{v}</b><span className="an-nota">{sub}</span>
            {sem && <span className={CHIP[sem]} style={{ alignSelf: 'flex-start' }}>{PALABRA[sem]}</span>}
          </div>
        ))}
      </div>
      <div className="aco-dos">
        <section className="ov-panel"><h2 className="ov-h2">Espacio libre por zona</h2>
          {d.zonas.map(z => (
            <div key={z.zona} className="aco-zona">
              <div className="aco-recibo-cab"><Clase c={z.zona} /><span className="an-nota">{z.libres} libres de {z.posiciones} posiciones · {z.pct}% ocupada</span></div>
              <div className="aco-barra-zona" role="img" aria-label={`${z.zona} ${z.pct}% ocupada`}><div className={'sem-fondo--' + (z.pct >= 90 ? 'rojo' : z.pct >= 70 ? 'amarillo' : 'verde')} style={{ width: z.pct + '%' }} /></div>
              <span className={CHIP[z.pct >= 90 ? 'rojo' : z.pct >= 70 ? 'amarillo' : 'verde']} style={{ alignSelf: 'flex-start' }}>{z.pct >= 90 ? 'Crítico: menos de 10% libre, reubicar o ampliar' : z.pct >= 70 ? 'Ajustado' : 'Espacio suficiente'}</span>
            </div>
          ))}
          <p className="an-nota">La ocupación se estima con las existencias de Odoo (una línea de producto = una tarima).</p>
        </section>
        <section className="ov-panel"><h2 className="ov-h2">Datos que faltan para sugerir bien</h2>
          {[['Productos sin clase ORO, PLATA o BRONCE', d.faltan.sin_clase, 'wr'], ['Productos sin peso o medidas', d.faltan.sin_medidas, 'wr'], ['Productos sin piezas máximas por tarima', d.faltan.sin_piezas_tarima, 'wr'], ['Niveles de rack sin altura', d.faltan.niveles_sin_altura, 'wr'], ['Ubicaciones de Odoo fuera del plano', d.faltan.ubicaciones_fuera_del_plano, 'er']].map(([t, n, c]) => (
            <div key={t} className="aco-recibo-cab"><span>{t}</span><span className={'chip ' + (n === 0 ? 'chip-ok' : c === 'er' ? 'chip-mal' : 'chip-warn')}>{n}</span></div>
          ))}
          <div className="ov-acc" style={{ marginTop: 8 }}><button className="btn-sec" onClick={() => ir('clases')}>Completar clases</button><button className="btn-sec" onClick={() => ir('racks')}>Completar racks</button></div>
        </section>
      </div>
      <section className="ov-panel"><div className="ov-lista-cab"><h2 className="ov-h2" style={{ margin: 0 }}>Acomodos recientes</h2><span className="an-nota">Cada desvío de la sugerencia queda con su motivo</span></div>
        <div className="an-tabla-wrap"><table className="an-tabla">
          <thead><tr><th>Recibo</th><th>Equipo</th><th>Clase</th><th>Sugerida</th><th>Real</th><th>Motivo del desvío</th><th>Estado</th><th /></tr></thead>
          <tbody>
            {d.recientes.map(r => (
              <tr key={r.id}><td className="an-folio">{r.picking}</td><td>{r.sku} t{r.tarima_no}/{r.tarimas_total}</td><td><Clase c={r.clase} /></td><td>{r.sugerida}</td><td>{r.real}</td>
                <td>{r.real === r.sugerida ? 'Sigue sugerido' : r.motivo}{r.aviso && <span className="chip chip-warn" style={{ marginLeft: 6 }}>Avisó</span>}</td>
                <td>{(() => { const atras = r.estado === 'pendiente' && r.creado_en && (Date.now() - new Date(String(r.creado_en).replace(' ', 'T') + 'Z').getTime()) > 24 * 3600 * 1000; return <span className={'chip ' + (r.estado === 'completado' ? 'chip-ok' : atras ? 'chip-mal' : 'chip-warn')}>{r.estado === 'completado' ? 'Completado' : atras ? 'Traspaso atrasado' : 'Pendiente en Odoo'}</span> })()}</td>
                <td>{r.estado === 'pendiente' && <button className="btn-mini" onClick={() => setCancelar(r)}>Cancelar</button>}</td></tr>
            ))}
            {d.recientes.length === 0 && <tr><td colSpan="8" className="an-nota">Todavía no hay acomodos registrados.</td></tr>}
          </tbody></table></div>
      </section>
      {cancelar && <ModalCancelar r={cancelar} onClose={() => setCancelar(null)} onOk={cargar} toast={toast} />}
    </div>
  )
}
