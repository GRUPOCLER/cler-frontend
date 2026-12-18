import { PieCLER } from './compartido'
import { useState, useEffect, useRef } from 'react'
import { MODULOS, nombreRol, moduloDeRuta } from './modulos.js'
import { Routes, Route, Navigate, useNavigate, useLocation, useParams, useSearchParams } from 'react-router-dom'
import * as api from './api.js'
import Etiquetas from './Etiquetas.jsx'
import AdminPanel from './AdminPanel.jsx'
import ReimpresionesPanel from './ReimpresionesPanel.jsx'
import Analisis from './Analisis.jsx'
import ControlOV, { OVDetalle, OVEtiquetas, OVPacking } from './ControlOV.jsx'
import Asignacion from './Asignacion.jsx'
import Tiempos from './Tiempos.jsx'
import Reportes from './Reportes.jsx'
import Catalogo, { CatalogoDetalle } from './Catalogo.jsx'
import Inventario from './Inventario'
import RehabPagina from './Rehab'
import Calculadora from './Calculadora.jsx'
import Comercial from './Comercial'
import SygCompras from './SygCompras'
import CatalogoOdoo from './CatalogoOdoo.jsx'
import { AvisoPendiente, ModalFusion } from './modales.jsx'
import { Login } from './Login.jsx'
import { Dashboard } from './Dashboard.jsx'
import { NuevaEntrega } from './NuevaEntrega.jsx'
import { Detalle } from './DetalleEntrega.jsx'
import { VistaEtiquetas, VistaEtiquetasSueltas, VistaPacking } from './VistasImpresion.jsx'
import { useToast } from './compartido.jsx'
import Cargas from './Cargas.jsx'
import Acomodo from './Acomodo.jsx'
import Cuadrillas from './Cuadrillas.jsx'
import AlertasOV from './AlertasOV.jsx'
import Portal from './Portal.jsx'
import MovOdoo from './MovOdoo.jsx'
import Incidencias from './Incidencias.jsx'

// ── MIGAJA DE CONTEXTO — siempre visible, incluso al imprimir ──
function Migaja() {
  const { pathname } = useLocation()
  const seccion = moduloDeRuta(pathname)
  useEffect(() => {   // pastilla fija mientras estás en un módulo en modo solo lectura
    if (!api.soloLectura(seccion)) return
    const b = document.createElement('div')
    b.textContent = 'Modo solo lectura · puedes ver la información, no modificarla'
    b.setAttribute('role', 'status')
    b.style.cssText = 'position:fixed;bottom:12px;left:50%;transform:translateX(-50%);z-index:9999;background:#12293f;color:#fff;font:600 12px system-ui;padding:6px 14px;border-radius:999px;box-shadow:0 2px 8px rgba(0,0,0,.25);pointer-events:none'
    document.body.appendChild(b)
    return () => b.remove()
  }, [seccion])
  const seg = pathname.split('/').filter(Boolean) // ej: ['entregas','CS-123','etiquetas']
  let partes
  if (seccion === 'hub') partes = ['Inicio']
  else if (seccion === 'admin') partes = [pathname.startsWith('/cargas') ? 'Cargas masivas' : 'Administración']
  else if (seccion === 'refacciones') {
    partes = ['Refacciones']
    if (seg[1]) partes.push('OV ' + seg[1])
    if (seg[2] === 'etiquetas') partes.push('Etiquetas')
  } else if (seccion === 'rehab') partes = ['Rehabilitados']
  else if (seccion === 'comercial') partes = ['Ventas y Seguimiento']
  else if (seccion === 'compras_syg') partes = ['Servicio y Garantía para Compras']
  else if (seccion === 'calculadora') partes = ['Pesos y Medidas']
  else if (seccion === 'inventario') partes = pathname.startsWith('/acomodo') ? ['Recepción y acomodo'] : ['Inventario y Operaciones']
  else {
    partes = ['Embarques']
    if (pathname === '/nueva') partes.push('Nueva entrega')
    else if (pathname === '/reimpresiones') partes.push('Autorizaciones')
    else if (pathname === '/analisis') partes.push('Análisis')
    else if (seg[0] === 'catalogo') { partes.push('Catálogo'); if (seg[1]) partes.push(decodeURIComponent(seg[1])) }
    else if (seg[0] === 'entregas' && seg[1]) {
      partes.push(seg[1])
      if (seg[2] === 'etiquetas') partes.push('Etiquetas de carga agrupada')
      if (seg[2] === 'etiquetas-sueltas') partes.push('Etiquetas sueltas')
      if (seg[2] === 'packing') partes.push(seg[3] === 'parcial' ? 'Lista de empaque parcial' : 'Lista de empaque')
    }
  }

  return (
    <div className="migaja">
      {partes.map((p, i) => (
        <span key={i}>{i > 0 && <span className="migaja-sep">›</span>}{p}</span>
      ))}
    </div>
  )
}

