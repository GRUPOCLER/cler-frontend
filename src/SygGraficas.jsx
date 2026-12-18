// Diagramas propios de Servicio y Garantía (SVG, sin dependencias). Un color por trabajo; una sola escala por gráfica; hover con detalle.
import { useRef, useState } from 'react'
import { nf } from './graficas'

function useTip() {
  const ref = useRef(null)
  const [t, setT] = useState(null)
  const show = (e, txt) => { const r = ref.current.getBoundingClientRect(); setT({ x: e.clientX - r.left, y: e.clientY - r.top, txt }) }
  const box = t && <div className="sg-tip" style={{ left: Math.min(t.x + 14, Math.max(0, (ref.current ? ref.current.clientWidth : 400) - 200)), top: Math.max(0, t.y - 34) }}>{t.txt}</div>
  return { ref, show, hide: () => setT(null), box }
}
const pc = (v, d = 0) => `${nf(v * 100, d)} %`

// Qué tan concentrado está el problema: eje x = % de productos (de más a menos atendidos), eje y = % acumulado de las atenciones.
export function CurvaConcentracion({ curva, n80, unidadX = 'productos', unidadY = 'atenciones' }) {
  const { ref, show, hide, box } = useTip()
  const W = 380, H = 270, L = 40, R = 12, T = 14, B = 40
  const n = curva.length
  if (!n) return <div className="sg-vacio">Sin datos</div>
  const X = (i) => L + (i / n) * (W - L - R), Y = (v) => T + (1 - v) * (H - T - B)
  const d = `M${X(0)},${Y(0)} ` + curva.map((v, i) => `L${X(i + 1)},${Y(v)}`).join(' ')
  const k = Math.max(1, n80 || 1), yk = curva[Math.min(n - 1, k - 1)]
  return (
    <div className="sg-ch" ref={ref}>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`${k} de ${n} ${unidadX} concentran ${pc(yk)} de las ${unidadY}`} onMouseLeave={hide}
        onMouseMove={e => { const r = e.currentTarget.getBoundingClientRect(); const px = ((e.clientX - r.left) / r.width) * W; const i = Math.max(1, Math.min(n, Math.round(((px - L) / (W - L - R)) * n))); show(e, `Los ${nf(i)} ${unidadX} con más ${unidadY} (${pc(i / n, 1)}) suman ${pc(curva[i - 1], 1)}`) }}>
        {[0, .25, .5, .75, 1].map(v => <g key={v}><line className="eje" x1={L} x2={W - R} y1={Y(v)} y2={Y(v)} /><text x={L - 6} y={Y(v) + 4} textAnchor="end">{pc(v)}</text></g>)}
        {[0, .25, .5, .75, 1].map(v => <text key={v} x={L + v * (W - L - R)} y={H - B + 16} textAnchor="middle">{pc(v)}</text>)}
        <line className="ref" x1={X(0)} y1={Y(0)} x2={X(n)} y2={Y(1)} />
        <line className="ref" x1={L} x2={W - R} y1={Y(.8)} y2={Y(.8)} style={{ stroke: 'var(--chart-2)' }} />
        <path d={d} fill="none" stroke="var(--chart-1)" strokeWidth="2.5" strokeLinejoin="round" />
        <line className="ref" x1={X(k)} x2={X(k)} y1={Y(yk)} y2={Y(0)} />
        <circle cx={X(k)} cy={Y(yk)} r="6" fill="var(--chart-2)" stroke="var(--surface)" strokeWidth="2" />
        <text className="dest" x={Math.min(X(k) + 12, W - 215)} y={Y(yk) + 26}>{nf(k)} de {nf(n)} {unidadX} ({pc(k / n)}) → {pc(yk)}</text>
        <text x={L} y={Y(.8) - 5} style={{ fill: 'var(--chart-2)' }}>80 %</text>
        <text x={(L + W - R) / 2} y={H - 4} textAnchor="middle">% de {unidadX}, de los más a los menos {unidadY === 'piezas' ? 'usados' : 'atendidos'}</text>
        <text x={X(n) - 4} y={Y(1) + 14} textAnchor="end" style={{ fill: 'var(--ink-3)' }}>gris = reparto parejo</text>
      </svg>{box}
    </div>)
}

