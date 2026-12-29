import { useEffect, useState } from 'react'
import * as api from './api.js'
import { MODULOS, nombreRol } from './modulos.js'
import Icono from './Iconos.jsx'
import QrMfa, { CodigosRecuperacion } from './QrMfa.jsx'

const fecha = (iso) => iso ? new Date(iso + (iso.endsWith('Z') ? '' : 'Z')).toLocaleString('es-MX', { dateStyle: 'medium', timeStyle: 'short' }) : '—'

function nivel(p) {
  let n = 0
  if (p.length >= 8) n++
  if (p.length >= 12) n++
  if (/[a-z]/.test(p) && /[A-Z]/.test(p)) n++
  if (/\d/.test(p) && /[^A-Za-z0-9]/.test(p)) n++
  return n
}
const ETIQ = ['Muy débil', 'Débil', 'Aceptable', 'Buena', 'Fuerte']

function CampoClave({ id, etiqueta, valor, set, auto, ayuda }) {
  const [ver, setVer] = useState(false)
  return (
    <div className="cta-campo">
      <label htmlFor={id}>{etiqueta}</label>
      <div className="cta-clave">
        <input id={id} className="inp" type={ver ? 'text' : 'password'} value={valor} autoComplete={auto}
          onChange={e => set(e.target.value)} />
        <button type="button" className="cta-ojo" onClick={() => setVer(!ver)} aria-label={ver ? 'Ocultar contraseña' : 'Mostrar contraseña'}>
          <Icono n={ver ? 'ojoNo' : 'ojo'} size={18} />
        </button>
      </div>
      {ayuda && <div className="cta-ayuda">{ayuda}</div>}
    </div>
  )
}

// Verificacion en dos pasos con app autenticadora (Microsoft Authenticator, Google Authenticator...)
function DosPasos({ toast }) {
  const [e, setE] = useState(null)
  const [modo, setModo] = useState('')            // '' | alta | codigos | baja
  const [codigos, setCodigos] = useState([])
  const [pw, setPw] = useState('')
  const [cod, setCod] = useState('')
  const [err, setErr] = useState('')
  const cargar = () => api.mfaEstado().then(setE).catch(x => toast(x.message, 'error'))
  useEffect(() => { cargar() }, [])
  if (!e) return null
  const baja = async (ev) => {
    ev.preventDefault(); setErr('')
    try { await api.mfaDesactivar(pw, cod); setModo(''); setPw(''); setCod(''); toast('Verificación en dos pasos desactivada', 'ok'); cargar() } catch (x) { setErr(x.message) }
  }
  return (
    <div className="panel cta-panel">
      <div className="panel-titulo">Verificación en dos pasos</div>
      {modo === '' && (<>
        <p className="cta-ayuda" style={{ marginTop: 0 }}>{e.activo ? `Activa. Al iniciar sesión se pide el código de tu app autenticadora. Te quedan ${e.codigos_restantes} códigos de recuperación.` : 'Protege tu cuenta con un código que cambia cada 30 segundos en tu teléfono (Microsoft Authenticator, Google Authenticator u otra). Aunque alguien conozca tu contraseña, no podrá entrar.'}</p>
        {e.activo
          ? (e.obligatorio ? <p className="cta-ayuda">Es obligatoria para tu perfil.</p> : <button type="button" className="btn-sec" onClick={() => setModo('baja')}>Desactivar</button>)
          : <button type="button" className="btn-principal" onClick={() => setModo('alta')}>Activar</button>}
      </>)}
      {modo === 'alta' && <QrMfa alCancelar={() => setModo('')} alTerminar={(c) => { setCodigos(c); setModo('codigos') }} />}
      {modo === 'codigos' && <CodigosRecuperacion codigos={codigos} alContinuar={() => { setModo(''); cargar(); toast('Verificación en dos pasos activada', 'ok') }} />}
      {modo === 'baja' && (
        <form onSubmit={baja}>
          <CampoClave id="dp-pw" etiqueta="Tu contraseña" valor={pw} set={setPw} auto="current-password" />
          <div className="cta-campo"><label htmlFor="dp-cod">Código de la app (o de recuperación)</label><input id="dp-cod" className="inp" value={cod} onChange={x => setCod(x.target.value)} autoComplete="one-time-code" /></div>
          {err && <div className="cta-error" role="alert">{err}</div>}
          <div className="cta-acc"><button className="btn-principal" disabled={!pw || cod.length < 6}>Desactivar</button> <button type="button" className="btn-sec" onClick={() => { setModo(''); setErr('') }}>Cancelar</button></div>
        </form>
      )}
    </div>
  )
}

