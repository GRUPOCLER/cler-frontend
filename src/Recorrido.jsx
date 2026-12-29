// Motor de la visita guiada: resalta un elemento real de la pantalla y explica con una tarjeta.
// Teclado: flechas para avanzar o volver, Escape para omitir. Lector de pantalla: dialogo con titulo, descripcion y "Paso X de N".
import { useEffect, useLayoutEffect, useRef, useState } from 'react'

const reducido = () => window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches
function visible(el) {
  if (!el) return null
  const r = el.getBoundingClientRect()
  if (r.width < 4 || r.height < 4) return null
  if (r.bottom < 0 || r.top > innerHeight || r.right < 0 || r.left > innerWidth) return null
  return r
}

export default function Recorrido({ pasos, onFin }) {
  const [i, setI] = useState(0)
  const [pos, setPos] = useState(null)         // { foco: rect|null, x, y }
  const tarjeta = useRef(null)
  const previo = useRef(document.activeElement)
  const paso = pasos[i]
  const ultimo = i === pasos.length - 1
  const fin = (res) => { try { previo.current && previo.current.focus && previo.current.focus() } catch { /* nada */ } onFin(res) }
  const sig = () => (ultimo ? fin('completada') : setI(i + 1))
  const ant = () => i > 0 && setI(i - 1)

  // Ubica el resaltado y la tarjeta; se recalcula al cambiar el tamano o el desplazamiento
  const objetivo = () => {
    const q = (x) => (x ? document.querySelector(x) : null)
    const r = visible(q(paso.selector))
    if (r) return { r, alt: false }
    const r2 = visible(q(paso.selectorAlt))
    return r2 ? { r: r2, alt: true } : { r: null, alt: false }
  }
  const ubicar = () => {
    const { r, alt } = objetivo()
    const t = tarjeta.current; if (!t) return
    const w = t.offsetWidth, h = t.offsetHeight, vw = innerWidth, vh = innerHeight, g = 14
    if (!r) { setPos({ foco: null, alt: false, x: Math.max(12, (vw - w) / 2), y: Math.max(12, (vh - h) / 2) }); return }
    const f = { left: r.left - 6, top: r.top - 6, width: r.width + 12, height: r.height + 12 }
    // Solo el eje principal debe caber; el otro eje se ajusta para no salirse de la pantalla
    const cab = {
      derecha: { x: f.left + f.width + g, y: f.top, ok: f.left + f.width + g + w <= vw - 8 },
      izquierda: { x: f.left - w - g, y: f.top, ok: f.left - w - g >= 8 },
      abajo: { x: f.left, y: f.top + f.height + g, ok: f.top + f.height + g + h <= vh - 8 },
      arriba: { x: f.left, y: f.top - h - g, ok: f.top - g - h >= 8 },
    }
    const lado = [paso.lado || 'abajo', 'abajo', 'derecha', 'arriba', 'izquierda'].find(l => cab[l].ok)
    let x, y
    if (lado) { x = cab[lado].x; y = cab[lado].y } else { x = (vw - w) / 2; y = Math.min(vh - h - 12, f.top + f.height + g) }
    x = Math.min(Math.max(8, x), vw - w - 8); y = Math.min(Math.max(8, y), vh - h - 8)
    setPos({ foco: f, alt, x, y })
  }
  useLayoutEffect(() => {
    const el = (paso.selector && document.querySelector(paso.selector)) || (paso.selectorAlt && document.querySelector(paso.selectorAlt))
    if (el && el.scrollIntoView) el.scrollIntoView({ block: 'nearest', behavior: reducido() ? 'auto' : 'smooth' })
    ubicar()
    const t = setTimeout(ubicar, reducido() ? 0 : 350)   // tras el desplazamiento suave
    return () => clearTimeout(t)
  }, [i])
  useEffect(() => {
    const re = () => ubicar()
    window.addEventListener('resize', re); window.addEventListener('scroll', re, true)
    return () => { window.removeEventListener('resize', re); window.removeEventListener('scroll', re, true) }
  })
  // Foco en la tarjeta en cada paso, para que el lector de pantalla la lea
  useEffect(() => { tarjeta.current && tarjeta.current.focus({ preventScroll: true }) }, [i])
  useEffect(() => {
    const k = (e) => {
      if (e.key === 'Escape') { e.preventDefault(); fin('omitida') }
      else if (e.key === 'ArrowRight') { e.preventDefault(); sig() }
      else if (e.key === 'ArrowLeft') { e.preventDefault(); ant() }
      else if (e.key === 'Tab' && tarjeta.current) {
        const l = [...tarjeta.current.querySelectorAll('button')]; const a = l[0], z = l[l.length - 1]
        if (e.shiftKey && (document.activeElement === a || document.activeElement === tarjeta.current)) { e.preventDefault(); z.focus() }
        else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus() }
      }
    }
    document.addEventListener('keydown', k); return () => document.removeEventListener('keydown', k)
  })
  const sinFoco = !pos || !pos.foco
  const texto = (sinFoco || (pos && pos.alt)) && paso.alterno ? paso.alterno : paso.texto
  return (
    <div className="rec-raiz">
      <div className="rec-bloqueo" aria-hidden="true" />
      {pos && pos.foco && <div className="rec-foco" aria-hidden="true" style={{ left: pos.foco.left, top: pos.foco.top, width: pos.foco.width, height: pos.foco.height }} />}
      {sinFoco && <div className="rec-velo" aria-hidden="true" />}
      <div ref={tarjeta} className="rec-tarjeta" role="dialog" aria-modal="true" aria-labelledby="rec-t" aria-describedby="rec-d" tabIndex={-1}
        style={pos ? { left: pos.x, top: pos.y } : { opacity: 0 }}>
        <div className="rec-meta"><span id="rec-n">Paso {i + 1} de {pasos.length}</span>
          <span className="rec-puntos" aria-hidden="true">{pasos.map((p, k) => <i key={p.id} className={k === i ? 'on' : k < i ? 'hecho' : ''} />)}</span></div>
        <h2 id="rec-t" className="rec-titulo">{paso.titulo}</h2>
        <p id="rec-d" className="rec-texto">{texto}</p>
        <div className="rec-pie">
          <button type="button" className="btn-sec" onClick={() => fin('omitida')}>Omitir visita</button>
          <span style={{ flex: 1 }} />
          {i > 0 && <button type="button" className="btn-sec" onClick={ant}>Anterior</button>}
          <button type="button" className="btn-principal" onClick={sig}>{ultimo ? 'Terminar' : 'Siguiente'}</button>
        </div>
        <div className="rec-ayuda" aria-hidden="true">Atajos: flecha derecha e izquierda para moverte, Esc para omitir.</div>
      </div>
    </div>
  )
}

// Guia de primera vez en un modulo: tarjeta no bloqueante, no roba el foco ni tapa el trabajo
export function GuiaModulo({ guia, onEntendido, onAyuda }) {
  return (
    <section className="gm-tarjeta" role="region" aria-label={'Primera vez en ' + guia.nombre}>
      <div className="gm-cab"><span className="chip chip-raiker">Primera vez aquí</span><b>{guia.nombre}</b></div>
      <p className="gm-para">{guia.para}</p>
      <ol className="gm-pasos">{guia.pasos.map(p => <li key={p}>{p}</li>)}</ol>
      <div className="gm-pie">
        <button type="button" className="btn-sec" onClick={onAyuda}>Ver la ayuda completa</button>
        <button type="button" className="btn-principal" onClick={onEntendido}>Entendido</button>
      </div>
    </section>
  )
}
