// Cálculo de unidad (antes Calculadora de Pesos y Medidas): usa el catálogo del sistema; recomienda unidad y exporta Excel para Carta Porte 3.1.
import { confirmar } from './Confirmar.jsx'
import React, { useEffect, useState, useRef } from 'react'
import * as api from './api'
import { nf } from './util'
import './calculadora.css'

const VACIA_U = { nombre: '', largo_m: '', ancho_m: '', alto_m: '', vol_total_m3: '', vol_disp_m3: '', peso_max_kg: '', tarimas: 0, activa: true }

function leerXML(texto) {
  const doc = new DOMParser().parseFromString(String(texto || '').replace(/^﻿/, ''), 'application/xml')
  if (doc.getElementsByTagName('parsererror').length) throw new Error('El XML está dañado.')
  const todos = Array.from(doc.getElementsByTagName('*')), n = (e) => e.localName || e.nodeName.split(':').pop()
  const comp = todos.find(e => n(e) === 'Comprobante')
  if (!comp) throw new Error('El archivo no parece una factura (CFDI).')
  const a = (e, k) => (e && e.getAttribute(k)) || ''
  const rec = todos.find(e => n(e) === 'Receptor'), timbre = todos.find(e => n(e) === 'TimbreFiscalDigital')
  const moneda = a(comp, 'Moneda') || 'MXN'
  const lineas = todos.filter(e => n(e) === 'Concepto').map(c => ({
    codigo: (a(c, 'NoIdentificacion') || '').trim(), cantidad: parseFloat(a(c, 'Cantidad')) || 1, descripcion: a(c, 'Descripcion'),
    clave_sat: a(c, 'ClaveProdServ'), clave_unidad: a(c, 'ClaveUnidad'), unidad: a(c, 'Unidad'),
    valor_unitario: parseFloat(a(c, 'ValorUnitario')) || 0, importe: parseFloat(a(c, 'Importe')) || 0 }))
  return { lineas, moneda, meta: { 'Folio factura': a(comp, 'Serie') + a(comp, 'Folio'), 'Receptor': a(rec, 'Nombre'), 'RFC Receptor': a(rec, 'Rfc'),
    'Fecha': a(comp, 'Fecha').slice(0, 10), 'UUID': a(timbre, 'UUID') } }
}

const COL = { holgado: 'cal-ok', justo: 'cal-tight', no: 'cal-no' }
const TXT = { holgado: 'Holgado', justo: 'Justo', no: 'No cabe' }

