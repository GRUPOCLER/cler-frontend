import { PieCLER } from './compartido'
import { useState, useEffect, useRef, lazy, Suspense } from 'react'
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
import MovOdoo from './MovOdoo'
import Inventario from './Inventario'
import RehabPagina from './Rehab'
import Calculadora from './Calculadora.jsx'
import Comercial from './Comercial'
import SygCompras from './SygCompras'
import MesaEcommerce from './MesaEcommerce'
const ForecastApp = lazy(() => import('./forecast/ForecastApp.jsx'))
import CatalogoOdoo from './CatalogoOdoo.jsx'
import { AvisoPendiente, ModalFusion } from './modales.jsx'
import { Login } from './Login.jsx'
import { Dashboard } from './Dashboard.jsx'
import { NuevaEntrega } from './NuevaEntrega.jsx'
import { Detalle } from './DetalleEntrega.jsx'
import { VistaEtiquetas, VistaEtiquetasSueltas, VistaPacking } from './VistasImpresion.jsx'
import { useToast } from './compartido.jsx'
import Acomodo from './Acomodo.jsx'
import Cuadrillas from './Cuadrillas.jsx'
import AlertasOV from './AlertasOV.jsx'
import Portal from './Portal.jsx'
import Incidencias from './Incidencias.jsx'
import Menu from './Menu.jsx'
import BarraSup from './BarraSup.jsx'
import MiCuenta from './MiCuenta.jsx'

function tituloPagina(pathname, seccion) {
  if (pathname === '/') return 'Inicio'
  if (pathname.startsWith('/cuenta')) return 'Mi cuenta'
  if (pathname.startsWith('/forecast')) return 'Forecast'
  if (seccion === 'admin') return 'Administración'
  if (pathname.startsWith('/acomodo')) return 'Recepción y acomodo'
  return MODULOS.find(m => m.id === seccion)?.nombre || 'Embarques'
}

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
  else if (seccion === 'cuenta') partes = ['Mi cuenta']
  else if (pathname.startsWith('/forecast')) partes = ['Forecast']
  else if (seccion === 'admin') partes = ['Administración']
  else if (seccion === 'refacciones') {
    partes = ['Refacciones']
    if (seg[1]) partes.push('OV ' + seg[1])
    if (seg[2] === 'etiquetas') partes.push('Etiquetas')
  } else if (seccion === 'rehab') partes = ['Rehabilitados']
  else if (seccion === 'comercial') partes = ['Ventas de rehabilitados']
  else if (seccion === 'compras_syg') partes = ['Servicio y Garantía para Compras']
  else if (seccion === 'mesa_ecom') partes = ['Mesa de Control E-commerce']
  else if (seccion === 'calculadora') partes = ['Cálculo de unidad']
  else if (seccion === 'catalogo') {
    partes = ['Catálogo de Pesos y Medidas']
    if (seg[1] === 'odoo') partes.push('Odoo contra hoja')
    else if (seg[1]) partes.push(decodeURIComponent(seg[1]))
  }
  else if (seccion === 'recepcion') partes = ['Recepción y acomodo']
  else if (seccion === 'inventario') partes = ['Inventario y Operaciones']
  else {
    partes = ['Embarques']
    if (pathname === '/nueva') partes.push('Nueva entrega')
    else if (pathname === '/reimpresiones') partes.push('Autorizaciones')
    else if (pathname === '/analisis') partes.push('Análisis')
    else if (seg[0] === 'entregas' && seg[1]) {
      partes.push(seg[1])
      if (seg[2] === 'etiquetas') partes.push('Etiquetas de carga agrupada')
      if (seg[2] === 'etiquetas-sueltas') partes.push('Etiquetas sueltas')
      if (seg[2] === 'packing') partes.push(seg[3] === 'parcial' ? 'Lista de empaque parcial' : 'Lista de empaque')
    }
  }

  if (partes.length < 2) return null   // con un solo nivel repetiría el título de la barra
  return (
    <div className="migaja">
      {partes.map((p, i) => (
        <span key={i}>{i > 0 && <span className="migaja-sep">›</span>}{p}</span>
      ))}
    </div>
  )
}

// ── INICIO: modulos del sistema ──────────────────────────
import { AREAS, AREA_DE, AYUDA } from './navegacion.js'
import { AyudaPanel, Bienvenida, PrimerosPasos, yaVioBienvenida, marcarBienvenida } from './Ayuda.jsx'

