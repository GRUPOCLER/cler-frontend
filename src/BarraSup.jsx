import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import * as api from './api.js'
import Icono from './Iconos.jsx'
import { destinosMenu } from './Menu.jsx'

export default function BarraSup({ user, titulo, abrirMenu, salir, onAyuda, children }) {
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
  const [q, setQ] = useState('')
  const [bAbierto, setBAbierto] = useState(false)
  const norm = (t) => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
  const hallados = q.trim() ? destinosMenu(user).filter(d => norm(d.nombre + ' ' + d.grupo).includes(norm(q))).slice(0, 8) : []
  const ir = (ruta) => { setQ(''); setBAbierto(false); navigate(ruta) }
  const nombre = user?.nombre || user?.usuario || ''
  const rol = user?.es_admin ? 'Administrador' : 'Sesión activa'
  return (
    <header className="barra">
      <button type="button" className="barra-menu" onClick={abrirMenu} aria-label="Abrir menú"><Icono n="menu" /></button>
      <h1 className="barra-titulo">{titulo}</h1>
      <div className="busca" role="search" data-tour="buscar">
        <input type="search" className="busca-in" placeholder="Ir a un módulo…" aria-label="Buscar un módulo o sección" value={q}
          onChange={e => { setQ(e.target.value); setBAbierto(true) }} onFocus={() => setBAbierto(true)}
          onBlur={() => setTimeout(() => setBAbierto(false), 150)}
          onKeyDown={e => { if (e.key === 'Enter' && hallados[0]) ir(hallados[0].ruta); if (e.key === 'Escape') { setQ(''); setBAbierto(false) } }} />
        {bAbierto && q.trim() && (
          <div className="busca-lista" role="listbox">
            {hallados.length === 0 && <div className="busca-vacio">No hay módulos que coincidan. Prueba con otra palabra.</div>}
            {hallados.map(d => (
              <button type="button" key={d.ruta + d.nombre} role="option" className="busca-op" onMouseDown={e => e.preventDefault()} onClick={() => ir(d.ruta)}>
                <b>{d.nombre}</b><span>{d.grupo}</span>
              </button>
            ))}
          </div>
        )}
      </div>
      <div className="barra-der">
        {children}
        {onAyuda && <button type="button" className="btn-sec barra-ayuda" onClick={onAyuda} aria-label="Abrir la ayuda de esta pantalla" data-tour="ayuda">Ayuda</button>}
        <div className="usr" ref={ref}>
          <button type="button" className="usr-btn" data-tour="cuenta" aria-label={'Mi cuenta: ' + nombre} aria-haspopup="menu" aria-expanded={abierto} onClick={() => setAbierto(!abierto)}>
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