// Camión en vista lateral; el tipo y el largo salen de la unidad (camioneta, rabón/torton, tráiler).
function Camion({ ev }) {
  const u = ev.unidad, pct = Math.min(ev.uso_vol, 1), over = ev.estado === 'no'
  const n = (u.nombre || '').toLowerCase()
  const tipo = /tr[aá]iler|tracto|53|40/.test(n) ? 'trailer' : /camioneta|pick|van|3\.5|nissan|ram/.test(n) ? 'camioneta' : 'camion'
  const largo = Math.max(2, u.largo_m || 6)
  const W = tipo === 'trailer' ? 470 : Math.max(210, Math.min(430, 150 + largo * 24))
  const x0 = 24, y0 = 40, H = tipo === 'camioneta' ? 92 : 124, base = y0 + H
  const color = over ? '#b3261e' : ev.estado === 'justo' ? '#c98200' : '#0f6e4d'
  const cx = x0 + W + (tipo === 'trailer' ? 14 : 4)
  const cab = tipo === 'camioneta' ? { w: 80, h: 70 } : { w: 92, h: 92 }
  const total = cx + cab.w + 20
  const rueda = (x) => <g key={x}><circle cx={x} cy={base + 14} r="15" fill="#1c2a39" /><circle cx={x} cy={base + 14} r="6" fill="#9fb4cc" /></g>
  const ruedas = tipo === 'trailer' ? [x0 + W - 90, x0 + W - 52, cx + 16, cx + cab.w - 22] : [x0 + W - 52, cx + cab.w - 24, cx + 20]
  const cajas = []
  const iw = W - 12, ih = H - 12, lleno = iw * pct
  for (let x = 0; x < lleno; x += 38) for (let y = 0; y < ih; y += 38)
    cajas.push(<rect key={x + '-' + y} x={x0 + 6 + x} y={y0 + 6 + ih - y - 36} width={Math.min(34, lleno - x)} height="34" rx="3" fill={color} opacity={0.35 + ((x / 38 + y / 38) % 3) * 0.2} />)
  return (
    <svg className="cal-camion" viewBox={`0 0 ${total} ${base + 46}`} role="img" aria-label={`${u.nombre}: ${Math.round(ev.uso_vol * 100)}% del volumen`}>
      <line x1="4" x2={total - 4} y1={base + 29} y2={base + 29} stroke="#d5dde6" strokeWidth="2" />
      <rect x={x0} y={y0} width={W} height={H} rx="8" fill="#f4f6f9" stroke="#7a8ca0" strokeWidth="2" />
      <clipPath id="cal-clip"><rect x={x0 + 3} y={y0 + 3} width={W - 6} height={H - 6} rx="6" /></clipPath>
      <g clipPath="url(#cal-clip)">{cajas}</g>
      {tipo === 'trailer' && <rect x={x0 + W} y={base - 12} width="14" height="8" fill="#43586e" />}
      <path d={`M${cx} ${base} V${base - cab.h + 22} Q${cx} ${base - cab.h} ${cx + 22} ${base - cab.h} H${cx + cab.w - 26} L${cx + cab.w} ${base - cab.h + 34} V${base} Z`} fill="#12293f" />
      <path d={`M${cx + cab.w - 30} ${base - cab.h + 10} H${cx + cab.w - 28} L${cx + cab.w - 8} ${base - cab.h + 36} H${cx + cab.w - 30} Z`} fill="#9fb4cc" />
      {ruedas.map(rueda)}
      <text x={x0 + W / 2} y={y0 + H / 2 + 12} textAnchor="middle" fontSize="40" fontWeight="700" fill="#12293f" stroke="#fff" strokeWidth="5" paintOrder="stroke">{Math.round(ev.uso_vol * 100)}%</text>
      <text x={x0 + W / 2} y={y0 + H / 2 + 34} textAnchor="middle" fontSize="12" fill="#43586e" stroke="#fff" strokeWidth="3" paintOrder="stroke">del volumen · {u.largo_m}×{u.ancho_m}×{u.alto_m} m</text>
    </svg>
  )
}

function Barra({ titulo, usado, texto }) {
  const cls = usado > 1 ? 'cal-no' : usado > 0.85 ? 'cal-tight' : 'cal-ok'
  return <div className="cal-gauge"><small><span>{titulo}</span><b>{Math.round(usado * 100)}%</b></small>
    <div className="cal-barra"><i className={cls} style={{ width: Math.min(usado * 100, 100) + '%' }} /></div><small style={{ marginTop: 4 }}>{texto}</small></div>
}

