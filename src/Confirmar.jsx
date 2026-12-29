// Confirmacion con ventana propia (reemplaza window.confirm): const ok = await confirmar({ titulo, mensaje, textoConfirmar, peligro })
import { useEffect, useState } from 'react'
import { Modal } from './compartido.jsx'

let abrir = null
export const confirmar = (opciones) => new Promise(res => {
  if (!abrir) { res(false); return }          // sin anfitrion montado: por seguridad no confirma
  abrir({ ...opciones, res })
})

export function ConfirmarHost() {
  const [c, setC] = useState(null)
  useEffect(() => { abrir = setC; return () => { abrir = null } }, [])
  if (!c) return null
  const cierra = (v) => { c.res(v); setC(null) }
  return (
    <Modal titulo={c.titulo || 'Confirmar'} onClose={() => cierra(false)}
      footer={<>
        <button type="button" className="btn-sec" onClick={() => cierra(false)}>{c.textoCancelar || 'Cancelar'}</button>
        <button type="button" data-autofocus className={c.peligro ? 'btn-mini' : 'btn-principal'}
          style={c.peligro ? { background: 'var(--danger-fill)', borderColor: 'var(--danger-fill)', color: 'var(--on-danger)' } : undefined}
          onClick={() => cierra(true)}>{c.textoConfirmar || 'Confirmar'}</button>
      </>}>
      <p style={{ fontSize: 13, color: 'var(--ink-2)', lineHeight: 1.5, whiteSpace: 'pre-line' }}>{c.mensaje}</p>
    </Modal>
  )
}
