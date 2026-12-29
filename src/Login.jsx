import { PieCLER } from './compartido'
import { useState, useEffect, useRef } from 'react'
import * as api from './api.js'
import QrMfa, { CodigosRecuperacion } from './QrMfa.jsx'

// ── LOGIN ────────────────────────────────────────────────
export function Login({ onOk }) {
  const [usuario, setUsuario] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [cargando, setCargando] = useState(false)
  const [paso, setPaso] = useState('datos')      // datos | codigo | enrolar | guardar
  const [reto, setReto] = useState('')
  const [codigo, setCodigo] = useState('')
  const [codigos, setCodigos] = useState([])
  const [recuperacion, setRecuperacion] = useState(false)

  const entrar = async (e) => {
    e.preventDefault()
    setError(''); setCargando(true)
    try {
      const r = await api.login(usuario, password)
      if (r.mfa_requerido) { setReto(r.reto); setPaso('codigo') }
      else if (r.mfa_enrolar) { setReto(r.reto); setPaso('enrolar') }
      else onOk()
    } catch (err) {
      setError(err.message)
    } finally { setCargando(false) }
  }
  const verificar = async (e) => {
    e.preventDefault()
    setError(''); setCargando(true)
    try { await api.loginMfa(reto, codigo); onOk() } catch (err) { setError(err.message) } finally { setCargando(false) }
  }
  const volver = () => { setPaso('datos'); setReto(''); setCodigo(''); setError(''); setPassword('') }

  return (
    <div className="login-wrap">
      <div className="login-card">
        <span className="cl-logo cl-logo--color cl-logo--grande" aria-hidden="true"></span>
        <div className="login-marca">GRUPO<span>CLER</span></div>
        <div className="login-sub">Sistema operativo de almacen</div>
        {paso === 'datos' && (
          <form className="login-form" onSubmit={entrar}>
            <input className="inp" placeholder="Usuario o correo" aria-label="Usuario o correo" value={usuario} autoComplete="username"
              onChange={e => setUsuario(e.target.value)} autoFocus />
            <input className="inp" type="password" placeholder="Contrasena" aria-label="Contraseña" autoComplete="current-password"
              value={password} onChange={e => setPassword(e.target.value)} />
            {error && <div className="login-error" role="alert">{error}</div>}
            <button className="btn-principal" disabled={cargando || !usuario || !password}>
              {cargando ? 'Verificando...' : 'Iniciar sesion'}
            </button>
          </form>
        )}
        {paso === 'codigo' && (
          <form className="login-form" onSubmit={verificar}>
            <p style={{ margin: 0, textAlign: 'center' }}>{recuperacion ? 'Escribe uno de tus códigos de recuperación.' : 'Escribe el código de 6 dígitos de tu app autenticadora.'}</p>
            <input className="inp" aria-label={recuperacion ? 'Código de recuperación' : 'Código de 6 dígitos'} inputMode={recuperacion ? 'text' : 'numeric'} autoComplete="one-time-code"
              value={codigo} onChange={e => setCodigo(e.target.value)} autoFocus />
            {error && <div className="login-error" role="alert">{error}</div>}
            <button className="btn-principal" disabled={cargando || codigo.length < 6}>{cargando ? 'Verificando...' : 'Verificar'}</button>
            <button type="button" className="btn-sec" onClick={() => { setRecuperacion(!recuperacion); setCodigo(''); setError('') }}>{recuperacion ? 'Usar el código de la app' : 'Perdí mi teléfono'}</button>
            <button type="button" className="btn-sec" onClick={volver}>Volver</button>
          </form>
        )}
        {paso === 'enrolar' && (
          <div>
            <p style={{ marginTop: 0 }}>Para proteger tu cuenta se requiere verificación en dos pasos. Configúrala ahora; solo se hace una vez.</p>
            <QrMfa reto={reto} alCancelar={volver} alTerminar={(c, sesion) => { api.abrirSesionDe(sesion); setCodigos(c); setPaso('guardar') }} />
          </div>
        )}
        {paso === 'guardar' && <CodigosRecuperacion codigos={codigos} alContinuar={onOk} />}
        <PieCLER />
      </div>
    </div>
  )
}
