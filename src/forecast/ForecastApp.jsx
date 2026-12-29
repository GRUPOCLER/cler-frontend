// Modulo Forecast dentro de la plataforma. Rutas bajo /forecast/*, API en /api/fc.
// Etapa 2: conserva el acceso propio de Forecast (usuarios y roles de Forecast); la etapa 3 lo unifica con los usuarios de Tarimas.
import { useState, lazy, Suspense } from 'react'
import { Navigate, NavLink, Route, Routes } from 'react-router-dom'
import { login, getUser, cerrarSesion, puede, veEmpresa } from './api.js'
import { ToastProvider, Cargando } from './ui.jsx'
import Asistente, { AsistenteFlotante } from './Asistente.jsx'
import { ActualizarDatos } from './Actualizar.jsx'
import './forecast.css'
const Tablero = lazy(() => import('./Tablero.jsx'))
const Forecast = lazy(() => import('./Forecast.jsx'))
const Compras = lazy(() => import('./Compras.jsx'))
const Proyeccion = lazy(() => import('./Proyeccion.jsx'))
const Reportes = lazy(() => import('./Reportes.jsx'))
const Seguimiento = lazy(() => import('./Seguimiento.jsx'))
const Cargas = lazy(() => import('./Cargas.jsx'))
const Admin = lazy(() => import('./Admin.jsx'))
const Guia = lazy(() => import('./Guia.jsx'))

const B = '/forecast'
const inicioDe = (u) => B + ({ director: '/reportes?tab=resumen', gerente: '/reportes?tab=cumplimiento', compras: '/compras' }[u?.rol] || '/tablero')

function pestanas(user) {
  return [
    { n: 'Tablero', r: '/tablero' },
    { n: 'Forecast', r: '/forecast' },
    puede('planeacion', 'director', 'gerente', 'captura', 'compras') && { n: 'Seguimiento', r: '/seguimiento' },
    { n: 'Reportes', r: '/reportes' },
    veEmpresa() && { n: 'Compras', r: '/compras' },
    { n: 'Stock proyectado', r: '/proyeccion' },
    user?.rol !== 'consulta' && { n: 'Cargas', r: '/cargas' },
    { n: 'CLERbot', r: '/asistente' },
    puede('planeacion') && { n: 'Administración', r: '/admin' },
    { n: 'Cómo funciona', r: '/guia' },
  ].filter(Boolean)
}

function Login({ alEntrar }) {
  const [usuario, setUsuario] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [cargando, setCargando] = useState(false)
  async function enviar(e) {
    e.preventDefault(); setError(''); setCargando(true)
    try { alEntrar(await login(usuario, password)) } catch (err) { setError(err.message) } finally { setCargando(false) }
  }
  return (
    <div className="cl-page" style={{ maxWidth: 420, margin: '24px auto' }}>
      <div className="cl-card">
        <h1 style={{ fontSize: 20, marginBottom: 4 }}>CLER Forecast</h1>
        <span className="cl-muted">Planeación de la demanda. Entra con tu usuario de Forecast.</span>
        <form onSubmit={enviar} style={{ display: 'flex', flexDirection: 'column', gap: 12, marginTop: 12 }}>
          <div className="cl-field"><label htmlFor="fcu">Usuario o correo</label><input id="fcu" className="cl-input" value={usuario} onChange={e => setUsuario(e.target.value)} autoComplete="username" autoFocus /></div>
          <div className="cl-field"><label htmlFor="fcp">Contraseña</label><input id="fcp" className="cl-input" type="password" value={password} onChange={e => setPassword(e.target.value)} autoComplete="current-password" aria-invalid={!!error} /></div>
          {error && <span className="cl-error" role="alert">{error}</span>}
          <button className="cl-btn cl-btn--primary" disabled={cargando || !usuario || !password}>{cargando ? 'Entrando...' : 'Entrar'}</button>
        </form>
      </div>
    </div>
  )
}

export default function ForecastApp() {
  const [user, setUser] = useState(getUser())
  if (!user) return <div className="fc-raiz"><ToastProvider><Login alEntrar={setUser} /></ToastProvider></div>
  return (
    <div className="fc-raiz">
      <ToastProvider>
        <nav aria-label="Forecast" style={{ display: 'flex', gap: 4, flexWrap: 'wrap', alignItems: 'center', padding: '8px 16px', borderBottom: '1px solid var(--border)' }}>
          {pestanas(user).map(p => (
            <NavLink key={p.r} to={B + p.r} className="cl-btn cl-btn--ghost" style={({ isActive }) => isActive ? { background: '#eef3f8', fontWeight: 600 } : undefined}>{p.n}</NavLink>
          ))}
          <span style={{ marginLeft: 'auto', display: 'flex', gap: 8, alignItems: 'center' }}>
            <ActualizarDatos compacto />
            <span className="cl-muted">{user.nombre || user.usuario}</span>
            <button type="button" className="cl-btn cl-btn--ghost" onClick={() => { cerrarSesion(); setUser(null) }}>Salir de Forecast</button>
          </span>
        </nav>
        <main className="cl-page">
          <Suspense fallback={<Cargando />}>
            <Routes>
              <Route path="/" element={<Navigate to={inicioDe(user)} replace />} />
              <Route path="/tablero" element={<Tablero />} />
              <Route path="/forecast" element={<Forecast />} />
              <Route path="/compras" element={veEmpresa() ? <Compras /> : <Navigate to={B + '/tablero'} replace />} />
              <Route path="/proyeccion" element={<Proyeccion />} />
              <Route path="/reportes" element={<Reportes />} />
              <Route path="/seguimiento" element={<Seguimiento />} />
              <Route path="/cargas" element={<Cargas />} />
              <Route path="/asistente" element={<Asistente />} />
              <Route path="/guia" element={<Guia />} />
              <Route path="/admin" element={puede('planeacion') ? <Admin /> : <Navigate to={B + '/tablero'} replace />} />
              <Route path="*" element={<Navigate to={inicioDe(user)} replace />} />
            </Routes>
          </Suspense>
        </main>
        <AsistenteFlotante />
      </ToastProvider>
    </div>
  )
}
