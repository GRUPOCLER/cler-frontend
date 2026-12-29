import { useState } from 'react'
import { pesos, nombrePeriodo } from './ui.jsx'

export const COLOR = { act: '#2a78d6', ant: '#eb6834', anio: '#6250d6', neutro: '#5b5a56' }
const corto = (n) => { const a = Math.abs(n), s = n < 0 ? '-' : ''; return a >= 1e6 ? `${s}$${(a / 1e6).toFixed(1)} M` : a >= 1e3 ? `${s}$${Math.round(a / 1e3)} mil` : `${s}$${Math.round(a)}` }
const mes = (p) => ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'][parseInt(p.slice(5, 7), 10) - 1] + ' ' + p.slice(2, 4)

// Tendencia mensual del periodo elegido contra sus comparaciones (linea solida / punteada / de puntos + leyenda con palabras).
// Con un solo mes se dibujan barras agrupadas.
export function Tendencia({ serie, comparaciones }) {
  const [h, setH] = useState(null)
  const W = 820, H = 260, mi = 70, md = 24, ms = 24, mb = 34
  const conDatos = (k) => serie.some(s => (s[k] || 0) > 0)
  const sinDatos = comparaciones.filter(c => !conDatos(c.clave)).map(c => c.clave === 'anio' ? 'año anterior' : 'periodo anterior')
  const lineas = [{ k: 'monto', n: 'Este periodo', c: COLOR.act, d: '' }, ...comparaciones.filter(c => conDatos(c.clave)).map(c => ({ k: c.clave, n: c.clave === 'anio' ? 'Año anterior' : 'Periodo anterior', c: c.clave === 'anio' ? COLOR.anio : COLOR.ant, d: c.clave === 'anio' ? '2 4' : '7 4' }))]
  const max = Math.max(...serie.flatMap(s => lineas.map(l => s[l.k] || 0)), 1)
  const y = v => H - mb - (v / max) * (H - mb - ms)
  const unico = serie.length === 1
  const x = i => unico ? mi + (W - mi - md) / 2 : mi + i * (W - mi - md) / (serie.length - 1)
  const ancho = 44
  return (
    <div>
      <div className="vt-leyenda" role="list">{lineas.map(l => <span key={l.k} role="listitem"><svg width="30" height="10" aria-hidden="true"><line x1="0" x2="30" y1="5" y2="5" stroke={l.c} strokeWidth="3" strokeDasharray={l.d} /></svg> {l.n}</span>)}</div>
      <svg className="vt-chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Venta mensual del periodo contra sus comparaciones">
        {[0, 0.5, 1].map(f => <g key={f}><line x1={mi} x2={W - md} y1={y(max * f)} y2={y(max * f)} stroke="#e4e3df" /><text x={mi - 8} y={y(max * f)} dy="0.35em" textAnchor="end">{corto(max * f)}</text></g>)}
        {unico
          ? lineas.map((l, j) => { const v = serie[0][l.k] || 0, bx = x(0) - (lineas.length * (ancho + 10)) / 2 + j * (ancho + 10); return (
              <g key={l.k}><rect x={bx} y={y(v)} width={ancho} height={Math.max(0, H - mb - y(v))} rx="4" fill={l.c} /><text x={bx + ancho / 2} y={y(v) - 6} textAnchor="middle" style={{ fill: '#222' }}>{corto(v)}</text></g>) })
          : lineas.map(l => <g key={l.k}>
              <path d={serie.map((s, i) => `${i ? 'L' : 'M'}${x(i)},${y(s[l.k] || 0)}`).join(' ')} fill="none" stroke={l.c} strokeWidth={l.k === 'monto' ? 3 : 2} strokeDasharray={l.d} strokeLinejoin="round" />
              {serie.map((s, i) => <circle key={i} cx={x(i)} cy={y(s[l.k] || 0)} r={l.k === 'monto' ? 4.5 : 3.5} fill={l.c} stroke="#fff" strokeWidth="2" />)}
            </g>)}
        {serie.map((s, i) => <g key={s.periodo}>
          <text x={x(i)} y={H - 10} textAnchor="middle">{mes(s.periodo)}</text>
          <rect x={x(i) - 24} y={ms} width={48} height={H - mb - ms} fill="transparent" onMouseEnter={() => setH(i)} onMouseLeave={() => setH(null)} />
        </g>)}
        {h != null && !unico && <line x1={x(h)} x2={x(h)} y1={ms} y2={H - mb} stroke="#9a9993" strokeDasharray="3 3" />}
        {!unico && lineas.map(l => <text key={'e' + l.k} x={W - md + 2} y={y(serie[serie.length - 1][l.k] || 0)} dy="0.35em" textAnchor="start" style={{ fill: l.c, fontWeight: 700, fontSize: 10 }}>{''}</text>)}
      </svg>
      {sinDatos.length > 0 && <p className="vt-nota">Sin ventas registradas en: {sinDatos.join(' y ')}; por eso no se dibuja esa línea.</p>}
      <div className="vt-tip" aria-live="polite">{h != null ? `${nombrePeriodo(serie[h].periodo)}: ${pesos(serie[h].monto)}` + comparaciones.filter(c => conDatos(c.clave)).map(c => ` · ${c.clave === 'anio' ? 'año anterior' : 'periodo anterior'} ${pesos(serie[h][c.clave])}`).join('') : 'Pasa el cursor sobre un mes para ver el detalle.'}</div>
    </div>
  )
}

