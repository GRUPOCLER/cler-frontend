import { descargar } from './api'

const celda = (v) => { const s = v == null ? '' : String(v); return /[",\n;]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s }
export function bajarCsv(nombre, cols, filas) {
  const txt = [cols, ...filas].map(f => f.map(celda).join(',')).join('\r\n')
  descargar(nombre.endsWith('.csv') ? nombre : nombre + '.csv', 'text/csv;charset=utf-8', new TextEncoder().encode('\ufeff' + txt))
}
// Botón "Descargar CSV" de lo que se está viendo (valores crudos, sin formato de moneda ni %).
export default function CsvBtn({ nombre, cols, filas, texto = 'Descargar CSV' }) {
  return <button type="button" className="btn-mini" disabled={!filas || !filas.length} onClick={() => bajarCsv(nombre, cols, filas)}>{texto}</button>
}
