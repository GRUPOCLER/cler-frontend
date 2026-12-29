// Ayuda contextual (panel lateral) y bienvenida de primera vez. Ayudan a orientarse sin salir de la pantalla.
import { useEffect } from 'react'
import { AYUDA, menuDeAcceso, MODULOS } from './navegacion.js'
import * as api from './api.js'

export const claveBienvenida = (u) => 'cler_bienvenida_' + (u?.usuario || '')
export const yaVioBienvenida = (u) => { try { return localStorage.getItem(claveBienvenida(u)) === '1' } catch { return true } }
export const marcarBienvenida = (u) => { try { localStorage.setItem(claveBienvenida(u), '1') } catch { /* sin almacenamiento */ } }

function useEsc(fn) { useEffect(() => { const f = (e) => e.key === 'Escape' && fn(); window.addEventListener('keydown', f); return () => window.removeEventListener('keydown', f) }, [fn]) }

export function AyudaPanel({ modulo, onCerrar, onRecorrido }) {
  useEsc(onCerrar)
  const m = MODULOS.find(x => x.id === modulo)
  const a = AYUDA[modulo]
  return (
    <>
      <div className="ayu-velo" onClick={onCerrar} aria-hidden="true" />
      <aside className="ayu-panel" role="dialog" aria-modal="true" aria-label="Ayuda">
        <div className="ayu-cab"><h2>{a ? `Ayuda: ${m ? m.nombre : 'este módulo'}` : 'Cómo moverte'}</h2><button className="modal-close" onClick={onCerrar} aria-label="Cerrar ayuda">✕</button></div>
        <div className="ayu-cuerpo">
          {a ? (<>
            <div><h3>Para qué sirve</h3><p>{a.para}</p></div>
            <div><h3>Por dónde empezar</h3><ol>{a.pasos.map(p => <li key={p}>{p}</li>)}</ol></div>
          </>) : (
            <div><h3>Tu menú</h3><p>A la izquierda está el menú, ordenado por lo que haces en el día: recibir, surtir, inventario, vender… Solo ves lo que tu puesto necesita.</p></div>
          )}
          <div><h3>Moverte más rápido</h3><p>Escribe en “Ir a un módulo…” (arriba) y presiona Enter. Tu nombre, arriba a la derecha, abre Mi cuenta para cambiar tu contraseña.</p></div>
          <div><h3>¿No ves algo que necesitas?</h3><p>Tu acceso lo define el administrador según tu puesto. Pídele que revise tu perfil.</p></div>
          <button type="button" className="btn-sec" onClick={onRecorrido}>Ver la bienvenida otra vez</button>
        </div>
      </aside>
    </>
  )
}

export function Bienvenida({ user, onCerrar }) {
  useEsc(onCerrar)
  const grupos = menuDeAcceso(user?.modulos || {}, !!user?.es_admin)
  return (
    <div className="modal-overlay" onClick={onCerrar}>
      <div className="modal-box" onClick={e => e.stopPropagation()} role="dialog" aria-modal="true" aria-label="Bienvenida">
        <div className="modal-head"><div className="modal-titulo">Bienvenido, {user?.nombre || user?.usuario}</div></div>
        <div className="modal-body">
          <p className="wz-ayuda">Esta plataforma reúne las herramientas del trabajo diario. Según tu puesto, esto es lo que puedes hacer:</p>
          {grupos.length === 0
            ? <div className="wz-aviso">Todavía no tienes módulos asignados. Pídele acceso al administrador.</div>
            : <div className="bv-lista">{grupos.flatMap(g => g.items).slice(0, 6).map(i => <div key={i.id} className="bv-item"><b>{i.nombre}</b><span>{i.para}</span></div>)}</div>}
          <p className="wz-ayuda">Si te pierdes, el botón <b>Ayuda</b> de la barra de arriba te explica la pantalla donde estés.</p>
        </div>
        <div className="modal-foot"><span style={{ flex: 1 }} /><button className="btn-principal" onClick={onCerrar}>Entendido, empezar</button></div>
      </div>
    </div>
  )
}

export function PrimerosPasos({ user, onOcultar }) {
  const hay = !!api.getUser() && true
  return hay ? (
    <section aria-labelledby="pp-t" style={{ marginTop: 16 }}>
      <div className="panel-titulo" id="pp-t">Primeros pasos<button type="button" className="btn-mini" style={{ marginLeft: 'auto' }} onClick={onOcultar}>Ya lo sé, ocultar</button></div>
      <div className="pasos-ini">
        <div className="paso-ini"><b>1</b><span>Elige tu módulo en las tarjetas de abajo o en el menú de la izquierda.</span></div>
        <div className="paso-ini"><b>2</b><span>Si no sabes por dónde empezar, pulsa <b>Ayuda</b> en la barra de arriba: explica cada pantalla.</span></div>
        <div className="paso-ini"><b>3</b><span>Cambia tu contraseña temporal en <b>Mi cuenta</b> (tu nombre, arriba a la derecha).</span></div>
      </div>
    </section>
  ) : null
}