// Puente de variacion: de la venta de la comparacion a la venta actual, con lo que sumo o resto cada elemento.
export function Puente({ puente }) {
  const { base, final, pasos, dimension, base_etiqueta, final_etiqueta } = puente
  const n = pasos.length + 2, W = 820, H = 300, mi = 20, mb = 66, ms = 34
  const barras = []
  let acum = base
  barras.push({ nombre: base_etiqueta, ini: 0, fin: base, tipo: 'tot', v: base })
  pasos.forEach(p => { barras.push({ nombre: p.nombre, ini: acum, fin: acum + p.delta, tipo: p.delta >= 0 ? 'up' : 'down', v: p.delta }); acum += p.delta })
  barras.push({ nombre: final_etiqueta, ini: 0, fin: final, tipo: 'tot', v: final })
  const cambio = pasos.reduce((s, p) => s + Math.abs(p.delta), 0)
  const recorte = Math.max(base, final) > 4 * cambio && cambio > 0
  const min = recorte ? Math.floor(Math.min(base, final, ...barras.map(b => Math.min(b.ini, b.fin))) * 0.8) : 0
  const max = Math.max(...barras.map(b => Math.max(b.ini, b.fin)), 1)
  const y = v => H - mb - ((v - min) / (max - min || 1)) * (H - mb - ms)
  const bw = (W - mi * 2) / n
  const col = { tot: COLOR.neutro, up: COLOR.act, down: COLOR.ant }
  return (
    <div>
      <svg className="vt-chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Puente de la venta por ${dimension}: de ${corto(base)} a ${corto(final)}`}>
        {barras.map((b, i) => {
          const x0 = mi + i * bw + bw * 0.15, w = bw * 0.7, top = y(Math.max(b.ini, b.fin)), alto = Math.max(2, Math.abs(y(b.ini) - y(b.fin)))
          const nombre = b.nombre.length > 16 ? b.nombre.slice(0, 15) + '…' : b.nombre
          return (
            <g key={i}>
              {i < barras.length - 1 && <line x1={x0 + w} x2={x0 + bw} y1={y(i === 0 ? base : barras[i].fin)} y2={y(i === 0 ? base : barras[i].fin)} stroke="#b9b8b2" strokeDasharray="3 3" />}
              <rect x={x0} y={top} width={w} height={alto} rx="3" fill={col[b.tipo]} />
              <text x={x0 + w / 2} y={top - 6} textAnchor="middle" style={{ fill: '#222', fontWeight: 700 }}>{b.tipo === 'tot' ? corto(b.v) : (b.v >= 0 ? '+' : '') + corto(b.v)}</text>
              <text x={x0 + w / 2} y={H - mb + 16} textAnchor="middle">{nombre}</text>
              <text x={x0 + w / 2} y={H - mb + 30} textAnchor="middle" style={{ fontSize: 9 }}>{b.tipo === 'up' ? 'sube' : b.tipo === 'down' ? 'baja' : ''}</text>
            </g>)
        })}
        <line x1={mi} x2={W - mi} y1={H - mb} y2={H - mb} stroke="#9a9993" />
      </svg>
      {recorte && <p className="vt-nota">El eje está recortado para que se vean los cambios; las barras de totales no empiezan en cero.</p>}
    </div>
  )
}