export default function Calculadora({ toast }) {
  const jefe = api.esJefeEn('calculadora')
  const [vista, setVista] = useState('calc')
  const [tab, setTab] = useState('ov')
  const [lineas, setLineas] = useState([])
  const [moneda, setMoneda] = useState('MXN')
  const [meta, setMeta] = useState({})
  const [res, setRes] = useState(null)
  const [sel, setSel] = useState(null)
  const [q, setQ] = useState(''), [sug, setSug] = useState([]), [cargando, setCargando] = useState(false)
  const [qov, setQov] = useState(''), [ovs, setOvs] = useState([]), [avisos, setAvisos] = useState([])
  const [texto, setTexto] = useState('')
  const [libre, setLibre] = useState({ codigo: '', descripcion: '', cantidad: 1, peso: '', largo: '', ancho: '', alto: '' })
  const seq = useRef(0)

  useEffect(() => {
    if (!lineas.length) { setRes(null); return }
    const mi = ++seq.current
    api.calc.post('/calcular', { lineas, moneda, meta }).then(r => { if (mi === seq.current) setRes(r) }).catch(e => toast?.(e.message || 'No se pudo calcular', 'error'))
  }, [lineas, moneda])   // eslint-disable-line
  useEffect(() => {
    if (q.trim().length < 2) { setSug([]); return }
    const t = setTimeout(() => api.calc.get('/buscar?q=' + encodeURIComponent(q.trim())).then(setSug).catch(() => {}), 250)
    return () => clearTimeout(t)
  }, [q])
  useEffect(() => {
    if (qov.trim().length < 3) { setOvs([]); return }
    const t = setTimeout(() => api.calc.get('/ov/buscar?q=' + encodeURIComponent(qov.trim())).then(setOvs).catch(e => toast?.(e.message, 'error')), 400)
    return () => clearTimeout(t)
  }, [qov])   // eslint-disable-line

  const agrega = (nuevas) => setLineas(ls => {
    const out = [...ls]
    nuevas.forEach(n => { const i = n.codigo ? out.findIndex(x => x.codigo.toUpperCase() === n.codigo.toUpperCase() && !x.peso && !n.peso) : -1
      if (i >= 0) out[i] = { ...out[i], cantidad: out[i].cantidad + n.cantidad }; else out.push({ importe: 0, ...n }) })
    return out
  })
  const cambia = (i, c) => setLineas(ls => ls.map((l, k) => k === i ? { ...l, cantidad: Math.max(1, parseFloat(c) || 1) } : l))
  const quita = (i) => setLineas(ls => ls.filter((_, k) => k !== i))
  const limpia = () => { setLineas([]); setMeta({}); setMoneda('MXN'); setAvisos([]); setSel(null) }

  const cargaOV = async (num) => {
    setCargando(true)
    try { const r = await api.calc.post('/ov', { num_ov: num }); setLineas(r.lineas); setMeta(r.meta); setAvisos(r.avisos || []); setMoneda('MXN'); setQov(''); setOvs([]); toast?.(`OV ${num}: ${r.lineas.length} productos`) }
    catch (e) { toast?.(e.message || 'No se pudo cargar la OV', 'error') } finally { setCargando(false) }
  }
  const pegar = () => {
    const out = texto.split(/\r?\n/).map(r => r.trim()).filter(Boolean).map(r => {
      const p = r.split(/[\t,;]+|\s+/).filter(Boolean)
      return p[0] ? { codigo: p[0], cantidad: parseFloat((p[1] || '1').replace(/,/g, '')) || 1 } : null }).filter(Boolean)
    if (!out.length) return toast?.('No hay códigos para agregar', 'error')
    agrega(out); setTexto('')
  }
  const archivoXML = async (e) => {
    const f = e.target.files[0]; e.target.value = ''
    if (!f) return
    try { const x = leerXML(await f.text()); setMoneda(x.moneda); setMeta(x.meta); setLineas(x.lineas); toast?.(`${x.lineas.length} conceptos leídos de la factura`) }
    catch (err) { toast?.(err.message, 'error') }
  }
  const agregaLibre = () => {
    const n = (v) => parseFloat(v) || 0
    if (!libre.codigo.trim() || !n(libre.peso)) return toast?.('Pon código y peso', 'error')
    agrega([{ codigo: libre.codigo.trim(), descripcion: libre.descripcion, cantidad: n(libre.cantidad) || 1, peso: n(libre.peso), largo: n(libre.largo), ancho: n(libre.ancho), alto: n(libre.alto) }])
    setLibre({ codigo: '', descripcion: '', cantidad: 1, peso: '', largo: '', ancho: '', alto: '' })
  }
  const excel = () => api.calc.excel({ lineas, moneda, meta }).catch(e => toast?.(e.message || 'No se pudo generar el Excel', 'error'))
  const T = res?.totales
  const evs = res?.unidades || []
  const idx = sel != null && evs[sel] ? sel : (res?.recomendada ?? (evs.length ? evs.length - 1 : null))
  const ev = idx != null ? evs[idx] : null
  const filas = res?.lineas || lineas.map((l, i) => ({ n: i + 1, codigo: l.codigo, cantidad: l.cantidad, descripcion: l.descripcion }))
  const TABS = [['ov', 'OV de Odoo'], ['buscar', 'Buscar'], ['lista', 'Lista pegada'], ['xml', 'XML factura'], ['libre', 'Libre']]

  return (
    <div className="contenedor">
      <div className="titulo-pag">Cálculo de unidad</div>
      {jefe && <div className="cal-tabs">
        <button className={'cal-tab' + (vista === 'calc' ? ' on' : '')} onClick={() => setVista('calc')}>Calculadora</button>
        <button className={'cal-tab' + (vista === 'unidades' ? ' on' : '')} onClick={() => setVista('unidades')}>Unidades de transporte</button>
      </div>}
      {vista === 'unidades' ? <Unidades toast={toast} /> : <>
        {T && <div className="cal-tiles">
          <div className="cal-tile"><small>SKUs</small><b>{nf(T.skus)}</b></div>
          <div className="cal-tile"><small>Piezas</small><b>{nf(T.piezas)}</b></div>
          <div className="cal-tile"><small>Peso (kg)</small><b>{nf(T.peso)}</b></div>
          <div className="cal-tile"><small>Volumen (m³)</small><b>{T.m3}</b></div>
          {T.valor > 0 && <div className="cal-tile"><small>Valor ({T.moneda})</small><b>{nf(T.valor)}</b></div>}
        </div>}
        <div className="cal-grid">
          <div className="panel">
            <div className="cal-tabs">{TABS.map(([k, t]) => <button key={k} className={'cal-tab' + (tab === k ? ' on' : '')} onClick={() => setTab(k)}>{t}</button>)}</div>
            {tab === 'ov' && <>
              <input className="inp" placeholder="Número de OV o cliente (ej. S102134)…" value={qov} onChange={e => setQov(e.target.value)} />
              {cargando && <div className="an-nota">Consultando Odoo…</div>}
              {ovs.map(o => <div key={o.num_ov} className="cal-sug" onClick={() => o.con_entrega ? cargaOV(o.num_ov) : toast?.('Esta OV aún no tiene entrega en Odoo', 'error')}>
                <span><b>{o.num_ov}</b> · {o.cliente}</span><span className="an-nota">{o.con_entrega ? o.fecha : 'sin entrega'}</span></div>)}
              <div className="an-nota" style={{ marginTop: 6 }}>Trae las piezas de la salida de la OV (solo lectura). Pesos y medidas vienen del catálogo del sistema.</div>
            </>}
            {tab === 'buscar' && <>
              <input className="inp" placeholder="Código o descripción…" value={q} onChange={e => setQ(e.target.value)} />
              {sug.map(s => <div key={s.codigo} className="cal-sug" onClick={() => { agrega([{ codigo: s.codigo, cantidad: 1 }]); setQ('') }}>
                <span><b>{s.codigo}</b> {s.descripcion}</span><span className="an-nota">{s.peso ? nf(s.peso) + ' kg' : 'sin peso'}</span></div>)}
            </>}
            {tab === 'lista' && <>
              <textarea className="inp" rows={6} placeholder={'Un código por renglón: código y cantidad\nEj: ABC123  4'} value={texto} onChange={e => setTexto(e.target.value)} />
              <button className="btn-principal" style={{ marginTop: 6 }} onClick={pegar}>Agregar</button>
            </>}
            {tab === 'xml' && <>
              <input type="file" accept=".xml" onChange={archivoXML} />
              <div className="an-nota">Lee los conceptos de la factura (código, cantidad, clave SAT e importe). Reemplaza la lista actual.</div>
            </>}
            {tab === 'libre' && <div style={{ display: 'grid', gap: 6 }}>
              {[['codigo', 'Código'], ['descripcion', 'Descripción'], ['cantidad', 'Cantidad'], ['peso', 'Peso unit. (kg)'], ['largo', 'Largo (cm)'], ['ancho', 'Ancho (cm)'], ['alto', 'Alto (cm)']].map(([k, t]) =>
                <input key={k} className="inp" placeholder={t} value={libre[k]} onChange={e => setLibre({ ...libre, [k]: e.target.value })} />)}
              <button className="btn-principal" onClick={agregaLibre}>Agregar</button>
            </div>}
            {Object.values(meta).some(Boolean) && <div className="cal-meta" style={{ marginTop: 12 }}>
              {Object.entries(meta).filter(([, v]) => v).map(([k, v]) => <span key={k}><b>{k}:</b> {v}</span>)}</div>}
            {avisos.map((a, i) => <div key={i} className="ov-aviso" style={{ marginTop: 8 }}>{a}</div>)}
            <div className="lista-scroll" style={{ marginTop: 10, maxHeight: 460 }}>
              {!lineas.length && <div className="an-nota">Aún no hay artículos. Carga una OV, busca un código o pega una lista.</div>}
              {filas.map((f, i) => (
                <div key={i} className={'cal-item' + (f.estado === 'NEGADO' ? ' neg' : '')}>
                  <div className="d"><b>{f.codigo}</b>
                    {f.estado === 'NEGADO' && <span className="cal-tag e">No está en el catálogo</span>}
                    {f.sin_peso && <span className="cal-tag w">Sin peso</span>}{f.sin_medidas && <span className="cal-tag w">Sin medidas</span>}
                    {f.origen === 'Manual' && <span className="cal-tag">Manual</span>}
                    <small>{f.descripcion}{f.peso_total != null && ` · ${nf(f.peso_total)} kg · ${f.m3_total} m³`}</small></div>
                  <input className="inp" type="number" min="1" style={{ width: 72 }} value={f.cantidad} onChange={e => cambia(i, e.target.value)} />
                  <button className="btn-sec" onClick={() => quita(i)} aria-label="Quitar">×</button>
                </div>))}
            </div>
            {!!lineas.length && <div className="cal-acciones">
              <button className="btn-principal" onClick={excel}>Exportar Excel (Carta Porte)</button>
              <button className="btn-sec" onClick={limpia}>Limpiar</button></div>}
          </div>

          <div className="panel">
            {!T ? <div className="an-nota">Agrega artículos para ver el camión y la ocupación.</div> : <>
              {!!res.negados.length && <div className="ov-aviso">{res.negados.length} negado(s): {res.negados.join(', ')}. No suman peso ni volumen; su importe sí va al valor total.</div>}
              {!!res.sin_dato.length && <div className="ov-aviso" style={{ marginTop: 8 }}>Sin peso o medidas en el catálogo: {res.sin_dato.join(', ')}. El resultado puede quedar corto.</div>}
              {!evs.length ? <div className="an-nota" style={{ marginTop: 10 }}>No hay unidades capturadas{jefe ? ' — captúralas en “Unidades de transporte”.' : '; pídele a la jefatura que las capture.'}</div> : <>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', margin: '6px 0' }}>
                  <b>{ev.unidad.nombre}{idx === res.recomendada && <span className="chip chip-raiker" style={{ marginLeft: 8 }}>Recomendada</span>}</b>
                  <span className={'cal-estado ' + ev.estado}>{TXT[ev.estado]}</span>
                </div>
                <Camion ev={ev} />
                <div className="cal-gauges">
                  <Barra titulo="Volumen" usado={ev.uso_vol} texto={`${T.m3} de ${ev.unidad.vol_disp_m3} m³`} />
                  <Barra titulo="Peso" usado={ev.uso_peso} texto={`${nf(T.peso)} de ${nf(ev.unidad.peso_max_kg)} kg`} />
                </div>
                {!!ev.excedidas.length && <div className="ov-aviso" style={{ marginTop: 8 }}>Medidas excedidas para esta unidad: {ev.excedidas.join(', ')}</div>}
                <div className="cal-unis">
                  {evs.map((e, i) => <button key={e.unidad.id} type="button" className={'cal-uni' + (i === idx ? ' sel' : '') + (i === res.recomendada ? ' rec' : '')} onClick={() => setSel(i)}>
                    <span>{e.unidad.nombre}<small>{nf(e.unidad.peso_max_kg)} kg · {e.unidad.vol_disp_m3} m³</small></span>
                    <span className="an-nota">{Math.round(e.uso_vol * 100)}% vol · {Math.round(e.uso_peso * 100)}% peso</span>
                    <span className={'cal-estado ' + e.estado}>{TXT[e.estado]}</span></button>)}
                </div>
                {res.recomendada == null && res.viajes && <div className="ov-aviso" style={{ marginTop: 8 }}>Excede todas las unidades: aprox. {res.viajes.n} viaje(s) en {res.viajes.unidad}.</div>}
              </>}
            </>}
          </div>
        </div></>}
    </div>
  )
}

