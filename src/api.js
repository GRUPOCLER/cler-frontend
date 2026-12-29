// ============================================================
//  API CLIENT — Sistema CLER
//  Backend: FastAPI en Railway
// ============================================================

export const ENTORNO = import.meta.env.VITE_ENTORNO || 'produccion'
const API_PROD = 'https://cler-backend-production.up.railway.app'
// Un front de pruebas NUNCA debe caer por omisión en el backend de producción.
if (ENTORNO === 'pruebas' && !import.meta.env.VITE_API_URL) {
  throw new Error('Entorno de pruebas sin VITE_API_URL: configura la URL del backend de pruebas (no se usa producción por omisión).')
}
export const API_URL = import.meta.env.VITE_API_URL || API_PROD

let _token = localStorage.getItem('cler_token') || ''
let _user  = JSON.parse(localStorage.getItem('cler_user') || 'null')

export function getUser()  { return _user }
export const esAdmin = () => !!_user?.es_admin
// Rol del usuario EN un modulo ('admin' si es administrador, null si no tiene acceso)
export function rolEn(modulo) {
  if (!_user) return null
  if (_user.es_admin) return 'admin'
  return (_user.modulos || {})[modulo] || null
}
export const tieneModulo = (m) => !!rolEn(m)
export const esJefeEn = (m) => ['admin', 'gerente'].includes(rolEn(m))
// Gerente de algun modulo (puede registrar operadores)
export const esGerenteAlguno = () => Object.values(_user?.modulos || {}).includes('gerente')

// 'visualizador' = solo lectura: ve todo el modulo (la pantalla lo trata como jefe) y el servidor rechaza cualquier cambio
export const soloLectura = (m) => !!_user && !_user.es_admin && (_user.solo || []).includes(m)

function guardarUsuario(d) {
  const crudo = d.modulos || {}
  const solo = [...new Set([...(d.solo_lectura || []), ...Object.keys(crudo).filter(k => crudo[k] === 'visualizador')])]
  const modulos = Object.fromEntries(Object.entries(crudo).map(([k, r]) => [k, r === 'visualizador' ? 'admin' : r]))
  _user = { usuario: d.usuario, nombre: d.nombre, es_admin: !!d.es_admin, modulos, solo }
  localStorage.setItem('cler_user', JSON.stringify(_user))
}
// Pide al servidor los accesos actuales (por si el admin los cambio)
export async function refrescarUsuario() {
  const d = await req('/api/auth/yo')
  if (d) guardarUsuario(d)
  return _user
}
export function getToken() { return _token }

export function logout() {
  _token = ''; _user = null
  localStorage.removeItem('cler_token')
  localStorage.removeItem('cler_user')
}

async function req(path, options = {}) {
  const headers = { 'Content-Type': 'application/json', ...(options.headers || {}) }
  if (_token) headers['Authorization'] = 'Bearer ' + _token
  const res = await fetch(API_URL + path, { ...options, headers })
  if (res.status === 401) { logout(); window.location.reload(); return }
  if (!res.ok) {
    const err = await res.json().catch(() => ({}))
    throw new Error(err.detail || 'Error ' + res.status)
  }
  return res.json()
}

// fetch autenticado sin parsear: 401 cierra sesion, error -> Error con el detalle del servidor
async function reqRaw(path, options = {}, msgError) {
  const headers = { ...(options.headers || {}) }
  if (_token) headers['Authorization'] = 'Bearer ' + _token
  const res = await fetch(API_URL + path, { ...options, headers })
  if (res.status === 401) { logout(); window.location.reload(); return }
  if (!res.ok) {
    const err = await res.json().catch(() => ({}))
    const e = new Error(err.detail || msgError || 'Error ' + res.status)
    e.status = res.status
    throw e
  }
  return res
}

// Rutas del inicio de sesion: un 401 aqui es "datos incorrectos", no una sesion vencida (no se recarga la pagina)
async function reqAcceso(path, cuerpo, headers = {}) {
  let res
  try { res = await fetch(API_URL + path, { method: 'POST', headers: { 'Content-Type': 'application/json', ...headers }, body: JSON.stringify(cuerpo || {}) }) }
  catch { throw new Error('No hay conexión con el servidor. Revisa tu internet e intenta de nuevo.') }
  const d = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(typeof d.detail === 'string' ? d.detail : 'Error ' + res.status)
  return d
}
function abrirSesion(data) {
  _token = data.token
  localStorage.setItem('cler_token', _token)
  guardarUsuario(data)
  return data
}
// Devuelve la sesion abierta, o { mfa_requerido, reto } / { mfa_enrolar, reto } cuando falta el segundo factor
export async function login(usuario, password) {
  const data = await reqAcceso('/api/auth/login', { usuario, password })
  return data.token ? abrirSesion(data) : data
}
export async function loginMfa(reto, codigo) { return abrirSesion(await reqAcceso('/api/auth/login-mfa', { reto, codigo })) }
export const mfaIniciar = (reto) => reqAcceso('/api/auth/mfa/iniciar', { reto }, _token && !reto ? { Authorization: 'Bearer ' + _token } : {})
export async function mfaActivar(codigo, reto) {
  const d = await reqAcceso('/api/auth/mfa/activar', { codigo, reto }, _token && !reto ? { Authorization: 'Bearer ' + _token } : {})
  return { codigos: d.codigos_recuperacion, sesion: d.sesion }
}
export const abrirSesionDe = (sesion) => abrirSesion(sesion)
export const mfaEstado = () => req('/api/auth/mfa')
export const mfaDesactivar = (password, codigo) => req('/api/auth/mfa/desactivar', { method: 'POST', body: JSON.stringify({ password, codigo }) })
export const mfaReiniciar = (usuario) => req('/api/auth/mfa/' + encodeURIComponent(usuario), { method: 'DELETE' })
export const mfaUsuarios = () => req('/api/auth/mfa-usuarios')

