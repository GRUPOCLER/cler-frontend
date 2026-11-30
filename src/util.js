// Constantes y formatos compartidos por las pantallas de Control de OV.
import { useEffect, useState } from 'react'

export const ORDEN = ['recibida', 'en_surtido', 'surtida', 'en_preparacion', 'preparada', 'entregada_sap', 'facturada']
export const NOMBRE = {
  recibida: 'Recibida', en_surtido: 'En surtido', surtida: 'Surtida', en_preparacion: 'En preparación',
  preparada: 'Entrega en sistema pendiente', entregada_sap: 'Entrega generada, espera de facturación', facturada: 'Facturada', cancelada: 'Cancelada',
}
export const TONO = {
  recibida: 'neutro', en_surtido: 'activo', surtida: 'neutro', en_preparacion: 'activo',
  preparada: 'neutro', entregada_sap: 'neutro', facturada: 'ok', cancelada: 'mal',
}
export const ES_JEFE = (r) => r === 'admin' || r === 'gerente'
export const PUEDE_CARGAR = (r) => r === 'admin' || r === 'gerente' || r === 'sap'
export const PUEDE_FACTURAR = (r) => r === 'admin' || r === 'gerente' || r === 'facturacion'
export const nf = (n) => new Intl.NumberFormat('es-MX').format(n || 0)

export function dur(seg) {
  if (seg === null || seg === undefined) return '-'
  const m = Math.floor(seg / 60)
  if (m < 1) return seg < 1 ? '0 min' : 'menos de 1 min'
  if (m < 60) return `${m} min`
  const h = Math.floor(m / 60)
  if (h < 48) return `${h} h ${m % 60} min`
  return `${Math.floor(h / 24)} d ${h % 24} h`
}
export function fechaHora(iso) {
  if (!iso) return '-'
  const d = new Date(iso)
  if (isNaN(d.getTime())) return String(iso)
  const p = Object.fromEntries(new Intl.DateTimeFormat('es-MX', { timeZone: 'America/Mexico_City', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false }).formatToParts(d).map(x => [x.type, x.value]))
  return `${p.day}/${p.month}/${p.year} ${p.hour}:${p.minute}`
}
export const fechaCorta = (iso) => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso || ''); return m ? `${m[3]}/${m[2]}/${m[1]}` : (iso || '-') }
export const tam = (b) => (b >= 1048576 ? (b / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(b / 1024)) + ' KB')

export function useAhora(ms = 30000) {
  const [t, setT] = useState(Date.now())
  useEffect(() => { const i = setInterval(() => setT(Date.now()), ms); return () => clearInterval(i) }, [ms])
  return t
}
export const segDesde = (iso, ahora) => (iso ? Math.max(0, Math.floor((ahora - Date.parse(iso)) / 1000)) : 0)

// Nombre legible de un correo (usa el mapa que manda el servidor).
export const quien = (nombres, email) => (email ? ((nombres && nombres[String(email).toLowerCase()]) || email) : '')

// ── Surtido: partidas agrupadas por SKU y en orden de ruta ──
// Con ubicacion: de la Z a la A (del fondo al frente), orden natural (Z-14 antes que Z-2). Sin ubicacion: por SKU, A-Z, al final.
const _cmp = (a, b) => String(a).localeCompare(String(b), 'es', { numeric: true, sensitivity: 'base' })
export function agruparPorSku(lineas) {
  const m = new Map()
  for (const l of lineas) {
    const k = l.codigo_norm || l.codigo
    let g = m.get(k)
    if (!g) { g = { key: k, codigo_norm: l.codigo_norm || l.codigo, codigo: l.codigo, descripcion: l.descripcion, division: l.division, marca: l.marca, en_mezanine: l.en_mezanine, ubicacion: l.ubicacion || '', cantidad: 0, surtida: 0, empacada: 0, partidas: [] }; m.set(k, g) }
    g.cantidad += l.cantidad; g.surtida += l.surtida; g.empacada += l.empacada || 0; g.partidas.push(l)
  }
  return [...m.values()]
}
export function ordenRuta(grupos) {
  const con = grupos.filter(g => g.ubicacion).sort((a, b) => _cmp(b.ubicacion, a.ubicacion) || _cmp(a.codigo, b.codigo))
  const sin = grupos.filter(g => !g.ubicacion).sort((a, b) => _cmp(a.codigo, b.codigo))
  return [...con, ...sin]
}

// ── Fotos: se reducen en el telefono antes de subirlas (mas rapido con mala señal) ──
export async function reducirFoto(file, max = 1600, calidad = 0.8) {
  try {
    if (!file.type.startsWith('image/') || file.size < 250 * 1024) return file
    const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' })
    const esc = Math.min(1, max / Math.max(bmp.width, bmp.height))
    const c = document.createElement('canvas'); c.width = Math.round(bmp.width * esc); c.height = Math.round(bmp.height * esc)
    c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height)
    const blob = await new Promise(r => c.toBlob(r, 'image/jpeg', calidad))
    return blob && blob.size < file.size ? new File([blob], (file.name || 'foto').replace(/\.\w+$/, '') + '.jpg', { type: 'image/jpeg' }) : file
  } catch (e) { return file }
}
