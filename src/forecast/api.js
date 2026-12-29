// Cliente del backend de forecast (FastAPI en Railway).
import { API_URL as BASE } from '../api.js'
const API_URL = String(BASE).replace(/\/$/, '')

let _token = localStorage.getItem('fc_token') || ''
let _user = JSON.parse(localStorage.getItem('fc_user') || 'null')

export const getUser = () => _user
// admin siempre puede; los demas segun su rol
// compras, inventario, margen y ABC-XYZ son de toda la empresa: Planeacion, Compras y Direccion sin limite de canal (igual que el servidor)
export const veEmpresa = () => !!_user && (_user.rol === 'admin' || (['planeacion', 'director', 'compras'].includes(_user.rol) && !(_user.canales || []).length))
export const puede = (...roles) => !!_user && (_user.rol === 'admin' || roles.includes(_user.rol))

export function cerrarSesion() {
  _token = ''; _user = null
  try { _cache.clear() } catch { /* aun no definida */ }
  localStorage.removeItem('fc_token'); localStorage.removeItem('fc_user')
}

export class ErrorApi extends Error {
  constructor(status, detalle) {
    const d = detalle && typeof detalle === 'object' ? detalle : { mensaje: String(detalle || 'Error') }
    super(d.mensaje || 'Error')
    this.status = status
    this.lista = d.errores || []
  }
}

// Cache corta de lecturas: volver a una pantalla ya vista es inmediato. Cualquier cambio (POST, PATCH, DELETE) la vacia.
const _cache = new Map()
const CACHE_MS = 60000
export const vaciarCache = () => _cache.clear()

async function pedir(ruta, opts = {}) {
  const lectura = !opts.method || opts.method === 'GET'
  if (lectura && !opts.blob && !opts.fresco) {
    const c = _cache.get(ruta)
    if (c && Date.now() - c.t < CACHE_MS) return c.v
  }
  const v = await _pedir(ruta, opts)
  if (lectura && !opts.blob) _cache.set(ruta, { t: Date.now(), v })
  else if (!lectura) _cache.clear()
  return v
}

async function _pedir(ruta, opts = {}) {
  const headers = { ...(opts.headers || {}) }
  if (_token) headers.Authorization = 'Bearer ' + _token
  const esForm = opts.body instanceof FormData
  if (opts.body && !esForm) headers['Content-Type'] = 'application/json'
  let r
  try {
    r = await fetch(API_URL + ruta, { ...opts, headers, body: opts.body && !esForm ? JSON.stringify(opts.body) : opts.body })
  } catch {
    throw new ErrorApi(0, 'No hay conexión con el servidor. Revisa tu internet e intenta de nuevo.')
  }
  if (r.status === 401 && _token) { cerrarSesion(); window.location.reload() }
  if (!r.ok) {
    let d; try { d = (await r.json()).detail } catch { d = r.statusText }
    if (!d) d = `El servidor respondió ${r.status} sin detalle. Revisa que el módulo Forecast esté activo en el servidor.`
    throw new ErrorApi(r.status, d)
  }
  return opts.blob ? r.blob() : r.json()
}

export async function login(usuario, password) {
  const d = await pedir('/api/fc/auth/login', { method: 'POST', body: { usuario, password } })
  _token = d.token; _user = { usuario: d.usuario, nombre: d.nombre, rol: d.rol, canales: d.canales }
  localStorage.setItem('fc_token', _token); localStorage.setItem('fc_user', JSON.stringify(_user))
  return _user
}

const q = (o) => {
  const s = Object.entries(o).filter(([, v]) => v !== undefined && v !== '' && v !== false && v !== null).map(([k, v]) => `${k}=${encodeURIComponent(v === true ? 'true' : v)}`).join('&')
  return s ? '?' + s : ''
}
const archivo = (a, extra = {}) => { const f = new FormData(); f.append('archivo', a); Object.entries(extra).forEach(([k, v]) => f.append(k, v)); return f }

