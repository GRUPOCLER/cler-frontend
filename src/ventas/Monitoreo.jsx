import { useState } from 'react'
import { api, esJefe } from './api.js'
import { pesos, num, pct, nombrePeriodo, descargarCsv, useFiltros, useDatos, useRetardo, SelMes, FiltroVendedor, Segmentos, Tabla, Cargando, Vacio, Fallo, Kpi } from './ui.jsx'
import { Titular, Intro, Chips, Delta, Sparkline, compacto, frasVar } from './Graficas.jsx'

const SEV = { alta: ['Alta', 'cl-badge--error'], media: ['Media', 'cl-badge--pendiente'], baja: ['Baja', 'cl-badge--neutro'] }
const TIPO = { venta_vendedor: 'Venta fuera de lo normal', cliente_pico: 'Compra atípica de cliente', notas_credito: 'Notas de crédito altas', sin_categoria: 'Catálogo incompleto',
  sin_vendedor: 'Facturas sin vendedor', lineas_en_cero: 'Líneas en cero', concentracion: 'Concentración en un cliente' }
const mesCorto = (p) => ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'][parseInt(p.slice(5, 7), 10) - 1] + ' ' + p.slice(2, 4)

function Tendencia({ serie }) {
  const [h, setH] = useState(null)
  const W = 760, H = 250, mi = 64, md = 24, ms = 30, mb = 28
  const max = Math.max(...serie.map(s => s.monto), 1)
  const prom = serie.reduce((a, s) => a + s.monto, 0) / serie.length
  const x = i => mi + (serie.length === 1 ? 0 : i * (W - mi - md) / (serie.length - 1))
  const y = v => H - mb - (v / max) * (H - mb - ms)
  const ruta = serie.map((s, i) => `${i ? 'L' : 'M'}${x(i)},${y(s.monto)}`).join(' ')
  const area = `${ruta} L${x(serie.length - 1)},${y(0)} L${x(0)},${y(0)} Z`
  const iMax = serie.reduce((m, s, i) => s.monto > serie[m].monto ? i : m, 0)
  const iMin = serie.reduce((m, s, i) => s.monto < serie[m].monto ? i : m, 0)
  const ult = serie.length - 1
  return (
    <div>
      <div className="vt-chart-wrap"><svg className="vt-chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Venta mensual de ${mesCorto(serie[0].periodo)} a ${mesCorto(serie[ult].periodo)}`}>
        {[0, 0.5, 1].map(f => <g key={f}><line x1={mi} x2={W - md} y1={y(max * f)} y2={y(max * f)} stroke="#e4e3df" strokeWidth="1" /><text x={mi - 8} y={y(max * f)} dy="0.35em" textAnchor="end">{compacto(max * f)}</text></g>)}
        <path d={area} fill="#2a78d6" fillOpacity="0.08" />
        <line x1={mi} x2={W - md} y1={y(prom)} y2={y(prom)} stroke="#eb6834" strokeWidth="1.5" strokeDasharray="5 4" />
        <text x={mi + 6} y={y(prom) + 14} textAnchor="start" style={{ fill: '#b8441a', fontWeight: 600 }}>Promedio {compacto(prom)}</text>
        <path d={ruta} fill="none" stroke="#2a78d6" strokeWidth="2" strokeLinejoin="round" />
        {serie.map((s, i) => {
          const etiq = i === ult || i === iMax || i === iMin || h === i
          return <g key={s.periodo}>
            <text x={x(i)} y={H - 8} textAnchor="middle" style={i === ult ? { fill: '#1f2a37', fontWeight: 700 } : undefined}>{mesCorto(s.periodo)}</text>
            <circle cx={x(i)} cy={y(s.monto)} r={i === ult ? 6 : 4} fill="#2a78d6" stroke="#fff" strokeWidth="2" />
            {etiq && <text x={x(i) + (i === ult ? 6 : 0)} y={y(s.monto) - 11} textAnchor={i === ult ? 'end' : 'middle'} style={{ fill: '#1f2a37', fontSize: 11, fontWeight: 700 }}>{compacto(s.monto)}{i === iMax && i !== ult && serie.length > 2 ? ' (máx.)' : i === iMin && serie.length > 2 && i !== ult ? ' (mín.)' : ''}</text>}
            <rect role="img" x={x(i) - 22} y={ms} width={44} height={H - mb - ms} fill="transparent" tabIndex={0} aria-label={`${nombrePeriodo(s.periodo)}: ${pesos(s.monto)}`} onMouseEnter={() => setH(i)} onMouseLeave={() => setH(null)} onFocus={() => setH(i)} onBlur={() => setH(null)} />
          </g>
        })}
        {h != null && <line x1={x(h)} x2={x(h)} y1={ms} y2={H - mb} stroke="#9a9993" strokeDasharray="3 3" />}
      </svg></div>
      <div className="vt-tip" aria-live="polite">{h != null ? `${nombrePeriodo(serie[h].periodo)}: ${pesos(serie[h].monto)} · ${serie[h].clientes} clientes activos · ${num(serie[h].piezas)} piezas${h > 0 && serie[h - 1].monto ? ` · ${frasVar(serie[h].monto / serie[h - 1].monto - 1, 'el mes previo')}` : ''}` : 'Pasa el cursor (o usa Tab) sobre un mes para ver el detalle. La línea naranja es el promedio del periodo.'}</div>
      <details><summary className="vt-nota" style={{ cursor: 'pointer' }}>Ver como tabla</summary>
        <Tabla etiqueta="serie" buscar={false} filas={serie} columnas={[{ k: 'periodo', t: 'Mes', f: s => nombrePeriodo(s.periodo) }, { k: 'monto', t: 'Venta', num: true, f: s => pesos(s.monto) },
          { k: 'clientes', t: 'Clientes activos', num: true }, { k: 'piezas', t: 'Piezas', num: true, f: s => num(s.piezas) }]} />
      </details>
    </div>
  )
}


