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
  const [val, setVal] = useState(null)
  const [coh, setCoh] = useState(null)
  const [desdeCoh, setDesdeCoh] = useState('2025-12-30')
  const leer = () => api.sygTicketsEstado().then(setEstado).catch(e => setError(e.message))
  useEffect(() => { leer() }, [])
  useEffect(() => {
    if (!estado || !estado.cargada) return
    setR(null); setVal(null); api.sygTicketsResumen().then(setR).catch(e => setError(e.message)); api.sygTicketsValidacion().then(setVal).catch(() => setVal({ sin_ors: true }))
  }, [estado && estado.en])
  useEffect(() => { if (estado && estado.cargada) { setCoh(null); api.sygTicketsCoherencia(desdeCoh).then(setCoh).catch(() => setCoh({ sin_ors: true })) } }, [estado && estado.en, desdeCoh])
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
      {val && !val.vacio && (val.sin_ors
        ? <p className="an-nota">Para ligar los tickets con las ORs falta cargar la base de ORs de SyG.</p>
        : <div className="panel">
          <div className="panel-titulo">Validación del cruce: folio de la OR contra los tickets cargados</div>
          <p className="an-nota">Primero se toma el folio KMX de cada OR, se busca entre los {nf(val.tickets_cargados)} tickets cargados (folios {val.rango_folios_cargados[0]} a {val.rango_folios_cargados[1]}) y después se ligan.</p>
          <div className="sg-kpis">
            <Kpi titulo="ORs de garantía sin folio" valor={nf(val.ors_deben_sin_folio)} nota={`de ${nf(val.ors_deben_traer_ticket)} que deben traerlo (defecto de fábrica, reparación con costo, paquetería, incompleta) · ${nf(val.ors_internas_sin_folio)} internas sin folio son correctas`} />
            <Kpi titulo="ORs ligadas a un ticket" valor={nf(val.ors_ligadas)} nota={`${nf(val.folios_ligados)} tickets distintos · ${nf(val.tickets_con_varias_ors)} con más de una OR`} heroe />
            <Kpi titulo="Folios no encontrados" valor={nf(val.folios_no_encontrados)} nota={`${nf(val.ors_no_ligadas)} ORs · ${nf(val.folios_fuera_del_rango_cargado)} fuera del rango cargado`} />
            <Kpi titulo="Tickets sin OR" valor={nf(val.tickets_sin_or)} nota="cargados pero ninguna OR los menciona" />
          </div>
          {val.deben_sin_folio_lista.length > 0 && <>
            <div className="panel-titulo">ORs que según la política deben traer ticket y no lo traen <CsvBtn nombre="syg_ors_sin_ticket" cols={['OR', 'Tipo de problema', 'Estatus', 'Producto', 'Creada']} filas={val.deben_sin_folio_lista.map(x => [x.or, x.problema, x.estatus, x.equipo, x.creada])} /></div>
            <table className="tabla"><thead><tr><th>OR</th><th>Tipo de problema</th><th>Estatus</th><th>Producto</th><th>Creada</th></tr></thead>
              <tbody>{val.deben_sin_folio_lista.slice(0, 10).map(x => <tr key={x.or}><td>{x.or}</td><td>{x.problema}</td><td>{x.estatus}</td><td>{x.equipo}</td><td>{x.creada}</td></tr>)}</tbody></table>
            <p className="an-nota">Política de captura GUI-ECO-SYG-003: el ticket va en la OR de garantía para ligarla con la plataforma. Se muestran 10 de {nf(val.ors_deben_sin_folio)}; el CSV trae hasta 200.</p>
          </>}
          {val.folios_no_encontrados > 0 && <>
            <div className="panel-titulo">Folios de OR que no están en los tickets cargados <CsvBtn nombre="syg_folios_no_encontrados" cols={['Folio', 'ORs', 'Fuera del rango cargado']} filas={val.no_encontrados.map(x => [x.folio, x.ors.join(' | '), x.fuera_de_rango ? 'Sí' : 'No'])} /></div>
            <table className="tabla"><thead><tr><th>Folio</th><th>ORs</th><th>¿Fuera del rango cargado?</th></tr></thead>
              <tbody>{val.no_encontrados.slice(0, 15).map(x => <tr key={x.folio}><td className="cg-mono">{x.folio}</td><td>{x.ors.join(', ')}</td><td>{x.fuera_de_rango ? 'Sí: falta ese tramo del CSV' : 'No: revisar el folio'}</td></tr>)}</tbody></table>
            {val.folios_no_encontrados > 15 && <p className="an-nota">Se muestran 15 de {nf(val.folios_no_encontrados)}; el CSV trae hasta 200.</p>}
          </>}
          <p className="an-nota">{val.lectura}</p>
        </div>)}
      {coh && !coh.vacio && !coh.sin_ors && (
        <div className="panel">
          <div className="panel-titulo">La OR contra su ticket de plataforma</div>
          <nav className="sg-chips" aria-label="Periodo">{[['2025-12-30', 'Desde que entró la política'], ['', 'Toda la base']].map(([v, t]) => <button key={v} type="button" className={'chip' + (desdeCoh === v ? ' chip-ok' : '')} onClick={() => setDesdeCoh(v)}>{t}</button>)}</nav>
          <p className="an-nota">El ticket es la fuente de verdad (GUI-ECO-SYG-003). De {nf(coh.ors_ligadas)} ORs ligadas, <b>{nf(coh.ors_con_observacion)}</b> ({pct(coh.pct)}) tienen algo que revisar.</p>
          <div className="sg-kpis">{coh.reglas.map(x => <Kpi key={x.regla} titulo={x.regla === 'modelo_distinto' ? 'Producto distinto al del ticket' : x.regla === 'distribuidor_distinto' ? 'Socio distinto al distribuidor' : x.regla === 'or_antes_del_ticket' ? 'OR anterior al ticket' : x.regla === 'ticket_cerrado_or_abierta' ? 'Ticket cerrado, OR abierta' : 'OR cerrada, ticket abierto'} valor={nf(x.ors)} nota={x.texto} />)}</div>
          {coh.lista.length > 0 && <>
            <div className="panel-titulo">Detalle <CsvBtn nombre="syg_coherencia_or_ticket" cols={['OR', 'Ticket', 'Qué revisar', 'Detalle', 'Estatus OR', 'Creada']} filas={coh.lista.map(x => [x.or, x.ticket, (coh.reglas.find(g => g.regla === x.regla) || {}).texto, x.detalle, x.estatus, x.creada])} /></div>
            <table className="tabla"><thead><tr><th>OR</th><th>Ticket</th><th>Qué revisar</th><th>Detalle</th></tr></thead>
              <tbody>{coh.lista.slice(0, 12).map((x, i) => <tr key={x.or + x.regla + i}><td>{x.or}</td><td className="cg-mono">{x.ticket}</td><td>{(coh.reglas.find(g => g.regla === x.regla) || {}).texto}</td><td>{x.detalle}</td></tr>)}</tbody></table>
            <p className="an-nota">Se muestran 12; el CSV trae hasta 500. Son observaciones, no errores confirmados.</p></>}
        </div>)}
      <Estado cargando={estado && estado.cargada && !r && !error} error={error}>
        {r && !r.vacio && (
          <>
            <div className="sg-kpis">
              <Kpi titulo="Tickets" valor={nf(k.tickets)} nota={`${nf(k.cerrados)} con cierre del proceso`} heroe />
              <Kpi titulo="Tasa de cierre" valor={pct(k.tasa_cierre)} nota="los tickets recientes aún están en proceso, por eso baja" />
              <Kpi titulo="Días al cierre (mediana)" valor={k.dias_mediana == null ? '-' : nf(k.dias_mediana, 1)} nota={`9 de cada 10 en ${k.dias_p90 == null ? '-' : nf(k.dias_p90, 0)} días`} />
              <Kpi titulo="Tickets sin OR" valor={nf(k.sin_or)} nota={`${pct(k.pct_sin_or)} de los tickets`} />
              <Kpi titulo="ORs de garantía sin ticket" valor={hayOrs ? nf(k.ors_garantia_sin_ticket) : '-'} nota={hayOrs ? `Son las que según la política deben traerlo. Las internas (rehabilitación, ensamble…) no llevan ticket` : 'Carga la base de ORs'} />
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
