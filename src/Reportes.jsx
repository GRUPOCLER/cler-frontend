// Reportes de Control de OV (Refacciones). Jefe/gerente/admin ven a todo el equipo; el resto ve solo las OV en las que participo.
import { useEffect, useState, useCallback } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import * as api from './api'
import { SubNav } from './ControlOV'
import { ES_JEFE } from './util'
import { nf, TarjetaGrafica, Kpi, Ranking, Estado } from './graficas'

const hoyMX = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Mexico_City' }).format(new Date())
const sumaDias = (iso, n) => { const d = new Date(iso + 'T12:00:00'); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10) }
const horas = (h) => h == null ? '-' : h < 1 ? `${nf(h * 60)} min` : h < 48 ? `${nf(h, 1)} h` : `${nf(h / 24, 1)} días`
const SECCIONES = [['resumen', 'Resumen'], ['tiempos', 'Tiempos por etapa'], ['personas', 'Productividad'], ['atrasos', 'Estado y atrasos']]
const PRESETS = [[7, '7 días'], [30, '30 días'], [90, '90 días']]
const CSV_DE = { resumen: 'ovs', tiempos: 'tiempos', personas: 'personas', atrasos: 'atrasos' }

export default function Reportes({ toast }) {
  const navigate = useNavigate()
  const [sp, setSp] = useSearchParams()
  const sec = SECCIONES.some(([k]) => k === sp.get('s')) ? sp.get('s') : 'resumen'
  const hasta = sp.get('hasta') || hoyMX()
  const desde = sp.get('desde') || sumaDias(hasta, -29)
  const [d, setD] = useState(null)
  const [error, setError] = useState('')
  const [cargando, setCargando] = useState(false)
  const jefe = ES_JEFE(api.rolEn('refacciones'))
  const poner = (o) => { const x = new URLSearchParams(sp); Object.entries(o).forEach(([k, v]) => x.set(k, v)); setSp(x, { replace: true }) }

  const cargar = useCallback(() => {
    setCargando(true); setError('')
    api.ovReportes(desde, hasta).then(setD).catch(e => setError(e.message)).finally(() => setCargando(false))
  }, [desde, hasta])
  useEffect(() => { cargar() }, [cargar])

  const bajar = async () => { try { await api.ovReportesCsv(CSV_DE[sec], desde, hasta) } catch (e) { toast(e.message, 'error') } }
  const k = d?.kpi

  return (
    <div className="contenedor ov-pagina">
      <div className="ov-cab"><h1 className="an-h1">Control de OV</h1></div>
      <SubNav activa="reportes" />
      <div className="an-filtros" style={{ marginTop: 10 }}>
        <div className="an-preset" role="group" aria-label="Periodo">
          {PRESETS.map(([n, t]) => <button key={n} className={'btn-sec' + (desde === sumaDias(hoyMX(), -(n - 1)) && hasta === hoyMX() ? ' on' : '')} onClick={() => poner({ desde: sumaDias(hoyMX(), -(n - 1)), hasta: hoyMX() })}>{t}</button>)}
        </div>
        <label className="an-campo">Desde<input className="inp" type="date" value={desde} max={hasta} onChange={e => e.target.value && poner({ desde: e.target.value })} /></label>
        <label className="an-campo">Hasta<input className="inp" type="date" value={hasta} min={desde} max={hoyMX()} onChange={e => e.target.value && poner({ hasta: e.target.value })} /></label>
        <button className="btn-sec" onClick={bajar} disabled={!d}>Descargar CSV</button>
      </div>
      <p className="an-nota">{d?.alcance === 'propio' ? 'Ves solo las OV en las que participaste.' : 'Ves a todo el equipo.'} Se cuentan las OV creadas en el periodo. Nada de esto modifica SAP ni Odoo.</p>
      <div className="tabs" role="tablist">
        {SECCIONES.map(([id, t]) => <button key={id} role="tab" aria-selected={sec === id} className={'tab' + (sec === id ? ' tab--activo' : '')} onClick={() => poner({ s: id })}>{t}</button>)}
      </div>

      <Estado cargando={cargando && !d} error={error} reintentar={cargar} vacio={d && k.ov === 0}>
        {d && k.ov > 0 && <>
          {sec === 'resumen' && <>
            <div className="row g-3 mb-3">
              <div className="col-6 col-lg-3"><Kpi titulo="OV en el periodo" valor={nf(k.ov)} nota={`${nf(k.facturadas)} facturadas, ${nf(k.canceladas)} canceladas`} /></div>
              <div className="col-6 col-lg-3"><Kpi titulo="Ciclo mediano" valor={horas(k.ciclo_mediana_h)} nota="De recibida a facturada" /></div>
              <div className="col-6 col-lg-3"><Kpi titulo="Atoradas" valor={nf(k.atoradas)} nota={`de ${nf(k.activas)} OV activas, pasadas de su meta`} /></div>
              <div className="col-6 col-lg-3"><Kpi titulo="Piezas surtidas" valor={nf(k.piezas_surtidas)} nota={k.pdf_no_legible ? `${nf(k.pdf_no_legible)} entrega(s) con PDF no legible` : 'Sin PDF no legibles'} /></div>
            </div>
            <div className="row g-3">
              <div className="col-12 col-lg-6"><TarjetaGrafica titulo="Dónde están las OV hoy" sub="OV del periodo por estatus actual"><Ranking filas={d.por_estatus.filter(e => e.n > 0).map(e => ({ nombre: e.nombre, valor: e.n }))} unidad="OV" /></TarjetaGrafica></div>
              <div className="col-12 col-lg-6"><TarjetaGrafica titulo="Quién mueve más OV" sub="OV surtidas, preparadas, con entrega y facturadas"><Ranking filas={d.personas.slice(0, 8).map(p => ({ nombre: p.usuario, valor: p.ov_surtidas + p.ov_preparadas + p.ov_entregadas + p.ov_facturadas }))} unidad="mov." /></TarjetaGrafica></div>
            </div>
          </>}

          {sec === 'tiempos' && (
            <TarjetaGrafica titulo="Cuánto tarda cada etapa" sub="Mediana y promedio; la meta es el umbral de cada etapa">
              <div className="an-tabla-wrap"><table className="tabla"><thead><tr><th>Etapa</th><th className="num">OV</th><th className="num">Mediana</th><th className="num">Promedio</th><th className="num">Meta</th><th>Dentro de la meta</th></tr></thead>
                <tbody>{d.tiempos.map(t => (
                  <tr key={t.id}><td><b>{t.nombre}</b></td><td className="num">{nf(t.n)}</td><td className="num">{horas(t.mediana_h)}</td><td className="num">{horas(t.promedio_h)}</td><td className="num">{t.umbral_h ? t.umbral_h + ' h' : '-'}</td>
                    <td>{t.pct_en_tiempo == null ? '-' : <span className={'chip ' + (t.pct_en_tiempo >= 80 ? 'chip-ok' : t.pct_en_tiempo >= 50 ? 'chip-warn' : 'chip-mal')}>{nf(t.pct_en_tiempo, 0)}%</span>}</td></tr>
                ))}</tbody></table></div>
              {jefe && <p className="an-nota">Para ver el detalle por OV y por responsable abre <button className="btn-mini" onClick={() => navigate('/ov/tiempos')}>Tiempos detallados</button></p>}
            </TarjetaGrafica>
          )}

          {sec === 'personas' && (
            <TarjetaGrafica titulo={jefe ? 'Productividad del equipo' : 'Tu productividad'} sub="Quien cambió el estatus de la OV se lleva el movimiento">
              <div className="an-tabla-wrap"><table className="tabla"><thead><tr><th>Usuario</th><th className="num">Cargadas</th><th className="num">Surtidas</th><th className="num">Piezas</th><th className="num">Preparadas</th><th className="num">Entrega en sistema</th><th className="num">Facturadas</th></tr></thead>
                <tbody>{d.personas.map(p => <tr key={p.usuario}><td><b>{p.usuario}</b></td><td className="num">{nf(p.ov_cargadas)}</td><td className="num">{nf(p.ov_surtidas)}</td><td className="num">{nf(p.piezas_surtidas)}</td><td className="num">{nf(p.ov_preparadas)}</td><td className="num">{nf(p.ov_entregadas)}</td><td className="num">{nf(p.ov_facturadas)}</td></tr>)}
                  {d.personas.length === 0 && <tr><td colSpan="7" className="an-nota">Sin movimientos en el periodo.</td></tr>}</tbody></table></div>
            </TarjetaGrafica>
          )}

          {sec === 'atrasos' && (
            <TarjetaGrafica titulo={k.atoradas ? `${nf(k.atoradas)} OV pasadas de su meta` : 'Ninguna OV atorada'} sub="OV activas que llevan en su etapa más horas que la meta">
              <div className="an-tabla-wrap"><table className="tabla"><thead><tr><th>OV</th><th>Cliente</th><th>Etapa</th><th className="num">Lleva</th><th className="num">Meta</th><th>Responsable</th></tr></thead>
                <tbody>{d.atoradas.map(a => <tr key={a.ov} tabIndex={0} onClick={() => navigate('/ov/' + a.ov)} style={{ cursor: 'pointer' }}><td><b>{a.ov}</b></td><td>{a.cliente}</td><td>{a.estatus_nombre}</td>
                  <td className="num"><span className={'chip ' + (a.horas > a.umbral_h * 2 ? 'chip-mal' : 'chip-warn')}>{horas(a.horas)}</span></td><td className="num">{a.umbral_h} h</td><td>{a.responsable || 'Sin asignar'}</td></tr>)}
                  {d.atoradas.length === 0 && <tr><td colSpan="6" className="an-nota">Todo dentro de su meta.</td></tr>}</tbody></table></div>
              {k.pdf_no_legible > 0 && <p className="an-nota">{nf(k.pdf_no_legible)} entrega(s) se autorizaron con PDF no legible en este periodo.</p>}
            </TarjetaGrafica>
          )}
        </>}
      </Estado>
    </div>
  )
}
