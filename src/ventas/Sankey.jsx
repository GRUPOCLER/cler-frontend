import { useMemo, useState } from 'react'
import { pesos, pct } from './ui.jsx'

// Paleta categorica validada (claro): se asigna en orden fijo a las divisiones; vendedor y marca van en gris neutro.
const PALETA = ['#2a78d6', '#eb6834', '#1baf7a', '#eda100', '#e87ba4', '#008300', '#6250d6', '#e34948']
const NEUTRO = '#6b6a66'
const W = 920, MARG_IZQ = 150, MARG_DER = 230, ANCHO_NODO = 14, SEP = 10

function disponer(nodos, enlaces) {
  const cols = [0, 1, 2].map(c => nodos.filter(n => n.col === c).sort((a, b) => b.valor - a.valor))
  const alto = Math.max(380, Math.max(...cols.map(c => c.length)) * 34)
  const k = Math.min(...cols.filter(c => c.length).map(c => (alto - SEP * (c.length - 1)) / c.reduce((s, n) => s + n.valor, 0)))
  const xs = [MARG_IZQ, (W - ANCHO_NODO) / 2, W - MARG_DER - ANCHO_NODO]
  const pos = {}
  cols.forEach((c, ci) => {
    const usado = c.reduce((s, n) => s + n.valor * k, 0) + SEP * (c.length - 1)
    let y = (alto - usado) / 2
    c.forEach(n => { pos[n.id] = { x: xs[ci], y, h: Math.max(2, n.valor * k), n }; y += n.valor * k + SEP })
  })
  const sal = {}, ent = {}
  const ls = enlaces.map(l => ({ ...l, w: l.valor * k }))
  const porOrigen = (id) => ls.filter(l => l.source === id).sort((a, b) => pos[a.target].y - pos[b.target].y)
  const porDestino = (id) => ls.filter(l => l.target === id).sort((a, b) => pos[a.source].y - pos[b.source].y)
  Object.keys(pos).forEach(id => {
    let y = pos[id].y; porOrigen(+id).forEach(l => { l.y0 = y + l.w / 2; y += l.w })
    y = pos[id].y; porDestino(+id).forEach(l => { l.y1 = y + l.w / 2; y += l.w })
  })
  return { pos, ls, alto }
}

export default function Sankey({ nodos, enlaces, columnas, total }) {
  const [activo, setActivo] = useState(null)   // { tipo: 'nodo'|'enlace', id }
  const { pos, ls, alto } = useMemo(() => disponer(nodos, enlaces), [nodos, enlaces])
  const color = useMemo(() => {
    const m = {}
    nodos.filter(n => n.col === 1).sort((a, b) => b.valor - a.valor).forEach((n, i) => { m[n.id] = PALETA[i % PALETA.length] })
    return m
  }, [nodos])
  const nombre = (id) => pos[id].n.nombre
  const tono = (l) => color[l.target] && pos[l.target].n.col === 1 ? color[l.target] : color[l.source] || NEUTRO
  const relacionado = (l) => !activo || (activo.tipo === 'enlace' ? activo.id === l.i : activo.id === l.source || activo.id === l.target)
  const texto = activo
    ? activo.tipo === 'enlace'
      ? (l => `${nombre(l.source)} → ${nombre(l.target)}: ${pesos(l.valor)} (${pct(l.valor / total)} del total)`)(ls[activo.id])
      : `${nombre(activo.id)}: ${pesos(pos[activo.id].n.valor)}`
    : 'Pasa el cursor o enfoca un flujo para ver el detalle.'

  return (
    <div className="vt-stack" style={{ gap: 'var(--space-2)' }}>
      <svg className="vt-sankey" viewBox={`0 0 ${W} ${alto + 30}`} role="img" aria-label={`Diagrama de flujo de la venta: ${columnas.join(' a ')}. Total ${pesos(total)}.`}>
        {columnas.map((t, i) => <text key={t} x={i === 0 ? MARG_IZQ : i === 1 ? W / 2 : W - MARG_DER} y={12} textAnchor={i === 0 ? 'end' : i === 1 ? 'middle' : 'start'} style={{ fontWeight: 700, fontSize: 12, stroke: 'none' }}>{t.toUpperCase()}</text>)}
        <g transform="translate(0,18)">
          {ls.map((l, i) => {
            const a = pos[l.source], b = pos[l.target]
            const x0 = a.x + ANCHO_NODO, x1 = b.x, mx = (x0 + x1) / 2
            l.i = i
            return (
              <path key={i} className="vt-link" d={`M${x0},${l.y0} C${mx},${l.y0} ${mx},${l.y1} ${x1},${l.y1}`} fill="none" stroke={tono(l)} strokeWidth={Math.max(1, l.w)}
                strokeOpacity={relacionado(l) ? (activo ? 0.6 : 0.38) : 0.1} tabIndex={0}
                onMouseEnter={() => setActivo({ tipo: 'enlace', id: i })} onMouseLeave={() => setActivo(null)} onFocus={() => setActivo({ tipo: 'enlace', id: i })} onBlur={() => setActivo(null)}>
                <title>{`${nombre(l.source)} → ${nombre(l.target)}: ${pesos(l.valor)}`}</title>
              </path>)
          })}
          {Object.values(pos).map(({ x, y, h, n }) => {
            const izq = n.col === 0, med = n.col === 1
            return (
              <g key={n.id} onMouseEnter={() => setActivo({ tipo: 'nodo', id: n.id })} onMouseLeave={() => setActivo(null)}>
                <rect x={x} y={y} width={ANCHO_NODO} height={h} rx={3} fill={color[n.id] || NEUTRO} />
                <text x={izq ? x - 6 : med ? x + ANCHO_NODO + 6 : x + ANCHO_NODO + 6} y={y + h / 2} dy="0.35em" textAnchor={izq ? 'end' : 'start'} style={{ fontSize: 12 }}>
                  {n.nombre.length > 22 ? n.nombre.slice(0, 21) + '…' : n.nombre} · {pesos(n.valor)}
                </text>
              </g>)
          })}
        </g>
      </svg>
      <div className="vt-tip" aria-live="polite">{texto}</div>
    </div>
  )
}
