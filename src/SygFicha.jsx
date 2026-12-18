import { useEffect, useRef, useState } from 'react'
import * as api from './api'
import CsvBtn from './CsvBtn'
import { Kpi, Ranking, Columnas, TarjetaGrafica, Estado, nf } from './graficas'
import { MesesApilados, AlertaCaptura } from './SygGraficas'

const pct = (v) => (v == null ? '-' : `${nf(v * 100, 1)} %`)
const peso = (v) => (v == null ? '-' : '$' + nf(v, 0))
const dia = (v) => (v == null ? '-' : nf(v, 1))
const hace12m = () => { const d = new Date(); d.setFullYear(d.getFullYear() - 1); return d.toISOString().slice(0, 10) }

// Buscador siempre visible en la cabecera del módulo: escribe un código o parte del nombre y elige.
export function Buscador({ onElegir }) {
  const [q, setQ] = useState('')
  const [sug, setSug] = useState([])
  const [abierto, setAbierto] = useState(false)
  const t = useRef(null)
  useEffect(() => {
    clearTimeout(t.current)
    if (!q.trim()) { setSug([]); return }
    t.current = setTimeout(() => api.sygBuscar(q).then(s => { setSug(s); setAbierto(true) }).catch(() => setSug([])), 180)
    return () => clearTimeout(t.current)
  }, [q])
  const elegir = (s) => { setQ(''); setSug([]); setAbierto(false); onElegir(s) }
  async function enviar(e) {
    e.preventDefault()
    const x = q.trim(); if (!x) return
    const r = await api.sygBuscar(x).catch(() => [])
    const exacto = x.toUpperCase().replace(/[^A-Z0-9]/g, '')
    if (r[0] && !r[0].parecido && (r.length === 1 || r[0].equipo === exacto)) elegir(r[0].equipo)
    else if (r.length) { setSug(r); setAbierto(true) } else elegir(x)
  }
  return (
    <form className="sg-search" onSubmit={enviar} role="search">
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
      <input value={q} onChange={e => setQ(e.target.value)} onFocus={() => sug.length && setAbierto(true)} onBlur={() => setTimeout(() => setAbierto(false), 150)} placeholder="Buscar producto por SKU o nombre (ej. FORTE750XT, soldadora)" aria-label="Buscar producto" />
      {abierto && sug.length > 0 && (
        <div className="sg-drop" role="listbox">
          {sug[0].parecido && <div className="an-nota" style={{ padding: '8px 14px' }}>No hay un código con ese texto. ¿Quisiste decir…?</div>}
          {sug.map(s => <button key={s.equipo} type="button" onMouseDown={() => elegir(s.equipo)}><b className="cg-mono">{s.equipo}</b><span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{s.nombre}</span><small>{nf(s.ors)} ORs</small></button>)}
        </div>)}
    </form>)
}

