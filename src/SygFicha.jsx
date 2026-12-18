import { useEffect, useRef, useState } from 'react'
import * as api from './api'
import CsvBtn from './CsvBtn'
import { Kpi, Ranking, Columnas, TarjetaGrafica, Estado, nf } from './graficas'

const pct = (v) => (v == null ? '-' : `${nf(v * 100, 1)} %`)
const peso = (v) => (v == null ? '-' : '$' + nf(v, 0))
const dia = (v) => (v == null ? '-' : nf(v, 1))
const hace12m = () => { const d = new Date(); d.setFullYear(d.getFullYear() - 1); return d.toISOString().slice(0, 10) }

// Ficha completa de un producto por SKU: ORs, fallas y su clasificación, refacciones, servicios y tiempos de cierre.
export default function SygFicha({ sku: skuInicial, toast }) {
  const [q, setQ] = useState(skuInicial || '')
  const [sug, setSug] = useState([])
  const [sku, setSku] = useState(skuInicial || '')
  const [per, setPer] = useState({ desde: '', hasta: '' })
  const [p, setP] = useState(null)
  const [error, setError] = useState('')
  const [cargando, setCargando] = useState(false)
  const [ver, setVer] = useState('')
  const t = useRef(null)

  useEffect(() => { if (skuInicial) { setQ(skuInicial); setSku(skuInicial) } }, [skuInicial])
  useEffect(() => {
    clearTimeout(t.current)
    if (!q.trim()) { setSug([]); return }
    t.current = setTimeout(() => api.sygBuscar(q).then(setSug).catch(() => setSug([])), 200)
    return () => clearTimeout(t.current)
  }, [q])
  useEffect(() => {
    if (!sku) return
    setCargando(true); setError('')
    api.sygProducto(sku, per).then(x => { setP(x); setVer('') }).catch(e => setError(e.message)).finally(() => setCargando(false))
  }, [sku, per.desde, per.hasta])

  const elegir = (s) => { setQ(s); setSku(s); setSug([]) }
  const k = p && p.encontrado ? p.kpis : null
  const orsVista = p && p.encontrado ? p.ors.filter(o => !ver || o.problema === ver) : []

  return (
    <div>
      <div className="panel">
        <form className="cg-barra" style={{ display: 'flex', flexWrap: 'wrap', gap: 12, alignItems: 'flex-end' }} onSubmit={async e => { e.preventDefault(); const x = q.trim(); if (!x) return; const r = await api.sygBuscar(x).catch(() => []); setSug(r); if (r[0] && !r[0].parecido && (r.length === 1 || r[0].equipo === x.toUpperCase().replace(/[^A-Z0-9]/g, ''))) elegir(r[0].equipo); else if (r.length === 1 && !r[0].parecido) elegir(r[0].equipo); else setSku(x) }}>
          <label style={{ flex: '1 1 280px' }}>Código (SKU) o nombre del producto
            <input className="inp" autoFocus value={q} placeholder="Ej. FORTE750XT, HKS140, bailarina…" onChange={e => setQ(e.target.value)} />
          </label>
          <button className="btn-principal" type="submit">Buscar</button>
          <label>Desde <input className="inp" type="date" value={per.desde} onChange={e => setPer({ ...per, desde: e.target.value })} /></label>
          <label>Hasta <input className="inp" type="date" value={per.hasta} onChange={e => setPer({ ...per, hasta: e.target.value })} /></label>
          <button type="button" className="btn-mini" onClick={() => setPer({ desde: '', hasta: '' })}>Todo el historial</button>
          <button type="button" className="btn-mini" onClick={() => setPer({ desde: hace12m(), hasta: '' })}>Últimos 12 meses</button>
        </form>
        {sug.length > 0 && (sku !== q || !p || !p.encontrado) && (
          <div style={{ marginTop: 8 }}>
            {sug[0].parecido && <p className="an-nota">No hay un código con ese texto. ¿Quisiste decir…?</p>}
            <table className="tabla"><tbody>{sug.map(s => <tr key={s.equipo} className="an-clic" onClick={() => elegir(s.equipo)}><td className="cg-mono"><b>{s.equipo}</b></td><td>{s.nombre}</td><td>{nf(s.ors)} ORs</td></tr>)}</tbody></table>
          </div>)}
      </div>

      <Estado cargando={cargando && !p} error={error} vacio={!sku}>
        {p && !p.encontrado && (
          <div className="panel"><div className="vacio">No hay ORs con el producto “{sku}”.</div>
            {p.sugeridos.length > 0 && <><p className="an-nota">Códigos parecidos:</p><table className="tabla"><tbody>{p.sugeridos.map(s => <tr key={s.equipo} className="an-clic" onClick={() => elegir(s.equipo)}><td className="cg-mono"><b>{s.equipo}</b></td><td>{s.nombre}</td><td>{nf(s.ors)} ORs</td></tr>)}</tbody></table></>}
          </div>)}

        {k && (
          <>
            <div className="panel">
              <div className="panel-titulo" style={{ marginBottom: 4 }}>{p.equipo} {p.catalogo && (p.catalogo.en_catalogo ? <span className="chip chip-ok">en catálogo</span> : <span className="chip" title="Este código no está en el catálogo precargado: posible error de captura">fuera de catálogo</span>)}</div>
              <div>{p.nombre}</div>
              <p className="an-nota">Primera OR: {p.primera_or} · última OR: {p.ultima_or} · periodo mostrado: {p.periodo.desde || 'inicio'} a {p.periodo.hasta || 'hoy'}. {p.aviso_serie}</p>
            </div>
            {k.ors_asignadas === 0 ? <div className="panel"><div className="vacio">Sin ORs en el periodo elegido. Prueba con “Todo el historial”.</div></div> : (
              <>
                <div className="an-kpis">
                  <Kpi titulo="ORs asignadas" valor={nf(k.ors_asignadas)} nota={`${nf(k.atenciones)} atenciones · ${nf(k.canceladas)} canceladas`} heroe />
                  <Kpi titulo="Cerradas / abiertas" valor={`${nf(k.cerradas)} / ${nf(k.abiertas)}`} nota={`tasa de cierre ${pct(k.tasa_cierre)}`} />
                  <Kpi titulo="Días de apertura a cierre" valor={dia(k.dias_prom)} nota={`mediana ${dia(k.dias_mediana)} · 9 de cada 10 en ${dia(k.dias_p90)} o menos · máx. ${dia(k.dias_max)} · el resto de productos: ${dia(k.dias_prom_general)}`} />
                  <Kpi titulo="Fallas de fábrica" valor={pct(k.pct_defecto)} nota={`del total de atenciones del producto · general: ${pct(k.pct_defecto_general)}`} />
                  <Kpi titulo="Lugar por incidencia" valor={k.lugar ? `#${nf(k.lugar)}` : '-'} nota={k.lugar ? `de ${nf(k.de_productos)} productos · clase ${k.clase} (${pct(k.pct_del_total)} de todas las atenciones)` : 'sin atenciones en el periodo'} />
                  <Kpi titulo="Refacciones usadas" valor={nf(k.refacciones_unidades)} unidad="piezas" nota={`${nf(k.refacciones_por_atencion, 1)} por atención · ${peso(k.refacciones_importe)} sin IVA · mano de obra ${peso(k.servicio_importe)}`} />
                </div>
                <div className="an-grid">
                  <TarjetaGrafica titulo="ORs por mes" sub="Por fecha de creación" csv={`syg_${p.equipo}_por_mes`} tabla={{ cols: ['Mes', 'Cerradas', 'Abiertas', 'Canceladas'], filas: p.por_mes.map(m => [m.mes, m.cerrado, m.abierto, m.cancelado]) }}>
                    <Columnas datos={p.por_mes.map(m => ({ etq: m.mes.slice(2), valor: m.cerrado + m.abierto + m.cancelado }))} />
                  </TarjetaGrafica>
                  <TarjetaGrafica titulo="Cuánto tardan en cerrarse" sub="ORs cerradas por rango de días" csv={`syg_${p.equipo}_tiempos`} tabla={{ cols: ['Rango', 'ORs'], filas: p.histograma_dias.map(h => [h.rango, h.ors]) }}>
                    <Columnas datos={p.histograma_dias.map(h => ({ etq: h.rango, valor: h.ors }))} />
                  </TarjetaGrafica>
                </div>

                <div className="panel">
                  <div className="panel-titulo">Tipos de falla (clasificación de la OR) <CsvBtn nombre={`syg_${p.equipo}_fallas`} cols={['Tipo de problema', 'ORs', '% ', 'Días promedio de cierre']} filas={p.causas.map(c => [c.problema, c.ors, c.pct, c.dias_prom ?? ''])} /></div>
                  <table className="tabla"><thead><tr><th>Tipo de problema</th><th>ORs</th><th>%</th><th>Días promedio de cierre</th></tr></thead>
                    <tbody>{p.causas.map(c => <tr key={c.problema} className="an-clic" onClick={() => { setVer(ver === c.problema ? '' : c.problema) }} title="Clic para filtrar la lista de ORs"><td>{c.problema}</td><td>{nf(c.ors)}</td><td>{pct(c.pct)}</td><td>{dia(c.dias_prom)}</td></tr>)}</tbody></table>
                </div>

                <div className="panel">
                  <div className="panel-titulo">Refacciones usadas · {nf(p.refacciones_total)} códigos distintos en {nf(k.ors_con_refacciones)} de {nf(k.atenciones)} atenciones <CsvBtn nombre={`syg_${p.equipo}_refacciones`} cols={['Refacción', 'Descripción', 'Piezas', 'ORs', '% de las atenciones', 'Importe', 'Clase']} filas={p.refacciones.map(x => [x.item, x.descripcion, x.unidades, x.ors, x.pct_atenciones, x.importe, x.clase])} /></div>
                  {p.refacciones.length === 0 ? <div className="vacio">Sin refacciones capturadas en el periodo</div> : (
                    <table className="tabla"><thead><tr><th>Refacción</th><th>Descripción</th><th>Piezas</th><th>ORs</th><th>% de las atenciones</th><th>Importe</th><th>Clase</th></tr></thead>
                      <tbody>{p.refacciones.map(x => <tr key={x.item}><td className="cg-mono">{x.item}</td><td>{x.descripcion}</td><td>{nf(x.unidades, 1)}</td><td>{nf(x.ors)}</td><td>{pct(x.pct_atenciones)}</td><td>{peso(x.importe)}</td><td><span className={'chip' + (x.clase === 'A' ? ' chip-ok' : '')} title="A = el 80 % de las piezas de este producto">{x.clase}</span></td></tr>)}</tbody></table>)}
                  {p.refacciones_total > p.refacciones.length && <p className="an-nota">Se muestran las {p.refacciones.length} primeras de {nf(p.refacciones_total)}.</p>}
                </div>

                {(p.servicios.length > 0 || p.consumibles.length > 0) && (
                  <div className="panel">
                    <div className="panel-titulo">Mano de obra y consumibles</div>
                    {p.servicios.length > 0 && <table className="tabla"><thead><tr><th>Servicio realizado</th><th>ORs</th><th>Importe</th></tr></thead><tbody>{p.servicios.map(x => <tr key={x.item}><td>{x.item}</td><td>{nf(x.ors)}</td><td>{peso(x.importe)}</td></tr>)}</tbody></table>}
                    {p.consumibles.length > 0 && <table className="tabla"><thead><tr><th>Consumible</th><th>Descripción</th><th>Cantidad</th><th>ORs</th></tr></thead><tbody>{p.consumibles.map(x => <tr key={x.item}><td className="cg-mono">{x.item}</td><td>{x.descripcion}</td><td>{nf(x.unidades, 1)}</td><td>{nf(x.ors)}</td></tr>)}</tbody></table>}
                  </div>)}

                {(p.estados.length > 0 || p.clientes.length > 0) && (
                  <div className="an-grid">
                    <TarjetaGrafica titulo="Estados de origen" sub="Dónde se atendió"><Ranking filas={p.estados.map(e => ({ nombre: e.estado, valor: e.ors }))} unidad="ORs" /></TarjetaGrafica>
                    <TarjetaGrafica titulo="Clientes con más ORs" sub="Posibles reincidencias o clientes frecuentes"><Ranking filas={p.clientes.map(e => ({ nombre: e.cliente, valor: e.ors }))} unidad="ORs" /></TarjetaGrafica>
                  </div>)}

                <div className="panel">
                  <div className="panel-titulo">ORs del producto{ver ? ` · ${ver}` : ''} ({nf(orsVista.length)}{p.ors_mostradas < k.ors_asignadas && !ver ? ` de ${nf(k.ors_asignadas)}, las más recientes` : ''}) <CsvBtn nombre={`syg_${p.equipo}_ors`} cols={['OR', 'Creada', 'Cierre', 'Días', 'Estatus', 'Tipo de problema', 'Refacciones y servicio', 'Resolución', 'Estado', 'Cliente']} filas={orsVista.map(o => [o.or, o.creada, o.cierre || '', o.dias ?? '', o.estatus, o.problema, [...o.refacciones.map(x => `${x.item} x${x.cantidad}`), ...o.servicios].join(' | '), o.resolucion, o.estado, o.cliente])} /></div>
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
