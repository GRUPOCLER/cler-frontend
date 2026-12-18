// Servicio y Garantía para Compras: cuántas veces se atendió cada producto, qué refacciones se usaron, 80/20 y errores de captura contra los catálogos.
import { useEffect, useState } from 'react'
import * as api from './api'
import { Kpi, Ranking, Columnas, TarjetaGrafica, Estado, nf } from './graficas'
import { fechaHora } from './util'

const TABS = [['resumen', 'Resumen'], ['equipos', 'Productos 80/20'], ['refacciones', 'Refacciones 80/20'], ['pendientes', 'Pendientes'], ['captura', 'Errores de captura']]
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
    renglones_de_servicio_fuera_del_reporte: 'Renglones de mano de obra (su "Cantidad" va en pesos; fuera del conteo de piezas)', insumos_de_taller_reclasificados_a_consumible: 'Thinner, pintura, aceite, etc. clasificados como refacción (pasados a consumibles)',
    servicios_o_genericos_que_no_son_refaccion: 'Servicios o genéricos (material de consumo, capacitación) clasificados como refacción', piezas_invalidas_tomadas_como_1: 'Equipos recibidos con un folio, fracción o texto en vez de número (tomados como 1)',
    or_sin_tipo_de_problema: 'ORs sin tipo de problema', or_sin_equipo: 'ORs sin equipo', renglones_sin_importe: 'Renglones de refacción sin importe', renglones_sin_cantidad_tomados_como_1: 'Renglones sin cantidad (tomados como 1)',
    cantidades_atipicas_mayores_a_100: 'Refacciones con cantidad mayor a 100 (revisar)', codigos_con_varias_descripciones: 'Códigos con más de una descripción (se usa la más frecuente)', renglones_cantidad_cero_o_negativa: 'Renglones con cantidad cero o negativa (tomados como 1)' }
  return (
    <div className="panel">
      <div className="panel-titulo">Base de ORs de Servicio y Garantía</div>
      {estado && estado.cargada
        ? <p className="an-nota">Cargada: <b>{estado.archivo}</b> · {nf(estado.ors)} ORs · {nf(estado.filas)} renglones · por {estado.por} el {fechaHora(estado.en)}</p>
        : <p className="an-nota">Aún no se carga la base. Sube el Excel exportado (hoja "ors").</p>}
      {puedeCargar
        ? <label className="btn-principal" style={{ display: 'inline-block', cursor: 'pointer', marginTop: 8, padding: '8px 16px' }}>{subiendo ? 'Cargando…' : 'Cargar Excel'}<input type="file" accept=".xlsx" hidden disabled={subiendo} onChange={subir} /></label>
        : <p className="an-nota">Solo un gerente o el administrador carga la base.</p>}
      {cal && cal.conteos && Object.keys(cal.conteos).length > 0 && (
        <details style={{ marginTop: 10 }}><summary>Lo que se corrigió o marcó al cargar</summary>
          <table className="tabla"><thead><tr><th>Corrección</th><th>Renglones</th><th>Ejemplos</th></tr></thead>
            <tbody>{Object.entries(cal.conteos).filter(([, n]) => n > 0).map(([k, n]) => <tr key={k}><td>{NOM[k] || k}</td><td>{nf(n)}</td><td className="an-nota">{((cal.ejemplos || {})[k] || []).join(' · ')}</td></tr>)}</tbody></table>
        </details>)}
    </div>
  )
}

