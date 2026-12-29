import { useEffect, useMemo, useState } from 'react'
import { api, esJefe } from './api.js'
import { pesos, num, pct, periodoActual, useFiltros, FiltroVendedor, Segmentos, Tabla, useToast, Cargando, Fallo, Vacio } from './ui.jsx'
import { Tendencia, Puente } from './ReporteGraficas.jsx'

const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre']
const idx = (p) => parseInt(p.slice(0, 4), 10) * 12 + parseInt(p.slice(5, 7), 10) - 1
const per = (i) => `${String(Math.floor(i / 12)).padStart(4, '0')}-${String(i % 12 + 1).padStart(2, '0')}`
const desplazar = (p, k) => per(idx(p) + k)
function etiqueta(ps) {
  const s = [...ps].sort()
  if (!s.length) return ''
  const c = (p) => MESES[parseInt(p.slice(5, 7), 10) - 1].slice(0, 3)
  if (s.length === 1) return `${MESES[parseInt(s[0].slice(5, 7), 10) - 1]} ${s[0].slice(0, 4)}`
  if (idx(s[s.length - 1]) - idx(s[0]) + 1 === s.length) return s[0].slice(0, 4) === s[s.length - 1].slice(0, 4) ? `${c(s[0])} a ${c(s[s.length - 1])} ${s[0].slice(0, 4)}` : `${c(s[0])} ${s[0].slice(0, 4)} a ${c(s[s.length - 1])} ${s[s.length - 1].slice(0, 4)}`
  return s.map(p => `${c(p)} ${p.slice(2, 4)}`).join(', ')
}
const rango = (a, b) => { const [x, y] = idx(a) <= idx(b) ? [a, b] : [b, a]; const r = []; for (let i = idx(x); i <= idx(y); i++) r.push(per(i)); return r }
const ACTUAL = periodoActual()

const PRESETS = [
  ['mes', 'Este mes', () => [ACTUAL]],
  ['ant', 'Mes anterior', () => [desplazar(ACTUAL, -1)]],
  ['tri3', 'Últimos 3 meses', () => rango(desplazar(ACTUAL, -2), ACTUAL)],
  ['trim', 'Trimestre actual', () => rango(per(idx(ACTUAL) - (parseInt(ACTUAL.slice(5, 7), 10) - 1) % 3), ACTUAL)],
  ['ytd', 'Acumulado del año', () => rango(`${ACTUAL.slice(0, 4)}-01`, ACTUAL)],
]

function SelMes({ id, etiqueta: et, valor, onChange }) {
  const anios = Array.from({ length: 5 }, (_, i) => parseInt(ACTUAL.slice(0, 4), 10) - 3 + i)
  const m = parseInt(valor.slice(5, 7), 10), a = parseInt(valor.slice(0, 4), 10)
  return (
    <div className="cl-field"><label htmlFor={id}>{et}</label>
      <div className="vt-row" style={{ gap: 'var(--space-1)' }}>
        <select id={id} className="cl-input" value={m} onChange={e => onChange(`${a}-${String(e.target.value).padStart(2, '0')}`)}>{MESES.map((n, i) => <option key={n} value={i + 1}>{n}</option>)}</select>
        <select aria-label={et + ', año'} className="cl-input" value={a} onChange={e => onChange(`${e.target.value}-${valor.slice(5, 7)}`)}>{anios.map(x => <option key={x} value={x}>{x}</option>)}</select>
      </div>
    </div>
  )
}

const ETQ_COMP = { anterior: 'periodo anterior', anio: 'año anterior' }
const TONO = { bien: ['Bien', 'cl-badge--completado'], alerta: ['Atención', 'cl-badge--error'], info: ['Dato', 'cl-badge--neutro'] }

function Delta({ v, c }) {
  if (v == null) return <div className="vt-delta">Sin datos del {ETQ_COMP[c]}</div>
  return <div className="vt-delta"><span className={'cl-badge ' + (v >= 0 ? 'cl-badge--completado' : 'cl-badge--error')}>{v >= 0 ? 'Sube' : 'Baja'} {pct(Math.abs(v))}</span> vs {ETQ_COMP[c]}</div>
}

function Kpi({ k }) {
  const val = k.tipo === 'dinero' ? pesos(k.valor) : k.tipo === 'porcentaje' ? (k.valor == null ? 'Sin meta' : pct(k.valor)) : k.tipo === 'numero' ? num(k.valor) : k.valor
  return (
    <div className="cl-kpi"><div className="cl-kpi__label">{k.titulo}</div><div className="cl-kpi__value">{val}</div>
      {k.deltas && Object.entries(k.deltas).map(([c, v]) => <Delta key={c} v={v} c={c} />)}
      {k.tipo === 'porcentaje' && k.valor != null && <div className="cl-kpi__note">{k.valor >= 1 ? 'Meta cumplida' : k.valor >= 0.8 ? 'En camino' : 'Rezagado'} · {k.nota}</div>}
      {k.tipo === 'porcentaje' && k.valor == null && <div className="cl-kpi__note">{k.nota}</div>}
      {k.tipo === 'texto' && <div className="cl-kpi__note">{k.nota}</div>}
    </div>
  )
}

