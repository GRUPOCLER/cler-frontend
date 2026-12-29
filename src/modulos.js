// Modulos del sistema (espejo de services/permisos.py en el backend).
// El backend es quien decide el acceso; esto solo ordena la interfaz.
export const MODULOS = [
  { id: 'embarques',   nombre: 'Embarques',                ruta: '/embarques', disponible: true,
    desc: 'Entregas, tarimas, listas de empaque y análisis.',
    roles: ['operador', 'gerente'] },
  { id: 'inventario',  nombre: 'Inventario y Operaciones', ruta: '/inventario', disponible: true,
    desc: 'Ubicaciones, existencias y conteos con auditoría.',
    roles: ['operador', 'auditor', 'gerente'] },
  { id: 'rehab',       nombre: 'Rehabilitados',            ruta: '/rehabilitados', disponible: true,
    desc: 'Ingreso, validación, ubicación y salida de equipos rehabilitados.',
    roles: ['sy', 'almacen', 'auditor'] },
  { id: 'refacciones', nombre: 'Refacciones',              ruta: '/ov', disponible: true,
    desc: 'Surtido, preparación, entrega SAP, factura y etiquetas de las OV.',
    roles: ['operador', 'gerente', 'sap', 'facturacion'] },
  { id: 'comercial',   nombre: 'Ventas de rehabilitados',     ruta: '/comercial', disponible: true,
    desc: 'Precios, ofertas y venta de equipos rehabilitados.',
    roles: ['vendedor', 'comercial', 'gerente_comercial', 'garantias'] },
  { id: 'catalogo',    nombre: 'Catálogo de Pesos y Medidas', ruta: '/catalogo', disponible: true,
    desc: 'Pesos, medidas y caja master de cada SKU, completados con Odoo.',
    roles: ['operador', 'gerente'] },
  { id: 'calculadora', nombre: 'Cálculo de unidad',        ruta: '/calculadora', disponible: true,
    desc: 'Peso, volumen y unidad de transporte, con Excel para Carta Porte.',
    roles: ['operador', 'gerente'] },
  { id: 'compras_syg', nombre: 'Servicio y Garantía para Compras', ruta: '/compras-syg', disponible: true,
    desc: 'Incidencias por producto, refacciones utilizadas, 80/20 y revisión de errores de captura contra los catálogos.',
    roles: ['compras', 'gerente'] },
  { id: 'mesa_ecom', nombre: 'Mesa de Control E-commerce', ruta: '/mesa-ecommerce', disponible: true,
    desc: 'Venta e-commerce de Raiker por tandas: partidas no enviadas, recolección, lectura de Odoo, facturación y conciliación.',
    roles: ['coord_plataforma', 'coord_operativa', 'facturista', 'dev_adm', 'dev_op', 'demanda_inv', 'coord_comercial', 'embarques_ecom', 'gerente'] },
  { id: 'forecast',    nombre: 'Forecast', ruta: '/forecast', disponible: true,
    desc: 'Planeación de la demanda: forecast, plan, compra sugerida, stock proyectado y reportes.',
    roles: ['planeacion', 'director', 'gerente', 'compras', 'captura', 'consulta'] },
  { id: 'portal_ov',   nombre: 'Seguimiento de OV y guías', ruta: '/portal', disponible: true,
    desc: 'Avance de una OV, guías de paquetería y recepción de la sucursal Raiker.',
    roles: ['vendedor', 'seguimiento', 'sucursal'] },
]

MODULOS.forEach(m => { if (!m.roles.includes('visualizador')) m.roles.push('visualizador') })

