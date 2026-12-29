// Contenido y reglas de la visita guiada. Para publicar una novedad: sube VERSION y agrega una entrada a NOVEDADES con v = VERSION.
// Quien ya vio la visita completa solo vera las novedades mas nuevas que su version; si no hay ninguna, no se le interrumpe.
import { AREAS, AREA_DE, AYUDA, MODULOS, menuDeAcceso } from './navegacion.js'

export const VERSION = 1
export const VERSION_MODULO = 1     // sube si cambia la guia de primera vez de los modulos

export const NOVEDADES = [
  { v: 1, fecha: '29/12/2026', titulo: 'Menú por proceso', texto: 'Los módulos ahora están agrupados por lo que haces en el día: recibir, surtir, inventario, vender, planear y finanzas. Solo ves lo que tu puesto necesita.', selector: '[data-tour="menu"]' },
  { v: 1, fecha: '29/12/2026', titulo: 'Ayuda en cada pantalla', texto: 'El botón Ayuda de la barra de arriba explica para qué sirve la pantalla donde estás y por dónde empezar.', selector: '[data-tour="ayuda"]' },
  { v: 1, fecha: '29/12/2026', titulo: 'Forecast y Plataforma de gastos', texto: 'Planeación y Finanzas ya viven en esta misma plataforma, con tu mismo usuario y contraseña. Aparecen si tu perfil lo incluye.' },
]

export const novedadesDesde = (vista) => NOVEDADES.filter(n => n.v > vista)

// Pasos de la visita general segun lo que la persona puede ver
export function pasosGenerales(user) {
  const grupos = menuDeAcceso(user?.modulos || {}, !!user?.es_admin)
  const n = grupos.reduce((s, g) => s + g.items.length, 0)
  const nombres = grupos.map(g => g.area.nombre).join(', ')
  const pasos = [
    { id: 'bienvenida', titulo: `Bienvenido, ${user?.nombre || user?.usuario || ''}`, texto: 'En un minuto te muestro cómo moverte en la plataforma. Puedes salir cuando quieras y repetir esta visita desde el botón Ayuda.' },
    { id: 'menu', selector: '[data-tour="menu"]', selectorAlt: '.barra-menu', lado: 'derecha', titulo: 'Tu menú, ordenado por lo que haces',
      texto: n ? `Tienes acceso a ${n} ${n === 1 ? 'módulo' : 'módulos'} en: ${nombres}. Solo ves lo que tu puesto necesita.` : 'Aquí aparecerán tus módulos cuando el administrador te dé acceso.',
      alterno: 'Este botón abre tu menú, ordenado por lo que haces en el día. Solo ves lo que tu puesto necesita.' },
    { id: 'buscar', selector: '[data-tour="buscar"]', lado: 'abajo', titulo: 'Ve directo a donde necesitas', texto: 'Escribe el nombre de un módulo, por ejemplo “inventario”, y presiona Enter.' },
  ]
  if (n) pasos.push({ id: 'modulos', selector: '[data-tour="inicio-modulos"]', lado: 'arriba', titulo: 'Tus módulos en tarjetas', texto: 'En el Inicio ves tus módulos agrupados por proceso, con tu rol en cada uno.', alterno: 'En Inicio (primer botón del menú) ves tus módulos agrupados por proceso, con tu rol en cada uno.' })
  pasos.push(
    { id: 'ayuda', selector: '[data-tour="ayuda"]', lado: 'abajo', titulo: 'Ayuda en cada pantalla', texto: 'Este botón explica para qué sirve la pantalla donde estés y por dónde empezar. También repite esta visita y muestra las novedades.' },
    { id: 'cuenta', selector: '[data-tour="cuenta"]', lado: 'abajo', titulo: 'Tu cuenta', texto: 'Aquí cambias tu contraseña y cierras sesión. Si te dieron una contraseña temporal, cámbiala en Mi cuenta.' },
    { id: 'fin', titulo: 'Listo, ya puedes empezar', texto: n ? 'La primera vez que entres a cada módulo verás una guía corta de lo que sigue. No hace falta memorizar nada.' : 'Cuando tengas módulos asignados, la primera vez que entres a cada uno verás una guía corta.' },
  )
  return pasos
}

// Visita de novedades: una tarjeta por cambio, en orden
export const pasosNovedades = (vista) => [
  { id: 'nov-intro', titulo: 'Qué hay de nuevo', texto: (() => { const n = novedadesDesde(vista).length; return `Actualizamos la plataforma. ${n === 1 ? 'Es 1 cambio' : 'Son ' + n + ' cambios'} y toma menos de un minuto.` })() },
  ...novedadesDesde(vista).map((n, i) => ({ id: 'nov-' + i, selector: n.selector, lado: 'abajo', titulo: n.titulo, texto: n.texto + ' (' + n.fecha + ')' })),
]

// Guia de primera vez en un modulo (no bloquea: aparece como tarjeta)
export function guiaModulo(id) {
  const m = MODULOS.find(x => x.id === id) || (id === 'recepcion' ? { nombre: 'Recepción y acomodo' } : null); const a = AYUDA[id]
  if (!m || !a) return null
  return { id, nombre: m.nombre, para: a.para, pasos: a.pasos, area: (AREAS.find(x => x.id === AREA_DE[id]) || {}).nombre }
}
