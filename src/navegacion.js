// Navegacion por PROCESO (como trabaja la gente), no por sistema. Una sola fuente de verdad para el menu, el inicio,
// la ayuda y el alta de personas. El servidor sigue siendo quien autoriza; esto solo ordena y explica.
import { MODULOS, ROLES, PERFILES, nombreRol } from './modulos.js'

export const AREAS = [
  { id: 'recibir',    nombre: 'Recibir y acomodar',       pregunta: 'Llegó mercancía o equipo' },
  { id: 'surtir',     nombre: 'Surtir y entregar',        pregunta: 'Hay que preparar y enviar un pedido' },
  { id: 'inventario', nombre: 'Controlar inventario',     pregunta: 'Contar, ubicar o medir producto' },
  { id: 'vender',     nombre: 'Vender y dar seguimiento', pregunta: 'Ofertar, cotizar o ver cómo va un pedido' },
  { id: 'syg',        nombre: 'Servicio y Garantía',      pregunta: 'Revisar garantías y refacciones' },
  { id: 'planear',    nombre: 'Planear y analizar',       pregunta: 'Decidir qué comprar y cuánto' },
  { id: 'finanzas',   nombre: 'Finanzas',                 pregunta: 'Ver en qué se gasta' },
]
// modulo (o seccion del menu) -> area
export const AREA_DE = {
  recepcion: 'recibir', rehab: 'recibir',
  refacciones: 'surtir', embarques: 'surtir',
  inventario: 'inventario', catalogo: 'inventario', calculadora: 'inventario',
  comercial: 'vender', ventas: 'vender', mesa_ecom: 'vender', portal_ov: 'vender',
  compras_syg: 'syg', forecast: 'planear', gastos: 'finanzas',
}
export const nombreArea = (id) => (AREAS.find(a => a.id === AREA_DE[id]) || {}).nombre || 'Otros'
export const ordenArea = (id) => { const i = AREAS.findIndex(a => a.id === AREA_DE[id]); return i < 0 ? 99 : i }