export const listarEntregas   = (params = '') => req('/api/entregas/' + (params ? '?' + params : ''))
export const buscarEntregas   = (termino) => req('/api/entregas/?buscar=' + encodeURIComponent(termino) + '&limite=15')
export const detalleEntrega   = (id)          => req('/api/entregas/' + id)
export const crearEntrega     = (body)        => req('/api/entregas/', { method: 'POST', body: JSON.stringify(body) })
export const eliminarEntrega  = (idEntrega, motivo) => req(`/api/entregas/${idEntrega}`, { method: 'DELETE', body: JSON.stringify({ motivo }) })
export const actualizarEntrega= (id, body)    => req('/api/entregas/' + id, { method: 'PATCH', body: JSON.stringify(body) })
export const completarEntrega = (id)          => req('/api/entregas/' + id + '/completar', { method: 'POST' })
export const getDashboard     = ()            => req('/api/dashboard/')

// ── TARIMAS ───────────────────────────────────────────────
export const crearTarima = (idEntrega, pesoPaletKg = 0, idsEntregasFusionadas = null, tipoBulto = 'tarima') =>
  req(`/api/entregas/${idEntrega}/tarimas`, {
    method: 'POST',
    body: JSON.stringify({ peso_palet_kg: pesoPaletKg, tipo_bulto: tipoBulto, ids_entregas_fusionadas: idsEntregasFusionadas })
  })

// asignaciones: [{ id_producto, cantidad }, ...]
export const asignarProductos = (idEntrega, idTarima, asignaciones) =>
  req(`/api/entregas/${idEntrega}/tarimas/${idTarima}/asignar`, {
    method: 'POST',
    body: JSON.stringify({ asignaciones })
  })

export const quitarDetalle = (idEntrega, idDetalle) =>
  req(`/api/entregas/${idEntrega}/detalle/${idDetalle}`, { method: 'DELETE' })

export const eliminarTarima = (idEntrega, idTarima) =>
  req(`/api/entregas/${idEntrega}/tarimas/${idTarima}`, { method: 'DELETE' })

export const cerrarTarima = (idEntrega, idTarima, dims = {}) =>
  req(`/api/entregas/${idEntrega}/tarimas/${idTarima}/cerrar`, {
    method: 'POST',
    body: JSON.stringify({
      largo_cm: dims.largo_cm || 0,
      ancho_cm: dims.ancho_cm || 0,
      alto_cm:  dims.alto_cm  || 0
    })
  })

export const solicitarReaperturaTarima = (idEntrega, idTarima, motivo) =>
  req(`/api/entregas/${idEntrega}/tarimas/${idTarima}/solicitar-reapertura`, { method: 'POST', body: JSON.stringify({ motivo }) })


export const agregarExtension = (idEntrega, idProducto, cantidad) =>
  req(`/api/entregas/${idEntrega}/productos/${idProducto}/extension`, {
    method: 'POST',
    body: JSON.stringify({ cantidad })
  })

export const obtenerEtiquetasSueltas = (idEntrega, skusMaster = [], idsSolo = [], motivo = '') => {
  const params = new URLSearchParams()
  if (skusMaster.length) params.set('master', skusMaster.join(','))
  if (idsSolo.length) params.set('solo', idsSolo.join(','))
  if (motivo) params.set('motivo', motivo)
  const qs = params.toString()
  return req(`/api/entregas/${idEntrega}/etiquetas-sueltas` + (qs ? `?${qs}` : ''))
}

// ── FUSION DE ENTREGAS Y LISTA DE EMPAQUE ────────────────
export const candidatasFusion = () => req('/api/entregas/candidatas-fusion')

export const fusionDetalle = (idsEntregas) =>
  req('/api/entregas/fusion/detalle', { method: 'POST', body: JSON.stringify({ ids_entregas: idsEntregas }) })

export const obtenerPacking = (idEntrega) => req(`/api/entregas/${idEntrega}/packing`)

// ── CONTROL DE IMPRESION Y REAPERTURA ────────────────────
export const marcarImpresaLote = (idEntrega, idsTarimas, motivo = null) =>
  req(`/api/entregas/${idEntrega}/tarimas/marcar-impresa-lote`, {
    method: 'POST', body: JSON.stringify({ ids_tarimas: idsTarimas, motivo })
  })
export const marcarImpresaTarima = (idEntrega, idTarima, motivo = null) =>
  req(`/api/entregas/${idEntrega}/tarimas/${idTarima}/marcar-impresa`, {
    method: 'POST', body: JSON.stringify({ motivo })
  })

export const marcarImpresaSueltas = (idEntrega, motivo = null) =>
  req(`/api/entregas/${idEntrega}/etiquetas-sueltas/marcar-impresa`, {
    method: 'POST', body: JSON.stringify({ motivo })
  })

// ── CONTROL DE OV (refacciones) ──
async function reqForm(path, fd) {
  const headers = {}
  if (_token) headers['Authorization'] = 'Bearer ' + _token
  const res = await fetch(API_URL + path, { method: 'POST', headers, body: fd })
  if (res.status === 401) { logout(); window.location.reload(); return }
  if (!res.ok) {
    const err = await res.json().catch(() => ({}))
    throw new Error(err.detail || 'Error ' + res.status)
  }
  return res.json()
}
const post = (path, body) => req(path, { method: 'POST', body: JSON.stringify(body || {}) })
export const ovListar = (ver = 'activas', q = '', cuadrilla = '') => req(`/api/ov?ver=${encodeURIComponent(ver)}&q=${encodeURIComponent(q)}${cuadrilla ? '&cuadrilla=' + cuadrilla : ''}`)
export const ovReportes = (desde, hasta) => req(`/api/ov-reportes/resumen?desde=${desde}&hasta=${hasta}`)
export const ovReportesCsv = async (reporte, desde, hasta) => { const r = await req(`/api/ov-reportes/csv?reporte=${reporte}&desde=${desde}&hasta=${hasta}`); descargar(r.nombre, 'text/csv;charset=utf-8', new TextEncoder().encode(r.csv)) }
export const ovDetalle = (id) => req(`/api/ov/${id}`)
export const ovLeer = (archivo) => { const fd = new FormData(); fd.append('archivo', archivo); return reqForm('/api/ov/leer', fd) }
export const ovCrear = (ov) => post('/api/ov', { ov })
export const ovCrearConPdf = (ov, archivo) => { const fd = new FormData(); fd.append('ov', JSON.stringify(ov)); fd.append('archivo', archivo); return reqForm('/api/ov/con-pdf', fd) }
export const ovSurtirSku = (id, codigo_norm, cantidad) => post(`/api/ov/${id}/surtido/sku`, { codigo_norm, cantidad })
export const catUbicacionesImportar = (archivo) => { const fd = new FormData(); fd.append('archivo', archivo); return reqForm('/api/ov/catalogo/ubicaciones/importar', fd) }

