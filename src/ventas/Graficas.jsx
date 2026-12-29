import { useState } from 'react'
import { pesos, pct, num, nombrePeriodo } from './ui.jsx'

const AZUL = '#2a78d6', NARANJA = '#eb6834', VERDE = '#1baf7a', AMBAR = '#eda100'

// Monto corto para etiquetas dentro de graficas: $781 k, $1.2 M.
export function compacto(n) {
  if (n == null) return '-'
  const a = Math.abs(n), s = n < 0 ? '-' : ''
  if (a >= 1e6) return `${s}$${(a / 1e6).toFixed(a >= 1e7 ? 0 : 1)} M`
  if (a >= 1e3) return `${s}$${Math.round(a / 1e3)} k`
  return `${s}$${Math.round(a)}`
}

// Cambio contra una base: siempre con palabras (sube / baja), no solo color.
export function Delta({ v, base = 'sin base' }) {
  if (v == null) return <span className="cl-badge cl-badge--neutro">{base}</span>
  if (Math.abs(v) < 0.0005) return <span className="cl-badge cl-badge--neutro">Sin cambio</span>
  const sube = v > 0
  return <span className={'cl-badge ' + (sube ? 'cl-badge--completado' : 'cl-badge--error')}>{sube ? 'Sube' : 'Baja'} {pct(Math.abs(v))}</span>
}

// Conclusion en una frase arriba de cada reporte (storytelling: primero lo que importa, luego el detalle).
export function Titular({ texto, detalle }) {
  if (!texto) return null
  return (
    <section className="vt-conclusion" aria-label="Conclusion">
      <p className="vt-conclusion__t">{texto.charAt(0).toUpperCase() + texto.slice(1)}</p>
      {detalle && <p className="vt-nota">{detalle}</p>}
    </section>
  )
}

// Explicacion corta de para que sirve la pagina.
export const Intro = ({ children }) => <p className="vt-intro">{children}</p>

// Resumen de lo que esta filtrado, para no tener que adivinarlo.
export function Chips({ items }) {
  const l = items.filter(Boolean)
  return <div className="vt-chips no-print" aria-label="Filtros aplicados">{l.map(x => <span key={x} className="vt-chipf">{x}</span>)}</div>
}

// Barras horizontales: largo = periodo actual, marca = periodo anterior, etiqueta con monto, variacion y peso.
export function BarrasH({ filas, titulo, etqActual, etqPrevio, tope = 10, fmt = compacto, total }) {
  const [h, setH] = useState(null)
  let l = [...filas].sort((a, b) => b.valor - a.valor)
  if (l.length > tope) {
    const resto = l.slice(tope - 1)
    l = l.slice(0, tope - 1).concat([{ n: `Otros (${resto.length})`, valor: resto.reduce((s, x) => s + x.valor, 0), previo: resto.reduce((s, x) => s + (x.previo || 0), 0) }])
  }
  if (!l.length) return null
  const max = Math.max(...l.map(x => Math.max(x.valor, x.previo || 0)), 1)
  const suma = total ?? l.reduce((s, x) => s + x.valor, 0)
  return (
    <section className="cl-card vt-stack" style={{ gap: 'var(--space-2)' }}>
      <h2>{titulo}</h2>
      <div className="vt-leyenda" aria-hidden="true">
        <span><i className="vt-sw" style={{ background: AZUL }} /> {etqActual}</span>
        {l.some(x => x.previo != null) && <span><i className="vt-sw vt-sw--marca" /> {etqPrevio}</span>}
      </div>
      <ul className="vt-barras">
        {l.map((x, i) => {
          const v = x.previo ? x.valor / x.previo - 1 : null
          return (
            <li key={x.n} className={h === i ? 'is-h' : ''} onMouseEnter={() => setH(i)} onMouseLeave={() => setH(null)}>
              <span className="vt-barras__n" title={x.n}>{x.n}</span>
              <span className="vt-barras__pista" role="img" aria-label={`${x.n}: ${pesos(x.valor)}${x.previo != null ? `, antes ${pesos(x.previo)}` : ''}`}>
                <span className="vt-barras__b" style={{ width: `${Math.max(x.valor / max * 100, x.valor > 0 ? 1 : 0)}%` }} />
                {x.previo != null && x.previo > 0 && <span className="vt-barras__m" style={{ left: `${x.previo / max * 100}%` }} />}
              </span>
              <span className="vt-barras__v">{fmt(x.valor)}<small>{suma > 0 ? ` · ${pct(x.valor / suma)}` : ''}</small></span>
              <span className="vt-barras__d">{x.previo != null ? (x.previo > 0 ? <Delta v={v} /> : <span className="cl-badge cl-badge--neutro">{x.valor > 0 ? 'Nuevo' : 'Sin venta'}</span>) : null}</span>
            </li>)
        })}
      </ul>
    </section>
  )
}

// Avance contra meta: barra, marca de la meta y porcentaje (el estado va en palabras aparte).
export function Bullet({ valor, meta }) {
  if (!meta) return <span className="cl-muted">Sin meta</span>
  const r = valor / meta, max = Math.max(1.25, r * 1.05)
  const color = r >= 1 ? VERDE : r >= 0.8 ? AMBAR : NARANJA
  return (
    <span className="vt-bullet" role="img" aria-label={`${pct(r)} de la meta`}>
      <span className="vt-bullet__b" style={{ width: `${Math.min(r / max, 1) * 100}%`, background: color }} />
      <span className="vt-bullet__meta" style={{ left: `${100 / max}%` }} title="Meta" />
    </span>
  )
}

// Mini tendencia para dentro de una tarjeta; el ultimo punto va marcado.
export function Sparkline({ valores, ancho = 120, alto = 28, etiqueta }) {
  if (!valores || valores.length < 2) return null
  const mx = Math.max(...valores), mn = Math.min(...valores), rango = mx - mn || 1
  const x = i => 3 + i * (ancho - 6) / (valores.length - 1), y = v => alto - 4 - (v - mn) / rango * (alto - 8)
  const d = valores.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(' ')
  const u = valores.length - 1
  return (
    <svg width={ancho} height={alto} viewBox={`0 0 ${ancho} ${alto}`} role="img" aria-label={etiqueta || 'Tendencia'}>
      <path d={d} fill="none" stroke={AZUL} strokeWidth="1.5" strokeLinejoin="round" />
      <circle cx={x(u)} cy={y(valores[u])} r="3" fill={AZUL} stroke="#fff" strokeWidth="1.5" />
    </svg>
  )
}

// Frase de variacion para titulares.
export const frasVar = (v, ref) => v == null ? `sin ${ref} para comparar` : Math.abs(v) < 0.0005 ? `igual que ${ref}` : `${pct(Math.abs(v))} ${v > 0 ? 'más' : 'menos'} que ${ref}`
export { nombrePeriodo, num, AZUL, NARANJA, VERDE, AMBAR }
