// Modulo Forecast dentro de la plataforma. Rutas bajo /forecast/*, API en /api/fc.
// Sesion unica: se entra con la sesion de la plataforma; el rol y los canales salen del modulo Forecast del usuario.
import { useState, useEffect, lazy, Suspense } from 'react'
import { Navigate, NavLink, Route, Routes } from 'react-router-dom'
import { cargarPerfil, puede, veEmpresa } from './api.js'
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

export default function ForecastApp() {
  const [user, setUser] = useState(null)
  const [error, setError] = useState(null)
  useEffect(() => { cargarPerfil().then(setUser).catch(e => setError(e)) }, [])
  if (error) return <div className="fc-raiz"><div className="cl-page"><div className="cl-card"><h1 style={{ fontSize: 20 }}>Forecast</h1><p className="cl-error" role="alert">{error.status === 403 ? 'No tienes acceso al módulo Forecast. Pídelo a un administrador.' : error.message}</p></div></div></div>
  if (!user) return <div className="fc-raiz"><Cargando /></div>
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
