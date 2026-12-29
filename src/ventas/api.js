// Cliente del modulo Ventas dentro de la plataforma. API en /api/vt. Sesion unica: el token es el de la plataforma.
import { API_URL as BASE, getToken } from '../api.js'
const API_URL = String(BASE).replace(/\/$/, '')

let _user = null   // perfil en Ventas (rol y nombre de Odoo), leido del servidor

export const getUser = () => _user
export const esJefe = () => ['admin', 'jefe'].includes(_user?.rol)
export const esAdmin = () => _user?.rol === 'admin'

export function cerrarSesion() { _user = null }

export async function cargarPerfil() { _user = await pedir('/api/vt/auth/yo'); return _user }

// Convierte el detalle de error del backend (texto u objeto con listas) en un mensaje y una lista.
export class ErrorApi extends Error {
  constructor(status, detalle) {
    const d = detalle && typeof detalle === 'object' ? detalle : { mensaje: String(detalle || 'Error') }
    super(d.mensaje || 'Error')
    this.status = status
    this.lista = (d.errores || []).concat((d.conflictos || []).map(c => `${c.codigo}: ${c.a.join(' / ')}  vs  ${c.b.join(' / ')}`))
  }
}

// Interruptor global "contar ventas intercompania": vive en los filtros de la sesion y se agrega a las consultas de reportes.
const conInterco = () => { try { return !!JSON.parse(sessionStorage.getItem('ventas.filtros'))?.i } catch { return false } }

async function pedir(ruta, opts = {}) {
  if (conInterco() && /^\/api\/vt\/(reportes|analitica)\//.test(ruta)) ruta += (ruta.includes('?') ? '&' : '?') + 'interco=1'
  const headers = { ...(opts.headers || {}) }
  if (getToken()) headers.Authorization = 'Bearer ' + getToken()
  if (opts.body && !(opts.body instanceof FormData)) headers['Content-Type'] = 'application/json'
  let r
  try {
    r = await fetch(API_URL + ruta, { ...opts, headers, body: opts.body && !(opts.body instanceof FormData) ? JSON.stringify(opts.body) : opts.body })
  } catch {
    throw new ErrorApi(0, 'No hay conexión con el servidor. Revisa tu internet e intenta de nuevo.')
  }
    if (!r.ok) {
    let d; try { d = (await r.json()).detail } catch { d = r.statusText }
    // Sin detalle de la app: la respuesta viene de la plataforma (dominio o puerto mal apuntados, servicio caido).
    if (!d) d = `El servidor respondió ${r.status} sin detalle. Revisa que el módulo Ventas esté activo en el servidor.`
    throw new ErrorApi(r.status, d)
  }
  return opts.blob ? r.blob() : r.json()
}

const q = (o) => '?' + Object.entries(o).filter(([, v]) => v !== undefined && v !== '' && v !== false && v !== null).map(([k, v]) => `${k}=${encodeURIComponent(v === true ? 'true' : v)}`).join('&')

export const api = {
  cumplimiento: (periodo, vendedor, equipo, notas_credito) => pedir('/api/vt/reportes/cumplimiento' + q({ periodo, vendedor, equipo, notas_credito })),
  ytd: (corte, vendedor, equipo, notas_credito) => pedir('/api/vt/reportes/ytd' + q({ corte, vendedor, equipo, notas_credito })),
  ytdDetalle: (agrupar, corte, vendedor, equipo, notas_credito) => pedir('/api/vt/reportes/ytd-detalle' + q({ agrupar, corte, vendedor, equipo, notas_credito })),
  filtros: () => pedir('/api/vt/reportes/filtros'),
  clientesZona: (periodo_a, periodo_b, vendedor, equipo, notas_credito) => pedir('/api/vt/reportes/clientes-zona' + q({ periodo_a, periodo_b, vendedor, equipo, notas_credito })),
  categorias: (periodo_a, periodo_b, vendedor, equipo, notas_credito) => pedir('/api/vt/reportes/categorias' + q({ periodo_a, periodo_b, vendedor, equipo, notas_credito })),
  yaNoAsignados: (periodo_a, periodo_b, vendedor, notas_credito) => pedir('/api/vt/reportes/ya-no-asignados' + q({ periodo_a, periodo_b, vendedor, notas_credito })),
  monitoreo: (periodo, vendedor, equipo, meses_hist, meses_sin) => pedir('/api/vt/analitica/monitoreo' + q({ periodo, vendedor, equipo, meses_hist, meses_sin })),
  flujo: (periodo, vendedor, equipo, agrupar) => pedir('/api/vt/analitica/flujo' + q({ periodo, vendedor, equipo, agrupar })),
  limpiarCache: () => pedir('/api/vt/analitica/cache', { method: 'DELETE' }),
  reporte: (periodos, comparar, audiencia, vendedor, equipo) => pedir('/api/vt/analitica/reporte' + q({ periodos, comparar, audiencia, vendedor, equipo })),
  metas: (periodo) => pedir('/api/vt/metas' + q({ periodo })),
  metasCargar: (archivo) => { const f = new FormData(); f.append('archivo', archivo); return pedir('/api/vt/metas/cargar', { method: 'POST', body: f }) },
  metasPlantilla: () => pedir('/api/vt/metas/plantilla', { blob: true }),
  importarVentas: (archivo) => { const f = new FormData(); f.append('archivo', archivo); return pedir('/api/vt/importar/ventas', { method: 'POST', body: f }) },
  importarResumen: () => pedir('/api/vt/importar/resumen'),
  importarBorrar: (sociedad, periodo) => pedir('/api/vt/importar/ventas' + q({ sociedad, periodo }), { method: 'DELETE' }),
  ventasPlantilla: () => pedir('/api/vt/importar/ventas/plantilla', { blob: true }),
  clientesPlantilla: () => pedir('/api/vt/importar/clientes/plantilla', { blob: true }),
  clientes: () => pedir('/api/vt/importar/clientes'),
  clienteAsignar: (cliente, vendedor, equipo) => pedir('/api/vt/importar/clientes', { method: 'PUT', body: { cliente, vendedor, equipo } }),
  clientesLote: (items) => pedir('/api/vt/importar/clientes/lote', { method: 'PUT', body: { items } }),
  clientesSugerir: () => pedir('/api/vt/importar/clientes/sugerir', { method: 'POST' }),
  clientesCargar: (archivo) => { const f = new FormData(); f.append('archivo', archivo); return pedir('/api/vt/importar/clientes/cargar', { method: 'POST', body: f }) },
  equivalencias: () => pedir('/api/vt/importar/vendedores'),
  equivalenciaGuardar: (origen, vendedor, equipo) => pedir('/api/vt/importar/vendedores', { method: 'PUT', body: { origen, vendedor, equipo } }),
  catalogoResumen: () => pedir('/api/vt/catalogo/resumen'),
  catalogoCargar: (archivo) => { const f = new FormData(); f.append('archivo', archivo); return pedir('/api/vt/catalogo/cargar', { method: 'POST', body: f }) },
  reglas: () => pedir('/api/vt/reglas'),
  reglaCrear: (b) => pedir('/api/vt/reglas', { method: 'POST', body: b }),
  reglaActiva: (id, activa) => pedir('/api/vt/reglas/' + id, { method: 'PATCH', body: { activa } }),
  usuarios: () => pedir('/api/vt/auth/usuarios'),
  usuarioGuardar: (b) => pedir('/api/vt/auth/usuarios', { method: 'POST', body: b }),
  odooEstado: () => pedir('/api/vt/odoo/estado'),
}