export default function Monitoreo() {
  const [f0, setF] = useFiltros()
  const [form, setForm] = useState({ h: 6, s: 2 })
  const [recarga, setRecarga] = useState(0)
  const pedir = useRetardo({ p: f0.b, v: f0.v.trim(), e: f0.e, h: form.h, s: form.s, i: f0.i })
  const [vista, setVista] = useState(() => sessionStorage.getItem('ventas.vistaMon') || 'alertas')
  const cambiarVista = (v) => { setVista(v); try { sessionStorage.setItem('ventas.vistaMon', v) } catch { /* sin almacenamiento */ } }
  const { datos, error, cargando, reintentar } = useDatos(() => api.monitoreo(pedir.p, pedir.v || undefined, pedir.e || undefined, pedir.h, pedir.s), [pedir.p, pedir.v, pedir.e, pedir.h, pedir.s, pedir.i, recarga])

  const k = datos?.kpis
  const cliCols = (extra) => [{ k: 'cliente', t: 'Cliente' }, { k: 'zona', t: 'Zona' }, { k: 'vendedor', t: 'Vendedor' }, ...extra]
  const LISTAS = datos && {
    alertas: { n: 'Alertas', filas: datos.anomalias, cols: [
      { k: 'severidad', t: 'Severidad', v: a => SEV[a.severidad][0], f: a => <span className={'cl-badge ' + SEV[a.severidad][1]}>{SEV[a.severidad][0]}</span> },
      { k: 'tipo', t: 'Qué pasó', v: a => TIPO[a.tipo] || a.tipo, f: a => TIPO[a.tipo] || a.tipo }, { k: 'sujeto', t: 'Quién' }, { k: 'detalle', t: 'Detalle' },
      { k: 'valor', t: 'Valor', num: true, f: a => a.valor == null ? '-' : pesos(a.valor) }, { k: 'esperado', t: 'Esperado', num: true, f: a => a.esperado == null ? '-' : pesos(a.esperado) }] },
    perdidos: { n: 'Dejaron de comprar', filas: datos.perdidos, cols: cliCols([{ k: 'ultima_compra', t: 'Última compra', f: r => nombrePeriodo(r.ultima_compra) }, { k: 'meses_sin_compra', t: 'Meses sin compra', num: true },
      { k: 'promedio_mensual', t: 'Promedio mensual', num: true, f: r => pesos(r.promedio_mensual) }, { k: 'monto_historico', t: 'Compró en el historial', num: true, f: r => pesos(r.monto_historico) }]) },
    nuevos: { n: 'Clientes nuevos', filas: datos.nuevos, cols: cliCols([{ k: 'monto', t: 'Compra del mes', num: true, f: r => pesos(r.monto) }]) },
    reactivados: { n: 'Reactivados', filas: datos.reactivados, cols: cliCols([{ k: 'ultima_compra_previa', t: 'Compró antes en', f: r => nombrePeriodo(r.ultima_compra_previa) }, { k: 'monto', t: 'Compra del mes', num: true, f: r => pesos(r.monto) }]) },
    baja: { n: 'Compran menos', filas: datos.a_la_baja, cols: cliCols([{ k: 'monto', t: 'Compra del mes', num: true, f: r => pesos(r.monto) }, { k: 'promedio_previo', t: 'Promedio previo', num: true, f: r => pesos(r.promedio_previo) }, { k: 'variacion', t: 'Variación', num: true, f: r => pct(r.variacion) }]) },
  }
  const lista = LISTAS?.[vista] || LISTAS?.alertas

  const altas = datos ? datos.anomalias.filter(a => a.severidad === 'alta').length : 0
  const titular = k && `${nombrePeriodo(datos.periodo)}: ${pesos(k.monto)} de venta, ${frasVar(k.var_mes, 'el mes anterior')}. ${k.nuevos} cliente${k.nuevos === 1 ? ' nuevo' : 's nuevos'}, ${k.perdidos} dejaron de comprar${altas ? ` y ${altas} alerta${altas === 1 ? '' : 's'} de severidad alta por revisar` : ''}.`

  return (
    <div className="vt-stack">
      <div className="cl-pagehead">
        <h1>Monitoreo de ventas</h1>
        {lista?.filas.length > 0 && <button className="cl-btn" onClick={() => descargarCsv(`monitoreo_${vista}_${pedir.p}.csv`, lista.cols.map(c => ({ t: c.t, v: r => (c.v ? c.v(r) : r[c.k]) })), lista.filas)}>Exportar CSV</button>}
      </div>

      <Intro>Qué está pasando con la venta del mes: cuánto se vendió, qué clientes entraron o dejaron de comprar y qué cifras se salen de lo normal. Los filtros se aplican solos.</Intro>
      <div className="cl-filters">
        <SelMes id="mp" etiqueta="Mes a revisar" valor={f0.b} onChange={v => setF({ b: v })} />
        <FiltroVendedor f={f0} setF={setF} />
        <div className="cl-field"><label htmlFor="mh">Historial</label><select id="mh" className="cl-input" value={form.h} onChange={e => setForm({ ...form, h: +e.target.value })}><option value={6}>6 meses</option><option value={9}>9 meses</option><option value={12}>12 meses</option></select></div>
        <div className="cl-field"><label htmlFor="ms">Sin compra desde hace</label><select id="ms" className="cl-input" value={form.s} onChange={e => setForm({ ...form, s: +e.target.value })}><option value={2}>2 meses</option><option value={3}>3 meses</option><option value={4}>4 meses</option></select></div>
        <span className="cl-spacer" />
        {esJefe() && <button type="button" className="cl-btn" onClick={() => api.limpiarCache().then(() => setRecarga(x => x + 1))} title="Vuelve a leer los datos de Odoo">Releer Odoo</button>}
      </div>
      <Chips items={[nombrePeriodo(f0.b), f0.e || 'Todos los equipos', f0.v || 'Todos los vendedores', f0.i ? 'Con intercompañías' : null, `Historial de ${form.h} meses`, cargando && datos ? 'Actualizando...' : null]} />

      {error && <Fallo error={error} onReintentar={reintentar} />}
      {!datos && !error && <Cargando />}

      {k && <div className={'vt-stack' + (cargando ? ' vt-atenuado' : '')} aria-busy={cargando}>
        <Titular texto={titular} />
        <div className="cl-kpis">
          <Kpi t={'Venta ' + nombrePeriodo(datos.periodo)} v={pesos(k.monto)} nota={<Delta v={k.var_mes} base="Sin mes anterior" />} extra={<Sparkline valores={datos.serie.map(x => x.monto)} etiqueta="Venta mensual" />} />
          <Kpi t="Clientes activos" v={k.clientes_activos} nota="Compraron en el mes" extra={<Sparkline valores={datos.serie.map(x => x.clientes)} etiqueta="Clientes activos por mes" />} />
          <Kpi t="Nuevos" v={k.nuevos} nota="Primera compra en el periodo" />
          <Kpi t="Reactivados" v={k.reactivados} nota="Volvieron tras una pausa" />
          <Kpi t="Dejaron de comprar" v={k.perdidos} nota={`Compraban antes: ${pesos(k.monto_perdidos_historico)} en el historial`} />
          <Kpi t="Alertas" v={k.anomalias} nota={datos.anomalias.filter(a => a.severidad === 'alta').length + ' de severidad alta'} />
        </div>
        <section className="cl-card"><h2>Venta mensual y promedio</h2><Tendencia serie={datos.serie} /></section>
        <section className="vt-stack">
          <Segmentos etiqueta="Lista" valor={vista} onChange={cambiarVista} opciones={Object.entries(LISTAS).map(([id, l]) => [id, `${l.n} (${l.filas.length})`])} />
          {lista.filas.length === 0 ? <Vacio titulo="Nada que revisar aquí" texto="No hay registros con los criterios actuales." /> : <Tabla key={vista} etiqueta={vista} filas={lista.filas} columnas={lista.cols} />}
          <p className="vt-nota">Alertas por monto solo se generan arriba de {pesos(datos.parametros.monto_minimo_alerta)}. "Dejó de comprar" = compró en el historial y no en los últimos {datos.parametros.meses_sin} meses. Los montos respetan las reglas de exclusión y las notas de crédito.</p>
        </section>
      </div>}
    </div>
  )
}