// Ayuda por modulo: para que sirve y por donde empezar. Texto corto, sin tecnicismos.
export const AYUDA = {
  embarques: { para: 'Preparar las entregas a clientes: tarimas, cajas, etiquetas y lista de empaque.',
    pasos: ['Abre Entregas y elige la entrega que vas a preparar (o crea una nueva).', 'Registra lo que va en cada tarima.', 'Imprime las etiquetas y la lista de empaque.', 'Si necesitas reimprimir algo, pide la autorización a tu jefe.'] },
  inventario: { para: 'Ver qué hay en cada ubicación del almacén y hacer los conteos de inventario.',
    pasos: ['En Mapa y existencias consultas qué hay y dónde.', 'En Conteos ves los que te tocan y cuentas ubicación por ubicación.', 'Si algo no cuadra, repórtalo como incidencia: tu jefe lo revisa.'] },
  rehab: { para: 'Recibir, validar y dar salida a los equipos rehabilitados que entrega Servicio y Garantía.',
    pasos: ['Servicio y Garantía carga la relación de equipos que va a entregar.', 'El almacén valida lo que llega y toma evidencia.', 'Se asigna ubicación y, al venderse, se da la salida con factura.'] },
  recepcion: { para: 'Recibir y acomodar maquinaria y equipos en el almacén, con la ubicación sugerida.',
    pasos: ['Registra lo que llegó.', 'Sigue la ubicación sugerida según la clase del equipo.', 'Confirma cuando quedó acomodado.'] },
  refacciones: { para: 'Seguir las órdenes de venta de refacciones: surtido, preparación, entrega, factura y etiquetas.',
    pasos: ['Cada OV avanza por etapas: surtir, preparar, entregar en SAP y facturar.', 'Abre la OV y completa tu etapa.', 'Las alertas te dicen qué está detenido.'] },
  catalogo: { para: 'Mantener los pesos, medidas y caja master de cada producto, completados con Odoo.',
    pasos: ['Revisa los productos nuevos por registrar.', 'Captura peso y medidas.', 'Compara contra Odoo para detectar diferencias.'] },
  calculadora: { para: 'Calcular peso, volumen y unidad de transporte de un envío, con Excel para la Carta Porte.',
    pasos: ['Captura los productos y cantidades.', 'Revisa el peso, el volumen y la unidad sugerida.', 'Exporta el Excel para la Carta Porte.'] },
  comercial: { para: 'Ofertar y vender equipos rehabilitados, con el cotizador.',
    pasos: ['Consulta las ofertas disponibles.', 'Aparta o vende el equipo.', 'Usa el Cotizador para dar precio a un cliente.'] },
  mesa_ecom: { para: 'Controlar la venta e-commerce de Raiker por tandas: pedidos, recolección, facturación y conciliación.',
    pasos: ['Se valida el pedido y se arma la tanda.', 'Se libera, se envía y se confirma la recolección.', 'Se factura y se concilia; las partidas no enviadas se resuelven aparte.'] },
  portal_ov: { para: 'Saber cómo va una orden de venta y dónde está su paquete.',
    pasos: ['Escribe el número de OV.', 'Mira en qué etapa va y la guía de paquetería.', 'Si eres sucursal, confirma lo recibido o reporta diferencias.'] },
  compras_syg: { para: 'Ver las incidencias de garantía por producto, las refacciones usadas y los errores de captura.',
    pasos: ['Elige el periodo.', 'Revisa los productos con más incidencias (80/20).', 'Corrige los errores de captura que marca el reporte.'] },
  forecast: { para: 'Planear la demanda: el pronóstico, el plan aprobado, la compra sugerida y el stock proyectado.',
    pasos: ['El tablero te dice qué necesita atención.', 'En Forecast revisas y ajustas el plan por canal.', 'Compras y Stock proyectado te dicen cuánto pedir.'] },
  ventas: { para: 'Ver cómo van las ventas por vendedor y equipo contra su meta, el acumulado del año y los clientes.',
    pasos: ['Elige el mes y, si eres jefe, el vendedor o equipo.', 'Cumplimiento muestra el avance contra la meta; Acumulado, el año.', 'Clientes y Categorías explican de dónde viene el resultado.'] },
  gastos: { para: 'Ver el gasto de todos los almacenes y sociedades, tomado de Odoo.',
    pasos: ['Elige el periodo y los filtros.', 'Revisa el tablero por tipo de gasto.', 'Las correcciones se hacen en Odoo, no aquí.'] },
}

// Que veria una persona con estos accesos: [{area, items:[{id, nombre, rol, rolDesc, para}]}] (para la vista previa del alta)
export function menuDeAcceso(modulos = {}, esAdmin = false) {
  const items = []
  MODULOS.forEach(m => {
    const r = esAdmin ? 'admin' : modulos[m.id]
    if (!r || !m.disponible) return
    items.push({ id: m.id, nombre: m.nombre, rol: r, rolDesc: r === 'admin' ? 'Acceso total' : (ROLES[r]?.desc || ''), para: (AYUDA[m.id] || {}).para || m.desc })
  })
  const reh = esAdmin ? 'admin' : modulos.rehab, inv = esAdmin ? 'admin' : modulos.inventario
  if (inv || reh === 'almacen' || reh === 'admin') items.push({ id: 'recepcion', nombre: 'Recepción y acomodo', rol: inv || reh, rolDesc: '', para: AYUDA.recepcion.para })
  return AREAS.map(a => ({ area: a, items: items.filter(i => AREA_DE[i.id] === a.id) })).filter(g => g.items.length)
}

export const nombrePerfil = (modulos = {}, esAdmin = false) => {
  if (esAdmin) return 'Administrador'
  const claves = Object.keys(modulos)
  if (!claves.length) return 'Sin acceso'
  const p = PERFILES.find(x => { const k = Object.keys(x.modulos); return k.length === claves.length && k.every(m => x.modulos[m] === modulos[m]) })
  return p ? p.nombre : 'Personalizado'
}

export { MODULOS, ROLES, PERFILES, nombreRol }