// -- fotos de evidencia (preparacion) --
export const fotoSubir = (ovId, archivos, cajaId, nota) => {
  const fd = new FormData(); archivos.forEach(a => fd.append('archivos', a))
  if (cajaId) fd.append('caja_id', String(cajaId))
  if (nota) fd.append('nota', nota)
  return reqForm(`/api/ov/${ovId}/fotos`, fd)
}
export const fotoBorrar = (id) => req(`/api/ov/fotos/${id}`, { method: 'DELETE' })
const _cacheFoto = new Map()
export const fotoUrl = async (id, mini = true) => {   // las imagenes piden token: se bajan y se muestran como blob (con cache)
  const k = id + (mini ? 'm' : 'f')
  if (_cacheFoto.has(k)) return _cacheFoto.get(k)
  const res = await reqRaw(`/api/ov/fotos/${id}/contenido${mini ? '?mini=true' : ''}`)
  if (!res) return ''
  const u = URL.createObjectURL(await res.blob())
  _cacheFoto.set(k, u)
  return u
}
export const fotosZip = async (ovId) => {
  const res = await reqRaw(`/api/ov/${ovId}/fotos.zip`)
  if (!res) return
  return new Uint8Array(await res.arrayBuffer())
}
export const ovSurtirEscanear = (id, codigo, cantidad = 1) => post(`/api/ov/${id}/surtido/escanear`, { codigo, cantidad })
export const ovSurtidoTerminar = (id, motivo) => post(`/api/ov/${id}/surtido/terminar`, { cantidad: 0, motivo })
export const ovPrepIniciar = (id) => post(`/api/ov/${id}/preparacion/iniciar`)
export const ovCajaNueva = (id) => post(`/api/ov/${id}/preparacion/cajas`)
export const ovCajaEscanear = (id, cid, codigo, cantidad = 1) => post(`/api/ov/${id}/preparacion/cajas/${cid}/escanear`, { codigo, cantidad })
export const ovCajaAsignar = (id, cid, items, todo = false) => post(`/api/ov/${id}/preparacion/cajas/${cid}/asignar`, { items, todo })
export const ovCajaVaciar = (id, cid) => post(`/api/ov/${id}/preparacion/cajas/${cid}/vaciar`)
export const ovCajaQuitar = (id, cid, linea_id, cantidad = 1) => post(`/api/ov/${id}/preparacion/cajas/${cid}/quitar?linea_id=${linea_id}&cantidad=${cantidad}`)
export const ovCajaCerrar = (id, cid, peso_kg) => post(`/api/ov/${id}/preparacion/cajas/${cid}/cerrar`, { peso_kg: peso_kg || null })
export const ovCajaReabrir = (id, cid, motivo) => post(`/api/ov/${id}/preparacion/cajas/${cid}/reabrir`, { motivo })
export const ovCorreccionSolicitar = (id, motivo) => post(`/api/ov/${id}/correccion/solicitar`, { motivo })
export const ovCorreccionResolver = (id, aprobar, comentario = '') => post(`/api/ov/${id}/correccion/resolver`, { aprobar, comentario })
export const ovCorreccionRetirar = (id) => post(`/api/ov/${id}/correccion/retirar`)
export const ovRegresar = (id, motivo) => post(`/api/ov/${id}/regresar`, { motivo })
export const ovPacking = (id) => req(`/api/ov/${id}/packing`)
export const ovPackingImpresion = (id) => post(`/api/ov/${id}/packing/impresion`)
export const ovPrepTerminar = (id, motivo) => post(`/api/ov/${id}/preparacion/terminar`, { cantidad: 0, motivo })
export const ovEtiquetas = (id, cajaId) => req(`/api/ov/${id}/etiquetas${cajaId ? '?caja_id=' + cajaId : ''}`)
export const ovMarcarImpresas = (id, caja_ids) => post(`/api/ov/${id}/impresion`, { caja_ids })
export const ovEntregaValidar = (id, archivo, desdeSolicitud = false) => { const fd = new FormData(); if (archivo) fd.append('archivo', archivo); if (desdeSolicitud) fd.append('desde_solicitud', 'true'); return reqForm(`/api/ov/${id}/entrega/validar`, fd) }
export const ovEntregaSolicitar = (id, archivo, nota) => { const fd = new FormData(); fd.append('archivo', archivo); fd.append('nota', nota || ''); return reqForm(`/api/ov/${id}/entrega/solicitar`, fd) }
export const ovEntregaSolicitudRetirar = (id) => req(`/api/ov/${id}/entrega/solicitud`, { method: 'DELETE' })
export const ovEntregaRegistrar = (id, { folio, archivo, confirmar, motivo, usarSolicitud }) => {
  const fd = new FormData(); fd.append('folio', folio || ''); fd.append('confirmar_diferencias', confirmar ? 'true' : 'false'); fd.append('motivo', motivo || '')
  if (usarSolicitud) fd.append('usar_solicitud', 'true')
  if (archivo) fd.append('archivo', archivo)
  return reqForm(`/api/ov/${id}/entrega`, fd)
}
export const ovFacturaRegistrar = (id, { folio, archivo, xml, confirmar }) => {
  const fd = new FormData(); fd.append('folio', folio || ''); fd.append('confirmar', confirmar ? 'true' : 'false')
  if (archivo) fd.append('archivo', archivo)
  if (xml) fd.append('xml', xml)
  return reqForm(`/api/ov/${id}/factura`, fd)
}
export const leerCFDI = async (archivo) => (await import('./cfdi')).parsearCFDI(await archivo.text())