export const ROLES = {
  visualizador: { nombre: 'Solo lectura', desc: 'Ve toda la información del módulo; no puede crear, editar, cargar, aprobar, imprimir ni cancelar nada' },
  operador:    { nombre: 'Operador',      desc: 'Opera el módulo; sin reimpresión, reapertura ni cancelación' },
  auditor:     { nombre: 'Auditor',       desc: 'Cuenta las ubicaciones asignadas y reporta incidencias' },
  gerente:     { nombre: 'Gerente',       desc: 'Jefatura del módulo: autoriza, reabre, reimprime y registra operadores' },
  sap:         { nombre: 'Encargado SAP', desc: 'Carga las OV y registra la entrega en SAP' },
  seguimiento: { nombre: 'Seguimiento',    desc: 'Consulta cualquier OV y ve el listado completo de guías de paquetería' },
  vendedor:    { nombre: 'Vendedor',      desc: 'Consulta el avance de una OV por su número' },
  planeacion:  { nombre: 'Planeación (Forecast)', desc: 'Forecast: dueño del proceso; calcula, aprueba el plan y administra catálogos y cargas' },
  director:    { nombre: 'Dirección (Forecast)', desc: 'Forecast: aprueba ajustes al plan y ve los reportes de Dirección' },
  captura:     { nombre: 'Captura (Forecast)', desc: 'Forecast: carga archivos de ventas, stock y OC, y captura ventas perdidas' },
  consulta:    { nombre: 'Consulta (Forecast)', desc: 'Forecast: solo lectura' },
  compras:     { nombre: 'Compras', desc: 'Consulta el reporte de Servicio y Garantía: incidencias, refacciones y errores de captura' },
  sucursal:    { nombre: 'Sucursal Raiker', desc: 'Confirma lo recibido de sus OV y reporta diferencias con evidencia' },
  sy:          { nombre: 'Servicio y Garantía', desc: 'Carga la relación de equipos rehabilitados con su unidad de negocio y registra las ventas' },
  almacen:     { nombre: 'Jefe de almacén', desc: 'Valida lo que llega, toma evidencia, asigna ubicación y da las salidas con factura' },
  garantias: { nombre: 'Servicio y Garantía (ventas)', desc: 'Ve las ofertas y registra ventas de rehabilitados, sin ver la lista de precios' },
  gerente_comercial: { nombre: 'Gerente comercial', desc: 'Igual que Comercial y autoriza la cancelación de ventas de rehabilitados' },
  comercial:   { nombre: 'Comercial',     desc: 'Captura precios, aparta y vende rehabilitados' },
  facturacion: { nombre: 'Facturación',   desc: 'Registra la factura' },
  coord_plataforma: { nombre: 'Coord. de Plataforma', desc: 'Mesa E-commerce: valida pedidos y arma tandas de sus plataformas; reporta partidas no enviadas' },
  coord_operativa:  { nombre: 'Coord. Operativa', desc: 'Mesa E-commerce: libera tandas, registra la OV, envía el paquete y confirma recolección' },
  facturista:       { nombre: 'Facturista de Plataformas', desc: 'Mesa E-commerce: prepara y aprueba la facturación, concilia y emite notas de crédito' },
  dev_adm:          { nombre: 'Devoluciones (administrativo)', desc: 'Mesa E-commerce: decide reutilizar o devolver una partida no enviada' },
  dev_op:           { nombre: 'Devoluciones (operativo)', desc: 'Mesa E-commerce: recibe y resguarda la partida no enviada' },
  demanda_inv:      { nombre: 'Demanda e Inventarios', desc: 'Mesa E-commerce: prioridad de almacenes, existencias y quiebres' },
  coord_comercial:  { nombre: 'Coord. Adm-Comercial', desc: 'Mesa E-commerce: consulta facturación y conciliación' },
  embarques_ecom:   { nombre: 'Embarques (e-commerce)', desc: 'Mesa E-commerce: reporta partidas no enviadas y confirma recolección' },
  admin:       { nombre: 'Administrador', desc: 'Acceso total a todos los módulos y a la administración' },
}

// Perfiles: combinaciones de acceso de uso comun. Al elegir uno se llena la matriz de módulos y se puede ajustar antes de guardar.
export const PERFILES = [
  { id: 'op_embarques',  nombre: 'Operador de Embarques',  modulos: { embarques: 'operador', calculadora: 'operador' } },
  { id: 'jefe_embarques', nombre: 'Jefe de Embarques',     modulos: { embarques: 'gerente', calculadora: 'gerente', catalogo: 'gerente' } },
  { id: 'op_refacciones', nombre: 'Operador de Refacciones', modulos: { refacciones: 'operador' } },
  { id: 'jefe_refacciones', nombre: 'Jefe de Refacciones',  modulos: { refacciones: 'gerente', catalogo: 'gerente' } },
  { id: 'sap',           nombre: 'Encargado SAP',           modulos: { refacciones: 'sap' } },
  { id: 'facturacion',   nombre: 'Facturación',             modulos: { refacciones: 'facturacion' } },
  { id: 'auditor',       nombre: 'Auditor de inventario',   modulos: { inventario: 'auditor' } },
  { id: 'almacen',       nombre: 'Jefe de almacén',         modulos: { rehab: 'almacen', inventario: 'operador' } },
  { id: 'sy',            nombre: 'Servicio y Garantía',     modulos: { rehab: 'sy', comercial: 'garantias', portal_ov: 'vendedor' } },
  { id: 'comercial',     nombre: 'Comercial',               modulos: { comercial: 'comercial', portal_ov: 'seguimiento' } },
  { id: 'gerente_com',   nombre: 'Gerente comercial',       modulos: { comercial: 'gerente_comercial', portal_ov: 'seguimiento' } },
  { id: 'vendedor',      nombre: 'Vendedor',                modulos: { comercial: 'vendedor', portal_ov: 'vendedor' } },
  { id: 'seguimiento',   nombre: 'Seguimiento de pedidos',  modulos: { portal_ov: 'seguimiento' } },
  { id: 'sucursal',      nombre: 'Sucursal Raiker',         modulos: { portal_ov: 'sucursal' } },
  { id: 'consulta',      nombre: 'Consulta (solo lectura en todo)', modulos: Object.fromEntries(MODULOS.map(m => [m.id, 'visualizador'])) },
]

export const nombreRol = (r) => (ROLES[r] && ROLES[r].nombre) || r
export const moduloPorId = (id) => MODULOS.find(m => m.id === id)

// Modulo al que pertenece una ruta
export function moduloDeRuta(pathname) {
  if (pathname === '/' ) return 'hub'
  if (pathname.startsWith('/cuenta')) return 'cuenta'
  if (pathname.startsWith('/ov')) return 'refacciones'
  if (pathname.startsWith('/portal')) return 'portal_ov'
  if (pathname.startsWith('/compras-syg')) return 'compras_syg'
  if (pathname.startsWith('/mesa-ecommerce')) return 'mesa_ecom'
  if (pathname.startsWith('/comercial')) return 'comercial'
  if (pathname.startsWith('/calculadora')) return 'calculadora'
  if (pathname.startsWith('/rehabilitados')) return 'rehab'
  if (pathname.startsWith('/catalogo')) return 'catalogo'
  if (pathname.startsWith('/acomodo')) return 'recepcion'
  if (pathname.startsWith('/inventario')) return 'inventario'
  if (pathname.startsWith('/admin') || pathname.startsWith('/cargas')) return 'admin'
  return 'embarques'
}