// Ficha completa de un producto: veredicto, tiempos, fallas y su clasificación, refacciones, servicios y lista de ORs.
export default function SygFicha({ sku, populares = [], onElegir }) {
  const [per, setPer] = useState({ desde: '', hasta: '' })
  const [p, setP] = useState(null)
  const [error, setError] = useState('')
  const [cargando, setCargando] = useState(false)
  const [ver, setVer] = useState('')
  const [todas, setTodas] = useState(false)

  useEffect(() => {
    if (!sku) return
    setCargando(true); setError('')
    api.sygProducto(sku, per).then(x => { setP(x); setVer('') }).catch(e => setError(e.message)).finally(() => setCargando(false))
  }, [sku, per.desde, per.hasta])

  if (!sku) return (
    <div className="panel">
      <div className="panel-titulo">Elige un producto</div>
      <p className="an-nota">Escribe su código o nombre en el buscador de arriba, o empieza por los más atendidos:</p>
      <div className="sg-rapidos">{populares.map(e => <button key={e.equipo} type="button" onClick={() => onElegir(e.equipo)}><b>{e.equipo}</b> · {nf(e.atenciones)} ORs</button>)}</div>
    </div>)

  const k = p && p.encontrado ? p.kpis : null
  const orsVista = k ? p.ors.filter(o => !ver || o.problema === ver) : []
  const peor = k && k.dias_prom != null && k.dias_prom_general != null && k.dias_prom > k.dias_prom_general * 1.15
  const mejor = k && k.dias_prom != null && k.dias_prom_general != null && k.dias_prom < k.dias_prom_general * 0.85

  return (
    <div className="sg">
      <div className="sg-filtros">
        <span><b>Periodo de la ficha</b></span>
        <div className="sg-seg">
          <button type="button" className={!per.desde && !per.hasta ? 'on' : ''} onClick={() => setPer({ desde: '', hasta: '' })}>Todo el historial</button>
          <button type="button" className={per.desde === hace12m() && !per.hasta ? 'on' : ''} onClick={() => setPer({ desde: hace12m(), hasta: '' })}>Últimos 12 meses</button>
        </div>
        <label>Desde <input className="inp" type="date" value={per.desde} onChange={e => setPer({ ...per, desde: e.target.value })} /></label>
        <label>Hasta <input className="inp" type="date" value={per.hasta} onChange={e => setPer({ ...per, hasta: e.target.value })} /></label>
      </div>
      <Estado cargando={cargando && !p} error={error} vacio={false}>
        {p && !p.encontrado && (
          <div className="panel"><div className="sg-vacio">No hay ORs con el producto “{sku}”.</div>
            {p.sugeridos.length > 0 && <><p className="an-nota">Códigos parecidos:</p><div className="sg-rapidos">{p.sugeridos.map(s => <button key={s.equipo} type="button" onClick={() => onElegir(s.equipo)}><b>{s.equipo}</b> · {s.nombre}</button>)}</div></>}
          </div>)}
        {k && (
          <>
            <div className="sg-hero">
              <div style={{ display: 'flex', gap: 10, alignItems: 'baseline', flexWrap: 'wrap' }}>
                <h2 style={{ margin: 0, fontSize: 24 }} className="cg-mono">{p.equipo}</h2>
                {p.catalogo && (p.catalogo.en_catalogo ? <span className="sg-perfil azul">en catálogo</span> : <span className="sg-perfil" title="Este código no está en el catálogo precargado: posible error de captura">fuera de catálogo</span>)}
              </div>
              <div style={{ margin: '2px 0 10px', color: 'var(--ink-2)' }}>{p.nombre}</div>
              {k.ors_asignadas === 0 ? <p>Sin ORs en el periodo elegido. Prueba con “Todo el historial”.</p> : (
                <p>
                  Recibió <b>{nf(k.ors_asignadas)} órdenes</b> ({nf(k.cerradas)} cerradas, {nf(k.abiertas)} abiertas), lugar <b>#{nf(k.lugar)} de {nf(k.de_productos)}</b> por incidencia. <b>{pct(k.pct_defecto)}</b> fueron defecto de fábrica ({pct(k.pct_defecto_general)} en general).{' '}
                  Tarda <b>{dia(k.dias_prom)} días</b> en promedio (mediana {dia(k.dias_mediana)}), {peor ? 'más lento' : mejor ? 'más rápido' : 'similar'} que el resto de productos ({dia(k.dias_prom_general)}). Cada atención usa {dia(k.refacciones_por_atencion)} piezas.
                </p>)}
              {p.refs_con_alerta > 0 && <p style={{ margin: '0 0 8px' }}><span className="sg-revisar">⚠ {nf(p.refs_con_alerta)} refacciones por revisar</span> <span className="an-nota">siguen contando en las cifras; mira la insignia bajo el código en la tabla de refacciones.</span></p>}
              <div className="an-nota">Primera OR {p.primera_or} · última {p.ultima_or} · {p.aviso_serie}</div>
            </div>
            {k.ors_asignadas > 0 && (
              <>
                <div className="sg-kpis">
                  <Kpi titulo="Órdenes asignadas" valor={nf(k.ors_asignadas)} nota={`${nf(k.atenciones)} atenciones · ${nf(k.canceladas)} canceladas`} heroe />
                  <Kpi titulo="Tasa de cierre" valor={pct(k.tasa_cierre)} nota={`${nf(k.cerradas)} cerradas · ${nf(k.abiertas)} abiertas`} />
                  <Kpi titulo="Días de cierre" valor={dia(k.dias_prom)} nota={`mediana ${dia(k.dias_mediana)} · 9 de 10 en ${dia(k.dias_p90)} · máx. ${dia(k.dias_max)}`} />
                  <Kpi titulo="Defecto de fábrica" valor={pct(k.pct_defecto)} nota={`general ${pct(k.pct_defecto_general)}`} />
                  <Kpi titulo="Refacciones" valor={nf(k.refacciones_unidades)} unidad="piezas" nota={`${peso(k.refacciones_importe)} sin IVA · mano de obra ${peso(k.servicio_importe)}`} />
                </div>
                <div className="sg-grid dos">
                  <div><TarjetaGrafica titulo="Órdenes por mes" sub="Por fecha de creación" csv={`syg_${p.equipo}_por_mes`} tabla={{ cols: ['Mes', 'Cerradas', 'Abiertas', 'Canceladas'], filas: p.por_mes.map(m => [m.mes, m.cerrado, m.abierto, m.cancelado]) }}><MesesApilados meses={p.por_mes} /></TarjetaGrafica></div>
                  <TarjetaGrafica titulo="Cuánto tardan en cerrarse" sub="ORs cerradas por rango de días" csv={`syg_${p.equipo}_tiempos`} tabla={{ cols: ['Rango (días)', 'ORs'], filas: p.histograma_dias.map(h => [h.rango, h.ors]) }}><Columnas datos={p.histograma_dias.map(h => ({ etq: h.rango, valor: h.ors }))} /></TarjetaGrafica>
                </div>

                <div className="panel">
                  <div className="panel-titulo">Tipos de falla (clasificación de la OR) <CsvBtn nombre={`syg_${p.equipo}_fallas`} cols={['Tipo de problema', 'ORs', '%', 'Días promedio de cierre']} filas={p.causas.map(c => [c.problema, c.ors, c.pct, c.dias_prom ?? ''])} /></div>
                  <p className="an-nota">Clic en un tipo para filtrar la lista de ORs de abajo.</p>
                  <Ranking filas={p.causas.map(c => ({ nombre: c.problema, valor: c.ors, nota: `${pct(c.pct)} · ${c.dias_prom == null ? 'sin cierres' : dia(c.dias_prom) + ' días'}` }))} unidad="ORs" onClick={x => setVer(ver === x.nombre ? '' : x.nombre)} />
                </div>

                <div className="panel">
                  <div className="panel-titulo">Refacciones usadas · {nf(p.refacciones_total)} códigos en {nf(k.ors_con_refacciones)} de {nf(k.atenciones)} atenciones <CsvBtn nombre={`syg_${p.equipo}_refacciones`} cols={['Refacción', 'Descripción', 'Piezas', 'ORs', '% de las atenciones', 'Importe', 'Clase', 'Revisar captura']} filas={p.refacciones.map(x => [x.item, x.descripcion, x.unidades, x.ors, x.pct_atenciones, x.importe, x.clase, (x.revisar || []).join(' | ')])} /></div>
                  {p.refacciones.length === 0 ? <div className="sg-vacio">Sin refacciones capturadas en el periodo</div> : (
                    <table className="tabla"><thead><tr><th>Refacción</th><th>Descripción</th><th>Piezas</th><th>ORs</th><th>% de las atenciones</th><th>Importe</th><th>Clase</th></tr></thead>
                      <tbody>{(todas ? p.refacciones : p.refacciones.slice(0, 15)).map(x => <tr key={x.item}><td className="cg-mono">{x.item}<div><AlertaCaptura motivos={x.revisar} /></div></td><td>{x.descripcion}</td><td>{nf(x.unidades, 1)}</td><td>{nf(x.ors)}</td><td>{pct(x.pct_atenciones)}</td><td>{peso(x.importe)}</td><td><span className={'chip' + (x.clase === 'A' ? ' chip-ok' : '')} title="A = el 80 % de las piezas de este producto">{x.clase}</span></td></tr>)}</tbody></table>)}
                  {p.refacciones.length > 15 && <button type="button" className="btn-mini" style={{ marginTop: 8 }} onClick={() => setTodas(!todas)}>{todas ? 'Mostrar solo las 15 principales' : `Ver las ${nf(p.refacciones.length)} refacciones${p.refacciones_total > p.refacciones.length ? ` (de ${nf(p.refacciones_total)}; el CSV trae las ${nf(p.refacciones.length)})` : ''}`}</button>}
                </div>

                {(p.servicios.length > 0 || p.consumibles.length > 0) && (
                  <div className="panel">
                    <div className="panel-titulo">Mano de obra y consumibles</div>
                    {p.servicios.length > 0 && <table className="tabla"><thead><tr><th>Servicio realizado</th><th>ORs</th><th>Importe</th></tr></thead><tbody>{p.servicios.map(x => <tr key={x.item}><td>{x.item}</td><td>{nf(x.ors)}</td><td>{peso(x.importe)}</td></tr>)}</tbody></table>}
                    {p.consumibles.length > 0 && <table className="tabla"><thead><tr><th>Consumible</th><th>Descripción</th><th>Cantidad</th><th>ORs</th></tr></thead><tbody>{p.consumibles.map(x => <tr key={x.item}><td className="cg-mono">{x.item}</td><td>{x.descripcion}</td><td>{nf(x.unidades, 1)}</td><td>{nf(x.ors)}</td></tr>)}</tbody></table>}
                  </div>)}

                {(p.estados.length > 0 || p.clientes.length > 0) && (
                  <div className="sg-grid dos">
                    <TarjetaGrafica titulo="Estados de origen" sub="Dónde se atendió"><Ranking filas={p.estados.map(e => ({ nombre: e.estado, valor: e.ors }))} unidad="ORs" /></TarjetaGrafica>
                    <TarjetaGrafica titulo="Clientes con más ORs" sub="Clientes frecuentes o posibles reincidencias"><Ranking filas={p.clientes.map(e => ({ nombre: e.cliente, valor: e.ors }))} unidad="ORs" /></TarjetaGrafica>
                  </div>)}

                <div className="panel">
                  <div className="panel-titulo">ORs del producto{ver ? ` · ${ver}` : ''} ({nf(orsVista.length)}{p.ors_mostradas < k.ors_asignadas && !ver ? ` de ${nf(k.ors_asignadas)}, las más recientes` : ''}) <CsvBtn nombre={`syg_${p.equipo}_ors`} cols={['OR', 'Creada', 'Cierre', 'Días', 'Estatus', 'Tipo de problema', 'Refacciones y servicio', 'Resolución', 'Estado', 'Cliente']} filas={orsVista.map(o => [o.or, o.creada, o.cierre || '', o.dias ?? '', o.estatus, o.problema, [...o.refacciones.map(x => `${x.item} x${x.cantidad}`), ...o.servicios].join(' | '), o.resolucion, o.estado, o.cliente])} />{ver && <button type="button" className="btn-mini" onClick={() => setVer('')}>Quitar filtro</button>}</div>
                  <table className="tabla"><thead><tr><th>OR</th><th>Creada</th><th>Cierre</th><th>Días</th><th>Estatus</th><th>Tipo de problema</th><th>Refacciones y servicio</th><th>Resolución</th></tr></thead>
                    <tbody>{orsVista.map(o => <tr key={o.or}><td>{o.or}</td><td>{o.creada}</td><td>{o.cierre || '-'}</td><td>{o.dias == null ? '-' : nf(o.dias)}{o.estatus !== 'Cerrado' && o.estatus !== 'Cancelado' && o.dias != null ? ' (abierta)' : ''}</td><td>{o.estatus}</td><td>{o.problema}</td>
                      <td className="an-nota">{[...o.refacciones.map(x => `${x.item} ×${nf(x.cantidad, 0)}`), ...o.servicios].join(' · ') || '-'}</td><td className="an-nota">{o.resolucion || '-'}</td></tr>)}</tbody></table>
                </div>
              </>)}
          </>)}
      </Estado>
    </div>
  )
}
