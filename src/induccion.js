// Estado de la visita guiada por persona. El servidor es la fuente de verdad (evidencia y otros equipos);
// el almacenamiento local solo evita volver a mostrarla si el servidor no responde.
import * as api from './api.js'
const clave = (u) => 'cler_ind_' + (u?.usuario || '')
const leer = (u) => { try { return JSON.parse(localStorage.getItem(clave(u))) || { general: 0, modulos: {} } } catch { return { general: 0, modulos: {} } } }
const guardar = (u, e) => { try { localStorage.setItem(clave(u), JSON.stringify(e)) } catch { /* sin almacenamiento */ } }

export async function cargarEstado(u) {
  try {
    const r = await api.induccion.mia()
    const e = { general: r.version_general || 0, modulos: r.modulos || {} }
    guardar(u, e); return e
  } catch { return leer(u) }
}
// resultado: completada | omitida. Devuelve el estado nuevo.
export function marcar(u, estado, { tipo, version, modulo, resultado = 'completada' }) {
  const e = { general: estado.general, modulos: { ...estado.modulos } }
  if (tipo === 'modulo') e.modulos[modulo] = Math.max(e.modulos[modulo] || 0, version)
  else e.general = Math.max(e.general, version)
  guardar(u, e)
  api.induccion.marcar({ tipo, version, modulo, resultado }).catch(() => { /* sin red: queda local */ })
  return e
}
