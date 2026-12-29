// Piezas compartidas por todos los modulos. Si algo se repite en 2+ pantallas, vive aqui.
import { useEffect, useRef, useState } from 'react'

const pilaModales = []
const FOCO = 'button,[href],input,select,textarea,[tabindex]:not([tabindex="-1"])'
// Ventana modal accesible: Escape cierra, el foco queda dentro (Tab y Shift+Tab) y vuelve a donde estaba al cerrar.
export function Modal({ titulo, sub, onClose, children, footer, ancho }) {
  const caja = useRef(null)
  const cerrar = useRef(onClose); cerrar.current = onClose
  useEffect(() => {
    const previo = document.activeElement, yo = {}
    pilaModales.push(yo)
    const foco = () => [...caja.current.querySelectorAll(FOCO)].filter(e => !e.disabled && e.offsetParent !== null)
    const l = foco()
    ;(caja.current.querySelector('[data-autofocus]') || l.find(e => !e.classList.contains('modal-close')) || l[0] || caja.current).focus()
    const k = (e) => {
      if (pilaModales[pilaModales.length - 1] !== yo) return        // solo responde la ventana de arriba
      if (e.key === 'Escape') { e.stopPropagation(); cerrar.current && cerrar.current() }
      else if (e.key === 'Tab') {
        const f = foco(); if (!f.length) return
        if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus() }
        else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus() }
      }
    }
    document.addEventListener('keydown', k)
    return () => { document.removeEventListener('keydown', k); pilaModales.splice(pilaModales.indexOf(yo), 1); try { previo && previo.focus && previo.focus() } catch { /* nada */ } }
  }, [])
  return (
    <div className="modal-overlay" onClick={onClose}>
      <div ref={caja} tabIndex={-1} className={'modal-box' + (ancho ? ' modal-box--' + ancho : '')} onClick={e => e.stopPropagation()} role="dialog" aria-modal="true" aria-label={titulo}>
        <div className="modal-head">
          <div><div className="modal-titulo">{titulo}</div>{sub && <div className="modal-sub">{sub}</div>}</div>
          <button type="button" className="modal-close" onClick={onClose} aria-label="Cerrar">&times;</button>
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

// Mensajes de error que una persona de almacen entiende: que paso y que hacer
const ERR_HTTP = {
  400: 'La solicitud no es válida. Revisa los datos e inténtalo de nuevo.',
  403: 'No tienes permiso para esta acción. Si la necesitas, pídela a tu gerente.',
  404: 'No se encontró lo que buscas. Puede que ya no exista; actualiza la pantalla.',
  409: 'Otro cambio se hizo antes que el tuyo. Actualiza la pantalla e inténtalo de nuevo.',
  413: 'El archivo es demasiado grande.',
  422: 'Falta un dato o alguno es incorrecto. Revisa el formulario.',
}
export function amigable(texto) {
  const t = String(texto == null ? '' : texto).trim()
  if (!t || t === '[object Object]') return 'Algo salió mal. Inténtalo de nuevo.'
  if (/failed to fetch|load failed|networkerror|network request failed/i.test(t)) return 'No hay conexión con el servidor. Revisa tu internet e inténtalo de nuevo.'
  const m = t.match(/^Error (\d{3})$/)
  if (m) {
    const c = Number(m[1])
    if (ERR_HTTP[c]) return ERR_HTTP[c]
    if (c === 502 || c === 503 || c === 504) return 'El servidor no responde en este momento (puede estar actualizándose). Espera un minuto e inténtalo de nuevo.'
    if (c >= 500) return 'El servidor tuvo un problema. Inténtalo de nuevo; si sigue, avisa a Transformación Digital.'
  }
  return t
}

export function useToast() {
  const [msg, setMsg] = useState(null)
  const show = (texto, tipo = 'ok', ms) => {
    setMsg({ texto: tipo === 'error' ? amigable(texto) : texto, tipo })
    // los errores se leen mas despacio: duran lo que su texto pide (minimo 6 s)
    setTimeout(() => setMsg(null), ms || (tipo === 'error' ? Math.min(12000, Math.max(6000, amigable(texto).length * 70)) : 3200))
  }
  const Toast = () => msg
    ? <div className={'toast ' + msg.tipo} role={msg.tipo === 'error' ? 'alert' : 'status'}>{msg.texto}</div>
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