const colsDim = (titulo, d, conMeta) => [
  { k: 'nombre', t: titulo },
  ...(conMeta ? [{ k: 'equipo', t: 'Equipo' }] : []),
  { k: 'monto', t: 'Venta', num: true, f: r => pesos(r.monto) }, { k: 'pct', t: '% del total', num: true, f: r => r.pct == null ? '-' : pct(r.pct) },
  ...(conMeta ? [{ k: 'meta', t: 'Meta', num: true, f: r => r.meta == null ? 'Sin meta' : pesos(r.meta) },
    { k: 'cumplimiento', t: 'Cumplimiento', num: true, f: r => r.cumplimiento == null ? '-' : `${pct(r.cumplimiento)} ${r.cumplimiento >= 1 ? '(cumplida)' : r.cumplimiento >= 0.8 ? '(en camino)' : '(rezagado)'}` }] : []),
  ...d.comparaciones.map(c => ({ k: 'v_' + c.clave, t: 'Var. vs ' + ETQ_COMP[c.clave], num: true, v: r => r.comp[c.clave]?.var, f: r => r.comp[c.clave]?.var == null ? '-' : `${r.comp[c.clave].var >= 0 ? '+' : '-'}${pct(Math.abs(r.comp[c.clave].var))}` })),
]
const colsCli = (extra) => [{ k: 'cliente', t: 'Cliente' }, { k: 'zona', t: 'Zona' }, { k: 'vendedor', t: 'Vendedor' }, ...extra]
const dinero = (k, t) => ({ k, t, num: true, f: r => pesos(r[k]) })

function Seccion({ titulo, nota, children }) {
  return <section className="vt-seccion"><h2>{titulo}</h2>{nota && <p className="vt-nota">{nota}</p>}{children}</section>
}

