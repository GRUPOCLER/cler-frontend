// Revisión de la política de captura GUI-ECO-SYG-003 sobre la base de ORs. Solo marca para revisar; no cambia ninguna cifra del reporte.
import { useEffect, useState } from 'react'
import * as api from './api'
import CsvBtn from './CsvBtn'
import { Kpi, Ranking, Estado, nf } from './graficas'

const PERIODOS = [['2025-12-30', 'Desde que entró la política (30/12/2025)'], ['2026-06-16', 'Desde la versión 02 (16/06/2026)'], ['', 'Toda la base']]
const pct = (v) => `${nf(v * 100, 1)} %`

export default function SygPolitica({ estadoEn }) {
  const [desde, setDesde] = useState('2025-12-30')
  const [r, setR] = useState(null)
  const [error, setError] = useState('')
  const [lim, setLim] = useState(15)
  useEffect(() => { setR(null); setError(''); api.sygPolitica(desde).then(setR).catch(e => setError(e.message)) }, [desde, estadoEn])
  return (
    <div className="panel">
      <div className="panel-titulo">Cumplimiento de la política de captura (GUI-ECO-SYG-003)</div>
      <nav className="sg-chips" aria-label="Periodo a revisar">{PERIODOS.map(([v, t]) => <button key={v} type="button" className={'chip' + (desde === v ? ' chip-ok' : '')} onClick={() => setDesde(v)}>{t}</button>)}</nav>
      <Estado cargando={!r && !error} error={error}>
        {r && !r.vacio && (
          <>
            <div className="sg-kpis">
              <Kpi titulo="ORs con observación" valor={nf(r.ors_con_observacion)} nota={`${pct(r.pct_con_observacion)} de ${nf(r.ors)} ORs del periodo`} heroe />
              {r.reglas.map(x => <Kpi key={x.regla} titulo={x.regla === 'origen_no_estandar' ? 'Origen fuera de la política' : x.regla === 'tipo_no_corresponde' ? 'Tipo de problema que no corresponde' : x.regla === 'falta_ticket' ? 'Falta el ticket' : 'Cerrada sin resolución'} valor={nf(x.ors)} nota={x.texto} />)}
            </div>
            <div className="sg-grid dos">
              <div className="panel"><div className="panel-titulo">Origen (Etiqueta) capturado</div>
                <Ranking filas={r.origenes.slice(0, 10).map(o => ({ nombre: (o.estandar ? '' : '⚠ ') + o.origen, valor: o.ors }))} unidad="ORs" />
                <p className="an-nota">⚠ = no es uno de los prefijos de la política (DIST-TICKET, CF-TICKET, REM-TICKET, DEV, DEV-ECOM, DEV-ESP, INT, SAT-FUN, CORTESIA, MKT).</p></div>
              <div className="panel"><div className="panel-titulo">Cómo se lee</div>
                <p className="an-nota">{r.nota}{r.variante_dist_tiket ? ` En este periodo hay ${nf(r.variante_dist_tiket)} ORs con DIST-TIKET.` : ''}</p>
                <p className="an-nota">Son observaciones para revisar con el responsable de la OR, no errores confirmados: el reporte las sigue contando igual.</p></div>
            </div>
            <div className="panel-titulo">ORs por revisar, de la más reciente a la más antigua <CsvBtn nombre="syg_politica_captura" cols={['OR', 'Regla', 'Detalle', 'Origen', 'Tipo de problema', 'Estatus', 'Producto', 'Creada']} filas={r.lista.map(x => [x.or, x.regla, x.detalle, x.origen, x.problema, x.estatus, x.equipo, x.creada])} /></div>
            {r.lista.length === 0 ? <div className="sg-vacio">Todas las ORs del periodo cumplen con lo que se puede verificar</div> :
              <table className="tabla"><thead><tr><th>OR</th><th>Qué revisar</th><th>Detalle</th><th>Estatus</th><th>Producto</th><th>Creada</th></tr></thead>
                <tbody>{r.lista.slice(0, lim).map((x, i) => <tr key={x.or + x.regla + i}><td>{x.or}</td><td>{(r.reglas.find(g => g.regla === x.regla) || {}).texto}</td><td>{x.detalle}</td><td>{x.estatus}</td><td>{x.equipo}</td><td>{x.creada}</td></tr>)}</tbody></table>}
            {r.lista.length > lim && <button type="button" className="btn-mini" style={{ marginTop: 8 }} onClick={() => setLim(lim + 50)}>Ver más</button>}
            <p className="an-nota">Lo que no se puede verificar con las columnas de la base: asunto, comentario, nombre del socio de negocios y número de referencia.</p>
          </>)}
      </Estado>
    </div>
  )
}
