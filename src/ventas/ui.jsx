import { useState, useEffect, useCallback, useMemo, createContext, useContext } from 'react'
import { api, esJefe } from './api.js'

export const pesos = (n) => n == null ? '-' : new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN', maximumFractionDigits: 0 }).format(n)
export const num = (n) => n == null ? '-' : new Intl.NumberFormat('es-MX', { maximumFractionDigits: 1 }).format(n)
export const pct = (n) => n == null ? '-' : new Intl.NumberFormat('es-MX', { style: 'percent', maximumFractionDigits: 1 }).format(n)

const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre']
export const nombrePeriodo = (p) => p ? `${MESES[parseInt(p.slice(5, 7), 10) - 1]} ${p.slice(0, 4)}` : ''

export function periodoActual() {
  const d = new Date(new Date().toLocaleString('en-US', { timeZone: 'America/Mexico_City' }))
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
}
export const mismoMesAnioAnterior = (p) => `${parseInt(p.slice(0, 4), 10) - 1}${p.slice(4)}`

// Semaforo de cumplimiento: siempre con palabras, nunca solo color.
export function EstadoCumplimiento({ valor }) {
  if (valor == null) return <span className="cl-badge cl-badge--neutro">Sin meta</span>
  if (valor >= 1) return <span className="cl-badge cl-badge--completado">Meta cumplida</span>
  if (valor >= 0.8) return <span className="cl-badge cl-badge--pendiente">En camino</span>
  return <span className="cl-badge cl-badge--error">Rezagado</span>
}