function Cuerpo({ d }) {
  const T = d.tablas
  const hayEquipos = T.equipos.some(e => e.nombre !== 'SIN EQUIPO')
  const prim = d.comparaciones[0]
  const aud = d.audiencia
  return (
    <article className="vt-reporte">
      <header className="vt-rep-cab">
        <div className="vt-rep-sup">Grupo CLER · Reporte de ventas · {aud === 'dg' ? 'Dirección General' : aud === 'dc' ? 'Dirección Comercial' : 'Vendedor'}</div>
        <h1 className="vt-titular">{d.titular}</h1>
        <p className="vt-resumen">{d.resumen}</p>
        <p className="vt-nota">Alcance: {d.alcance} · Periodo: {d.etiqueta}{d.comparaciones.map(c => ` · vs ${ETQ_COMP[c.clave]}: ${c.etiqueta}`).join('')} · Generado el {d.generado}</p>
      </header>

      <div className="cl-kpis">{d.kpis.map(k => <Kpi key={k.clave} k={k} />)}</div>

      <Seccion titulo="Lo más importante">
        <div className="vt-mensajes">{d.mensajes.map(m => (
          <div key={m.id} className="cl-card vt-mensaje"><span className={'cl-badge ' + TONO[m.tipo][1]}>{TONO[m.tipo][0]}</span><h2>{m.titulo}</h2><p>{m.texto}</p></div>))}</div>
      </Seccion>

      <Seccion titulo="Cómo se movió la venta" nota={d.serie.length > 1 ? 'Cada mes del periodo contra el mes equivalente de la comparación.' : undefined}>
        <Tendencia serie={d.serie} comparaciones={d.comparaciones} />
      </Seccion>

      {d.puente && d.puente.pasos.length > 0 && (
        <Seccion titulo={`Qué explica el cambio, por ${d.puente.dimension}`} nota={`De ${pesos(d.puente.base)} (${d.puente.base_etiqueta}) a ${pesos(d.puente.final)} (${d.puente.final_etiqueta}).`}>
          <Puente puente={d.puente} />
        </Seccion>
      )}

      {aud !== 'vend' && hayEquipos && <Seccion titulo="Equipos de ventas"><Tabla etiqueta="eq" buscar={false} filas={T.equipos} columnas={colsDim('Equipo', d, false).concat([])} /></Seccion>}
      {aud === 'dc' && <Seccion titulo="Vendedores" nota="Meta = suma de las metas mensuales del periodo."><Tabla etiqueta="vend" buscar={false} filas={T.vendedores} columnas={colsDim('Vendedor', d, true)} /></Seccion>}
      {aud !== 'vend' && <Seccion titulo="Divisiones"><Tabla etiqueta="div" buscar={false} filas={T.divisiones} columnas={colsDim('División', d, false)} /></Seccion>}
      {aud === 'dc' && <Seccion titulo="Marcas"><Tabla etiqueta="marca" buscar={false} filas={T.marcas} columnas={colsDim('Marca', d, false)} tope={15} /></Seccion>}
      {aud === 'vend' && <Seccion titulo="Tu mezcla por división"><Tabla etiqueta="divv" buscar={false} filas={T.divisiones} columnas={colsDim('División', d, false)} /></Seccion>}

      {prim && T.suben.length > 0 && <Seccion titulo="Clientes que más crecieron"><Tabla etiqueta="suben" buscar={false} filas={T.suben} columnas={colsCli([dinero('monto_base', 'Antes'), dinero('monto', 'Ahora'), dinero('delta', 'Cambio')])} /></Seccion>}
      {prim && T.bajan.length > 0 && <Seccion titulo="Clientes que compran menos"><Tabla etiqueta="bajan" buscar={false} filas={T.bajan} columnas={colsCli([dinero('monto_base', 'Antes'), dinero('monto', 'Ahora'), dinero('delta', 'Cambio')])} /></Seccion>}
      {prim && T.perdidos.length > 0 && <Seccion titulo="Clientes que no han vuelto a comprar" nota={`Compraron en ${prim.etiqueta} y no en ${d.etiqueta}.`}><Tabla etiqueta="perdidos" buscar={false} filas={T.perdidos} columnas={colsCli([dinero('monto_base', 'Compraron antes')])} tope={10} /></Seccion>}
      {prim && T.nuevos.length > 0 && aud !== 'dg' && <Seccion titulo="Clientes nuevos"><Tabla etiqueta="nuevos" buscar={false} filas={T.nuevos} columnas={colsCli([dinero('monto', 'Compra del periodo')])} tope={10} /></Seccion>}

      {d.acciones.length > 0 && (
        <Seccion titulo="Qué hacer ahora">
          <Tabla etiqueta="acc" buscar={false} filas={d.acciones} columnas={[{ k: 'quien', t: 'Quién' }, { k: 'que', t: 'Qué hacer' }, { k: 'valor', t: 'Monto en juego', num: true, f: r => r.valor == null ? '-' : pesos(r.valor) }]} />
        </Seccion>
      )}

      <footer className="vt-metodologia"><h2>Cómo se calculó</h2><ul>{d.metodologia.map(m => <li key={m}>{m}</li>)}</ul></footer>
    </article>
  )
}

function textoResumen(d) {
  const l = [d.titular, d.resumen, '']
  d.mensajes.forEach(m => l.push(`${m.titulo}: ${m.texto}`))
  if (d.acciones.length) { l.push('', 'Qué hacer ahora:'); d.acciones.forEach(a => l.push(`- ${a.quien}: ${a.que}${a.valor != null ? ` (${pesos(a.valor)})` : ''}`)) }
  l.push('', `Periodo ${d.etiqueta}. Generado el ${d.generado}.`)
  return l.join('\n')
}

