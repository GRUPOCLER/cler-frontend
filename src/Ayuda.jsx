// Ayuda contextual (panel lateral) y primeros pasos. La visita guiada vive en Recorrido.jsx / recorrido.js.
import { useEffect, useRef, useState } from 'react'
import { AYUDA, MODULOS } from './navegacion.js'
import { NOVEDADES, VERSION } from './recorrido.js'

const FOCO = 'button,[href],input,select,textarea,[tabindex]:not([tabindex="-1"])'

export function AyudaPanel({ modulo, onCerrar, onVisita }) {
  const caja = useRef(null)
  const cerrar = useRef(onCerrar); cerrar.current = onCerrar
  const [verNov, setVerNov] = useState(false)
  useEffect(() => {
    const previo = document.activeElement
    caja.current.focus()
    const k = (e) => {
      if (e.key === 'Escape') { e.stopPropagation(); cerrar.current() }
      else if (e.key === 'Tab') {
        const f = [...caja.current.querySelectorAll(FOCO)].filter(x => !x.disabled && x.offsetParent !== null); if (!f.length) return
        if (e.shiftKey && (document.activeElement === f[0] || document.activeElement === caja.current)) { e.preventDefault(); f[f.length - 1].focus() }
        else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus() }
      }
    }
    document.addEventListener('keydown', k)
    return () => { document.removeEventListener('keydown', k); try { previo && previo.focus && previo.focus() } catch { /* nada */ } }
  }, [])
  const m = MODULOS.find(x => x.id === modulo)
  const a = AYUDA[modulo]
  return (
    <>
      <div className="ayu-velo" onClick={onCerrar} aria-hidden="true" />
      <aside ref={caja} tabIndex={-1} className="ayu-panel" role="dialog" aria-modal="true" aria-labelledby="ayu-t">
        <div className="ayu-cab"><h2 id="ayu-t">{a ? `Ayuda: ${m ? m.nombre : 'este módulo'}` : 'Cómo moverte'}</h2><button type="button" className="modal-close" onClick={onCerrar} aria-label="Cerrar ayuda">&times;</button></div>
        <div className="ayu-cuerpo">
          {a ? (<>
            <div><h3>Para qué sirve</h3><p>{a.para}</p></div>
            <div><h3>Por dónde empezar</h3><ol>{a.pasos.map(p => <li key={p}>{p}</li>)}</ol></div>
          </>) : (
            <div><h3>Tu menú</h3><p>A la izquierda está el menú, ordenado por lo que haces en el día: recibir, surtir, inventario, vender… Solo ves lo que tu puesto necesita.</p></div>
          )}
          <div><h3>Moverte más rápido</h3><p>Escribe en “Ir a un módulo…” (arriba) y presiona Enter. Tu nombre, arriba a la derecha, abre Mi cuenta para cambiar tu contraseña.</p></div>
          <div><h3>¿No ves algo que necesitas?</h3><p>Tu acceso lo define el administrador según tu puesto. Pídele que revise tu perfil.</p></div>
          <div className="ayu-acciones">
            <button type="button" className="btn-sec" onClick={onVisita}>Ver la visita guiada</button>
            <button type="button" className="btn-sec" aria-expanded={verNov} onClick={() => setVerNov(!verNov)}>Qué hay de nuevo</button>
          </div>
          {verNov && (
            <div className="ayu-nov">
              <h3>Novedades (versión {VERSION})</h3>
              <ul>{[...NOVEDADES].reverse().map(n => <li key={n.titulo}><b>{n.titulo}</b> <span>{n.fecha}</span><p>{n.texto}</p></li>)}</ul>
            </div>
          )}
        </div>
      </aside>
    </>
  )
}

export function PrimerosPasos({ onOcultar, onVisita }) {
  return (
    <section aria-labelledby="pp-t" style={{ marginTop: 16 }}>
      <div className="panel-titulo" id="pp-t">Primeros pasos<button type="button" className="btn-mini" style={{ marginLeft: 'auto' }} onClick={onOcultar}>Ya lo sé, ocultar</button></div>
      <div className="pasos-ini">
        <div className="paso-ini"><b>1</b><span>Elige tu módulo en las tarjetas de abajo o en el menú de la izquierda.</span></div>
        <div className="paso-ini"><b>2</b><span>Si no sabes por dónde empezar, pulsa <b>Ayuda</b> en la barra de arriba: explica cada pantalla.</span></div>
        <div className="paso-ini"><b>3</b><span>Cambia tu contraseña temporal en <b>Mi cuenta</b> (tu nombre, arriba a la derecha).</span></div>
      </div>
      <div style={{ marginTop: 8 }}><button type="button" className="btn-sec" onClick={onVisita}>Ver la visita guiada</button></div>
    </section>
  )
}