function Unidades({ toast }) {
  const [lista, setLista] = useState([]), [f, setF] = useState(null)
  const carga = () => api.calc.get('/unidades?todas=true').then(setLista).catch(e => toast?.(e.message, 'error'))
  useEffect(() => { carga() }, [])
  const guarda = async () => {
    const n = (v) => parseFloat(v) || 0
    const b = { ...f, largo_m: n(f.largo_m), ancho_m: n(f.ancho_m), alto_m: n(f.alto_m), vol_total_m3: n(f.vol_total_m3), vol_disp_m3: n(f.vol_disp_m3), peso_max_kg: n(f.peso_max_kg), tarimas: parseInt(f.tarimas) || 0 }
    try { f.id ? await api.calc.put('/unidades/' + f.id, b) : await api.calc.post('/unidades', b); setF(null); carga() } catch (e) { toast?.(e.message, 'error') }
  }
  const importa = () => api.calc.post('/unidades/importar-hoja').then(r => { toast?.(`${r.nuevas} nuevas, ${r.actualizadas} actualizadas`); carga() }).catch(e => toast?.(e.message, 'error'))
  const borra = async (u) => { if (!(await confirmar({ titulo: 'Eliminar unidad', mensaje: '¿Eliminar ' + u.nombre + '?', textoConfirmar: 'Eliminar', peligro: true }))) return; api.calc.del('/unidades/' + u.id).then(carga).catch(e => toast?.(e.message, 'error')) }
  return (
    <div className="panel">
      <div style={{ display: 'flex', gap: 8, marginBottom: 10 }}>
        <button className="btn-principal" onClick={() => setF({ ...VACIA_U })}>Nueva unidad</button>
        <button className="btn-sec" onClick={importa}>Copiar de la hoja actual</button>
      </div>
      <table className="tabla"><thead><tr><th>Unidad</th><th>Largo×Ancho×Alto (m)</th><th>Vol. disp. (m³)</th><th>Peso máx (kg)</th><th>Tarimas</th><th>Activa</th><th /></tr></thead><tbody>
        {lista.map(u => <tr key={u.id}><td>{u.nombre}</td><td>{u.largo_m}×{u.ancho_m}×{u.alto_m}</td><td>{u.vol_disp_m3}</td><td>{nf(u.peso_max_kg)}</td><td>{u.tarimas}</td><td>{u.activa ? 'Sí' : 'No'}</td>
          <td><button className="btn-sec" onClick={() => setF(u)}>Editar</button> <button className="btn-sec" onClick={() => borra(u)}>×</button></td></tr>)}
      </tbody></table>
      {f && <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4,1fr)', gap: 6, marginTop: 12 }}>
        {[['nombre', 'Nombre'], ['largo_m', 'Largo (m)'], ['ancho_m', 'Ancho (m)'], ['alto_m', 'Alto (m)'], ['vol_total_m3', 'Vol. total (m³)'], ['vol_disp_m3', 'Vol. disponible (m³)'], ['peso_max_kg', 'Peso máx (kg)'], ['tarimas', 'Tarimas']].map(([k, t]) =>
          <input key={k} className="inp" placeholder={t} title={t} value={f[k]} onChange={e => setF({ ...f, [k]: e.target.value })} />)}
        <label><input type="checkbox" checked={f.activa} onChange={e => setF({ ...f, activa: e.target.checked })} /> Activa</label>
        <button className="btn-principal" onClick={guarda}>Guardar</button><button className="btn-sec" onClick={() => setF(null)}>Cancelar</button>
      </div>}
    </div>
  )
}