export default function Reporte() {
  const jefe = esJefe()
  const toast = useToast()
  const [f0, setF] = useFiltros()
  const [aud, setAud] = useState(jefe ? 'dg' : 'vend')
  const prev = desplazar(ACTUAL, -1)
  const [modo, setModo] = useState('rango')
  const [desde, setDesde] = useState(prev)
  const [hasta, setHasta] = useState(prev)
  const [sueltos, setSueltos] = useState([prev])
  const [anioChips, setAnioChips] = useState(parseInt(prev.slice(0, 4), 10))
  const [comp, setComp] = useState({ anterior: true, anio: true })
  const [pedir, setPedir] = useState(null)
  const [datos, setDatos] = useState(null)
  const [error, setError] = useState(null)

  const periodos = useMemo(() => modo === 'rango' ? rango(desde, hasta) : [...sueltos].sort(), [modo, desde, hasta, sueltos])
  const span = periodos.length ? idx(periodos[periodos.length - 1]) - idx(periodos[0]) + 1 : 0
  const invalido = periodos.length === 0 ? 'Elige al menos un mes.' : periodos.length > 12 ? 'Elige máximo 12 meses.' : (aud === 'vend' && jefe && !f0.v ? 'Elige un vendedor para el reporte de vendedor.' : '')

  useEffect(() => {
    if (!pedir) return
    let vivo = true
    setDatos(null); setError(null)
    api.reporte(pedir.p, pedir.c, pedir.a, pedir.v || undefined, pedir.e || undefined).then(d => vivo && setDatos(d)).catch(e => vivo && setError(e))
    return () => { vivo = false }
  }, [pedir])

  const aplicar = (fn) => { const r = fn(); setModo('rango'); setDesde(r[0]); setHasta(r[r.length - 1]) }
  const alternar = (p) => setSueltos(s => s.includes(p) ? s.filter(x => x !== p) : [...s, p])
  const generar = (e) => {
    e.preventDefault()
    if (invalido) return
    setPedir({ p: periodos.join(','), c: Object.entries(comp).filter(([, v]) => v).map(([k]) => k).join(','), a: aud, v: f0.v.trim(), e: f0.e })
  }
  const copiar = () => navigator.clipboard?.writeText(textoResumen(datos)).then(() => toast('Resumen copiado. Pégalo en un correo o mensaje.')).catch(() => toast('No se pudo copiar.', 'error'))

  return (
    <div className="vt-stack">
      <div className="cl-pagehead no-print">
        <h1>Reporte</h1>
        {datos && <div className="vt-acciones"><button className="cl-btn" onClick={copiar}>Copiar resumen</button><button className="cl-btn cl-btn--primary" onClick={() => window.print()}>Imprimir o guardar PDF</button></div>}
      </div>

      <form className="cl-card vt-stack no-print" onSubmit={generar}>
        {jefe && <div className="cl-field"><label>¿Para quién es el reporte?</label>
          <Segmentos etiqueta="Audiencia" valor={aud} onChange={setAud} opciones={[['dg', 'Dirección General'], ['dc', 'Dirección Comercial'], ['vend', 'Vendedor']]} /></div>}

        <div className="cl-field"><label>Periodo</label>
          <div className="vt-row">{PRESETS.map(([k, n, fn]) => <button key={k} type="button" className="cl-btn" onClick={() => aplicar(fn)}>{n}</button>)}</div></div>
        <div className="vt-row">
          <div className="cl-field"><label>Elegir por</label><Segmentos etiqueta="Modo de periodos" valor={modo} onChange={setModo} opciones={[['rango', 'Rango de meses'], ['sueltos', 'Meses sueltos']]} /></div>
          {modo === 'rango' && <><SelMes id="rd" etiqueta="Desde" valor={desde} onChange={setDesde} /><SelMes id="rh" etiqueta="Hasta" valor={hasta} onChange={setHasta} /></>}
          {modo === 'sueltos' && (
            <div className="cl-field vt-grow"><label htmlFor="ra">Meses de</label>
              <div className="vt-row">
                <select id="ra" className="cl-input" value={anioChips} onChange={e => setAnioChips(+e.target.value)}>{[0, 1, 2].map(i => <option key={i} value={parseInt(ACTUAL.slice(0, 4), 10) - i}>{parseInt(ACTUAL.slice(0, 4), 10) - i}</option>)}</select>
                <div className="cl-segmented" role="group" aria-label="Meses">{MESES.map((n, i) => { const p = `${anioChips}-${String(i + 1).padStart(2, '0')}`; return <button key={p} type="button" aria-pressed={sueltos.includes(p)} onClick={() => alternar(p)}>{n.slice(0, 3)}</button> })}</div>
              </div></div>)}
        </div>

        <div className="cl-field"><label>Comparar contra</label>
          <div className="vt-row">
            <label className="vt-check"><input type="checkbox" checked={comp.anterior} onChange={e => setComp({ ...comp, anterior: e.target.checked })} /> El periodo anterior{periodos.length > 0 && comp.anterior ? ` (${etiqueta(periodos.map(p => desplazar(p, -span)))})` : ''}</label>
            <label className="vt-check"><input type="checkbox" checked={comp.anio} onChange={e => setComp({ ...comp, anio: e.target.checked })} /> El mismo periodo del año anterior{periodos.length > 0 && comp.anio ? ` (${etiqueta(periodos.map(p => desplazar(p, -12)))})` : ''}</label>
          </div></div>

        <div className="vt-row">
          {jefe && <FiltroVendedor f={f0} setF={setF} requerido={aud === 'vend'} />}
          <button className="cl-btn cl-btn--primary" disabled={!!invalido}>Generar reporte</button>
          {invalido && <span className="vt-nota" role="alert">{invalido}</span>}
          {!invalido && <span className="vt-nota">{periodos.length} mes{periodos.length === 1 ? '' : 'es'}: {etiqueta(periodos)}</span>}
        </div>
      </form>

      {!pedir && <div className="no-print"><Vacio titulo="Elige el periodo y genera el reporte" texto="El reporte arranca con la conclusión, explica qué cambió y termina con lo que hay que hacer." /></div>}
      {pedir && error && <Fallo error={error} />}
      {pedir && !datos && !error && <Cargando />}
      {datos && <Cuerpo d={datos} />}
    </div>
  )
}