export const api = {
  tablero: () => pedir('/api/fc/tablero'),
  miResumen: () => pedir('/api/fc/tablero/mi-resumen'),
  rResumen: () => pedir('/api/fc/reportes/resumen'),
  rPrecision: () => pedir('/api/fc/reportes/precision'),
  rCumplimiento: (fin, meses, corte) => pedir(`/api/fc/reportes/cumplimiento?fin=${fin || ''}&meses=${meses || 1}&corte=${corte || 'inicio'}`),
  rCumplimientoPor: (dim, fin, meses, corte) => pedir(`/api/fc/reportes/cumplimiento/por?dim=${dim}&fin=${fin || ''}&meses=${meses || 1}&corte=${corte || 'inicio'}`),
  rCumplimientoDetalle: (canal, fin, meses, corte) => pedir(`/api/fc/reportes/cumplimiento/detalle?canal=${encodeURIComponent(canal)}&fin=${fin || ''}&meses=${meses || 1}&corte=${corte || 'inicio'}`),
  rInventario: () => pedir('/api/fc/reportes/inventario'),
  rPerdidas: (meses) => pedir('/api/fc/reportes/perdidas' + q({ meses })),
  rAbcProductos: (celda) => pedir('/api/fc/reportes/abc-xyz/productos' + q({ celda })),
  caidaSugerida: (p) => pedir('/api/fc/eventos/caida-sugerida' + q(p)),
  caidaSinStock: (b) => pedir('/api/fc/eventos/caida-sin-stock', { method: 'POST', body: b }),
  rAbcXyz: () => pedir('/api/fc/reportes/abc-xyz'),
  rMargen: (canal) => pedir('/api/fc/reportes/margen' + q({ canal })),
  // forecast
  correr: () => pedir('/api/fc/forecast/correr', { method: 'POST' }),
  corridas: () => pedir('/api/fc/forecast/corridas'),
  marcarOficial: (id) => pedir(`/api/fc/forecast/corridas/${id}/oficial`, { method: 'POST' }),
  plan: (p) => pedir('/api/fc/forecast/plan' + q(p)),
  series: (p) => pedir('/api/fc/forecast/series' + q(p)),
  general: () => pedir('/api/fc/forecast/general'),
  serie: (sku, canal) => pedir('/api/fc/forecast/serie' + q({ sku, canal })),
  compras: (p) => pedir('/api/fc/forecast/compras' + q(p)),
  clerbotComenta: (b) => pedir('/api/fc/ia/comentar', { method: 'POST', body: b }),
  sugerirProyeccion: (b) => pedir('/api/fc/ia/sugerir-proyeccion', { method: 'POST', body: b }),
  proyeccion: (p) => pedir('/api/fc/forecast/proyeccion' + q(p)),
  proyeccionResumen: (p) => pedir('/api/fc/forecast/proyeccion/resumen' + q(p)),
  // ajustes
  ajustes: (estado) => pedir('/api/fc/ajustes' + q({ estado })),
  ajusteCategorias: () => pedir('/api/fc/ajustes/categorias'),
  rAjustesMotivos: () => pedir('/api/fc/reportes/ajustes-motivos?meses=6'),
  ajusteProponer: (b) => pedir('/api/fc/ajustes', { method: 'POST', body: b }),
  ajusteResolver: (id, decision, nota) => pedir(`/api/fc/ajustes/${id}/resolver`, { method: 'POST', body: { decision, nota } }),
  // eventos y atipicas
  eventos: (estado) => pedir('/api/fc/eventos' + q({ estado })),
  eventoCrear: (b) => pedir('/api/fc/eventos', { method: 'POST', body: b }),
  eventoCerrar: (id) => pedir(`/api/fc/eventos/${id}/cerrar`, { method: 'POST' }),
  atipicas: (estado, direccion) => pedir('/api/fc/eventos/atipicas' + q({ estado, direccion })),
  atipicaClientes: (id) => pedir(`/api/fc/eventos/atipicas/${id}/clientes`),
  rClientesAtipicos: (meses) => pedir('/api/fc/reportes/clientes-atipicos' + q({ meses })),
  atipicasDetectar: () => pedir('/api/fc/eventos/atipicas/detectar', { method: 'POST' }),
  atipicaRevisar: (id, b) => pedir(`/api/fc/eventos/atipicas/${id}/revisar`, { method: 'POST', body: b }),
  // ventas perdidas
  perdidas: (p) => pedir('/api/fc/perdidas' + q(p)),
  perdidaCrear: (b) => pedir('/api/fc/perdidas', { method: 'POST', body: b }),
  perdidaEstado: (id, estado) => pedir(`/api/fc/perdidas/${id}`, { method: 'PATCH', body: { estado } }),
  perdidasPlantilla: () => pedir('/api/fc/perdidas/plantilla', { blob: true }),
  perdidasCargar: (a) => pedir('/api/fc/perdidas/cargar', { method: 'POST', body: archivo(a) }),
  semanas: () => pedir('/api/fc/perdidas/semanas'),
  semanaCerrar: (s) => pedir(`/api/fc/perdidas/semanas/${s}/cerrar`, { method: 'POST' }),
  // cargas
  plantillaCarga: () => pedir('/api/fc/cargas/plantilla', { blob: true }),
  subirCarga: (a, erp, corte, canal_defecto) => pedir('/api/fc/cargas/archivo', { method: 'POST', body: archivo(a, { erp, corte, canal_defecto }) }),
  syncOdoo: (meses) => pedir('/api/fc/cargas/odoo' + q({ meses }), { method: 'POST' }),
  historial: () => pedir('/api/fc/cargas/historial'),
  frescura: () => pedir('/api/fc/cargas/frescura'),
  actualizacion: () => pedir('/api/fc/cargas/actualizacion', { fresco: true }),
  actualizar: (forecast = false) => pedir('/api/fc/cargas/actualizar', { method: 'POST', body: { forecast } }),
  // ia
  iaEstado: () => pedir('/api/fc/ia/estado'),
  iaChat: (mensajes, contexto) => pedir('/api/fc/ia/chat', { method: 'POST', body: { mensajes, contexto } }),
  iaUso: () => pedir('/api/fc/ia/uso'),
  // admin
  canales: () => pedir('/api/fc/admin/canales'),
  canalGuardar: (b) => pedir('/api/fc/admin/canales', { method: 'POST', body: b }),
  odooEstado: () => pedir('/api/fc/admin/odoo/estado'),
  odooDiagnostico: () => pedir('/api/fc/admin/odoo/diagnostico'),
  canalesMapa: () => pedir('/api/fc/admin/canales/mapa'),
  canalOrden: (manda) => pedir('/api/fc/admin/canales/orden', { method: 'PUT', body: { manda } }),
  canalRegla: (b) => pedir('/api/fc/admin/canales/regla', { method: 'PUT', body: b }),
  equivalencias: () => pedir('/api/fc/admin/equivalencias'),
  equivalenciasPlantilla: () => pedir('/api/fc/admin/equivalencias/plantilla', { blob: true }),
  equivalenciasCargar: (a) => pedir('/api/fc/admin/equivalencias/cargar', { method: 'POST', body: archivo(a) }),
  productos: (texto) => pedir('/api/fc/admin/productos' + q({ q: texto })),
  parametros: () => pedir('/api/fc/admin/parametros'),
  parametrosGuardar: (b) => pedir('/api/fc/admin/parametros', { method: 'PUT', body: b }),
  productosPlantilla: () => pedir('/api/fc/admin/productos/plantilla', { blob: true }),
  productosCargar: (a) => pedir('/api/fc/admin/productos/cargar', { method: 'POST', body: archivo(a) }),
  productoEditar: (sku, b) => pedir(`/api/fc/admin/productos/${encodeURIComponent(sku)}`, { method: 'PATCH', body: b }),
  usuarios: () => pedir('/api/fc/auth/usuarios'),
  usuarioGuardar: (b) => pedir('/api/fc/auth/usuarios', { method: 'POST', body: b }),
  cambiarClave: (actual, nueva) => pedir('/api/fc/auth/clave', { method: 'POST', body: { actual, nueva } }),
  bitacora: () => pedir('/api/fc/admin/bitacora'),
}
