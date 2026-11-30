import { PieCLER } from './compartido'
import { useState, useEffect, useRef } from 'react'
import * as api from './api.js'

// ── LOGIN ────────────────────────────────────────────────
export function Login({ onOk }) {
  const [usuario, setUsuario] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [cargando, setCargando] = useState(false)

  const entrar = async (e) => {
    e.preventDefault()
    setError(''); setCargando(true)
    try {
      await api.login(usuario, password)
      onOk()
    } catch (err) {
      setError(err.message)
    } finally { setCargando(false) }
  }

  return (
    <div className="login-wrap">
      <div className="login-card">
        <span className="cl-logo cl-logo--color cl-logo--grande" aria-hidden="true"></span>
        <div className="login-marca">GRUPO<span>CLER</span></div>
        <div className="login-sub">Sistema operativo de almacen</div>
        <form className="login-form" onSubmit={entrar}>
          <input className="inp" placeholder="Usuario o correo" value={usuario}
            onChange={e => setUsuario(e.target.value)} autoFocus />
          <input className="inp" type="password" placeholder="Contrasena"
            value={password} onChange={e => setPassword(e.target.value)} />
          {error && <div className="login-error">{error}</div>}
          <button className="btn-principal" disabled={cargando || !usuario || !password}>
            {cargando ? 'Verificando...' : 'Iniciar sesion'}
          </button>
        </form>
        <PieCLER />
      </div>
    </div>
  )
}

