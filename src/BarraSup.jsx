import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import * as api from './api.js'
import Icono from './Iconos.jsx'

export default function BarraSup({ user, titulo, abrirMenu, salir, children }) {
  const navigate = useNavigate()
  const [abierto, setAbierto] = useState(false)
  const ref = useRef(null)
  useEffect(() => {
    if (!abierto) return
    const fuera = (e) => { if (ref.current && !ref.current.contains(e.target)) setAbierto(false) }
    const esc = (e) => { if (e.key === 'Escape') setAbierto(false) }
    document.addEventListener('mousedown', fuera); document.addEventListener('keydown', esc)
    return () => { document.removeEventListener('mousedown', fuera); document.removeEventListener('keydown', esc) }
  }, [abierto])
  const nombre = user?.nombre || user?.usuario || ''
  const rol = user?.es_admin ? 'Administrador' : 'Sesión activa'
  return (
    <header className="barra">
      <button type="button" className="barra-menu" onClick={abrirMenu} aria-label="Abrir menú"><Icono n="menu" /></button>
      <div className="barra-titulo">{titulo}</div>
      <div className="barra-der">
        {children}
        <div className="usr" ref={ref}>
          <button type="button" className="usr-btn" aria-haspopup="menu" aria-expanded={abierto} onClick={() => setAbierto(!abierto)}>
            <span className="usr-av" aria-hidden="true">{nombre.trim().slice(0, 1).toUpperCase()}</span>
            <span className="usr-nom">{nombre}</span>
          </button>
          {abierto && (
            <div className="usr-menu" role="menu">
              <div className="usr-cab"><b>{nombre}</b><span>{user?.usuario} · {rol}</span></div>
              <button type="button" role="menuitem" className="usr-op" onClick={() => { setAbierto(false); navigate('/cuenta') }}>
                <Icono n="usuario" size={18} />Mi cuenta y contraseña
              </button>
              <button type="button" role="menuitem" className="usr-op peligro" onClick={() => { setAbierto(false); salir() }}>
                <Icono n="salir" size={18} />Cerrar sesión
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  )
}