export function descargarCsv(nombre, columnas, filas) {
  const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`
  const txt = [columnas.map(c => esc(c.t)).join(',')].concat(filas.map(f => columnas.map(c => esc(c.v(f))).join(','))).join('\r\n')
  descargarBlob(nombre, new Blob(['﻿' + txt], { type: 'text/csv;charset=utf-8' }))
}
export function descargarBlob(nombre, blob) {
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = nombre; a.click(); URL.revokeObjectURL(a.href)
}

const Ctx = createContext(() => {})
export const useToast = () => useContext(Ctx)
export function ToastProvider({ children }) {
  const [lista, setLista] = useState([])
  const avisar = useCallback((texto, tipo = 'ok') => {
    const id = Math.random()
    setLista(l => [...l, { id, texto, tipo }])
    setTimeout(() => setLista(l => l.filter(x => x.id !== id)), 5000)
  }, [])
  return (
    <Ctx.Provider value={avisar}>
      {children}
      <div className="cl-toasts" role="status" aria-live="polite">
        {lista.map(t => <div key={t.id} className="cl-toast"><strong className={t.tipo === 'ok' ? 'is-ok' : 'is-error'}>{t.tipo === 'ok' ? 'Listo' : 'Error'}</strong><span>{t.texto}</span></div>)}
      </div>
    </Ctx.Provider>
  )
}

// Tarjeta de indicador: etiqueta, cifra grande, nota y, si se quiere, una mini grafica.
export const Kpi = ({ t, v, nota, extra }) => <div className="cl-kpi"><div className="cl-kpi__label">{t}</div><div className="cl-kpi__value">{v}</div>{nota && <div className="cl-kpi__note">{nota}</div>}{extra && <div className="vt-kpi-spark">{extra}</div>}</div>

// Interruptor "restar / no restar notas de credito" (igual en todos los reportes).
export const FiltroNotas = ({ notas, setNotas }) => (
  <div className="cl-field"><label>Notas de crédito</label>
    <Segmentos etiqueta="Notas de crédito" valor={notas ? 'si' : 'no'} onChange={v => setNotas(v === 'si')} opciones={[['no', 'No restar'], ['si', 'Restar']]} /></div>
)

export function Cargando() { return <div className="cl-empty"><div className="cl-skeleton" style={{ width: 180, margin: '0 auto' }} /></div> }
export function Vacio({ titulo, texto }) { return <div className="cl-empty"><h2>{titulo}</h2><p>{texto}</p></div> }
export function Fallo({ error, onReintentar }) {
  return <div className="cl-card vt-row" role="alert" style={{ alignItems: 'center' }}><p className="cl-error vt-grow">{error.message}</p>{onReintentar && <button type="button" className="cl-btn" onClick={onReintentar}>Reintentar</button>}</div>
}

// Carga de datos que conserva lo anterior (atenuado) mientras llega lo nuevo, y deja reintentar.
export function useDatos(fn, deps, activo = true) {
  const [s, setS] = useState({ datos: null, error: null, cargando: true })
  const [n, setN] = useState(0)
  useEffect(() => {
    if (!activo) return
    let vivo = true
    setS(x => ({ ...x, error: null, cargando: true }))
    fn().then(d => vivo && setS({ datos: d, error: null, cargando: false })).catch(e => vivo && setS(x => ({ ...x, error: e, cargando: false })))
    return () => { vivo = false }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, n, activo])
  return { ...s, reintentar: () => setN(x => x + 1) }
}

// Valor que se actualiza un instante despues de dejar de teclear (los filtros se aplican solos).
export function useRetardo(v, ms = 350) {
  const [d, setD] = useState(v)
  const k = JSON.stringify(v)
  useEffect(() => { const t = setTimeout(() => setD(v), ms); return () => clearTimeout(t) }, [k]) // eslint-disable-line react-hooks/exhaustive-deps
  return d
}

// Mes y año en listas en español (el selector nativo sale en el idioma del navegador).
export function SelMes({ id, etiqueta, valor, onChange }) {
  const hoy = parseInt(periodoActual().slice(0, 4), 10)
  const m = parseInt(valor.slice(5, 7), 10), a = parseInt(valor.slice(0, 4), 10)
  const anios = Array.from({ length: 6 }, (_, i) => hoy - 4 + i)
  return (
    <div className="cl-field"><label htmlFor={id}>{etiqueta}</label>
      <div className="vt-mes">
        <select id={id} className="cl-input" value={m} onChange={e => onChange(`${a}-${String(e.target.value).padStart(2, '0')}`)}>{MESES.map((n, i) => <option key={n} value={i + 1}>{n}</option>)}</select>
        <select aria-label={etiqueta + ', año'} className="cl-input" value={a} onChange={e => onChange(`${e.target.value}-${valor.slice(5, 7)}`)}>{anios.map(x => <option key={x} value={x}>{x}</option>)}</select>
      </div>
    </div>
  )
}

// Lista de problemas que devuelve el backend al rechazar una carga.
export function ErroresCarga({ error }) {
  if (!error) return null
  return (
    <div className="cl-card" role="alert" style={{ borderColor: 'var(--danger)', marginTop: 12 }}>
      <p className="cl-error">{error.message}</p>
      {error.lista?.length > 0 && <ul style={{ margin: '8px 0 0 18px' }}>{error.lista.map((e, i) => <li key={i} className="cl-muted">{e}</li>)}</ul>}
    </div>
  )
}


// Filtros compartidos entre pestanas (periodo base, periodo a comparar, vendedor): se recuerdan durante la sesion.
export function useFiltros() {
  const [f, setF] = useState(() => {
    let g = {}
    try { g = JSON.parse(sessionStorage.getItem('ventas.filtros')) || {} } catch { /* sin datos guardados */ }
    return { b: periodoActual(), a: mismoMesAnioAnterior(periodoActual()), v: '', e: '', i: false, ...g }
  })
  const set = useCallback((patch) => setF(x => {
    const n = { ...x, ...patch }
    try { sessionStorage.setItem('ventas.filtros', JSON.stringify(n)) } catch { /* modo privado */ }
    return n
  }), [])
  return [f, set]
}

export function Segmentos({ opciones, valor, onChange, etiqueta }) {
  return (
    <div className="cl-segmented" role="group" aria-label={etiqueta}>
      {opciones.map(([k, n]) => <button key={k} type="button" aria-pressed={valor === k} onClick={() => onChange(k)}>{n}</button>)}
    </div>
  )
}

// Tabla con busqueda, orden por columna y "mostrar mas" (para listas largas).
// columnas: [{ k, t, num, f: fila => nodo, v: fila => valor para ordenar/buscar }]
export function Tabla({ columnas, filas, buscar = true, vacio = 'Sin resultados.', tope = 50, etiqueta }) {
  const [q, setQ] = useState('')
  const [orden, setOrden] = useState(null)
  const [limite, setLimite] = useState(tope)
  const valor = (c, f) => (c.v ? c.v(f) : f[c.k])
  const vista = useMemo(() => {
    const t = q.trim().toLowerCase()
    let l = t ? filas.filter(f => columnas.some(c => String(valor(c, f) ?? '').toLowerCase().includes(t))) : filas
    if (orden) {
      const c = columnas.find(x => x.k === orden.k)
      l = [...l].sort((x, y) => {
        const a = valor(c, x), b = valor(c, y)
        const r = typeof a === 'number' && typeof b === 'number' ? a - b : String(a ?? '').localeCompare(String(b ?? ''), 'es')
        return orden.desc ? -r : r
      })
    }
    return l
  }, [filas, q, orden, columnas])
  const alternar = (k) => setOrden(o => !o || o.k !== k ? { k, desc: false } : o.desc ? null : { k, desc: true })
  return (
    <div className="vt-stack" style={{ gap: 'var(--space-2)' }}>
      {buscar && filas.length > 8 && (
        <div className="cl-field" style={{ maxWidth: 320 }}>
          <label htmlFor={'bq' + (etiqueta || '')}>Buscar</label>
          <input id={'bq' + (etiqueta || '')} className="cl-input" value={q} onChange={e => { setQ(e.target.value); setLimite(tope) }} placeholder="Cliente, zona, vendedor..." />
        </div>
      )}
      {vista.length === 0 ? <p className="vt-nota">{vacio}</p> : (
        <div className="cl-tablewrap">
          <table className="cl-table">
            <thead><tr>{columnas.map(c => (
              <th key={c.k} className={c.num ? 'cl-num' : ''} aria-sort={orden?.k === c.k ? (orden.desc ? 'descending' : 'ascending') : 'none'}>
                <button type="button" className="vt-th" onClick={() => alternar(c.k)}>{c.t}{orden?.k === c.k ? (orden.desc ? ' (desc.)' : ' (asc.)') : ''}</button>
              </th>))}</tr></thead>
            <tbody>{vista.slice(0, limite).map((f, i) => (
              <tr key={i}>{columnas.map(c => <td key={c.k} className={c.num ? 'cl-num' : ''}>{c.f ? c.f(f) : f[c.k]}</td>)}</tr>))}</tbody>
          </table>
        </div>
      )}
      <div className="vt-row">
        <span className="vt-nota">{vista.length} de {filas.length} registro{filas.length === 1 ? '' : 's'}</span>
        {vista.length > limite && <button type="button" className="cl-btn" onClick={() => setLimite(l => l + tope)}>Mostrar {Math.min(tope, vista.length - limite)} más</button>}
      </div>
    </div>
  )
}


// Listas de vendedores y equipos para los filtros (se piden una vez por sesion).
let _listas = null
function useListas() {
  const [l, setL] = useState(_listas)
  useEffect(() => {
    if (_listas) return
    let vivo = true
    api.filtros().then(d => { _listas = d; vivo && setL(d) }).catch(() => vivo && setL({ vendedores: [], equipos: [], fallo: true }))
    return () => { vivo = false }
  }, [])
  return l
}

// Filtros de equipo de ventas y vendedor como listas desplegables (solo jefe/admin; el vendedor siempre ve lo suyo).
// requerido: sin opcion "Todos". permitirOtro: deja escribir un nombre que no este en la lista (p. ej. alguien que ya no vende).
export function FiltroVendedor({ f, setF, requerido = false, conEquipo = true, permitirOtro = false }) {
  const l = useListas()
  const [otro, setOtro] = useState(false)
  if (!esJefe()) return null
  const equipos = l?.equipos || []
  const lista = (l?.vendedores || []).filter(v => !f.e || v.equipo === f.e)
  const hay = lista.some(v => v.nombre === f.v)
  const modoTexto = l?.fallo || otro || (f.v && !hay && l && !f.e)
  return (
    <>
      <div className="cl-field"><label>Ventas intercompañías</label>
        <Segmentos etiqueta="Ventas intercompañías" valor={f.i ? 'si' : 'no'} onChange={x => setF({ i: x === 'si' })} opciones={[['no', 'No contar'], ['si', 'Contar']]} /></div>
      {conEquipo && equipos.length > 0 && (
        <div className="cl-field"><label htmlFor="fe">Equipo de ventas</label>
          <select id="fe" className="cl-input" value={f.e} onChange={e => setF({ e: e.target.value, v: '' })}>
            <option value="">Todos los equipos</option>{equipos.map(x => <option key={x} value={x}>{x}</option>)}
          </select></div>
      )}
      <div className="cl-field"><label htmlFor="fv">Vendedor</label>
        {modoTexto
          ? <input id="fv" className="cl-input" value={f.v} onChange={e => setF({ v: e.target.value })} placeholder="Nombre como aparece en Odoo" required={requerido} />
          : <select id="fv" className="cl-input" value={f.v} disabled={!l} required={requerido}
              onChange={e => e.target.value === '__otro__' ? (setOtro(true), setF({ v: '' })) : setF({ v: e.target.value })}>
              {!requerido && <option value="">{l ? 'Todos los vendedores' : 'Cargando...'}</option>}
              {requerido && <option value="">Elige un vendedor</option>}
              {lista.map(v => <option key={v.nombre} value={v.nombre}>{v.nombre}{!f.e && v.equipo ? ` (${v.equipo})` : ''}</option>)}
              {permitirOtro && <option value="__otro__">Otro (escribir nombre)...</option>}
            </select>}
      </div>
    </>
  )
}
