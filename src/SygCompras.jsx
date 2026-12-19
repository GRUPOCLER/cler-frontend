// Servicio y Garantía para Compras: cuántas veces se atendió cada producto, qué refacciones se usaron, 80/20 y errores de captura contra los catálogos.
import { useEffect, useState } from 'react'
import * as api from './api'
import SygFicha, { Buscador } from './SygFicha'
import SygTickets from './SygTickets'
import SygPolitica from './SygPolitica'
import { CurvaConcentracion, Cuadrante, MesesApilados, Calor, AlertaCaptura } from './SygGraficas'
import './syg.css'
import CsvBtn from './CsvBtn'
import { Kpi, Ranking, Columnas, TarjetaGrafica, Estado, nf } from './graficas'
import { fechaHora } from './util'

const TABS = [['resumen', 'Panorama'], ['equipos', 'Productos'], ['refacciones', 'Refacciones'], ['pendientes', 'Seguimiento'], ['tickets', 'Tickets Korei'], ['captura', 'Calidad de captura']]
const pct = (v) => (v == null ? '-' : `${nf(v * 100, 1)} %`)
const peso = (v) => (v == null ? '-' : '$' + nf(v, 0))
const Clase = ({ c }) => <span className={'chip' + (c === 'A' ? ' chip-ok' : '')} title={c === 'A' ? 'Dentro del 80 % de la incidencia' : c === 'B' ? 'Del 80 al 95 %' : 'Último 5 %'}>{c}</span>
const Tend = ({ v }) => { const m = Math.max(1, ...v); return <span className="cg-mono" title={v.join(' · ')}>{v.map((x, i) => <span key={i} style={{ display: 'inline-block', width: 5, marginRight: 1, height: 3 + 12 * x / m, background: 'var(--chart-1)', verticalAlign: 'bottom' }} />)}</span> }

function Carga({ estado, alCargar, toast, puedeCargar }) {
  const [subiendo, setSubiendo] = useState(false)
  const [res, setRes] = useState(null)
  async function subir(e) {
    const f = e.target.files[0]; e.target.value = ''
    if (!f) return
    setSubiendo(true)
    try { const r = await api.sygCargar(f); setRes(r); toast && toast(`Base cargada: ${nf(r.ors)} ORs`, 'ok'); alCargar() }
    catch (err) { toast && toast(err.message || 'No se pudo cargar', 'error') }
    finally { setSubiendo(false) }
  }
  const cal = (res && res.calidad) || (estado && estado.calidad)
  const NOM = { filas_sin_id_o_totales_descartadas: 'Renglones de total, vacíos o notas (descartados)', renglones_duplicados_descartados: 'Renglones duplicados (descartados)',
    renglones_de_servicio_guardados_aparte: 'Renglones de mano de obra (su "Cantidad" va en pesos): se muestran como servicio, no como piezas', insumos_de_taller_reclasificados_a_consumible: 'Thinner, pintura, aceite, etc. clasificados como refacción (pasados a consumibles)',
    servicios_o_genericos_que_no_son_refaccion: 'Servicios o genéricos (material de consumo, capacitación) clasificados como refacción', piezas_invalidas_tomadas_como_1: 'Equipos recibidos con un folio, fracción o texto en vez de número (tomados como 1)',
    or_sin_tipo_de_problema: 'ORs sin tipo de problema', or_sin_equipo: 'ORs sin equipo', renglones_sin_importe: 'Renglones de refacción sin importe', renglones_sin_cantidad_tomados_como_1: 'Renglones sin cantidad (tomados como 1)',
    cantidades_atipicas_mayores_a_100: 'Refacciones con cantidad mayor a 100 (revisar)', codigos_con_varias_descripciones: 'Códigos con más de una descripción (se usa la más frecuente)', renglones_cantidad_cero_o_negativa: 'Renglones con cantidad cero o negativa (tomados como 1)' }
  return (
    <>
      <div className="sg-base">
        {estado && estado.cargada
          ? <span title={estado.archivo}><b>{nf(estado.ors)}</b> ORs · base del {fechaHora(estado.en)}</span>
          : <span>Aún no se carga la base (Excel, hoja "ors")</span>}
        {puedeCargar
          ? <label className="btn-sec">{subiendo ? 'Cargando…' : estado && estado.cargada ? 'Actualizar base' : 'Cargar Excel'}<input type="file" accept=".xlsx" hidden disabled={subiendo} onChange={subir} /></label>
          : <span>Solo un gerente o el administrador carga la base</span>}
      </div>
      {cal && cal.conteos && Object.keys(cal.conteos).length > 0 && (
        <details style={{ flexBasis: '100%' }}><summary className="an-nota" style={{ cursor: 'pointer' }}>Lo que se corrigió o marcó al cargar la base</summary>
          <table className="tabla"><thead><tr><th>Corrección</th><th>Renglones</th><th>Ejemplos</th></tr></thead>
            <tbody>{Object.entries(cal.conteos).filter(([, n]) => n > 0).map(([k, n]) => <tr key={k}><td>{NOM[k] || k}</td><td>{nf(n)}</td><td className="an-nota">{((cal.ejemplos || {})[k] || []).join(' · ')}</td></tr>)}</tbody></table>
        </details>)}
    </>
  )
}