export default function SygCompras({ toast }) {
  const [tab, setTab] = useState('resumen')
  const [estado, setEstado] = useState(null)
  const [f, setF] = useState({ desde: '', hasta: '', area: '', problema: '', fallas: false })
  const [r, setR] = useState(null)
  const [cargando, setCargando] = useState(false)
  const [error, setError] = useState('')
  const [det, setDet] = useState(null)
  const [val, setVal] = useState(null)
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
  const abrirEquipo = (sku) => api.sygEquipo(sku, f).then(setDet).catch(e => toast && toast(e.message, 'error'))
  const k = r && r.kpis

  return (
    <div className="contenedor">
      <Carga estado={estado} alCargar={() => { setR(null); leerEstado() }} toast={toast} puedeCargar={puedeCargar} />
      {estado && estado.cargada && (
        <>
          <div className="panel">
            <form className="cg-barra" onSubmit={e => e.preventDefault()} style={{ display: 'flex', flexWrap: 'wrap', gap: 12, alignItems: 'flex-end' }}>
              <label>Desde <input className="inp" type="date" value={f.desde} onChange={e => setF({ ...f, desde: e.target.value })} /></label>
              <label>Hasta <input className="inp" type="date" value={f.hasta} onChange={e => setF({ ...f, hasta: e.target.value })} /></label>
              <select className="inp" style={{ width: 'auto' }} value={f.area} onChange={e => setF({ ...f, area: e.target.value })}><option value="">Todas las áreas</option>{(r ? r.areas : []).map(a => <option key={a}>{a}</option>)}</select>
              <select className="inp" style={{ width: 'auto' }} value={f.problema} disabled={f.fallas} onChange={e => setF({ ...f, problema: e.target.value })}><option value="">Todos los tipos de problema</option>{(r ? r.problemas : []).map(a => <option key={a}>{a}</option>)}</select>
              <label title="Excluye rehabilitación, ensamble, devoluciones, atención en sitio, etc.: solo lo que fue una falla del producto"><input type="checkbox" checked={f.fallas} onChange={e => setF({ ...f, fallas: e.target.checked })} /> Solo fallas del producto</label>
            </form>
            <div className="seg-ctl" style={{ marginTop: 12, display: 'flex', flexWrap: 'wrap', gap: 4 }}>{TABS.map(([id, t]) => <button key={id} type="button" style={{ padding: '6px 14px' }} className={tab === id ? 'activo' : ''} onClick={() => setTab(id)}>{t}</button>)}</div>
          </div>
          <Estado cargando={cargando && !r} error={error} vacio={r && r.vacio}>
            {r && !r.vacio && tab === 'resumen' && (
              <>
                <div className="an-kpis">
                  <Kpi titulo="Atenciones (ORs)" valor={nf(k.ors)} nota={`${nf(k.cerradas)} cerradas · ${nf(k.abiertas)} abiertas · ${nf(k.canceladas)} canceladas`} heroe />
                  <Kpi titulo="Tasa de cierre" valor={pct(k.tasa_cierre)} nota="cerradas / (total - canceladas)" />
                  <Kpi titulo="Días promedio de cierre" valor={k.dias_prom == null ? '-' : nf(k.dias_prom, 1)} nota="promedio por OR cerrada (el PDF promedia por renglón)" />
                  <Kpi titulo="Productos distintos atendidos" valor={nf(k.equipos_distintos)} nota={`${nf(r.equipos_80)} generan el 80 % de las atenciones${k.ors_sin_equipo ? ` · ${k.ors_sin_equipo} ORs sin equipo capturado no se cuentan` : ''}`} />
                  <Kpi titulo="Refacciones usadas" valor={nf(k.refacciones_unidades)} unidad="piezas" nota={`${nf(k.refacciones_distintas)} códigos · ${peso(k.refacciones_importe)} sin IVA`} />
                </div>
                <div className="an-grid">
                  <TarjetaGrafica titulo="Atenciones por mes" sub="ORs creadas en cada mes" tabla={<table className="tabla"><thead><tr><th>Mes</th><th>Cerradas</th><th>Abiertas</th><th>Canceladas</th></tr></thead><tbody>{r.por_mes.map(m => <tr key={m.mes}><td>{m.mes}</td><td>{m.cerrado}</td><td>{m.abierto}</td><td>{m.cancelado}</td></tr>)}</tbody></table>}>
                    <Columnas datos={r.por_mes.map(m => ({ etq: m.mes.slice(2), valor: m.cerrado + m.abierto + m.cancelado }))} />
                  </TarjetaGrafica>
                  <TarjetaGrafica titulo="Motivo de la atención" sub="Tipo de problema capturado en la OR">
                    <Ranking filas={r.causas.slice(0, 8).map(c => ({ nombre: c.problema, valor: c.ors, nota: pct(c.pct) }))} unidad="ORs" />
                  </TarjetaGrafica>
                  <TarjetaGrafica titulo="Productos con más atenciones" sub="Clic para ver sus refacciones">
                    <Ranking filas={r.equipos.slice(0, 10).map(e => ({ nombre: e.equipo, valor: e.atenciones }))} unidad="ORs" onClick={x => abrirEquipo(x.nombre)} />
                  </TarjetaGrafica>
                  <TarjetaGrafica titulo="Refacciones más usadas" sub="Piezas en el periodo">
                    <Ranking filas={r.refacciones.slice(0, 10).map(x => ({ nombre: x.item, valor: x.unidades, nota: x.descripcion }))} unidad="pzas" />
                  </TarjetaGrafica>
                </div>
                {r.consumibles.length > 0 && <div className="panel"><div className="panel-titulo">Consumibles e insumos de taller (aceite, anticongelante, pintura…)</div>
                  <table className="tabla"><thead><tr><th>Código</th><th>Descripción</th><th>Cantidad</th><th>ORs</th><th>Importe</th></tr></thead><tbody>{r.consumibles.map(c => <tr key={c.item}><td className="cg-mono">{c.item}</td><td>{c.descripcion}</td><td>{nf(c.unidades, 1)}</td><td>{nf(c.ors)}</td><td>{peso(c.importe)}</td></tr>)}</tbody></table></div>}
              </>
            )}

            {r && !r.vacio && tab === 'equipos' && (
              <div className="panel">
                <div className="panel-titulo">Productos por número de atenciones · {nf(r.equipos_80)} de {nf(r.equipos_total)} ({pct(r.equipos_pct_80)}) concentran el 80 %</div>
                <p className="an-nota">Una atención = una OR no cancelada del producto. Clase A = el 80 % de las atenciones. Clic en un producto para ver qué refacciones se usaron.</p>
                <button className="btn-mini" onClick={() => api.sygExportar('equipos', f)}>Descargar CSV</button>
                <table className="tabla">
                  <thead><tr><th>Producto</th><th>Atenciones</th><th>% / acum.</th><th>Clase</th><th>% defecto de fábrica</th><th>Días de cierre</th><th>Refacciones (pzas)</th><th>Por atención</th><th>Refacción principal</th></tr></thead>
                  <tbody>{r.equipos.map(e => (
                    <tr key={e.equipo} className="an-clic" onClick={() => abrirEquipo(e.equipo)}>
                      <td><b>{e.equipo}</b><div className="an-nota">{e.nombre}</div></td><td>{nf(e.atenciones)}</td><td>{pct(e.pct)} / {pct(e.acum)}</td><td><Clase c={e.clase} /></td><td>{pct(e.pct_defecto)}</td>
                      <td>{e.dias_prom == null ? '-' : nf(e.dias_prom, 1)}</td><td>{nf(e.refacciones_unidades)}</td><td>{nf(e.refacciones_por_atencion, 1)}</td><td className="cg-mono">{e.refaccion_principal || '-'}</td></tr>))}</tbody>
                </table>
              </div>
            )}

            {r && !r.vacio && tab === 'refacciones' && (
              <>
                <div className="panel">
                  <div className="panel-titulo">Refacciones principales de los {nf(r.equipos_80)} productos del 80 %</div>
                  <p className="an-nota">Lo que más se consume al atender los productos con más incidencia: es lo que conviene tener disponible primero.</p>
                  <table className="tabla"><thead><tr><th>Refacción</th><th>Descripción</th><th>Piezas</th><th>ORs</th><th>Importe</th><th>% / acum.</th><th>Clase</th><th>Productos</th></tr></thead>
                    <tbody>{r.refacciones_de_equipos_a.slice(0, 40).map(x => <tr key={x.item}><td className="cg-mono">{x.item}</td><td>{x.descripcion}</td><td>{nf(x.unidades, 1)}</td><td>{nf(x.ors)}</td><td>{peso(x.importe)}</td><td>{pct(x.pct)} / {pct(x.acum)}</td><td><Clase c={x.clase} /></td><td>{x.equipos}</td></tr>)}</tbody></table>
                </div>
                <div className="panel">
                  <div className="panel-titulo">Todas las refacciones · {nf(r.refacciones_80)} de {nf(r.refacciones_total)} concentran el 80 % de las piezas</div>
                  <button className="btn-mini" onClick={() => api.sygExportar('refacciones', f)}>Descargar CSV</button>
                  <table className="tabla"><thead><tr><th>Refacción</th><th>Descripción</th><th>Piezas</th><th>ORs</th><th>Productos</th><th>Importe</th><th>Precio unit.</th><th>Clase</th><th>% defecto</th><th>Últimos 6 meses</th><th>Producto principal</th></tr></thead>
                    <tbody>{r.refacciones.slice(0, 100).map(x => <tr key={x.item}><td className="cg-mono">{x.item}</td><td>{x.descripcion}</td><td>{nf(x.unidades, 1)}</td><td>{nf(x.ors)}</td><td>{nf(x.equipos)}</td><td>{peso(x.importe)}</td><td>{x.precio_unit == null ? '-' : '$' + nf(x.precio_unit, 2)}</td><td><Clase c={x.clase} /></td><td>{pct(x.pct_defecto)}</td><td><Tend v={x.tendencia} /></td><td>{x.equipo_principal}</td></tr>)}</tbody></table>
                  {r.refacciones.length >= 100 && <p className="an-nota">Se muestran las 100 primeras; el CSV trae hasta 200.</p>}
                </div>
              </>
            )}

            {r && !r.vacio && tab === 'pendientes' && (
              <>
                <div className="panel">
                  <div className="panel-titulo">Demanda inmediata: refacciones de ORs abiertas ({nf(r.pendientes_total)} ORs · {Object.entries(r.pendientes_por_estatus).map(([e, n]) => `${e} ${n}`).join(' · ')})</div>
                  {r.pendientes_refacciones.length === 0 ? <div className="vacio">Las ORs abiertas no traen refacciones capturadas</div> : (
                    <table className="tabla"><thead><tr><th>Refacción</th><th>Descripción</th><th>Piezas</th><th>ORs</th></tr></thead><tbody>{r.pendientes_refacciones.map(x => <tr key={x.item}><td className="cg-mono">{x.item}</td><td>{x.descripcion}</td><td>{nf(x.unidades, 1)}</td><td>{x.ors}</td></tr>)}</tbody></table>)}
                </div>
                <div className="panel"><div className="panel-titulo">ORs abiertas, de la más antigua a la más reciente</div>
                  <table className="tabla"><thead><tr><th>OR</th><th>Producto</th><th>Estatus</th><th>Motivo</th><th>Días abierta</th><th>Refacciones</th></tr></thead>
                    <tbody>{r.pendientes.map(p => <tr key={p.or}><td>{p.or}</td><td>{p.equipo}</td><td>{p.estatus}</td><td>{p.problema}</td><td>{nf(p.dias_abierta)}</td><td className="an-nota">{p.refacciones.map(x => `${x.item} ×${nf(x.cantidad, 0)}`).join(' · ') || '-'}</td></tr>)}</tbody></table>
                  {r.pendientes_total > 100 && <p className="an-nota">Se muestran las 100 más antiguas de {nf(r.pendientes_total)}.</p>}
                </div>
              </>
            )}
          </Estado>

          {tab === 'captura' && (
            <div className="panel">
              <div className="panel-titulo">Errores de captura contra los catálogos del sistema</div>
              {!val ? <div className="an-estado"><div className="an-carga" /> Comparando…</div> : val.error ? <div className="an-estado an-estado--error">{val.error}</div> : val.sin_catalogos || val.catalogos.equipos < 20 || val.catalogos.refacciones < 20 ? <p className="an-nota">Los catálogos precargados están vacíos o incompletos ({val.catalogos ? `${nf(val.catalogos.equipos)} equipos y ${nf(val.catalogos.refacciones)} refacciones` : 'sin datos'}); comparar así marcaría casi todo como error. Carga primero el Catálogo de Pesos y Medidas y el maestro de refacciones.</p> : (
                <>
                  <p className="an-nota">Catálogos: {nf(val.catalogos.equipos)} equipos y {nf(val.catalogos.refacciones)} refacciones. Productos fuera de catálogo: <b>{val.resumen.equipos_fuera}</b> de {nf(val.resumen.equipos_revisados)} · refacciones fuera: <b>{nf(val.resumen.refacciones_fuera)}</b> de {nf(val.resumen.refacciones_revisadas)} · descripciones distintas: <b>{nf(val.resumen.descripciones_distintas)}</b>.</p>
                  <div className="panel-titulo">Productos capturados que no están en el catálogo de maquinaria</div>
                  <table className="tabla"><thead><tr><th>Código capturado</th><th>ORs</th><th>¿Quisieron decir?</th></tr></thead><tbody>{val.equipos_fuera_de_catalogo.map(e => <tr key={e.codigo}><td className="cg-mono">{e.codigo}</td><td>{nf(e.ors)}</td><td>{e.sugerido ? <><b className="cg-mono">{e.sugerido}</b> <span className="an-nota">{e.descripcion_sugerida}</span></> : <span className="an-nota">sin parecido</span>}</td></tr>)}</tbody></table>
                  <div className="panel-titulo">Refacciones capturadas que no están en el catálogo de refacciones</div>
                  <table className="tabla"><thead><tr><th>Código</th><th>Descripción capturada</th><th>ORs</th><th>Piezas</th><th>¿Quisieron decir?</th></tr></thead><tbody>{val.refacciones_fuera_de_catalogo.map(e => <tr key={e.codigo}><td className="cg-mono">{e.codigo}</td><td>{e.descripcion}</td><td>{nf(e.ors)}</td><td>{nf(e.unidades, 1)}</td><td>{e.sugerido ? <><b className="cg-mono">{e.sugerido}</b> <span className="an-nota">{e.descripcion_sugerida}</span></> : <span className="an-nota">sin parecido</span>}</td></tr>)}</tbody></table>
                  <div className="panel-titulo">Refacciones con descripción distinta a la del catálogo</div>
                  <table className="tabla"><thead><tr><th>Código</th><th>Capturada</th><th>Catálogo</th><th>ORs</th></tr></thead><tbody>{val.descripcion_distinta.map(e => <tr key={e.codigo}><td className="cg-mono">{e.codigo}</td><td>{e.capturada}</td><td>{e.catalogo}</td><td>{nf(e.ors)}</td></tr>)}</tbody></table>
                </>)}
            </div>
          )}
        </>
      )}

      {det && (
        <div className="modal-fondo" onClick={() => setDet(null)}>
          <div className="modal" style={{ maxWidth: 760 }} onClick={e => e.stopPropagation()}>
            <div className="panel-titulo">{det.equipo} · {nf(det.atenciones)} atenciones</div>
            <p className="an-nota">Motivos: {det.causas.map(c => `${c.problema} (${c.ors})`).join(' · ') || '-'}</p>
            {det.refacciones.length === 0 ? <div className="vacio">Sin refacciones registradas en el periodo</div> : (
              <table className="tabla"><thead><tr><th>Refacción</th><th>Descripción</th><th>Piezas</th><th>ORs</th><th>Importe</th><th>Clase</th></tr></thead>
                <tbody>{det.refacciones.map(x => <tr key={x.item}><td className="cg-mono">{x.item}</td><td>{x.descripcion}</td><td>{nf(x.unidades, 1)}</td><td>{nf(x.ors)}</td><td>{peso(x.importe)}</td><td><Clase c={x.clase} /></td></tr>)}</tbody></table>)}
            <button className="btn-secundario" onClick={() => setDet(null)}>Cerrar</button>
          </div>
        </div>
      )}
    </div>
  )
}