// ── INICIO: modulos del sistema ──────────────────────────
function Inicio({ user }) {
  const navigate = useNavigate()
  return (
    <div className="contenedor">
      <div className="titulo-pag">Hola, {user?.nombre || user?.usuario}</div>
      <div className="sub-pag">Elige el módulo con el que vas a trabajar</div>
      <div className="mod-grid">
        {MODULOS.filter(m => !!api.rolEn(m.id)).map(m => {   // sin permiso, el módulo ni aparece
          const rol = api.rolEn(m.id)
          const entra = !!rol && m.disponible
          return (
            <button key={m.id} type="button" className={'mod-card' + (entra ? '' : ' mod-card--off')}
              disabled={!entra} onClick={() => navigate(m.ruta)}>
              <span className="mod-nombre">{m.nombre}</span>
              <span className="mod-desc">{m.desc}</span>
              <span className="mod-pie">
                {!m.disponible ? <span className="chip chip-warn">Próximamente</span>
                  : rol ? <span className="chip chip-raiker">Tu rol: {nombreRol(rol)}</span>
                  : <span className="mod-sin">Sin acceso. Pídelo al administrador.</span>}
              </span>
            </button>
          )
        })}
        {!MODULOS.some(m => api.rolEn(m.id)) && !user?.es_admin && (
          <div className="sub-pag">Aún no tienes módulos asignados. Pídele acceso al administrador.</div>
        )}
        {api.tieneModulo('inventario') && (
          <button type="button" className="mod-card" onClick={() => navigate('/acomodo')}>
            <span className="mod-nombre">Recepción y acomodo</span>
            <span className="mod-desc">Sugerido de ubicación para equipos recibidos según clase ORO, PLATA o BRONCE, medidas de racks y espacio libre.</span>
            <span className="mod-pie"><span className="chip chip-raiker">Tu rol: {nombreRol(api.rolEn('inventario'))}</span></span>
          </button>
        )}
        {(user?.es_admin || api.esGerenteAlguno()) && (
          <button type="button" className="mod-card" onClick={() => navigate('/cargas')}>
            <span className="mod-nombre">Cargas masivas</span>
            <span className="mod-desc">Plantillas y carga de CSV: ubicaciones de SKU, clases ORO/PLATA/BRONCE y medidas de racks.</span>
            <span className="mod-pie"><span className="chip chip-raiker">Gerentes y administración</span></span>
          </button>
        )}
      </div>
    </div>
  )
}

function SoloConAcceso({ modulo, children }) {
  const mods = Array.isArray(modulo) ? modulo : [modulo]
  return mods.some(m => api.tieneModulo(m)) ? children : <Navigate to="/" replace />
}