// -- asignacion de responsables y tiempos --
export const ovAsignar = (id, etapa, usuario) => post(`/api/ov/${id}/asignar`, { etapa, usuario: usuario || '' })
export const ovAlertas = () => req('/api/ov-alertas')
export const ovLugarPreparacion = (ovId, cuadrilla_id, conComplementos = false, motivo = '') => req(`/api/ov-cuadrillas/ov/${ovId}/preparacion`, { method: 'PUT', body: JSON.stringify({ cuadrilla_id: cuadrilla_id || null, con_complementos: conComplementos, motivo }) })
export const cuadrillasListar = () => req('/api/ov-cuadrillas')
export const cuadrillaGuardar = (id, b) => req(id ? `/api/ov-cuadrillas/${id}` : '/api/ov-cuadrillas', { method: id ? 'PUT' : 'POST', body: JSON.stringify(b) })
export const cuadrillasAplicar = () => req('/api/ov-cuadrillas/aplicar', { method: 'POST', body: '{}' })
export const ovMoverCuadrilla = (ovId, cuadrilla_id, motivo = '') => req(`/api/ov-cuadrillas/ov/${ovId}`, { method: 'PUT', body: JSON.stringify({ cuadrilla_id: cuadrilla_id || null, motivo }) })
export const asigTablero = () => req('/api/ov/asignacion/tablero')
export const asigConfig = (exigir) => post('/api/ov/asignacion/config', { exigir: !!exigir })
export const kpiTiempos = (desde, hasta) => req(`/api/ov/kpi/tiempos?desde=${encodeURIComponent(desde || '')}&hasta=${encodeURIComponent(hasta || '')}`)

// -- adjuntos (PDF / XML guardados en la base) --
const MAX_ADJ = 9 * 1024 * 1024
export const adjListar = (ovId) => req(`/api/ov/${ovId}/adjuntos`)
export const adjSubir = (ovId, tipo, archivo) => {
  if (archivo.size > MAX_ADJ) return Promise.reject(new Error('El archivo pesa más de 9 MB.'))
  const fd = new FormData(); fd.append('tipo', tipo); fd.append('archivo', archivo)
  return reqForm(`/api/ov/${ovId}/adjuntos`, fd)
}
export const adjBorrar = (id) => req(`/api/ov/adjuntos/${id}`, { method: 'DELETE' })
export const adjLeer = async (adj) => {
  const id = typeof adj === 'object' ? adj.id : adj
  const res = await reqRaw(`/api/ov/adjuntos/${id}/contenido`)
  if (!res) return
  return { bytes: new Uint8Array(await res.arrayBuffer()) }
}
export function descargar(nombre, mime, bytes) {
  const url = URL.createObjectURL(new Blob([bytes], { type: mime }))
  const a = document.createElement('a')
  a.href = url; a.download = nombre; document.body.appendChild(a); a.click(); a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 4000)
}
export const ovLigarComplemento = (id, principal, forzar = false, motivo = '') => post(`/api/ov/${id}/complemento`, { principal, forzar, motivo })
export const ovDesligarComplemento = (id, motivo = '') => req(`/api/ov/${id}/complemento?motivo=${encodeURIComponent(motivo)}`, { method: 'DELETE' })
export const ovCancelar = (id, motivo) => post(`/api/ov/${id}/cancelar`, { cantidad: 0, motivo })
export const ovCatalogoEstado = () => req('/api/ov/catalogo/estado')
export const ovCatalogoImportar = (archivo) => { const fd = new FormData(); fd.append('archivo', archivo); return reqForm('/api/ov/catalogo/importar', fd) }

// ── ANALISIS (reporteria, solo lectura) ──
export const obtenerAnalisis = ({ desde, hasta, empresa, sistema }) => {
  const q = new URLSearchParams()
  if (desde) q.set('desde', desde)
  if (hasta) q.set('hasta', hasta)
  if (empresa) q.set('empresa', empresa)
  if (sistema) q.set('sistema', sistema)
  return req(`/api/analisis/resumen?${q.toString()}`)
}
export const obtenerAnalisisOdoo = () => req('/api/analisis/odoo')

// ── LISTA DE EMPAQUE PARCIAL (requiere autorizacion de un Gerente) ──
export const solicitarPackingParcial = (idEntrega, body) =>
  req(`/api/entregas/${idEntrega}/packing/parcial/solicitar`, { method: 'POST', body: JSON.stringify(body) })
export const listarPackingParciales = (idEntrega) => req(`/api/entregas/${idEntrega}/packing/parciales`)
export const obtenerPackingParcial = (idEntrega, idSol) => req(`/api/entregas/${idEntrega}/packing/parcial/${idSol}`)
export const marcarImpresoPackingParcial = (idEntrega, idSol) =>
  req(`/api/entregas/${idEntrega}/packing/parcial/${idSol}/marcar-impreso`, { method: 'POST' })

export const marcarImpresoPacking = (idEntrega, motivo = null) =>
  req(`/api/entregas/${idEntrega}/packing/marcar-impreso`, {
    method: 'POST', body: JSON.stringify({ motivo })
  })

export const reabrirEntrega = (idEntrega) =>
  req(`/api/entregas/${idEntrega}/reabrir`, { method: 'POST' })

// ── ADMINISTRACION (usuarios y logs) ─────────────────────
export const listarUsuarios = () => req('/api/admin/usuarios')

export const crearUsuario = (body) =>
  req('/api/admin/usuarios', { method: 'POST', body: JSON.stringify(body) })

export const editarUsuario = (usuario, body) =>
  req(`/api/admin/usuarios/${usuario}`, { method: 'PATCH', body: JSON.stringify(body) })

export const verLogs = () => req('/api/admin/logs')

// ── SOLICITUDES DE REIMPRESION ───────────────────────────
export const listarSolicitudes = (estatus = null) =>
  req('/api/reimpresiones/' + (estatus ? '?estatus=' + estatus : ''))

export const misSolicitudes = () => req('/api/reimpresiones/mias')

export const aprobarSolicitud = (id, comentario = null) =>
  req(`/api/reimpresiones/${id}/aprobar`, { method: 'POST', body: JSON.stringify({ comentario }) })

