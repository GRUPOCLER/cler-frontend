// Tickets de la plataforma Korei (respaldo en el Postgres del sistema) cruzados con las ORs de SyG por el folio KMX.
import { useEffect, useState } from 'react'
import * as api from './api'
import CsvBtn from './CsvBtn'
import { Kpi, Ranking, Columnas, TarjetaGrafica, Estado, nf } from './graficas'
import { fechaHora } from './util'

const pct = (v) => (v == null ? '-' : `${nf(v * 100, 1)} %`)
const NOM = { sin_folio: 'Renglones sin folio (descartados)', sin_fecha_creacion: 'Tickets sin fecha de creación válida (descartados)', cierre_antes_de_creacion: 'Cierre anterior a la creación (se ignora el cierre)',
  folio_repetido: 'Folios repetidos en el archivo (queda el último)', distribuidor_sin_elegir: 'Distribuidor sin elegir ("ELIGE UN DISTRIBUIDOR…"): revisar captura en la plataforma' }

export default function SygTickets({ puedeCargar, toast, hayOrs }) {
  const [estado, setEstado] = useState(null)
  const [r, setR] = useState(null)
  const [error, setError] = useState('')
  const [subiendo, setSubiendo] = useState(false)
  const [res, setRes] = useState(null)
  const leer = () => api.sygTicketsEstado().then(setEstado).catch(e => setError(e.message))
  useEffect(() => { leer() }, [])
  useEffect(() => {
    if (!estado || !estado.cargada) return
    setR(null); api.sygTicketsResumen().then(setR).catch(e => setError(e.message))
  }, [estado && estado.en])
  async function subir(e) {
    const f = e.target.files[0]; e.target.value = ''
    if (!f) return
    setSubiendo(true)
    try { const x = await api.sygTicketsCargar(f); setRes(x); toast && toast(`Tickets: ${nf(x.nuevos)} nuevos, ${nf(x.actualizados)} actualizados`, 'ok'); leer() }
    catch (err) { toast && toast(err.message || 'No se pudo cargar', 'error') }
    finally { setSubiendo(false) }
  }
  const cal = (res && res.calidad) || (estado && estado.calidad)
  const k = r && r.kpis
  return (
    <div className="panel">
      <div className="panel-titulo">Tickets de la plataforma Korei
        {puedeCargar && <label className="btn-mini" style={{ marginLeft: 12, cursor: 'pointer' }}>{subiendo ? 'Cargando…' : 'Cargar CSV del BI'}<input type="file" accept=".csv,.xlsx" hidden onChange={subir} disabled={subiendo} /></label>}
      </div>
      <p className="an-nota">Respaldo propio: se guarda en la base del sistema y se actualiza por folio, así que el reporte no depende de korei.mx. {estado && estado.cargada ? <>Última carga: <b>{estado.archivo}</b>, {fechaHora(estado.en)} · {nf(estado.total)} tickets.</> : 'Aún no se cargan tickets.'}</p>
      {cal && cal.conteos && Object.keys(cal.conteos).length > 0 && (
        <ul className="an-nota">{Object.entries(cal.conteos).map(([c, n]) => <li key={c}>{nf(n)} · {NOM[c] || c}{cal.ejemplos && cal.ejemplos[c] ? ` (ej. ${cal.ejemplos[c].slice(0, 3).join(', ')})` : ''}</li>)}</ul>)}
      <Estado cargando={estado && estado.cargada && !r && !error} error={error}>
        {r && !r.vacio && (
          <>
            <div className="sg-kpis">
              <Kpi titulo="Tickets" valor={nf(k.tickets)} nota={`${nf(k.cerrados)} con cierre del proceso`} heroe />
              <Kpi titulo="Tasa de cierre" valor={pct(k.tasa_cierre)} nota="los tickets recientes aún están en proceso, por eso baja" />
              <Kpi titulo="Días al cierre (mediana)" valor={k.dias_mediana == null ? '-' : nf(k.dias_mediana, 1)} nota={`9 de cada 10 en ${k.dias_p90 == null ? '-' : nf(k.dias_p90, 0)} días`} />
              <Kpi titulo="Tickets sin OR" valor={nf(k.sin_or)} nota={`${pct(k.pct_sin_or)} de los tickets`} />
              <Kpi titulo="ORs sin ticket" valor={hayOrs ? nf(k.ors_sin_ticket) : '-'} nota={hayOrs ? `${nf(k.ors_con_ticket)} ORs sí traen ticket · ${nf(k.ors_ticket_no_encontrado)} apuntan a un ticket que no está cargado` : 'Carga la base de ORs'} />
            </div>
            <div className="sg-grid dos">
              <TarjetaGrafica titulo="Tickets por mes" sub="Recibidos y cerrados · el último mes aún no cierra" csv="syg_tickets_por_mes" tabla={{ cols: ['Mes', 'Tickets', 'Cerrados', 'Tasa de cierre', 'Mediana días'], filas: r.por_mes.map(m => [m.mes, m.tickets, m.cerrados, pct(m.tasa_cierre), m.dias_mediana ?? '']) }}>
                <Columnas datos={r.por_mes.map(m => ({ etq: m.mes.slice(2), valor: m.tickets }))} unidad="tickets" />
              </TarjetaGrafica>
              <TarjetaGrafica titulo="Por tipo de centro" sub="Tasa de cierre y tiempo" csv="syg_tickets_por_centro" tabla={{ cols: ['Centro', 'Tickets', 'Cerrados', 'Tasa de cierre', 'Mediana días'], filas: r.por_clasificacion.map(c => [c.clasificacion, c.tickets, c.cerrados, pct(c.tasa_cierre), c.dias_mediana ?? '']) }}>
                <Ranking filas={r.por_clasificacion.map(c => ({ nombre: c.clasificacion, valor: c.tickets, nota: `${pct(c.tasa_cierre)} cerrados · ${c.dias_mediana == null ? '-' : nf(c.dias_mediana, 0)} d` }))} unidad="tickets" />
              </TarjetaGrafica>
              <TarjetaGrafica titulo="Distribuidores con más tickets" sub={`${nf(k.sin_distribuidor)} tickets no traen distribuidor elegido`} csv="syg_tickets_distribuidor" tabla={{ cols: ['Distribuidor', 'Tickets', 'Tasa de cierre', 'Mediana días'], filas: r.por_distribuidor.map(d => [d.distribuidor, d.tickets, pct(d.tasa_cierre), d.dias_mediana ?? '']) }}>
                <Ranking filas={r.por_distribuidor.slice(0, 10).map(d => ({ nombre: d.distribuidor, valor: d.tickets, nota: pct(d.tasa_cierre) }))} unidad="tickets" />
              </TarjetaGrafica>
              <TarjetaGrafica titulo="Modelos con más tickets" sub="Del equipo que declara el cliente" csv="syg_tickets_modelo" tabla={{ cols: ['Modelo', 'Tickets', 'Tasa de cierre', 'Mediana días'], filas: r.por_modelo.map(d => [d.modelo, d.tickets, pct(d.tasa_cierre), d.dias_mediana ?? '']) }}>
                <Ranking filas={r.por_modelo.slice(0, 10).map(d => ({ nombre: d.modelo || 'Sin dato', valor: d.tickets, nota: pct(d.tasa_cierre) }))} unidad="tickets" />
              </TarjetaGrafica>
            </div>
            <div className="panel"><div className="panel-titulo">Tickets abiertos con más de 90 días <CsvBtn nombre="syg_tickets_abiertos_antiguos" cols={['Ticket', 'Creado', 'Días', 'Centro', 'Estatus', 'Tiene OR']} filas={r.abiertos_antiguos.map(t => [t.ticket, t.creado, t.dias, t.centro, t.estatus, t.tiene_or ? 'Sí' : 'No'])} /></div>
              {r.abiertos_antiguos.length === 0 ? <div className="sg-vacio">No hay tickets abiertos de más de 90 días</div> :
                <table className="tabla"><thead><tr><th>Ticket</th><th>Creado</th><th>Días</th><th>Centro</th><th>Estatus</th><th>OR</th></tr></thead>
                  <tbody>{r.abiertos_antiguos.map(t => <tr key={t.ticket}><td className="cg-mono">{t.ticket}</td><td>{t.creado}</td><td>{nf(t.dias)}</td><td>{t.centro}</td><td>{t.estatus}</td><td>{t.tiene_or ? 'Sí' : 'Sin OR'}</td></tr>)}</tbody></table>}
              <p className="an-nota">{r.nota} Los tiempos son de calendario, de la creación del ticket al último cierre registrado en la bitácora.</p>
            </div>
          </>)}
      </Estado>
    </div>
  )
}
