// Conteos ciclicos: una sola ubicacion (con buscador) o sorteo aleatorio de ubicaciones y/o productos.
import { confirmar } from './Confirmar.jsx'
import { useEffect, useState } from 'react'
import { inv } from './api'
import { Modal } from './ControlOV'

async function crearConIntento(ruta, cuerpo) {
  try { return await inv.post(ruta, cuerpo) }
  catch (e) {
    if (!String(e.message).startsWith('SYNC:')) throw e
    if (!(await confirmar({ titulo: 'Odoo no respondió', mensaje: e.message.slice(5) + '\n\n¿Crear el conteo de todos modos? Si aceptas, se usan las existencias que hay ahora. Si cancelas, espera a que Odoo responda.', textoConfirmar: 'Crear de todos modos', textoCancelar: 'Esperar a Odoo' }))) return null
    return inv.post(ruta, { ...cuerpo, forzar: true })
  }
}

export default function ModalCiclico({ toast, onClose, onCreado }) {
  const [modo, setModo] = useState('ubicacion')
  const [ocupado, setOcupado] = useState(false)
  const [ciego, setCiego] = useState(true)
  const [filtros, setFiltros] = useState({ bodegas: [], zonas: [] })
  useEffect(() => { inv.get('/filtros').then(setFiltros).catch(() => {}) }, [])
  // una ubicacion
  const [q, setQ] = useState('')
  const [sug, setSug] = useState([])
  useEffect(() => {
    if (modo !== 'ubicacion' || q.trim().length < 2) { setSug([]); return }
    const t = setTimeout(() => inv.get('/ubicaciones/buscar?q=' + encodeURIComponent(q.trim())).then(setSug).catch(() => setSug([])), 250)
    return () => clearTimeout(t)
  }, [q, modo])
  const elegida = sug.find(s => s.codigo.toUpperCase() === q.trim().toUpperCase())
  // aleatorio
  const [fam, setFam] = useState({ divisiones: [], grupos: [] })
  useEffect(() => { inv.get('/familias').then(setFam).catch(() => {}) }, [])
  const [a, setA] = useState({ n_ubicaciones: 10, n_productos: 0, bodega: '', zona: '', prefijo: '', division: '', grupo: '', dias_excluir: 30, incluir_vacias: false })
  const setAk = (k, v) => setA(x => ({ ...x, [k]: v }))
  const num = (v) => Math.max(0, Number(v) || 0)

  const crear = async () => {
    setOcupado(true)
    try {
      const r = modo === 'ubicacion'
        ? await crearConIntento('/conteos/rapido', { codigo: q.trim(), ciego })
        : await crearConIntento('/conteos/aleatorio', { ...a, n_ubicaciones: num(a.n_ubicaciones), n_productos: num(a.n_productos), dias_excluir: num(a.dias_excluir), ciego })
      if (!r) { setOcupado(false); return }
      toast('Conteo creado con ' + r.progreso.ubicaciones + ' ubicaciones' + (r.semilla != null ? ' (sorteo #' + r.semilla + ')' : ''), 'ok')
      ;(r.avisos || []).forEach(m => toast('Ojo: ' + m, 'error'))
      onCreado(r.id)
    } catch (e) { toast(e.message, 'error'); setOcupado(false) }
  }
  const valido = modo === 'ubicacion' ? q.trim().length >= 3 : num(a.n_ubicaciones) + num(a.n_productos) > 0

  return (
    <Modal titulo="Conteo cíclico" sub="Se arma con las existencias de Odoo recién sincronizadas. Odoo no se modifica." onClose={onClose}>
      <div className="tabs" role="tablist">
        {[['ubicacion', 'Una ubicación'], ['aleatorio', 'Aleatorio']].map(([k, t]) => <button key={k} role="tab" aria-selected={modo === k} className={'tab' + (modo === k ? ' activo' : '')} onClick={() => setModo(k)}>{t}</button>)}
      </div>
      <div className="inv-form" style={{ marginTop: 10 }}>
        {modo === 'ubicacion' ? (
          <>
            <label>Ubicación a contar
              <input className="inp" list="inv-ubic-sug" value={q} onChange={e => setQ(e.target.value)} placeholder="Escribe el código, ej. ADIS1R1AC05N01" autoFocus />
              <datalist id="inv-ubic-sug">{sug.map(s => <option key={s.codigo} value={s.codigo}>{[s.bodega, s.zona && 'Zona ' + s.zona, s.productos + ' producto(s)'].filter(Boolean).join(' · ')}</option>)}</datalist>
            </label>
            {elegida && <div className="sub-pag">{elegida.bodega}{elegida.zona ? ' · Zona ' + elegida.zona : ''} · {elegida.productos ? elegida.productos + ' producto(s) en sistema' : 'vacía en sistema'}</div>}
          </>
        ) : (
          <>
            <div className="sub-pag">Se sortean al azar; la semilla queda registrada para poder reproducir el sorteo. Deja en 0 lo que no quieras sortear.</div>
            <label>Ubicaciones al azar<input className="inp" type="number" min="0" value={a.n_ubicaciones} onChange={e => setAk('n_ubicaciones', e.target.value)} /></label>
            <label>Productos (SKU) al azar<input className="inp" type="number" min="0" max="200" value={a.n_productos} onChange={e => setAk('n_productos', e.target.value)} /></label>
            <label>Bodega<select className="inp" value={a.bodega} onChange={e => setAk('bodega', e.target.value)}><option value="">Todas</option>{(filtros.bodegas || []).map(b => <option key={b}>{b}</option>)}</select></label>
            <label>Zona<select className="inp" value={a.zona} onChange={e => setAk('zona', e.target.value)}><option value="">Todas</option>{(filtros.zonas || []).map(b => <option key={b}>{b}</option>)}</select></label>
            <label>División de producto<select className="inp" value={a.division} onChange={e => setA({ ...a, division: e.target.value, grupo: '' })}><option value="">Todas</option>{fam.divisiones.map(d => <option key={d}>{d}</option>)}</select></label>
            <label>Grupo de producto<select className="inp" value={a.grupo} onChange={e => setAk('grupo', e.target.value)}><option value="">Todos</option>{fam.grupos.filter(g => !a.division || g.division.split(' / ').includes(a.division)).map(g => <option key={g.grupo} value={g.grupo}>{g.grupo}</option>)}</select></label>
            <label>Prefijo de ubicación (opcional)<input className="inp" value={a.prefijo} onChange={e => setAk('prefijo', e.target.value)} placeholder="Ej. ADIS1R" /></label>
            <label>No repetir lo contado en los últimos (días)<input className="inp" type="number" min="0" max="365" value={a.dias_excluir} onChange={e => setAk('dias_excluir', e.target.value)} /></label>
            <label className="inv-chk"><input type="checkbox" checked={a.incluir_vacias} onChange={e => setAk('incluir_vacias', e.target.checked)} /> Incluir ubicaciones vacías en el sorteo</label>
          </>
        )}
        <label className="inv-chk"><input type="checkbox" checked={ciego} onChange={e => setCiego(e.target.checked)} /> Conteo ciego (no se muestra la cantidad del sistema)</label>
        <div className="inv-fila" style={{ justifyContent: 'flex-end' }}>
          <button className="btn-sec" onClick={onClose}>Cancelar</button>
          <button className="btn-principal" disabled={ocupado || !valido} onClick={crear}>{ocupado ? 'Creando...' : modo === 'ubicacion' ? 'Contar esta ubicación' : 'Sortear y crear'}</button>
        </div>
      </div>
    </Modal>
  )
}
