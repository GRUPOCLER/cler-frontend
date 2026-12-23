// Cola de capturas del inventario cuando se cae la conexion: se guardan en este equipo y se reenvian solas.
import * as api from './api'
const K = 'inv_capturas_pendientes'
export const leer = () => { try { return JSON.parse(localStorage.getItem(K) || '[]') } catch { return [] } }
const guardar = (l) => { try { localStorage.setItem(K, JSON.stringify(l)) } catch { /* sin espacio */ } }
export const esRed = (e) => e instanceof TypeError || /failed to fetch|load failed|network/i.test(String(e && e.message))
export const agregar = (id, codigo, body) => { const l = leer().filter(x => !(x.id === id && x.codigo === codigo)); l.push({ id, codigo, body, t: new Date().toISOString(), error: '' }); guardar(l) }
export const quitar = (id, codigo) => guardar(leer().filter(x => !(x.id === id && x.codigo === codigo)))
// Reenvia todo lo pendiente. Devuelve { enviadas, quedan }. Un 'ya fue contada' significa que la captura anterior si llego: se da por enviada.
export async function enviar() {
  let enviadas = 0
  for (const x of leer()) {
    try { await api.inv.post(`/conteos/${x.id}/capturar`, { ...x.body }); quitar(x.id, x.codigo); enviadas++ }
    catch (e) {
      if (esRed(e)) break
      if (/ya fue contada/i.test(e.message)) { quitar(x.id, x.codigo); enviadas++; continue }
      guardar(leer().map(y => y.id === x.id && y.codigo === x.codigo ? { ...y, error: e.message } : y))
    }
  }
  return { enviadas, quedan: leer().length }
}