export const rechazarSolicitud = (id, comentario = null) =>
  req(`/api/reimpresiones/${id}/rechazar`, { method: 'POST', body: JSON.stringify({ comentario }) })

export const contarPendientes = () => req('/api/reimpresiones/pendientes-count')

// ── CAMBIO DE SISTEMA (correccion TAR/CS/MIX) ────────────
export const solicitarCambioSistema = (idEntrega, sistemaNuevo, motivo) =>
  req(`/api/entregas/${idEntrega}/solicitar-cambio-sistema`, {
    method: 'POST', body: JSON.stringify({ sistema_nuevo: sistemaNuevo, motivo })
  })

export const contarPendientesCambios = () => req('/api/reimpresiones/cambios-sistema/pendientes-count')

export const listarCambiosSistema = () => req('/api/reimpresiones/cambios-sistema')

export const aprobarCambioSistema = (id, comentario = null) =>
  req(`/api/reimpresiones/cambios-sistema/${id}/aprobar`, { method: 'POST', body: JSON.stringify({ comentario }) })

export const rechazarCambioSistema = (id, comentario = null) =>
  req(`/api/reimpresiones/cambios-sistema/${id}/rechazar`, { method: 'POST', body: JSON.stringify({ comentario }) })

export const obtenerEtiqueta = (idEntrega, idTarima) =>
  req(`/api/entregas/${idEntrega}/tarimas/${idTarima}/etiqueta`)

export const obtenerTodasEtiquetas = (idEntrega) =>
  req(`/api/entregas/${idEntrega}/etiquetas`)

export async function subirPDF(archivo, sistema, comercializador, forzar = false) {
  const fd = new FormData()
  fd.append('archivo', archivo)
  const res = await reqRaw(
    '/api/entregas/pdf?sistema=' + sistema + '&comercializador=' + encodeURIComponent(comercializador) + '&forzar=' + forzar,
    { method: 'POST', body: fd }, 'Error al procesar PDF')
  return res ? res.json() : undefined
}

// ── ODOO (via backend, sin CORS) ─────────────────────────
export async function odooSesion() {
  return { activa: true, usuario: 'Sistema' }
}

export const odooListarOVs = () => req('/api/odoo/ovs')

export const odooCargarEntrega = (pickingIds) =>
  req('/api/odoo/entrega', { method: 'POST', body: JSON.stringify(pickingIds) })

// ── TRASPASOS INTERNOS (CEDIS, FULL MELI, Eventos y Expo) ──
export const odooListarTraspasos = () => req('/api/odoo/traspasos')

export const odooCargarTraspaso = (pickingId) =>
  req('/api/odoo/traspaso?picking_id=' + pickingId, { method: 'POST' })

// ── ADMINISTRACION DE ALMACENES DE TRASPASO (solo Admin) ───
export const buscarAlmacenesOdoo = (nombre) =>
  req('/api/odoo/almacenes-disponibles?nombre=' + encodeURIComponent(nombre || ''))

export const listarAlmacenesConfigurados = () => req('/api/odoo/almacenes-traspaso')

export const agregarAlmacen = (almacen) =>
  req('/api/odoo/almacenes-traspaso', { method: 'POST', body: JSON.stringify(almacen) })

export const editarAlmacen = (id, body) =>
  req(`/api/odoo/almacenes-traspaso/${id}`, { method: 'PATCH', body: JSON.stringify(body) })

export const quitarAlmacen = (id) =>
  req(`/api/odoo/almacenes-traspaso/${id}`, { method: 'DELETE' })

// ── ALMACENES AUTORIZADOS POR USUARIO (visibilidad OVs) ─────
export const listarAlmacenesUsuario = (usuario) => req(`/api/odoo/usuarios-almacenes/${usuario}`)

export const agregarAlmacenUsuario = (usuario, almacen) =>
  req(`/api/odoo/usuarios-almacenes/${usuario}`, { method: 'POST', body: JSON.stringify(almacen) })

export const quitarAlmacenUsuario = (idAsignacion) =>
  req(`/api/odoo/usuarios-almacenes/${idAsignacion}`, { method: 'DELETE' })

// ── FORMATO DE FECHAS — convierte UTC (como llega de la BD) a la hora
// real de Veracruz/Mexico (America/Mexico_City), en vez de mostrar la
// hora del servidor sin convertir.
export function formatearFecha(fechaStr, conHora = true) {
  if (!fechaStr) return ''
  let iso = fechaStr.trim()
  if (iso && !iso.endsWith('Z') && !iso.includes('+')) {
    iso = iso.replace(' ', 'T') + 'Z'  // Postgres manda sin zona -> asumimos UTC
  }
  const fecha = new Date(iso)
  if (isNaN(fecha.getTime())) return fechaStr.substring(0, conHora ? 16 : 10)

  const opciones = conHora
    ? { timeZone: 'America/Mexico_City', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false }
    : { timeZone: 'America/Mexico_City', year: 'numeric', month: '2-digit', day: '2-digit' }
  const partes = new Intl.DateTimeFormat('es-MX', opciones).formatToParts(fecha)
  const obtener = (tipo) => partes.find(p => p.type === tipo)?.value || ''
  return conHora
    ? `${obtener('year')}-${obtener('month')}-${obtener('day')} ${obtener('hour')}:${obtener('minute')}`
    : `${obtener('year')}-${obtener('month')}-${obtener('day')}`
}

// ── ALMACEN (mapa de ubicaciones, surtido/inventario) ─────






// -- gestion del catalogo de productos --
export const catGestionListar = ({ buscar = '', filtro = 'todos', linea = '', pagina = 0 } = {}) =>
  req(`/api/catalogo/gestion?buscar=${encodeURIComponent(buscar)}&filtro=${filtro}&linea=${linea}&pagina=${pagina}`)