// Prioridad: cada punto es un producto. Derecha = más atenciones; arriba = más fallas de fábrica.
export function Cuadrante({ equipos, onClick }) {
  const { ref, show, hide, box } = useTip()
  const pts = equipos.slice(0, 60)
  if (pts.length < 3) return <div className="sg-vacio">Muy pocos productos</div>
  const W = 760, H = 360, L = 48, R = 18, T = 18, B = 44
  const mx = Math.log(Math.max(...pts.map(p => p.atenciones))), mn = Math.log(Math.max(1, Math.min(...pts.map(p => p.atenciones))) * 0.8)
  const X = (a) => L + ((Math.log(a) - mn) / (mx - mn || 1)) * (W - L - R), Y = (v) => T + (1 - v) * (H - T - B)
  const med = [...pts].map(p => p.atenciones).sort((a, b) => a - b)[Math.floor(pts.length / 2)]
  const ticks = [...new Set([1, 2, 5, 10, 20, 50, 100, 200, 500].filter(t => t >= Math.exp(mn) && t <= Math.exp(mx) * 1.05))]
  const nombrar = new Set(pts.slice(0, 5).map(p => p.equipo))
  return (
    <div className="sg-ch" ref={ref}>
      <svg viewBox={`0 0 ${W} ${H}`} onMouseLeave={hide} role="img" aria-label="Productos por número de atenciones y porcentaje de defecto de fábrica">
        {[0, .25, .5, .75, 1].map(v => <g key={v}><line className="eje" x1={L} x2={W - R} y1={Y(v)} y2={Y(v)} /><text x={L - 6} y={Y(v) + 4} textAnchor="end">{pc(v)}</text></g>)}
        {ticks.map(t => <text key={t} x={X(t)} y={H - B + 16} textAnchor="middle">{t}</text>)}
        <line className="ref" x1={L} x2={W - R} y1={Y(.5)} y2={Y(.5)} />
        <line className="ref" x1={X(med)} x2={X(med)} y1={T} y2={H - B} />
        <text x={W - R} y={T + 12} textAnchor="end" className="dest">Mucho volumen + defecto de fábrica: reclamar al proveedor</text>
        
        {pts.map(p => {
          const rec = (p.perfil || []).includes('Falla de fábrica recurrente')
          return <g key={p.equipo} style={{ cursor: 'pointer' }} onClick={() => onClick && onClick(p.equipo)} onMouseMove={e => show(e, <><b>{p.equipo}</b><br />{nf(p.atenciones)} atenciones · {pc(p.pct_defecto)} de fábrica<br />{p.dias_prom == null ? '' : `${nf(p.dias_prom, 1)} días de cierre`}</>)}>
            <circle cx={X(p.atenciones)} cy={Y(p.pct_defecto)} r="14" fill="transparent" />
            <circle cx={X(p.atenciones)} cy={Y(p.pct_defecto)} r="6" fill={rec ? 'var(--chart-2)' : 'var(--chart-1)'} stroke="var(--surface)" strokeWidth="2" />
            {nombrar.has(p.equipo) && <text x={X(p.atenciones) - 9} y={Y(p.pct_defecto) - 9} textAnchor="end" style={{ fill: 'var(--ink)', fontWeight: 600 }}>{p.equipo}</text>}
          </g>
        })}
        <text x={(L + W - R) / 2} y={H - 6} textAnchor="middle">Atenciones del producto (escala logarítmica)</text>
        <text transform={`translate(12 ${(T + H - B) / 2}) rotate(-90)`} textAnchor="middle">% de ORs por defecto de fábrica</text>
      </svg>
      <div className="sg-leyenda"><span><i style={{ background: 'var(--chart-2)' }} />Falla de fábrica recurrente</span><span><i style={{ background: 'var(--chart-1)' }} />Otros productos</span><span>60 productos con más atenciones · línea vertical = su mediana · abajo a la derecha: mucho volumen por otras causas (uso, capacitación) · clic en un punto abre su ficha</span></div>
      {box}
    </div>)
}