function Inicio({ user, pendientes = 0, pendientesCatalogo = 0 }) {
  const navigate = useNavigate()
  const claveP = 'cler_pp_' + (user?.usuario || '')
  const [verPasos, setVerPasos] = useState(() => { try { return localStorage.getItem(claveP) !== '1' } catch { return false } })
  const ocultarPasos = () => { setVerPasos(false); try { localStorage.setItem(claveP, '1') } catch { /* sin almacenamiento */ } }
  // Lo que pide atencion hoy: solo lo que ya se sabe sin consultar mas y solo si el usuario puede resolverlo.
  const hoy = []
  if (api.esJefeEn('embarques') && pendientes > 0) hoy.push({ area: 'Embarques', n: pendientes, texto: pendientes === 1 ? 'autorización de reimpresión por resolver' : 'autorizaciones de reimpresión por resolver', ruta: '/reimpresiones' })
  if (api.tieneModulo('catalogo') && pendientesCatalogo > 0) hoy.push({ area: 'Catálogo de Pesos y Medidas', n: pendientesCatalogo, texto: pendientesCatalogo === 1 ? 'producto nuevo por registrar' : 'productos nuevos por registrar', ruta: '/catalogo' })
  const visibles = MODULOS.filter(m => !!api.rolEn(m.id))   // sin permiso, el módulo ni aparece
  const grupos = AREAS.map(ar => ({ g: ar.nombre, pregunta: ar.pregunta, mods: visibles.filter(m => AREA_DE[m.id] === ar.id) })).filter(x => x.mods.length > 0)
  return (
    <div className="contenedor">
      <div className="titulo-pag">Hola, {user?.nombre || user?.usuario}</div>
      <div className="sub-pag">Lo que pide atención hoy y tus módulos</div>
      {verPasos && <PrimerosPasos user={user} onOcultar={ocultarPasos} />}
      <section aria-labelledby="inicio-hoy" style={{ marginTop: 16 }}>
        <div className="panel-titulo" id="inicio-hoy">Qué hago hoy</div>
        {hoy.length === 0
          ? <div className="sub-pag">No hay pendientes por resolver. Elige un módulo para empezar.</div>
          : <div className="mod-grid">{hoy.map(h => (
            <button key={h.ruta} type="button" className="mod-card" style={{ minHeight: 120 }} onClick={() => navigate(h.ruta)}>
              <span className="mod-desc">{h.area}</span>
              <span className="mod-nombre" style={{ fontSize: 32, lineHeight: '38px' }}>{h.n}</span>
              <span className="mod-desc">{h.texto}</span>
              <span className="mod-pie"><span className="chip chip-warn">Pendiente</span></span>
            </button>))}</div>}
      </section>
      {grupos.map(({ g, pregunta, mods }) => (
        <section key={g} aria-label={g} style={{ marginTop: 24 }}>
          <div className="panel-titulo">{g}<span className="inicio-pregunta">{pregunta}</span></div>
          <div className="mod-grid inicio-grid">
            {mods.map(m => {
              const rol = api.rolEn(m.id)
              const entra = !!rol && m.disponible
              return (
                <button key={m.id} type="button" className={'mod-card' + (entra ? '' : ' mod-card--off')} style={{ minHeight: 120 }}
                  disabled={!entra} onClick={() => navigate(m.ruta)}>
                  <span className="mod-nombre">{m.nombre}</span>
                  <span className="mod-desc">{(AYUDA[m.id] || {}).para || m.desc}</span>
                  <span className="mod-pie">{!m.disponible ? <span className="chip chip-warn">Próximamente</span> : <span className="chip chip-raiker">Tu rol: {nombreRol(rol)}</span>}</span>
                </button>
              )
            })}
          </div>
        </section>
      ))}
      {visibles.length === 0 && !user?.es_admin && (
        <div className="sub-pag" style={{ marginTop: 16 }}>Aún no tienes módulos asignados. Pídele acceso al administrador.</div>
      )}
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
  const [menuColapsado, setMenuColapsado] = useState(() => localStorage.getItem('cler_menu') === 'riel')
  const [menuMovil, setMenuMovil] = useState(false)
  const [ayudaAbierta, setAyudaAbierta] = useState(false)
  const [bienvenida, setBienvenida] = useState(() => !!api.getUser() && !yaVioBienvenida(api.getUser()))
  const cerrarBienvenida = () => { marcarBienvenida(api.getUser()); setBienvenida(false) }
  const cambiarColapso = (v) => { setMenuColapsado(v); localStorage.setItem('cler_menu', v ? 'riel' : 'ancho') }
  const [pendientesReimpresion, setPendientesReimpresion] = useState(0)
  const [pendientesCatalogo, setPendientesCatalogo] = useState(0)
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

  useEffect(() => {   // aviso de productos por registrar en el catálogo (cada 5 min)
    if (!logueado || !accesosListos || !api.tieneModulo('catalogo')) return
    const check = () => api.catPendientesResumen().then(d => setPendientesCatalogo(d?.total || 0)).catch(() => {})
    check()
    const t = setInterval(() => { if (!document.hidden) check() }, 300000)
    return () => clearInterval(t)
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
      {ayudaAbierta && <AyudaPanel modulo={seccion} onCerrar={() => setAyudaAbierta(false)} onRecorrido={() => { setAyudaAbierta(false); setBienvenida(true) }} />}
      {bienvenida && !enVistaEtiqueta && <Bienvenida user={user} onCerrar={cerrarBienvenida} />}
      <div className="cuerpo">
        {!enVistaEtiqueta && (
          <Menu user={user} seccion={seccion} pendientes={pendientesReimpresion} pendientesCatalogo={pendientesCatalogo}
            colapsado={menuColapsado} setColapsado={cambiarColapso}
            movilAbierto={menuMovil} cerrarMovil={() => setMenuMovil(false)} />
        )}
        <div className="principal">
          {!enVistaEtiqueta && (
            <BarraSup user={user} titulo={tituloPagina(location.pathname, seccion)} abrirMenu={() => setMenuMovil(true)} onAyuda={() => setAyudaAbierta(true)}
              salir={() => { api.logout(); setLogueado(false) }}>
              {api.rolEn('refacciones') && <AlertasOV toast={toast} />}
            </BarraSup>
          )}
      <div className="contenido">
        <Routes>
          <Route path="/" element={<Inicio user={user} pendientes={pendientesReimpresion} pendientesCatalogo={pendientesCatalogo} />} />
          <Route path="/cuenta" element={<MiCuenta toast={toast} />} />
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
          <Route path="/catalogo" element={<SoloConAcceso modulo="catalogo"><Catalogo toast={toast} /></SoloConAcceso>} />
          <Route path="/catalogo/odoo" element={<SoloConAcceso modulo="catalogo"><CatalogoOdoo toast={toast} /></SoloConAcceso>} />
          <Route path="/catalogo/:sku" element={<SoloConAcceso modulo="catalogo"><CatalogoDetalle toast={toast} /></SoloConAcceso>} />
          <Route path="/cargas" element={(user?.es_admin || api.esGerenteAlguno()) ? <AdminPanel key="cargas" toast={toast} esAdmin={!!user?.es_admin} tabInicial="cargas" /> : <Navigate to="/" replace />} />
          <Route path="/acomodo" element={<SoloConAcceso modulo={['inventario', 'rehab']}><Acomodo toast={toast} /></SoloConAcceso>} />
          <Route path="/ov" element={<SoloConAcceso modulo="refacciones"><ControlOV toast={toast} /></SoloConAcceso>} />
          <Route path="/ov/cuadrillas" element={<SoloConAcceso modulo="refacciones"><Cuadrillas toast={toast} /></SoloConAcceso>} />
          <Route path="/ov/incidencias" element={<SoloConAcceso modulo="refacciones"><Incidencias toast={toast} /></SoloConAcceso>} />
          <Route path="/ov/incidencias/:id" element={<SoloConAcceso modulo="refacciones"><Incidencias toast={toast} /></SoloConAcceso>} />
          <Route path="/calculadora" element={<SoloConAcceso modulo="calculadora"><Calculadora toast={toast} /></SoloConAcceso>} />
          <Route path="/forecast/*" element={<SoloConAcceso modulo="forecast"><Suspense fallback={null}><ForecastApp /></Suspense></SoloConAcceso>} />
          <Route path="/mesa-ecommerce" element={<SoloConAcceso modulo="mesa_ecom"><MesaEcommerce toast={toast} /></SoloConAcceso>} />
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
        </div>
      </div>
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