export const catGestionDetalle = (sku) => req(`/api/catalogo/gestion/${encodeURIComponent(sku)}`)
export const catGestionEditar = (sku, campos, motivo) => req(`/api/catalogo/gestion/${encodeURIComponent(sku)}`, { method: 'PUT', body: JSON.stringify({ campos, motivo }) })
export const catGestionAlta = (body) => req('/api/catalogo/gestion', { method: 'POST', body: JSON.stringify(body) })
export const catGestionLiberar = (sku, campos) => req(`/api/catalogo/gestion/${encodeURIComponent(sku)}/liberar`, { method: 'POST', body: JSON.stringify({ campos }) })
export const catAdicionalCrear = (sku, body) => req(`/api/catalogo/gestion/${encodeURIComponent(sku)}/adicionales`, { method: 'POST', body: JSON.stringify(body) })
export const catAdicionalEditar = (id, body) => req(`/api/catalogo/gestion/adicionales/${id}`, { method: 'PUT', body: JSON.stringify(body) })

// --- Catalogo: Odoo vs hoja, sincronizacion y exportacion ---
export const catOdooComparar = ({ estado = 'diferencias', buscar = '', pagina = 0 } = {}) =>
  req(`/api/catalogo/gestion/odoo/comparar?estado=${estado}&buscar=${encodeURIComponent(buscar)}&pagina=${pagina}`)
export const catOdooSincronizar = () => req('/api/catalogo/gestion/odoo/sincronizar', { method: 'POST' })
export const catOdooDiagnostico = (sku = '') => req(`/api/catalogo/gestion/odoo/diagnostico?sku=${encodeURIComponent(sku)}`)
export const catExportar = async (tipo, incluir = 'faltantes') => {
  const res = await reqRaw(`/api/catalogo/gestion/exportar/${tipo}?incluir=${incluir}`)
  if (!res) return
  descargar(`${tipo}.csv`, 'text/csv', new Uint8Array(await res.arrayBuffer()))
}

export const catImportarRefacciones = (archivo, simular) => {
  const fd = new FormData(); fd.append('archivo', archivo)
  return reqForm(`/api/catalogo/gestion/importar-refacciones?simular=${simular ? 'true' : 'false'}`, fd)
}

