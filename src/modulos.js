import { tieneModulo } from './api.js'
// Modulos del sistema (espejo de services/permisos.py en el backend).
// El backend es quien decide el acceso; esto solo ordena la interfaz.
export const MODULOS = [
  { id: 'embarques',   nombre: 'Embarques',                ruta: '/embarques', disponible: true,
    desc: 'Entregas, tarimas, cargas sueltas, listas de empaque y análisis.',
    roles: ['operador', 'gerente'] },
  { id: 'inventario',  nombre: 'Inventario y Operaciones', ruta: '/inventario', disponible: true,
    desc: 'Mapa de ubicaciones, existencias de Odoo y conteos de inventario con auditoria.',
    roles: ['operador', 'auditor', 'gerente'] },
  { id: 'rehab',       nombre: 'Rehabilitados',            ruta: '/rehabilitados', disponible: true,
    desc: 'Ingreso de equipos rehabilitados: Servicio los carga, Auditoría valida, el jefe de almacén los recibe y ubica, y confirma la salida de lo vendido.',
    roles: ['sy', 'almacen', 'auditor'] },
  { id: 'refacciones', nombre: 'Refacciones',              ruta: '/ov', disponible: true,
    desc: 'Control de OV: surtido, preparación, entrega SAP, factura y etiquetas.',
    roles: ['operador', 'gerente', 'sap', 'facturacion'] },
  { id: 'comercial',   nombre: 'Ventas y Seguimiento',     ruta: '/comercial', disponible: true,
    desc: 'Precios, ofertas y venta de rehabilitados; rastreo de OV de Refacciones y seguimiento de guías de paquetería.',
    roles: ['vendedor', 'comercial', 'gerente_comercial', 'garantias'] },
  { id: 'calculadora', nombre: 'Pesos y Medidas',         ruta: '/calculadora', disponible: true,
    desc: 'Peso, volumen y unidad recomendada de un envío, con Excel para Carta Porte 3.1, a partir del catálogo del sistema.',
    roles: ['operador', 'gerente'] },
  { id: 'compras_syg', nombre: 'Servicio y Garantía para Compras', ruta: '/compras-syg', disponible: true,
    desc: 'Incidencias por producto, refacciones utilizadas, 80/20 y revisión de errores de captura contra los catálogos.',
    roles: ['compras', 'gerente'] },
  { id: 'portal_ov',   nombre: 'Consulta de OV',           ruta: '/portal', disponible: true,
    desc: 'Vendedores: busca tu OV y sigue su avance. Sucursal Raiker: confirma lo recibido y reporta diferencias.',
    roles: ['vendedor', 'sucursal'] },
]

MODULOS.forEach(m => { if (!m.roles.includes('visualizador')) m.roles.push('visualizador') })

export const ROLES = {
  visualizador: { nombre: 'Solo lectura', desc: 'Ve toda la información del módulo; no puede crear, editar, cargar, aprobar, imprimir ni cancelar nada' },
  operador:    { nombre: 'Operador',      desc: 'Opera el módulo; sin reimpresión, reapertura ni cancelación' },
  auditor:     { nombre: 'Auditor',       desc: 'Cuenta las ubicaciones asignadas y reporta incidencias' },
  gerente:     { nombre: 'Gerente',       desc: 'Jefatura del módulo: autoriza, reabre, reimprime y registra operadores' },
  sap:         { nombre: 'Encargado SAP', desc: 'Carga las OV y registra la entrega en SAP' },
  vendedor:    { nombre: 'Vendedor',      desc: 'Consulta el avance de una OV por su número' },
  compras:     { nombre: 'Compras', desc: 'Consulta el reporte de Servicio y Garantía: incidencias, refacciones y errores de captura' },
  sucursal:    { nombre: 'Sucursal Raiker', desc: 'Confirma lo recibido de sus OV y reporta diferencias con evidencia' },
  sy:          { nombre: 'Servicio y Garantía', desc: 'Carga la relación de equipos rehabilitados con su unidad de negocio y registra las ventas' },
  almacen:     { nombre: 'Jefe de almacén', desc: 'Valida lo que llega, toma evidencia, asigna ubicación y da las salidas con factura' },
  garantias: { nombre: 'Servicio y Garantía (ventas)', desc: 'Ve las ofertas y registra ventas de rehabilitados, sin ver la lista de precios' },
  gerente_comercial: { nombre: 'Gerente comercial', desc: 'Igual que Comercial y autoriza la cancelación de ventas de rehabilitados' },
  comercial:   { nombre: 'Comercial',     desc: 'Captura precios, aparta y vende rehabilitados' },
  facturacion: { nombre: 'Facturación',   desc: 'Registra la factura' },
  admin:       { nombre: 'Administrador', desc: 'Acceso total a todos los módulos y a la administración' },
}

export const nombreRol = (r) => (ROLES[r] && ROLES[r].nombre) || r
export const moduloPorId = (id) => MODULOS.find(m => m.id === id)

// Modulo al que pertenece una ruta
export function moduloDeRuta(pathname) {
  if (pathname === '/' ) return 'hub'
  if (pathname.startsWith('/ov')) return 'refacciones'
  if (pathname.startsWith('/portal')) return 'portal_ov'
  if (pathname.startsWith('/compras-syg')) return 'compras_syg'
  if (pathname.startsWith('/comercial')) return 'comercial'
  if (pathname.startsWith('/calculadora')) return 'calculadora'
  if (pathname.startsWith('/rehabilitados')) return 'rehab'
  if (pathname.startsWith('/catalogo')) {
    // El catalogo es compartido: quien solo tiene Refacciones lo ve dentro de ese modulo
    const refac = tieneModulo('refacciones') && (!tieneModulo('embarques') || /linea=refacciones/.test(window.location.search))
    return refac ? 'refacciones' : 'embarques'
  }
  if (pathname.startsWith('/inventario') || pathname.startsWith('/acomodo')) return 'inventario'
  if (pathname.startsWith('/admin') || pathname.startsWith('/cargas')) return 'admin'
  return 'embarques'
}