export default function MiCuenta({ toast }) {
  const [c, setC] = useState(null)
  const [nombre, setNombre] = useState('')
  const [email, setEmail] = useState('')
  const [guardando, setGuardando] = useState(false)
  const [actual, setActual] = useState('')
  const [nueva, setNueva] = useState('')
  const [repite, setRepite] = useState('')
  const [cambiando, setCambiando] = useState(false)
  const [errClave, setErrClave] = useState('')

  useEffect(() => {
    api.cuenta().then(d => { if (d) { setC(d); setNombre(d.nombre); setEmail(d.email) } }).catch(e => toast(e.message, 'error'))
  }, [])

  if (!c) return <div className="cargando">Cargando...</div>

  const min = c.password_min || 8
  const lv = nivel(nueva)
  const cambioPerfil = nombre.trim() !== c.nombre || email.trim().toLowerCase() !== c.email

  const guardar = async (e) => {
    e.preventDefault(); setGuardando(true)
    try {
      const d = await api.guardarCuenta(nombre, email)
      setC({ ...c, nombre: d.nombre, email: d.email }); setNombre(d.nombre); setEmail(d.email)
      toast('Tus datos se guardaron', 'ok')
    } catch (err) { toast(err.message, 'error') } finally { setGuardando(false) }
  }

  const cambiar = async (e) => {
    e.preventDefault(); setErrClave('')
    if (nueva !== repite) return setErrClave('La confirmación no coincide con la contraseña nueva')
    setCambiando(true)
    try {
      await api.cambiarPassword(actual, nueva)
      setActual(''); setNueva(''); setRepite('')
      toast('Contraseña actualizada. Úsala la próxima vez que inicies sesión', 'ok')
    } catch (err) { setErrClave(err.message) } finally { setCambiando(false) }
  }

  const accesos = c.es_admin
    ? [{ id: 'todos', nombre: 'Todos los módulos', rol: 'Administrador' }]
    : Object.entries(c.modulos || {}).map(([id, r]) => ({ id, nombre: MODULOS.find(m => m.id === id)?.nombre || id, rol: nombreRol(r) }))

  return (
    <div className="contenedor cta">
      <div className="titulo-pag">Mi cuenta</div>
      <div className="sub-pag">Administra tus datos de acceso. El usuario y los permisos los asigna la administración.</div>

      <div className="cta-resumen">
        <span className="cta-avatar" aria-hidden="true">{(c.nombre || c.usuario).trim().slice(0, 1).toUpperCase()}</span>
        <div>
          <div className="cta-nombre">{c.nombre || c.usuario}</div>
          <div className="cta-meta">Usuario <b>{c.usuario}</b> · Último acceso {fecha(c.ultimo_acceso)}</div>
        </div>
      </div>

      <div className="cta-grid">
        <form className="panel cta-panel" onSubmit={guardar}>
          <div className="panel-titulo">Datos de acceso</div>
          <div className="cta-campo">
            <label htmlFor="cta-usuario">Usuario</label>
            <input id="cta-usuario" className="inp" value={c.usuario} disabled />
            <div className="cta-ayuda">Con este usuario inicias sesión. Si necesitas cambiarlo, pídelo a la administración.</div>
          </div>
          <div className="cta-campo">
            <label htmlFor="cta-nombre">Nombre</label>
            <input id="cta-nombre" className="inp" value={nombre} maxLength={100} autoComplete="name" onChange={e => setNombre(e.target.value)} />
          </div>
          <div className="cta-campo">
            <label htmlFor="cta-email">Correo</label>
            <input id="cta-email" className="inp" type="email" value={email} maxLength={120} autoComplete="email" placeholder="nombre@grupocler.com.mx"
              onChange={e => setEmail(e.target.value)} />
            <div className="cta-ayuda">También puedes usarlo para iniciar sesión.</div>
          </div>
          <div className="cta-acc"><button className="btn-sec" disabled={guardando || !cambioPerfil || !nombre.trim()}>{guardando ? 'Guardando...' : 'Guardar datos'}</button></div>
        </form>

        <form className="panel cta-panel" onSubmit={cambiar}>
          <div className="panel-titulo">Cambiar contraseña</div>
          <CampoClave id="cta-actual" etiqueta="Contraseña actual" valor={actual} set={setActual} auto="current-password" />
          <CampoClave id="cta-nueva" etiqueta="Contraseña nueva" valor={nueva} set={setNueva} auto="new-password"
            ayuda={`Mínimo ${min} caracteres, con letras y al menos un número.`} />
          {nueva && (
            <div className="cta-fuerza" aria-live="polite">
              <div className={'cta-barra n' + lv}><i /><i /><i /><i /></div>
              <span>{ETIQ[lv]}</span>
            </div>
          )}
          <CampoClave id="cta-repite" etiqueta="Repite la contraseña nueva" valor={repite} set={setRepite} auto="new-password" />
          {errClave && <div className="cta-error" role="alert">{errClave}</div>}
          <div className="cta-acc">
            <button className="btn-principal" disabled={cambiando || !actual || nueva.length < min || !repite}>{cambiando ? 'Actualizando...' : 'Actualizar contraseña'}</button>
          </div>
        </form>
      </div>

      <DosPasos toast={toast} />

      <div className="panel cta-panel">
        <div className="panel-titulo">Tus accesos</div>
        <div className="cta-accesos">
          {accesos.length ? accesos.map(a => (
            <span key={a.id} className="chip chip-raiker">{a.nombre} · {a.rol}</span>
          )) : <span className="cta-ayuda">Aún no tienes módulos asignados.</span>}
        </div>
      </div>
    </div>
  )
}