// --- Inventario y Operaciones (conteos, mapa, existencias de Odoo en solo lectura) ---
const INV = '/api/inventario'
export const inv = {
  get: (p) => req(INV + p),
  post: (p, body) => req(INV + p, { method: 'POST', body: JSON.stringify(body || {}) }),
  archivo: (p, archivo, extra) => { const fd = new FormData(); fd.append('archivo', archivo); Object.entries(extra || {}).forEach(([k, v]) => fd.append(k, v)); return reqForm(INV + p, fd) },
  csv: async (p) => { const r = await req(INV + p); descargar(r.nombre, 'text/csv;charset=utf-8', new TextEncoder().encode(r.csv)) },
  docx: async (p, nombre) => { const r = await reqRaw(INV + p); descargar(nombre, 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', new Uint8Array(await r.arrayBuffer())) },
  xlsx: async (p, nombre) => { const r = await reqRaw(INV + p); descargar(nombre, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', new Uint8Array(await r.arrayBuffer())) },
  gz: async (p, nombre) => { const r = await reqRaw(INV + p); descargar(nombre, 'application/gzip', new Uint8Array(await r.arrayBuffer())) },
}
export const com = {
  get: (p) => req('/api/comercial' + p),
  put: (p, body) => req('/api/comercial' + p, { method: 'PUT', body: JSON.stringify(body || {}) }),
  post: (p, body) => req('/api/comercial' + p, { method: 'POST', body: JSON.stringify(body || {}) }),
  archivo: (p, archivo) => { const fd = new FormData(); fd.append('archivo', archivo); return reqForm('/api/comercial' + p, fd) },
  venta: (ids, f, archivo) => { const fd = new FormData(); fd.append('ids', ids.join(',')); fd.append('tipo_doc', f.tipo); fd.append('folio_doc', f.folio); fd.append('cliente', f.cliente || ''); if (archivo) fd.append('archivo', archivo); return reqForm('/api/comercial' + '/venta', fd) },
  listaPrecios: async (grado = '') => { const r = await reqRaw('/api/comercial' + '/lista-precios/exportar?grado=' + encodeURIComponent(grado)); descargar('lista_precios_rehabilitados.xlsx', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', new Uint8Array(await r.arrayBuffer())) },
  exportarOfertas: async (tarimas, formato) => { const r = await reqRaw('/api/comercial/ofertas/exportar?formato=' + formato + '&tarimas=' + encodeURIComponent(tarimas.join(','))); descargar('oferta_tarimas.' + formato, formato === 'csv' ? 'text/csv;charset=utf-8' : 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', new Uint8Array(await r.arrayBuffer())) },
  documentoUrl: (id) => _blob('d' + id, `/api/comercial/documentos/${id}`),
}
export const calc = {
  get: (p) => req('/api/calculadora' + p),
  post: (p, body) => req('/api/calculadora' + p, { method: 'POST', body: JSON.stringify(body || {}) }),
  put: (p, body) => req('/api/calculadora' + p, { method: 'PUT', body: JSON.stringify(body || {}) }),
  del: (p) => req('/api/calculadora' + p, { method: 'DELETE' }),
  excel: async (body) => { const r = await reqRaw('/api/calculadora/exportar', { method: 'POST', body: JSON.stringify(body) }); descargar('asistente_cartaporte.xlsx', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', new Uint8Array(await r.arrayBuffer())) },
}
const REH = '/api/rehab'
export const reh = {
  get: (p) => req(REH + p),
  post: (p, body) => req(REH + p, { method: 'POST', body: JSON.stringify(body || {}) }),
  put: (p, body) => req(REH + p, { method: 'PUT', body: JSON.stringify(body || {}) }),
  archivo: (p, archivo) => { const fd = new FormData(); fd.append('archivo', archivo); return reqForm(REH + p, fd) },
  csv: async (p) => { const r = await req(REH + p); descargar(r.nombre, 'text/csv;charset=utf-8', new TextEncoder().encode(r.csv)) },
  fotos: (q) => req(REH + '/fotos?' + new URLSearchParams(q)),
  fotoSubir: (archivo, destino) => { const fd = new FormData(); fd.append('archivo', archivo); Object.entries(destino).forEach(([k, v]) => v && fd.append(k, v)); return reqForm(REH + '/fotos', fd) },
  salida: (ids, f, archivo) => { const fd = new FormData(); fd.append('ids', ids.join(',')); fd.append('motivo', f.motivo); fd.append('tipo_doc', f.tipo); fd.append('folio_doc', f.folio); fd.append('archivo', archivo); return reqForm(REH + '/salida', fd) },
  fotoBorrar: (id) => req(REH + '/fotos/' + id, { method: 'DELETE' }),
  fotoUrl: (id, mini = true) => _blob('r' + id + mini, `${REH}/fotos/${id}${mini ? '?mini=true' : ''}`),
  plantilla: async () => { const r = await reqRaw(REH + '/plantilla'); descargar('plantilla_relacion_rehabilitados.xlsx', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', new Uint8Array(await r.arrayBuffer())) },
}
export const nivelInv = () => ({ admin: 3, gerente: 3, auditor_lider: 2, auditor: 2, operador: 1 }[rolEn('inventario')] || 0)
export const puedeCiclicoInv = () => ['admin', 'gerente', 'auditor_lider'].includes(rolEn('inventario'))

// ── Seguimiento para el cliente (liga publica por OV) ──
export const ovEnlaceVer = (id) => req(`/api/ov/${id}/enlace`)
export const ovEnlaceCrear = (id, regenerar = false) => req(`/api/ov/${id}/enlace?regenerar=${regenerar}`, { method: 'POST' })
export const ovEnlaceRevocar = (id) => req(`/api/ov/${id}/enlace`, { method: 'DELETE' })
// Publico: sin token de sesion
export async function seguimientoPublico(token) {
  const res = await fetch(API_URL + '/api/seguimiento/' + encodeURIComponent(token))
  const j = await res.json().catch(() => ({}))
  if (!res.ok) { const e = new Error(j.detail || 'No se pudo consultar el seguimiento.'); e.status = res.status; throw e }
  return j
}

// -- cargas masivas (CSV) --
export const acoNiveles = () => req('/api/acomodo/niveles')
export const acoNivelesImportar = (archivo) => { const fd = new FormData(); fd.append('archivo', archivo); return reqForm('/api/acomodo/niveles/importar', fd) }
export const acoClasesImportar = (archivo) => { const fd = new FormData(); fd.append('archivo', archivo); return reqForm('/api/acomodo/clases/importar', fd) }
export const acoResumen = () => req('/api/acomodo/resumen')

// -- recepcion y acomodo --
export const acoSugerir = (sku, piezas, capas) => req(`/api/acomodo/sugerir?sku=${encodeURIComponent(sku)}&piezas=${piezas || 1}${capas ? '&capas=' + capas : ''}&maximo=8`)
export const acoNivelGuardar = (b) => req('/api/acomodo/niveles', { method: 'PUT', body: JSON.stringify(b) })
export const acoClasePoner = (sku, clase) => req(`/api/acomodo/clases/${encodeURIComponent(sku)}`, { method: 'PUT', body: JSON.stringify({ clase }) })
export const recLista = (refrescar) => req('/api/recepcion/recibos' + (refrescar ? '?refrescar=true' : ''))
export const recDetalle = (picking) => req('/api/recepcion/recibo?picking=' + encodeURIComponent(picking))
export const recTarima = (picking, sku, n) => req(`/api/recepcion/tarima?picking=${encodeURIComponent(picking)}&sku=${encodeURIComponent(sku)}&n=${n}`)
export const recRegistrar = (b) => req('/api/recepcion/registrar', { method: 'POST', body: JSON.stringify(b) })
export const recAvisar = (id) => req(`/api/recepcion/registros/${id}/avisar`, { method: 'POST' })
export const recCancelar = (id, motivo) => req(`/api/recepcion/registros/${id}/cancelar`, { method: 'POST', body: JSON.stringify({ motivo }) })
export const recTablero = () => req('/api/recepcion/tablero')
export const acoAlcance = () => req('/api/acomodo/alcance')

// -- portal de consulta de OV (vendedor / sucursal Raiker) e incidencias --
const put = (path, body) => req(path, { method: 'PUT', body: JSON.stringify(body || {}) })
export const portalConsultar = (num) => req(`/api/portal/ov/${encodeURIComponent(num)}`)
export const portalPendientes = () => req('/api/portal/recepciones')
export const portalChecklist = (num) => req(`/api/portal/recepciones/${encodeURIComponent(num)}`)
export const portalConfirmar = (num, lineas, observaciones) => post(`/api/portal/recepciones/${encodeURIComponent(num)}`, { lineas, observaciones })
export const portalFotoSubir = (num, archivo, lineaId, nota) => {
  const fd = new FormData(); fd.append('archivo', archivo)
  if (lineaId) fd.append('linea_id', String(lineaId))
  if (nota) fd.append('nota', nota)
  return reqForm(`/api/portal/recepciones/${encodeURIComponent(num)}/fotos`, fd)
}
export const portalFotoBorrar = (num, id) => req(`/api/portal/recepciones/${encodeURIComponent(num)}/fotos/${id}`, { method: 'DELETE' })
const _cacheF2 = new Map()
const _blob = async (clave, ruta) => {
  if (_cacheF2.has(clave)) return _cacheF2.get(clave)
  const res = await reqRaw(ruta)
  if (!res) return ''
  const u = URL.createObjectURL(await res.blob())
  _cacheF2.set(clave, u)
  return u
}
export const portalFotoUrl = (num, id, mini = true) => _blob('p' + id + mini, `/api/portal/recepciones/${encodeURIComponent(num)}/fotos/${id}${mini ? '?mini=true' : ''}`)
export const incFotoUrl = (incId, id, mini = true) => _blob('i' + id + mini, `/api/incidencias/${incId}/fotos/${id}${mini ? '?mini=true' : ''}`)
export const incListar = (estado) => req('/api/incidencias' + (estado ? `?estado=${estado}` : ''))
export const incResumen = () => req('/api/incidencias/resumen')
export const incDetalle = (id) => req(`/api/incidencias/${id}`)
export const incComentar = (id, texto) => post(`/api/incidencias/${id}/comentarios`, { texto })
export const incCambiar = (id, estado, causa, resolucion) => put(`/api/incidencias/${id}`, { estado, causa: causa || null, resolucion })
export const incConfig = () => req('/api/incidencias/config')
export const incConfigGuardar = (patrones, sucursales) => put('/api/incidencias/config', { patrones, sucursales })
export const incDeOv = (num) => req(`/api/incidencias/de-ov/${encodeURIComponent(num)}`)
export const incMarcarRaiker = (num, raiker) => put(`/api/incidencias/raiker/${encodeURIComponent(num)}`, { raiker })
export const catPendientes = () => req('/api/catalogo/pendientes')
export const catPendientesResumen = () => req('/api/catalogo/pendientes/resumen')
export const catPendientesBuscar = () => req('/api/catalogo/pendientes/buscar', { method: 'POST' })
export const catEditores = () => req('/api/catalogo/editores')
export const catEditorCambiar = (usuario, permisos) => req(`/api/catalogo/editores/${encodeURIComponent(usuario)}`, { method: 'PUT', body: JSON.stringify(permisos) })
export const catCambios = (sinComentar = false, sku = '') => req(`/api/catalogo/gestion/historial?limite=200&sin_comentar=${sinComentar}&sku=${encodeURIComponent(sku)}`)
export const catCambioComentar = (id, texto) => req(`/api/catalogo/gestion/historial/${id}/comentarios`, { method: 'POST', body: JSON.stringify({ texto }) })

// ── Mi cuenta ──
export const cuenta = () => req('/api/auth/cuenta')
export async function guardarCuenta(nombre, email) {
  const d = await req('/api/auth/cuenta', { method: 'PUT', body: JSON.stringify({ nombre, email }) })
  if (d && _user) { _user = { ..._user, nombre: d.nombre }; localStorage.setItem('cler_user', JSON.stringify(_user)) }
  return d
}
export const cambiarPassword = async (actual, nueva) => {
  const d = await req('/api/auth/cambiar-password', { method: 'POST', body: JSON.stringify({ actual, nueva }) })
  if (d && d.token) { _token = d.token; localStorage.setItem('cler_token', _token) }   // las otras sesiones se cierran; esta continua
  return d
}

export const movOdoo = (sku, desde, hasta) => req(`/api/inventario/movimientos-odoo?sku=${encodeURIComponent(sku)}&desde=${desde || ''}&hasta=${hasta || ''}`)

// ── Servicio y Garantía para Compras (pruebas) ──
const SYG = '/api/syg-compras'
const sygQ = (f = {}) => `desde=${f.desde || ''}&hasta=${f.hasta || ''}&area=${encodeURIComponent(f.area || '')}&problema=${encodeURIComponent(f.problema || '')}&fallas=${f.fallas ? 'true' : 'false'}`
export const sygEstado = () => req(`${SYG}/estado`)
export const sygCargar = (archivo) => { const fd = new FormData(); fd.append('archivo', archivo); return reqForm(`${SYG}/cargar`, fd) }
export const sygResumen = (f) => req(`${SYG}/resumen?${sygQ(f)}`)
export const sygEquipo = (sku, f) => req(`${SYG}/equipo?sku=${encodeURIComponent(sku)}&${sygQ(f)}`)
export const sygBuscar = (q) => req(`${SYG}/buscar?q=${encodeURIComponent(q)}`)
export const sygProducto = (sku, f = {}) => req(`${SYG}/producto?sku=${encodeURIComponent(sku)}&desde=${f.desde || ''}&hasta=${f.hasta || ''}`)
export const sygTicketsEstado = () => req(`${SYG}/tickets/estado`)
export const sygTicketsCargar = (archivo) => { const fd = new FormData(); fd.append('archivo', archivo); return reqForm(`${SYG}/tickets/cargar`, fd) }
export const sygTicketsValidacion = () => req(`${SYG}/tickets/validacion`)
export const sygTicketsCoherencia = (desde = '') => req(`${SYG}/tickets/coherencia?desde=${desde}`)
export const sygTicketsResumen = () => req(`${SYG}/tickets/resumen`)
export const sygPolitica = (desde = '') => req(`${SYG}/politica?desde=${desde}`)
export const sygValidacion = () => req(`${SYG}/validacion`)
export const sygExportar = async (que, f) => { const r = await reqRaw(`${SYG}/exportar?que=${que}&${sygQ(f)}`); descargar(`syg_${que}.csv`, 'text/csv;charset=utf-8', new Uint8Array(await r.arrayBuffer())) }

// ---------- Mesa de Control E-commerce ----------
const MESA = '/api/mesa'
export const mesa = {
  get: (p) => req(MESA + p),
  post: (p, body) => req(MESA + p, { method: 'POST', body: JSON.stringify(body || {}) }),
  put: (p, body) => req(MESA + p, { method: 'PUT', body: JSON.stringify(body || {}) }),
  del: (p) => req(MESA + p, { method: 'DELETE' }),
  foto: (id, archivo, nota = '') => { const fd = new FormData(); fd.append('archivo', archivo); fd.append('nota', nota); return reqForm(`${MESA}/excepciones/${id}/fotos`, fd) },
  fotoUrl: (id, mini = true) => _blob('m' + id + mini, `${MESA}/fotos/${id}${mini ? '?mini=true' : ''}`),
}

// Visita guiada: que ya vio la persona y registro para el SGC (solo admin)
export const induccion = {
  mia: () => req('/api/induccion/mia'),
  marcar: (cuerpo) => req('/api/induccion/marcar', { method: 'POST', body: JSON.stringify(cuerpo) }),
  registro: (vigente) => req('/api/induccion/registro?vigente=' + vigente),
  reiniciar: (usuario) => req('/api/induccion/' + encodeURIComponent(usuario), { method: 'DELETE' }),
}

// Correo de avisos (solo administrador): configuracion SMTP, prueba de envio y bitacora
export const correo = {
  config: () => req('/api/correo/config'),
  guardar: (cuerpo) => req('/api/correo/config', { method: 'PUT', body: JSON.stringify(cuerpo) }),
  probar: (destino) => req('/api/correo/prueba', { method: 'POST', body: JSON.stringify({ destino }) }),
  envios: () => req('/api/correo/envios'),
}