const hoyISO = (dd = 0) => { const d = new Date(); d.setDate(d.getDate() - dd); return d.toISOString().slice(0, 10) }
const PERIODOS = [['6 meses', () => ({ desde: hoyISO(182), hasta: '' })], ['12 meses', () => ({ desde: hoyISO(365), hasta: '' })], ['Este año', () => ({ desde: `${new Date().getFullYear()}-01-01`, hasta: '' })], ['Todo', () => ({ desde: '2000-01-01', hasta: '' })]]
const PERFILES = [['Falla de fábrica recurrente', 'rojo', '⚠'], ['Reparación lenta', '', '⏱'], ['Al alza', '', '↗'], ['Con ORs abiertas', '', '•']]

const Seccion = ({ n, titulo, sub }) => <div className="sg-sec"><span>{n}</span><h3>{titulo}</h3>{sub && <small>{sub}</small>}</div>

export default function SygCompras({ toast }) {
  const [tab, setTab] = useState('resumen')
  const [estado, setEstado] = useState(null)
  const [f, setF] = useState({ desde: '', hasta: '', area: '', problema: '', fallas: false })
  const [r, setR] = useState(null)
  const [cargando, setCargando] = useState(false)
  const [error, setError] = useState('')
  const [val, setVal] = useState(null)
  const [sku, setSku] = useState('')
  const [perfil, setPerfil] = useState('')
  const [limEq, setLimEq] = useState(25)
  const [soloAlerta, setSoloAlerta] = useState(false)
  const [limPend, setLimPend] = useState(25)
  const puedeCargar = ['admin', 'gerente'].includes(api.rolEn('compras_syg'))

  const leerEstado = () => api.sygEstado().then(setEstado).catch(e => setError(e.message))
  useEffect(() => { leerEstado() }, [])
  useEffect(() => {
    if (!estado || !estado.cargada) return
    setCargando(true); setError('')
    api.sygResumen(f).then(x => { setR(x); if (!f.desde && x.periodo) setF(a => ({ ...a, desde: x.periodo.desde, hasta: x.periodo.hasta })) })
      .catch(e => setError(e.message)).finally(() => setCargando(false))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [estado && estado.id, estado && estado.en, f.desde, f.hasta, f.area, f.problema, f.fallas])
  useEffect(() => { setVal(null) }, [estado && estado.en])
  useEffect(() => { if (tab === 'captura' && estado && estado.cargada && !val) api.sygValidacion().then(setVal).catch(e => setVal({ error: e.message })) }, [tab, estado, val])
  const abrirEquipo = (x) => { setSku(x); setTab('ficha'); window.scrollTo({ top: 0, behavior: 'smooth' }) }
  const k = r && r.kpis
  const cuenta = (t) => (r ? r.equipos.filter(e => e.perfil.includes(t)).length : 0)
  const verPerfil = (t) => { setPerfil(t); setTab('equipos') }
  const revisar = (x) => (x.revisar || []).join(' | ')
  const verAlertas = () => { setSoloAlerta(true); setTab('refacciones') }
  const tabs = [...TABS.slice(0, 4), ['ficha', sku ? `Ficha · ${sku}` : 'Ficha de producto'], TABS[4], TABS[5]]
  const conFiltros = ['resumen', 'equipos', 'refacciones', 'pendientes'].includes(tab)
  const periodoActivo = PERIODOS.findIndex(([, g]) => { const p = g(); return p.desde === f.desde && !f.hasta })
  const promMes = r && r.por_mes.length ? Math.round(k.ors / r.por_mes.length) : 0
  const xyz = r ? ['X', 'Y', 'Z'].map(l => [l, r.refacciones.filter(x => x.xyz === l).length]) : []

  return (
    <div className="contenedor sg">
      <div className="sg-head">
        <Buscador onElegir={abrirEquipo} />
        <Carga estado={estado} alCargar={() => { setR(null); leerEstado() }} toast={toast} puedeCargar={puedeCargar} />
      </div>

      {estado && estado.cargada && (
        <>
          <nav className="sg-tabs" aria-label="Secciones del reporte">{tabs.map(([id, t]) => <button key={id} type="button" className={tab === id ? 'on' : ''} onClick={() => setTab(id)}>{t}</button>)}</nav>

          {conFiltros && (
            <form className="sg-filtros" onSubmit={e => e.preventDefault()}>
              <div className="sg-seg" role="group" aria-label="Periodo">{PERIODOS.map(([t, g], i) => <button key={t} type="button" className={periodoActivo === i ? 'on' : ''} onClick={() => setF({ ...f, ...g() })}>{t}</button>)}</div>
              <label>Desde <input className="inp" type="date" value={f.desde} onChange={e => setF({ ...f, desde: e.target.value })} /></label>
              <label>Hasta <input className="inp" type="date" value={f.hasta} onChange={e => setF({ ...f, hasta: e.target.value })} /></label>
              <label>Área <select className="inp" value={f.area} onChange={e => setF({ ...f, area: e.target.value })}><option value="">Todas</option>{(r ? r.areas : []).map(a => <option key={a}>{a}</option>)}</select></label>
              <label>Tipo de problema <select className="inp" value={f.problema} disabled={f.fallas} onChange={e => setF({ ...f, problema: e.target.value })}><option value="">Todos</option>{(r ? r.problemas : []).map(a => <option key={a}>{a}</option>)}</select></label>
              <label style={{ flexDirection: 'row', alignItems: 'center', gap: 6, color: 'var(--ink)', paddingBottom: 8 }} title="Excluye rehabilitación, ensamble, devoluciones, atención en sitio, etc.: solo lo que fue una falla del producto"><input type="checkbox" checked={f.fallas} onChange={e => setF({ ...f, fallas: e.target.checked })} /> Solo fallas del producto</label>
              {cargando && <span className="an-nota">Actualizando…</span>}
            </form>)}

          {tab === 'ficha' && <SygFicha sku={sku} populares={r ? r.equipos.slice(0, 8) : []} onElegir={abrirEquipo} />}

          {conFiltros && (
            <Estado cargando={cargando && !r} error={error} vacio={r && r.vacio}>
              {r && !r.vacio && tab === 'resumen' && (
                <>
                  <div className="sg-hero">
                    <div className="panel-titulo" style={{ marginBottom: 6 }}>Lo que dice la base · {r.periodo.desde} a {r.periodo.hasta}</div>
                    <p>
                      Se recibieron <b>{nf(k.ors)} órdenes</b> ({nf(k.cerradas)} cerradas, {nf(k.abiertas)} abiertas, {nf(k.canceladas)} canceladas). La mitad se cierra en <b>{nf(k.dias_mediana)} días</b> o menos y 9 de cada 10 en {nf(k.dias_p90)}; solo {pct(k.pct_cerradas_30d)} cierra dentro de 30 días.{' '}
                      <b>{pct(k.pct_defecto)}</b> de las atenciones fueron defecto de fábrica y <b>{nf(r.equipos_80)} de {nf(k.equipos_distintos)} productos</b> concentran el 80 % de las atenciones.
                    </p>
                    <div className="sg-chips">
                      {k.abiertas_mas_90d > 0 && <button type="button" className="sg-alerta rojo" onClick={() => setTab('pendientes')}>⚠ {nf(k.abiertas_mas_90d)} ORs llevan más de 90 días abiertas</button>}
                      {PERFILES.slice(0, 3).map(([t, c, ic]) => cuenta(t) > 0 && <button key={t} type="button" className={'sg-alerta ' + c} onClick={() => verPerfil(t)}>{ic} {nf(cuenta(t))} productos: {t.toLowerCase()}</button>)}
                    </div>
                  </div>

                  <Seccion n="1" titulo="¿Cuánto trabajo entra?" sub={`unas ${nf(promMes)} órdenes al mes`} />
                  <div className="sg-grid">
                    <div className="sg-c2"><TarjetaGrafica titulo="Órdenes por mes" sub="Por fecha de creación y estatus actual" csv="syg_ordenes_por_mes" tabla={{ cols: ['Mes', 'Cerradas', 'Abiertas', 'Canceladas'], filas: r.por_mes.map(m => [m.mes, m.cerrado, m.abierto, m.cancelado]) }}><MesesApilados meses={r.por_mes} /></TarjetaGrafica></div>
                    <TarjetaGrafica titulo={`${r.causas[0].problema.charAt(0) + r.causas[0].problema.slice(1).toLowerCase()}: ${pct(r.causas[0].pct)} de las órdenes`} sub="Motivo de la atención (tipo de problema capturado)" csv="syg_motivos" tabla={{ cols: ['Motivo', 'ORs', '% del total'], filas: r.causas.map(c => [c.problema, c.ors, nf(c.pct * 100, 1)]) }}>
                      <Ranking filas={r.causas.slice(0, 8).map(c => ({ nombre: c.problema, valor: c.ors, nota: pct(c.pct) }))} unidad="ORs" />
                    </TarjetaGrafica>
                  </div>

                  <Seccion n="2" titulo="¿Qué tan rápido las resolvemos?" />
                  <div className="sg-kpis">
                    <Kpi titulo="Tasa de cierre" valor={pct(k.tasa_cierre)} nota="cerradas / (total - canceladas)" heroe />
                    <Kpi titulo="Mediana de días" valor={nf(k.dias_mediana)} nota={`promedio ${k.dias_prom == null ? '-' : nf(k.dias_prom, 1)}: lo jalan pocas ORs muy largas`} />
                    <Kpi titulo="9 de cada 10 en" valor={nf(k.dias_p90)} unidad="días" nota="el 10 % más lento tarda más" />
                    <Kpi titulo="Cerradas en 30 días o menos" valor={pct(k.pct_cerradas_30d)} nota="de las ORs cerradas" />
                    <Kpi titulo="Abiertas más de 90 días" valor={nf(k.abiertas_mas_90d)} nota="ver Seguimiento" />
                  </div>
                  <div className="sg-grid dos">
                    <TarjetaGrafica titulo="Cuánto tardan en cerrarse" sub="ORs cerradas por rango de días" csv="syg_tiempos_de_cierre" tabla={{ cols: ['Rango (días)', 'ORs'], filas: r.histograma_dias.map(h => [h.rango, h.ors]) }}>
                      <Columnas datos={r.histograma_dias.map(h => ({ etq: h.rango, valor: h.ors }))} />
                    </TarjetaGrafica>
                    <div><TarjetaGrafica titulo="Días promedio de cierre por mes" sub="Solo ORs cerradas: los meses recientes se ven rápidos porque las lentas siguen abiertas" csv="syg_dias_de_cierre_por_mes" tabla={{ cols: ['Mes', 'Días promedio'], filas: r.por_mes.map(m => [m.mes, m.dias_prom ?? '']) }}>
                      <Columnas datos={r.por_mes.filter(m => m.dias_prom != null).map(m => ({ etq: m.mes.slice(2), valor: m.dias_prom }))} />
                    </TarjetaGrafica></div>
                  </div>

                  <Seccion n="3" titulo="¿Dónde se concentra el problema?" sub="la tasa por unidades vendidas no se puede calcular: la base no trae ventas" />
                  <div className="sg-grid">
                    <TarjetaGrafica titulo={`${pct(r.equipos_pct_80)} de los productos hacen el 80 % de las atenciones`} sub="Curva de concentración (80/20)">
                      <CurvaConcentracion curva={r.curva_equipos} n80={r.equipos_80} />
                    </TarjetaGrafica>
                    <div className="sg-c2"><TarjetaGrafica titulo="¿Qué productos atender primero?" sub="Volumen de atenciones contra % de defecto de fábrica">
                      <Cuadrante equipos={r.equipos} onClick={abrirEquipo} />
                    </TarjetaGrafica></div>
                    <div className="sg-c2"><TarjetaGrafica titulo="Los 12 productos con más atenciones, mes a mes" sub="Más oscuro = más órdenes · clic en el nombre para abrir su ficha" csv="syg_top12_por_mes" tabla={{ cols: ['Producto', ...r.meses_tendencia], filas: r.equipos.slice(0, 12).map(e => [e.equipo, ...e.tendencia]) }}>
                      <Calor cols={r.meses_tendencia} filas={r.equipos.slice(0, 12).map(e => ({ nombre: e.equipo, titulo: e.nombre, valores: e.tendencia }))} onClick={abrirEquipo} />
                    </TarjetaGrafica></div>
                    <TarjetaGrafica titulo="Productos con más atenciones" sub="Clic para abrir su ficha" csv="syg_top_productos" tabla={{ cols: ['Producto', 'Atenciones', '% defecto de fábrica', 'Días de cierre'], filas: r.equipos.slice(0, 10).map(e => [e.equipo, e.atenciones, nf(e.pct_defecto * 100, 1), e.dias_prom ?? '']) }}>
                      <Ranking filas={r.equipos.slice(0, 10).map(e => ({ nombre: e.equipo, valor: e.atenciones, nota: pct(e.pct_defecto) + ' fábrica' }))} unidad="ORs" onClick={x => abrirEquipo(x.nombre)} />
                    </TarjetaGrafica>
                  </div>

                  <Seccion n="4" titulo="¿Qué necesita Compras?" />
                  <div className="sg-kpis">
                    <Kpi titulo="Refacciones usadas" valor={nf(k.refacciones_unidades)} unidad="piezas" nota={`${nf(k.refacciones_distintas)} códigos · ${peso(k.refacciones_importe)} sin IVA`} heroe />
                    <Kpi titulo="Códigos que hacen el 80 %" valor={nf(r.refacciones_80)} nota={`de ${nf(r.refacciones_total)} códigos distintos`} />
                    {k.refs_con_alerta > 0 && <button type="button" className="sg-kpi-btn" onClick={verAlertas} title="Siguen contando en todas las cifras; solo hay que validar su captura"><Kpi titulo="⚠ Refacciones por revisar" valor={nf(k.refs_con_alerta)} nota={`códigos con la captura dudosa (${pct(k.pct_piezas_con_alerta)} de las piezas) · clic para verlos`} /></button>}
                  </div>
                  <div className="sg-grid">
                    <div className="sg-c2"><TarjetaGrafica titulo="Refacciones más usadas" sub="Piezas en el periodo" csv="syg_top_refacciones" tabla={{ cols: ['Refacción', 'Descripción', 'Piezas', 'Importe', 'Revisar captura'], filas: r.refacciones.slice(0, 10).map(x => [x.item, x.descripcion, x.unidades, x.importe, revisar(x)]) }}>
                      <Ranking filas={r.refacciones.slice(0, 10).map(x => ({ nombre: x.item, valor: x.unidades, nota: (x.revisar && x.revisar.length ? '⚠ revisar captura · ' : '') + x.descripcion }))} unidad="pzas" />
                    </TarjetaGrafica></div>
                    <TarjetaGrafica titulo={`${nf(r.refacciones_80)} códigos hacen el 80 % de las piezas`} sub="Curva de concentración de refacciones">
                      <CurvaConcentracion curva={r.curva_refacciones} n80={r.refacciones_80} unidadX="refacciones" unidadY="piezas" />
                    </TarjetaGrafica>
                  </div>
                  {r.consumibles.length > 0 && <div className="panel"><div className="panel-titulo">Consumibles e insumos de taller (aceite, anticongelante, pintura…) <CsvBtn nombre="syg_consumibles" cols={['Código', 'Descripción', 'Cantidad', 'ORs', 'Importe']} filas={r.consumibles.map(c => [c.item, c.descripcion, c.unidades, c.ors, c.importe])} /></div>
                    <table className="tabla"><thead><tr><th>Código</th><th>Descripción</th><th>Cantidad</th><th>ORs</th><th>Importe</th></tr></thead><tbody>{r.consumibles.map(c => <tr key={c.item}><td className="cg-mono">{c.item}</td><td>{c.descripcion}</td><td>{nf(c.unidades, 1)}</td><td>{nf(c.ors)}</td><td>{peso(c.importe)}</td></tr>)}</tbody></table></div>}
                </>
              )}

              {r && !r.vacio && tab === 'equipos' && (
                <div className="panel">
                  <div className="panel-titulo">Productos por número de atenciones · {nf(r.equipos_80)} de {nf(r.equipos_total)} ({pct(r.equipos_pct_80)}) concentran el 80 %</div>
                  <p className="an-nota">Una atención = una OR no cancelada del producto. Clase A = el 80 % de las atenciones. Clic en un producto para abrir su ficha.</p>
                  <div className="sg-chips" style={{ margin: '8px 0' }}>
                    <button type="button" className="sg-alerta" style={{ background: !perfil ? 'var(--primary)' : '', color: !perfil ? '#fff' : '' }} onClick={() => setPerfil('')}>Todos ({nf(r.equipos.length)})</button>
                    {PERFILES.map(([t, c, ic]) => <button key={t} type="button" className={'sg-alerta ' + c} style={perfil === t ? { outline: '2px solid var(--ink)' } : null} onClick={() => setPerfil(perfil === t ? '' : t)}>{ic} {t} ({nf(cuenta(t))})</button>)}
                    <button className="btn-mini" onClick={() => api.sygExportar('equipos', f)}>Descargar CSV completo</button>
                  </div>
                  <details><summary className="an-nota" style={{ cursor: 'pointer' }}>¿Cómo se asigna cada perfil?</summary>
                    <p className="an-nota"><b>Falla de fábrica recurrente</b>: clase A y 50 % o más de sus ORs son defecto de fábrica · <b>Reparación lenta</b>: 5+ atenciones y días de cierre 1.5 veces el promedio general · <b>Al alza</b>: 5+ ORs en los últimos 3 meses y 1.5 veces las 3 anteriores · <b>Con ORs abiertas</b>: 3 o más abiertas.</p></details>
                  <table className="tabla">
                    <thead><tr><th>Producto</th><th>Atenciones</th><th style={{ whiteSpace: 'nowrap' }}>% / acum.</th><th>Clase</th><th>% defecto de fábrica</th><th>Días de cierre</th><th>Refacciones (pzas)</th><th>Por atención</th><th>Refacción principal</th><th>Últimos 6 meses</th><th>Perfil</th></tr></thead>
                    <tbody>{r.equipos.filter(e => !perfil || e.perfil.includes(perfil)).slice(0, limEq).map(e => (
                      <tr key={e.equipo} className="an-clic" onClick={() => abrirEquipo(e.equipo)}>
                        <td><b>{e.equipo}</b><div className="an-nota">{e.nombre}</div></td><td>{nf(e.atenciones)}</td><td style={{ whiteSpace: 'nowrap' }}>{pct(e.pct)} / {pct(e.acum)}</td><td><Clase c={e.clase} /></td><td>{pct(e.pct_defecto)}</td>
                        <td>{e.dias_prom == null ? '-' : nf(e.dias_prom, 1)}</td><td>{nf(e.refacciones_unidades)}</td><td>{nf(e.refacciones_por_atencion, 1)}</td><td className="cg-mono">{e.refaccion_principal || '-'}</td><td><Tend v={e.tendencia} /></td><td>{e.perfil.map(t => <span key={t} className="sg-perfil">{t}</span>)}</td></tr>))}</tbody>
                  </table>
                  {r.equipos.filter(e => !perfil || e.perfil.includes(perfil)).length > limEq && <button type="button" className="btn-mini" style={{ marginTop: 8 }} onClick={() => setLimEq(limEq + 50)}>Ver más productos</button>}
                </div>
              )}

              {r && !r.vacio && tab === 'refacciones' && (
                <>
                  <div className="sg-grid dos">
                    <TarjetaGrafica titulo={`${nf(r.refacciones_80)} de ${nf(r.refacciones_total)} códigos hacen el 80 % de las piezas`} sub="Curva de concentración"><CurvaConcentracion curva={r.curva_refacciones} n80={r.refacciones_80} unidadX="refacciones" unidadY="piezas" /></TarjetaGrafica>
                    <div className="panel" style={{ margin: 0 }}>
                      <div className="panel-titulo">Captura por revisar</div>
                      <p style={{ margin: '4px 0 8px' }}><b>{nf(k.refs_con_alerta)}</b> de {nf(r.refacciones_total)} códigos ({pct(k.pct_piezas_con_alerta)} de las piezas) traen algo raro en su captura. <b>Siguen sumando en todas las cifras</b>; la insignia <AlertaCaptura motivos={['ejemplo']} /> indica qué validar.</p>
                      <label style={{ display: 'flex', gap: 6, alignItems: 'center' }}><input type="checkbox" checked={soloAlerta} onChange={e => setSoloAlerta(e.target.checked)} /> Ver solo las que tienen alerta</label>
                      <div className="panel-titulo" style={{ marginTop: 14 }}>Regularidad del consumo (X / Y / Z)</div>
                      <p className="an-nota">Qué tan parejo es el consumo mes a mes en {r.meses_xyz} meses, sobre las 200 refacciones más usadas.</p>
                      <Ranking filas={xyz.map(([l, n]) => ({ nombre: l === 'X' ? 'X · estable' : l === 'Y' ? 'Y · variable' : 'Z · irregular', valor: n }))} unidad="códigos" enfasis={3} />
                    </div>
                  </div>
                  <div className="panel">
                    <div className="panel-titulo">Refacciones principales de los {nf(r.equipos_80)} productos del 80 % <CsvBtn nombre="syg_refacciones_productos_A" cols={['Refacción', 'Descripción', 'Piezas', 'ORs', 'Importe', 'Clase', 'Productos', 'Revisar captura']} filas={r.refacciones_de_equipos_a.map(x => [x.item, x.descripcion, x.unidades, x.ors, x.importe, x.clase, x.equipos, revisar(x)])} /></div>
                    <p className="an-nota">Lo que más se consume al atender los productos con más incidencia: es lo que conviene tener disponible primero.</p>
                    <table className="tabla"><thead><tr><th>Refacción</th><th>Descripción</th><th>Piezas</th><th>ORs</th><th>Importe</th><th>% / acum.</th><th>Clase</th><th>Productos</th></tr></thead>
                      <tbody>{r.refacciones_de_equipos_a.filter(x => !soloAlerta || (x.revisar || []).length).slice(0, 40).map(x => <tr key={x.item}><td className="cg-mono">{x.item}<div><AlertaCaptura motivos={x.revisar} /></div></td><td>{x.descripcion}</td><td>{nf(x.unidades, 1)}</td><td>{nf(x.ors)}</td><td>{peso(x.importe)}</td><td>{pct(x.pct)} / {pct(x.acum)}</td><td><Clase c={x.clase} /></td><td>{x.equipos}</td></tr>)}</tbody></table>
                  </div>
                  <div className="panel">
                    <div className="panel-titulo">Todas las refacciones <button className="btn-mini" onClick={() => api.sygExportar('refacciones', f)}>Descargar CSV completo</button></div>
                    <p className="an-nota">Clase A/B/C = peso en piezas (80 / 95 / 100 %). Consumo X/Y/Z = regularidad mensual: X estable, Y variable, Z irregular.</p>
                    <table className="tabla"><thead><tr><th>Refacción</th><th>Descripción</th><th>Piezas</th><th>ORs</th><th>Productos</th><th>Importe</th><th>Precio unit.</th><th>Clase</th><th>Consumo</th><th>% defecto</th><th>Últimos 6 meses</th><th>Producto principal</th></tr></thead>
                      <tbody>{r.refacciones.filter(x => !soloAlerta || (x.revisar || []).length).slice(0, 100).map(x => <tr key={x.item}><td className="cg-mono">{x.item}<div><AlertaCaptura motivos={x.revisar} /></div></td><td>{x.descripcion}</td><td>{nf(x.unidades, 1)}</td><td>{nf(x.ors)}</td><td>{nf(x.equipos)}</td><td>{peso(x.importe)}</td><td>{x.precio_unit == null ? '-' : '$' + nf(x.precio_unit, 2)}</td><td><Clase c={x.clase} /></td><td><span className="chip" title={x.xyz === 'X' ? 'Estable: consumo parejo cada mes' : x.xyz === 'Y' ? 'Variable' : 'Irregular: se consume a golpes'}>{x.xyz}</span></td><td>{pct(x.pct_defecto)}</td><td><Tend v={x.tendencia} /></td><td className="an-clic" onClick={() => abrirEquipo(x.equipo_principal)}>{x.equipo_principal}</td></tr>)}</tbody></table>
                    {r.refacciones.length >= 100 && <p className="an-nota">Se muestran las 100 primeras; el CSV trae hasta 200.</p>}
                  </div>
                </>
              )}

              {r && !r.vacio && tab === 'pendientes' && (
                <>
                  <div className="sg-kpis">
                    <Kpi titulo="ORs abiertas" valor={nf(r.pendientes_total)} nota="no cerradas ni canceladas en el periodo" heroe />
                    <Kpi titulo="Abiertas más de 90 días" valor={nf(k.abiertas_mas_90d)} nota="las que más urge revisar" />
                  </div>
                  <div className="sg-grid dos">
                    <TarjetaGrafica titulo="En qué etapa están" sub="Estatus de las ORs abiertas"><Ranking filas={Object.entries(r.pendientes_por_estatus).map(([e, n]) => ({ nombre: e, valor: n }))} unidad="ORs" enfasis={1} /></TarjetaGrafica>
                    <TarjetaGrafica titulo="Demanda inmediata de refacciones" sub="Piezas de las ORs abiertas" csv="syg_demanda_inmediata" tabla={{ cols: ['Refacción', 'Descripción', 'Piezas', 'ORs', 'Revisar captura'], filas: r.pendientes_refacciones.map(x => [x.item, x.descripcion, x.unidades, x.ors, revisar(x)]) }}>
                      {r.pendientes_refacciones.length === 0 ? <div className="sg-vacio">Las ORs abiertas no traen refacciones capturadas</div> : <Ranking filas={r.pendientes_refacciones.slice(0, 8).map(x => ({ nombre: x.item, valor: x.unidades, nota: (x.revisar && x.revisar.length ? '⚠ revisar captura · ' : '') + x.descripcion }))} unidad="pzas" />}
                    </TarjetaGrafica>
                  </div>
                  <div className="panel"><div className="panel-titulo">ORs abiertas, de la más antigua a la más reciente <CsvBtn nombre="syg_ors_abiertas" cols={['OR', 'Producto', 'Estatus', 'Motivo', 'Días abierta', 'Refacciones']} filas={r.pendientes.map(p => [p.or, p.equipo, p.estatus, p.problema, p.dias_abierta, p.refacciones.map(x => `${x.item} x${x.cantidad}`).join(' | ')])} /></div>
                    <table className="tabla"><thead><tr><th>OR</th><th>Producto</th><th>Estatus</th><th>Motivo</th><th>Días abierta</th><th>Refacciones</th></tr></thead>
                      <tbody>{r.pendientes.slice(0, limPend).map(p => <tr key={p.or}><td>{p.or}</td><td className="an-clic" onClick={() => abrirEquipo(p.equipo)}><b>{p.equipo}</b></td><td>{p.estatus}</td><td>{p.problema}</td><td style={p.dias_abierta > 90 ? { color: 'var(--danger)', fontWeight: 700 } : null}>{nf(p.dias_abierta)}</td><td className="an-nota">{p.refacciones.map(x => `${x.item} ×${nf(x.cantidad, 0)}`).join(' · ') || '-'}</td></tr>)}</tbody></table>
                    {r.pendientes.length > limPend && <button type="button" className="btn-mini" style={{ marginTop: 8 }} onClick={() => setLimPend(limPend + 50)}>Ver más ORs</button>}
                    {r.pendientes_total > 100 && <p className="an-nota">La lista trae las 100 más antiguas de {nf(r.pendientes_total)}; el CSV incluye esas 100.</p>}
                  </div>
                </>
              )}
            </Estado>)}

          {tab === 'tickets' && <SygTickets puedeCargar={puedeCargar} toast={toast} hayOrs={!!(estado && estado.cargada)} />}

          {tab === 'captura' && <SygPolitica estadoEn={estado && estado.en} />}

          {tab === 'captura' && (
            <div className="panel">
              <div className="panel-titulo">Errores de captura contra los catálogos del sistema</div>
              {!val ? <div className="an-estado"><div className="an-carga" /> Comparando…</div> : val.error ? <div className="an-estado an-estado--error">{val.error}</div> : val.sin_catalogos || val.catalogos.equipos < 20 || val.catalogos.refacciones < 20 ? <p className="an-nota">Los catálogos precargados están vacíos o incompletos ({val.catalogos ? `${nf(val.catalogos.equipos)} equipos y ${nf(val.catalogos.refacciones)} refacciones` : 'sin datos'}); comparar así marcaría casi todo como error. Carga primero el Catálogo de Pesos y Medidas y el maestro de refacciones.</p> : (
                <>
                  <p className="an-nota">Catálogos: {nf(val.catalogos.equipos)} equipos y {nf(val.catalogos.refacciones)} refacciones. Productos fuera de catálogo: <b>{val.resumen.equipos_fuera}</b> de {nf(val.resumen.equipos_revisados)} · refacciones fuera: <b>{nf(val.resumen.refacciones_fuera)}</b> de {nf(val.resumen.refacciones_revisadas)} · descripciones distintas: <b>{nf(val.resumen.descripciones_distintas)}</b>.</p>
                  <div className="panel-titulo">Productos capturados que no están en el catálogo de maquinaria <CsvBtn nombre="syg_productos_fuera_de_catalogo" cols={['Código', 'ORs', 'Sugerido']} filas={val.equipos_fuera_de_catalogo.map(e => [e.codigo, e.ors, e.sugerido || ''])} /></div>
                  <table className="tabla"><thead><tr><th>Código capturado</th><th>ORs</th><th>¿Quisieron decir?</th></tr></thead><tbody>{val.equipos_fuera_de_catalogo.map(e => <tr key={e.codigo}><td className="cg-mono">{e.codigo}</td><td>{nf(e.ors)}</td><td>{e.sugerido ? <><b className="cg-mono">{e.sugerido}</b> <span className="an-nota">{e.descripcion_sugerida}</span></> : <span className="an-nota">sin parecido</span>}</td></tr>)}</tbody></table>
                  <div className="panel-titulo">Refacciones capturadas que no están en el catálogo de refacciones <CsvBtn nombre="syg_refacciones_fuera_de_catalogo" cols={['Código', 'Descripción', 'ORs', 'Piezas', 'Sugerido']} filas={val.refacciones_fuera_de_catalogo.map(e => [e.codigo, e.descripcion, e.ors, e.unidades, e.sugerido || ''])} /></div>
                  <table className="tabla"><thead><tr><th>Código</th><th>Descripción capturada</th><th>ORs</th><th>Piezas</th><th>¿Quisieron decir?</th></tr></thead><tbody>{val.refacciones_fuera_de_catalogo.map(e => <tr key={e.codigo}><td className="cg-mono">{e.codigo}</td><td>{e.descripcion}</td><td>{nf(e.ors)}</td><td>{nf(e.unidades, 1)}</td><td>{e.sugerido ? <><b className="cg-mono">{e.sugerido}</b> <span className="an-nota">{e.descripcion_sugerida}</span></> : <span className="an-nota">sin parecido</span>}</td></tr>)}</tbody></table>
                  <div className="panel-titulo">Refacciones con descripción distinta a la del catálogo <CsvBtn nombre="syg_descripciones_distintas" cols={['Código', 'Capturada', 'Catálogo', 'ORs']} filas={val.descripcion_distinta.map(e => [e.codigo, e.capturada, e.catalogo, e.ors])} /></div>
                  <table className="tabla"><thead><tr><th>Código</th><th>Capturada</th><th>Catálogo</th><th>ORs</th></tr></thead><tbody>{val.descripcion_distinta.map(e => <tr key={e.codigo}><td className="cg-mono">{e.codigo}</td><td>{e.capturada}</td><td>{e.catalogo}</td><td>{nf(e.ors)}</td></tr>)}</tbody></table>
                </>)}
            </div>
          )}
        </>
      )}
    </div>
  )
}
