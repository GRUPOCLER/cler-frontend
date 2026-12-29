// Modulo Ventas (CLER Ventas) dentro de la plataforma. Rutas bajo /ventas/*, API en /api/vt.
// Sesion unica: se entra con la sesion de la plataforma; el rol y el nombre de Odoo salen del modulo Ventas del usuario.
import { useState, useEffect, lazy, Suspense } from 'react'
import { Navigate, NavLink, Route, Routes } from 'react-router-dom'
import { cargarPerfil, esJefe } from './api.js'
import { ToastProvider, Cargando } from './ui.jsx'
import './ventas.css'
const Monitoreo = lazy(() => import('./Monitoreo.jsx'))
const Cumplimiento = lazy(() => import('./Cumplimiento.jsx'))
const Acumulado = lazy(() => import('./Acumulado.jsx'))
const Clientes = lazy(() => import('./Clientes.jsx'))
const Categorias = lazy(() => import('./Categorias.jsx'))
const Reporte = lazy(() => import('./Reporte.jsx'))
const Admin = lazy(() => import('./Admin.jsx'))

const B = '/ventas'

function pestanas() {
  return [
    { n: 'Monitoreo', r: '/monitoreo' },
    { n: 'Cumplimiento de meta', r: '/cumplimiento' },
    { n: 'Acumulado del año', r: '/acumulado' },
    { n: 'Clientes', r: '/clientes' },
    { n: 'Categorías y flujo', r: '/categorias' },
    { n: 'Reporte narrativo', r: '/reporte' },
    esJefe() && { n: 'Administración', r: '/admin' },
  ].filter(Boolean)
}

export default function VentasApp() {
  const [user, setUser] = useState(null)
  const [error, setError] = useState(null)
  useEffect(() => { cargarPerfil().then(setUser).catch(e => setError(e)) }, [])
  if (error) return <div className="vt-raiz"><div className="cl-page"><div className="cl-card"><h2 style={{ fontSize: 20 }}>Reporte de ventas</h2><p className="cl-error" role="alert">{error.status === 403 ? 'No tienes acceso al módulo de Ventas. Pídelo a un administrador.' : error.message}</p></div></div></div>
  if (!user) return <div className="vt-raiz"><Cargando /></div>
  return (
    <div className="vt-raiz">
      <ToastProvider>
        <nav className="no-print" aria-label="Reporte de ventas" style={{ display: 'flex', gap: 4, flexWrap: 'wrap', alignItems: 'center', padding: '8px 16px', borderBottom: '1px solid var(--border)' }}>
          {pestanas().map(p => (
            <NavLink key={p.r} to={B + p.r} className="cl-btn cl-btn--ghost" style={({ isActive }) => isActive ? { background: '#eef3f8', fontWeight: 600 } : undefined}>{p.n}</NavLink>
          ))}
          <span className="cl-muted" style={{ marginLeft: 'auto' }}>{user.nombre || user.usuario}{user.vendedor_odoo ? ' · ' + user.vendedor_odoo : ''}</span>
        </nav>
        <div className="cl-page">
          <Suspense fallback={<Cargando />}>
            <Routes>
              <Route path="/" element={<Navigate to={B + '/monitoreo'} replace />} />
              <Route path="/monitoreo" element={<Monitoreo />} />
              <Route path="/cumplimiento" element={<Cumplimiento />} />
              <Route path="/acumulado" element={<Acumulado />} />
              <Route path="/clientes" element={<Clientes />} />
              <Route path="/categorias" element={<Categorias />} />
              <Route path="/reporte" element={<Reporte />} />
              <Route path="/admin" element={esJefe() ? <Admin /> : <Navigate to={B + '/monitoreo'} replace />} />
              <Route path="/ya-no-asignados" element={<Navigate to={B + '/clientes'} replace />} />
              <Route path="*" element={<Navigate to={B + '/monitoreo'} replace />} />
            </Routes>
          </Suspense>
        </div>
      </ToastProvider>
    </div>
  )
}