// ── APP ──────────────────────────────────────────────────
export default function App() {
  // Aviso permanente en el entorno de pruebas para no confundirlo con producción
  useEffect(() => {
    if (api.ENTORNO !== 'pruebas') return
    document.title = '[PRUEBAS] ' + document.title
    const b = document.createElement('div')
    b.textContent = 'ENTORNO DE PRUEBAS · los datos no son reales'
    b.setAttribute('role', 'status')
    b.style.cssText = 'position:fixed;top:0;left:0;right:0;z-index:99999;background:#c98200;color:#fff;text-align:center;font:600 12px system-ui;padding:3px;pointer-events:none'
    document.body.appendChild(b); document.body.style.paddingTop = '22px'
    return () => b.remove()
  }, [])
  const [logueado, setLogueado] = useState(!!api.getToken())
  const [modalFusion, setModalFusion] = useState(false)
  const [pendientesReimpresion, setPendientesReimpresion] = useState(0)
  const [avisoPendiente, setAvisoPendiente] = useState(null) // { cantidadNueva } | null
  const prevPendientesRef = useRef(null) // null = todavia no cargamos la primera vez
  const [toast, Toast] = useToast()
  const navigate = useNavigate()
  const location = useLocation()

  // Accesos frescos al abrir la app (el admin pudo cambiarlos) y atajo si solo tiene un modulo
  const [accesosListos, setAccesosListos] = useState(false)
  useEffect(() => {
    if (!logueado) return
    api.refrescarUsuario().catch(() => {}).finally(() => {
      setAccesosListos(true)
      if (window.location.pathname === '/') {
        const ok = MODULOS.filter(m => m.disponible && api.tieneModulo(m.id))
        if (ok.length === 1) navigate(ok[0].ruta, { replace: true })
      }
    })
  }, [logueado])

  useEffect(() => {
    if (!logueado || !accesosListos) return
    if (!api.esJefeEn('embarques')) return
    const check = () => Promise.all([api.contarPendientes(), api.contarPendientesCambios()])
      .then(([r1, r2]) => {
        const total = (r1.pendientes || 0) + (r2.pendientes || 0)
        // Solo avisar si SUBIO desde la ultima revision — no en la primera
        // carga de la pagina (para no asustar con lo que ya estaba ahi)
        if (prevPendientesRef.current !== null && total > prevPendientesRef.current) {
          setAvisoPendiente({ cantidadNueva: total - prevPendientesRef.current, total })
        }
        prevPendientesRef.current = total
        setPendientesReimpresion(total)
      })
      .catch(() => {})
    check()
    const intervalo = setInterval(() => { if (!document.hidden) check() }, 8000)
    return () => clearInterval(intervalo)
  }, [logueado, accesosListos])

  // Avisar (a CUALQUIER usuario) cuando una solicitud que el mismo hizo
  // se resuelve — "Se autorizo tu reimpresion de..." etc.
  const vistosResolucionRef = useRef(null) // null = primera carga aun no hecha
  useEffect(() => {
    if (!logueado || !accesosListos || !api.tieneModulo('embarques')) return
    const TIPO_LABEL = { TARIMA: 'carga agrupada', SUELTAS: 'carga suelta', PACKING: 'lista de empaque' }
    const check = () => api.misSolicitudes().then(lista => {
      const resueltas = lista.filter(s => s.estatus === 'aprobada' || s.estatus === 'rechazada')
      const idsActuales = new Set(resueltas.map(s => s.categoria + '-' + s.id))
      if (vistosResolucionRef.current === null) {
        // primera carga: solo recordar lo que ya estaba resuelto, sin avisar
        vistosResolucionRef.current = idsActuales
        return
      }
      for (const s of resueltas) {
        const clave = s.categoria + '-' + s.id
        if (vistosResolucionRef.current.has(clave)) continue
        const verbo = s.estatus === 'aprobada' ? 'Se autorizó' : 'Se rechazó'
        const detalle = s.categoria !== 'reimpresion'
          ? `cambio a ${s.sistema_nuevo}`
          : s.tipo === 'REAPERTURA'
          ? `reapertura de tarima/caja`
          : `reimpresión de ${TIPO_LABEL[s.tipo] || s.tipo}`
        toast(`${verbo} tu ${detalle} — ${s.num_entrega}`, s.estatus === 'aprobada' ? 'ok' : 'error')
      }
      vistosResolucionRef.current = idsActuales
    }).catch(() => {})
    check()
    const intervalo = setInterval(() => { if (!document.hidden) check() }, 8000)
    return () => clearInterval(intervalo)
  }, [logueado, accesosListos])

  // Si ya esta parado en Autorizaciones, no hace falta seguir avisando
  useEffect(() => {
    if (location.pathname === '/reimpresiones') setAvisoPendiente(null)
  }, [location.pathname])

  if (!logueado) return <Login onOk={() => setLogueado(true)} />
  if (!accesosListos) return <div className="cargando" style={{padding:40}}>Cargando...</div>

  const user = api.getUser()
  const irDetalle = (id) => navigate(`/entregas/${id}`)
  const verEtiquetas = (idEnt, idTar = null) =>
    navigate(idTar ? `/entregas/${idEnt}/etiquetas/${idTar}` : `/entregas/${idEnt}/etiquetas`)
  const verEtiquetasSueltas = (idEnt, skusMaster = [], idsSolo = [], motivo = '') => {
    const params = new URLSearchParams()
    if (skusMaster.length) params.set('master', skusMaster.join(','))
    if (idsSolo.length) params.set('solo', idsSolo.join(','))
    if (motivo) params.set('motivo', motivo)
    const qs = params.toString()
    navigate(`/entregas/${idEnt}/etiquetas-sueltas` + (qs ? `?${qs}` : ''))
  }
  const verPacking = (idEnt) => navigate(`/entregas/${idEnt}/packing`)

  const confirmarFusion = async (idsSeleccionados) => {
    try {
      const idPrimaria = idsSeleccionados[0]
      await api.crearTarima(idPrimaria, 0, idsSeleccionados)
      toast('Tarima fusionada creada', 'ok')
      setModalFusion(false)
      irDetalle(idPrimaria)
    } catch (e) { toast(e.message, 'error') }
  }

  const seccion = moduloDeRuta(location.pathname)
  const enVistaEtiqueta = /\/(etiquetas|etiquetas-sueltas|packing)(\/|$)/.test(location.pathname)

  return (
    <div className="shell">
      <Migaja />
      {!enVistaEtiqueta && (
        <div className="topbar">
          <button className="topbar-marca" onClick={() => navigate('/')} title="Ir al inicio"><span className="cl-logo" aria-hidden="true"></span><span>GRUPO CLER</span></button>
          <nav className="topbar-nav">
            <button className={'nav-btn' + (seccion === 'hub' ? ' activo' : '')}
              onClick={() => navigate('/')}>Módulos</button>
            {seccion === 'embarques' && <>
              <span className="nav-modulo">Embarques</span>
              <button className={'nav-btn' + (location.pathname === '/embarques' ? ' activo' : '')}
                onClick={() => navigate('/embarques')}>Entregas</button>
              <button className={'nav-btn' + (location.pathname === '/nueva' ? ' activo' : '')}
                onClick={() => navigate('/nueva')}>Nueva entrega</button>
              <button className={'nav-btn' + (location.pathname.startsWith('/catalogo') ? ' activo' : '')}
                onClick={() => navigate('/catalogo')}>Catálogo</button>
              {api.esJefeEn('embarques') && (
                <button className={'nav-btn' + (location.pathname === '/analisis' ? ' activo' : '')}
                  onClick={() => navigate('/analisis')}>Análisis</button>
              )}
              {api.esJefeEn('embarques') && (
                <button className={'nav-btn' + (location.pathname === '/reimpresiones' ? ' activo' : '')}
                  onClick={() => navigate('/reimpresiones')}>
                  Autorizaciones
                  {pendientesReimpresion > 0 && <span className="chip chip-warn" style={{marginLeft:6}}>{pendientesReimpresion}</span>}
                </button>
              )}
            </>}
            {seccion === 'refacciones' && <>
              <span className="nav-modulo">Refacciones</span>
              <button className={'nav-btn' + (location.pathname === '/ov' ? ' activo' : '')}
                onClick={() => navigate('/ov')}>Control de OV</button>
              <button className={'nav-btn' + (location.pathname.startsWith('/catalogo') ? ' activo' : '')}
                onClick={() => navigate('/catalogo?linea=refacciones')}>Catálogo</button>
            </>}
            {seccion === 'rehab' && <>
              <span className="nav-modulo">Rehabilitados</span>
              <button className="nav-btn activo" onClick={() => navigate('/rehabilitados')}>Panel de rehabilitados</button>
            </>}
            {seccion === 'comercial' && <>
              <span className="nav-modulo">Ventas y Seguimiento</span>
              <button className="nav-btn activo" onClick={() => navigate('/comercial')}>Ofertas, precios y guías</button>
            </>}
            {seccion === 'calculadora' && <>
              <span className="nav-modulo">Pesos y Medidas</span>
              <button className="nav-btn activo" onClick={() => navigate('/calculadora')}>Calculadora</button>
            </>}
            {seccion === 'inventario' && <>
              <span className="nav-modulo">Inventario y Operaciones</span>
              <button className={'nav-btn' + (!location.pathname.startsWith('/inventario/conteos') && !location.pathname.startsWith('/acomodo') && location.pathname !== '/inventario/admin' && location.pathname !== '/inventario/movimientos-odoo' ? ' activo' : '')}
                onClick={() => navigate('/inventario')}>Mapa y existencias</button>
              <button className={'nav-btn' + (location.pathname.startsWith('/acomodo') ? ' activo' : '')}
                onClick={() => navigate('/acomodo')}>Recepción y acomodo</button>
              {api.nivelInv() >= 2 && <button className={'nav-btn' + (location.pathname.startsWith('/inventario/conteos') ? ' activo' : '')}
                onClick={() => navigate('/inventario/conteos')}>Conteos</button>}
              {api.nivelInv() >= 3 && <button className={'nav-btn' + (location.pathname === '/inventario/movimientos-odoo' ? ' activo' : '')}
                onClick={() => navigate('/inventario/movimientos-odoo')}>Movimientos Odoo</button>}
            </>}
            {(user?.es_admin || api.esGerenteAlguno()) && (
              <button className={'nav-btn' + (location.pathname.startsWith('/admin') ? ' activo' : '')}
                onClick={() => navigate('/admin')}>
                {user?.es_admin ? 'Administración' : 'Registrar operador'}
              </button>
            )}
            {(user?.es_admin || api.esGerenteAlguno()) && (
              <button className={'nav-btn' + (location.pathname.startsWith('/cargas') ? ' activo' : '')}
                onClick={() => navigate('/cargas')}>Cargas masivas</button>
            )}
          </nav>
          <div className="topbar-user">
            {api.rolEn('refacciones') && <AlertasOV toast={toast} />}
            <span>{user?.nombre || user?.usuario}</span>
            <button className="btn-salir" onClick={() => { api.logout(); setLogueado(false) }}>
              Salir
            </button>
          </div>
        </div>
      )}
      <div className="contenido">
        <Routes>
          <Route path="/" element={<Inicio user={user} />} />
          <Route path="/embarques" element={<SoloConAcceso modulo="embarques"><Dashboard irDetalle={irDetalle} onFusionar={() => setModalFusion(true)} /></SoloConAcceso>} />
          <Route path="/nueva" element={<SoloConAcceso modulo="embarques"><NuevaEntrega toast={toast} irDetalle={irDetalle} /></SoloConAcceso>} />
          <Route path="/entregas/:id" element={
            <SoloConAcceso modulo="embarques"><Detalle toast={toast} verEtiquetas={verEtiquetas} verEtiquetasSueltas={verEtiquetasSueltas} verPacking={verPacking} /></SoloConAcceso>} />
          <Route path="/entregas/:id/etiquetas" element={<SoloConAcceso modulo="embarques"><VistaEtiquetas toast={toast} /></SoloConAcceso>} />
          <Route path="/entregas/:id/etiquetas/:idTarima" element={<SoloConAcceso modulo="embarques"><VistaEtiquetas toast={toast} /></SoloConAcceso>} />
          <Route path="/entregas/:id/etiquetas-sueltas" element={<SoloConAcceso modulo="embarques"><VistaEtiquetasSueltas toast={toast} /></SoloConAcceso>} />
          <Route path="/entregas/:id/packing" element={<SoloConAcceso modulo="embarques"><VistaPacking toast={toast} /></SoloConAcceso>} />
          <Route path="/entregas/:id/packing/parcial/:sid" element={<SoloConAcceso modulo="embarques"><VistaPacking toast={toast} /></SoloConAcceso>} />
          <Route path="/reimpresiones" element={<SoloConAcceso modulo="embarques"><ReimpresionesPanel toast={toast} /></SoloConAcceso>} />
          <Route path="/analisis" element={api.esJefeEn('embarques') ? <Analisis toast={toast} /> : <Navigate to="/" replace />} />
          <Route path="/admin" element={(user?.es_admin || api.esGerenteAlguno()) ? <AdminPanel toast={toast} esAdmin={!!user?.es_admin} /> : <Navigate to="/" replace />} />
          <Route path="/catalogo" element={<SoloConAcceso modulo={['embarques', 'refacciones']}><Catalogo toast={toast} /></SoloConAcceso>} />
          <Route path="/catalogo/odoo" element={<SoloConAcceso modulo={['embarques', 'refacciones']}><CatalogoOdoo toast={toast} /></SoloConAcceso>} />
          <Route path="/catalogo/:sku" element={<SoloConAcceso modulo={['embarques', 'refacciones']}><CatalogoDetalle toast={toast} /></SoloConAcceso>} />
          <Route path="/cargas" element={(user?.es_admin || api.esGerenteAlguno()) ? <Cargas toast={toast} /> : <Navigate to="/" replace />} />
          <Route path="/acomodo" element={<SoloConAcceso modulo="inventario"><Acomodo toast={toast} /></SoloConAcceso>} />
          <Route path="/ov" element={<SoloConAcceso modulo="refacciones"><ControlOV toast={toast} /></SoloConAcceso>} />
          <Route path="/ov/cuadrillas" element={<SoloConAcceso modulo="refacciones"><Cuadrillas toast={toast} /></SoloConAcceso>} />
          <Route path="/ov/incidencias" element={<SoloConAcceso modulo="refacciones"><Incidencias toast={toast} /></SoloConAcceso>} />
          <Route path="/ov/incidencias/:id" element={<SoloConAcceso modulo="refacciones"><Incidencias toast={toast} /></SoloConAcceso>} />
          <Route path="/calculadora" element={<SoloConAcceso modulo="calculadora"><Calculadora toast={toast} /></SoloConAcceso>} />
          <Route path="/compras-syg" element={<SoloConAcceso modulo="compras_syg"><SygCompras toast={toast} /></SoloConAcceso>} />
          <Route path="/comercial" element={<SoloConAcceso modulo="comercial"><Comercial toast={toast} /></SoloConAcceso>} />
          <Route path="/portal" element={<SoloConAcceso modulo="portal_ov"><Portal toast={toast} /></SoloConAcceso>} />
          <Route path="/ov/asignacion" element={<SoloConAcceso modulo="refacciones"><Asignacion toast={toast} /></SoloConAcceso>} />
          <Route path="/ov/reportes" element={<SoloConAcceso modulo="refacciones"><Reportes toast={toast} /></SoloConAcceso>} />
          <Route path="/ov/tiempos" element={<SoloConAcceso modulo="refacciones"><Tiempos toast={toast} /></SoloConAcceso>} />
          <Route path="/ov/:id" element={<SoloConAcceso modulo="refacciones"><OVDetalle toast={toast} /></SoloConAcceso>} />
          <Route path="/ov/:id/packing" element={<SoloConAcceso modulo="refacciones"><OVPacking toast={toast} /></SoloConAcceso>} />
          <Route path="/ov/:id/etiquetas" element={<SoloConAcceso modulo="refacciones"><OVEtiquetas toast={toast} /></SoloConAcceso>} />
          <Route path="/rehabilitados" element={<SoloConAcceso modulo="rehab"><RehabPagina toast={toast} /></SoloConAcceso>} />
          <Route path="/inventario/movimientos-odoo" element={<SoloConAcceso modulo="inventario"><MovOdoo toast={toast} /></SoloConAcceso>} />
          <Route path="/inventario" element={<SoloConAcceso modulo="inventario"><Inventario toast={toast} /></SoloConAcceso>} />
          <Route path="/inventario/conteos/:id" element={<SoloConAcceso modulo="inventario"><Inventario toast={toast} /></SoloConAcceso>} />
          <Route path="/inventario/:seccion" element={<SoloConAcceso modulo="inventario"><Inventario toast={toast} /></SoloConAcceso>} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </div>
      {!enVistaEtiqueta && <PieCLER />}
      {modalFusion && (
        <ModalFusion onClose={() => setModalFusion(false)} onConfirmar={confirmarFusion} />
      )}
      <Toast />
      <AvisoPendiente aviso={avisoPendiente}
        onVer={() => { setAvisoPendiente(null); navigate('/reimpresiones') }}
        onCerrar={() => setAvisoPendiente(null)} />
    </div>
  )
}