const SERIES = [['cerrado', 'Cerradas', 'var(--chart-1)'], ['abierto', 'Abiertas', 'var(--chart-2)'], ['cancelado', 'Canceladas', 'var(--chart-3)']]
// Órdenes por mes apiladas por estatus (cada segmento separado por 2 px).
export function MesesApilados({ meses }) {
  const { ref, show, hide, box } = useTip()
  if (!meses.length) return <div className="sg-vacio">Sin datos</div>
  const W = 720, H = 240, L = 40, R = 8, T = 10, B = 28
  const tot = (m) => m.cerrado + m.abierto + m.cancelado
  const top = Math.max(...meses.map(tot)), paso = top > 600 ? 200 : top > 300 ? 100 : top > 100 ? 50 : 20, max = Math.ceil(top / paso) * paso
  const bw = (W - L - R) / meses.length, Y = (v) => T + (1 - v / max) * (H - T - B)
  return (
    <div className="sg-ch" ref={ref}>
      <svg viewBox={`0 0 ${W} ${H}`} onMouseLeave={hide} role="img" aria-label="Órdenes por mes según estatus">
        {Array.from({ length: max / paso + 1 }, (_, i) => i * paso).map(v => <g key={v}><line className="eje" x1={L} x2={W - R} y1={Y(v)} y2={Y(v)} /><text x={L - 6} y={Y(v) + 4} textAnchor="end">{nf(v)}</text></g>)}
        {meses.map((m, i) => {
          let acc = 0; const x = L + i * bw + bw * 0.16, w = bw * 0.68
          return <g key={m.mes} onMouseMove={e => show(e, <><b>{m.mes}</b><br />{SERIES.map(([k, n]) => `${n}: ${nf(m[k])}`).join(' · ')}<br />Total {nf(tot(m))}</>)}>
            <rect x={L + i * bw} y={T} width={bw} height={H - T - B} fill="transparent" />
            {SERIES.map(([k, , c]) => { const v = m[k]; if (!v) return null; const y0 = Y(acc), y1 = Y(acc + v); acc += v; return <rect key={k} x={x} y={y1} width={w} height={Math.max(1, y0 - y1 - 2)} fill={c} rx="2" /> })}
            <text x={x + w / 2} y={H - 10} textAnchor="middle">{m.mes.slice(2)}</text>
          </g>
        })}
      </svg>
      <div className="sg-leyenda">{SERIES.map(([k, n, c]) => <span key={k}><i style={{ background: c }} />{n}</span>)}</div>{box}
    </div>)
}

// Mapa de calor producto × mes (una sola tonalidad, más oscuro = más atenciones).
export function Calor({ filas, cols, onClick }) {
  const mx = Math.max(1, ...filas.flatMap(f => f.valores))
  return (
    <div className="sg-calor" style={{ gridTemplateColumns: `minmax(120px,1.4fr) repeat(${cols.length}, 1fr)` }}>
      <span />{cols.map(c => <span key={c} className="h">{c.slice(2)}</span>)}
      {filas.map(f => [<button key={f.nombre} type="button" className="n" title={f.titulo || f.nombre} onClick={() => onClick && onClick(f.nombre)}>{f.nombre}</button>,
        ...f.valores.map((v, i) => <span key={f.nombre + i} className="c" title={`${f.nombre} · ${cols[i]}: ${v}`} style={{ background: v ? `color-mix(in srgb, var(--chart-1) ${Math.round(12 + 70 * v / mx)}%, var(--surface))` : 'var(--surface-sunken)' }}>{v || ''}</span>)])}
    </div>)
}

// Insignia de alerta de captura: la refacción SIGUE contando en las cifras; solo pide validar que su captura sea correcta.
export function AlertaCaptura({ motivos }) {
  if (!motivos || !motivos.length) return null
  return <span className="sg-revisar" title={'Revisar captura:\n• ' + motivos.join('\n• ')}>⚠ Revisar captura{motivos.length > 1 ? ` (${motivos.length})` : ''}</span>
}
