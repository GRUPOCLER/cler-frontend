// Piezas compartidas por todos los modulos. Si algo se repite en 2+ pantallas, vive aqui.
import { useEffect, useRef, useState } from 'react'

export function Modal({ titulo, sub, onClose, children, footer, ancho }) {
  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className={'modal-box' + (ancho ? ' modal-box--' + ancho : '')} onClick={e => e.stopPropagation()} role="dialog" aria-modal="true" aria-label={titulo}>
        <div className="modal-head">
          <div><div className="modal-titulo">{titulo}</div>{sub && <div className="modal-sub">{sub}</div>}</div>
          <button className="modal-close" onClick={onClose} aria-label="Cerrar">&times;</button>
        </div>
        <div className="modal-body">{children}</div>
        {footer && <div className="modal-foot">{footer}</div>}
      </div>
    </div>
  )
}

// Regla @page de impresion mientras la vista esta montada.
export function usarTamanoPagina(reglaCss) {
  useEffect(() => {
    const estilo = document.createElement('style')
    estilo.textContent = reglaCss
    document.head.appendChild(estilo)
    return () => document.head.removeChild(estilo)
  }, [reglaCss])
}

// Sondeo periodico que se pausa con la pestana oculta y refresca al volver (menos carga al servidor y a Odoo).
// Siempre llama a la version mas reciente de fn, asi que no hace falta memoizarla.
export function useSondeo(fn, ms, activo = true) {
  const ref = useRef(fn)
  ref.current = fn
  useEffect(() => {
    if (!activo) return
    const tick = () => { if (!document.hidden) ref.current() }
    const i = setInterval(tick, ms)
    document.addEventListener('visibilitychange', tick)
    return () => { clearInterval(i); document.removeEventListener('visibilitychange', tick) }
  }, [ms, activo])
}

export const pct = (a, b) => (b ? (100 * a) / b : 0)

export function useToast() {
  const [msg, setMsg] = useState(null)
  const show = (texto, tipo = 'ok', ms) => {
    setMsg({ texto, tipo })
    // los errores se leen mas despacio: duran lo que su texto pide (minimo 6 s)
    setTimeout(() => setMsg(null), ms || (tipo === 'error' ? Math.min(12000, Math.max(6000, String(texto).length * 70)) : 3200))
  }
  const Toast = () => msg
    ? <div className={'toast ' + msg.tipo}>{msg.texto}</div>
    : null
  return [show, Toast]
}

// Sello de pertenencia: va al pie de todas las pantallas (menos las que se imprimen)
export function PieCLER({ className = '' }) {
  return (
    <footer className={'pie-cler ' + className}>
      <span className="cl-logo cl-logo--color pie-cler-logo" aria-hidden="true"></span>
      <span>Realizado por el área de <b>Transformación Digital</b> · Grupo CLER 2026</span>
    </footer>
  )
}
