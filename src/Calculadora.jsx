// Calculadora de Pesos y Medidas: usa el catálogo del sistema; recomienda unidad y exporta Excel para Carta Porte 3.1.
import React, { useEffect, useState, useRef } from 'react'
import * as api from './api'
import { nf } from './util'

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

export default function Calculadora({ toast }) {
  const jefe = api.esJefeEn('calculadora')
  const [vista, setVista] = useState('calc')
  const [tab, setTab] = useState('buscar')
  const [lineas, setLineas] = useState([])
  const [moneda, setMoneda] = useState('MXN')
  const [meta, setMeta] = useState({})
  const [res, setRes] = useState(null)
  const [q, setQ] = useState(''), [sug, setSug] = useState([])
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

  const agrega = (nuevas) => setLineas(ls => {
    const out = [...ls]
    nuevas.forEach(n => { const i = n.codigo ? out.findIndex(x => x.codigo.toUpperCase() === n.codigo.toUpperCase() && !x.peso && !n.peso) : -1
      if (i >= 0) out[i] = { ...out[i], cantidad: out[i].cantidad + n.cantidad }; else out.push({ importe: 0, ...n }) })
    return out
  })
  const cambia = (i, c) => setLineas(ls => ls.map((l, k) => k === i ? { ...l, cantidad: Math.max(1, parseFloat(c) || 1) } : l))
  const quita = (i) => setLineas(ls => ls.filter((_, k) => k !== i))
  const limpia = () => { setLineas([]); setMeta({}); setMoneda('MXN') }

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

  return (
    <div className="contenedor">
      <div className="titulo-pag">Pesos y Medidas</div>
      <div className="sub-pag">Peso, volumen y unidad recomendada, con el catálogo del sistema</div>
      {jefe && <div className="seg-ctl" style={{ marginBottom: 12 }}>
        <button className={vista === 'calc' ? 'activo' : ''} onClick={() => setVista('calc')}>Calculadora</button>
        <button className={vista === 'unidades' ? 'activo' : ''} onClick={() => setVista('unidades')}>Unidades de transporte</button>
      </div>}
      {vista === 'unidades' ? <Unidades toast={toast} /> : (
        <div style={{ display: 'grid', gridTemplateColumns: 'minmax(320px,1fr) minmax(320px,1fr)', gap: 14, alignItems: 'start' }}>
          <div className="panel">
            <div className="seg-ctl">
              {[['buscar', 'Buscar'], ['lista', 'Lista pegada'], ['xml', 'XML factura'], ['libre', 'Libre']].map(([k, t]) =>
                <button key={k} className={tab === k ? 'activo' : ''} onClick={() => setTab(k)}>{t}</button>)}
            </div>
            <div style={{ marginTop: 10 }}>
              {tab === 'buscar' && <>
                <input className="inp" placeholder="Código o descripción…" value={q} onChange={e => setQ(e.target.value)} />
                {sug.map(s => <div key={s.codigo} className="chip" style={{ display: 'flex', justifyContent: 'space-between', cursor: 'pointer', marginTop: 4 }}
                  onClick={() => { agrega([{ codigo: s.codigo, cantidad: 1 }]); setQ('') }}>
                  <span><b>{s.codigo}</b> {s.descripcion}</span><span>{s.peso ? nf(s.peso) + ' kg' : 'sin peso'}</span></div>)}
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
            </div>
            {meta['Folio factura'] && <div className="chip" style={{ marginTop: 10 }}>Factura {meta['Folio factura']} · {meta['Receptor']} · {moneda}</div>}
            <div className="lista-scroll" style={{ marginTop: 10, maxHeight: 420 }}>
              {!lineas.length && <div className="an-nota">Aún no hay artículos.</div>}
              {(res?.lineas || lineas.map((l, i) => ({ n: i + 1, codigo: l.codigo, cantidad: l.cantidad }))).map((f, i) => (
                <div key={i} style={{ display: 'flex', gap: 8, alignItems: 'center', padding: '6px 0', borderBottom: '1px solid #eee' }}>
                  <div style={{ flex: 1 }}>
                    <b>{f.codigo}</b> {f.estado === 'NEGADO' && <span className="chip chip-warn">No está en el catálogo</span>}
                    {f.sin_peso && <span className="chip chip-warn">Sin peso</span>}{f.sin_medidas && <span className="chip chip-warn">Sin medidas</span>}
                    <div className="an-nota">{f.descripcion}{f.peso_total != null && ` · ${nf(f.peso_total)} kg · ${f.m3_total} m³`}</div>
                  </div>
                  <input className="inp" type="number" min="1" style={{ width: 70 }} value={f.cantidad} onChange={e => cambia(i, e.target.value)} />
                  <button className="btn-sec" onClick={() => quita(i)}>×</button>
                </div>))}
            </div>
            {!!lineas.length && <div style={{ display: 'flex', gap: 8, marginTop: 10 }}>
              <button className="btn-principal" onClick={excel}>Exportar Excel (Carta Porte)</button>
              <button className="btn-sec" onClick={limpia}>Limpiar</button></div>}
          </div>

          <div className="panel">
            {!T ? <div className="an-nota">Agrega artículos para ver el resumen.</div> : <>
              <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap' }}>
                <div><div className="an-nota">SKUs</div><b>{nf(T.skus)}</b></div>
                <div><div className="an-nota">Piezas</div><b>{nf(T.piezas)}</b></div>
                <div><div className="an-nota">Peso (kg)</div><b>{nf(T.peso)}</b></div>
                <div><div className="an-nota">Volumen (m³)</div><b>{T.m3}</b></div>
                {T.valor > 0 && <div><div className="an-nota">Valor ({T.moneda})</div><b>{nf(T.valor)}</b></div>}
              </div>
              {!!res.negados.length && <div className="ov-aviso" style={{ marginTop: 10 }}>{res.negados.length} negado(s): {res.negados.join(', ')}. No suman peso ni volumen; su importe sí va al valor total.</div>}
              {!!res.sin_dato.length && <div className="ov-aviso" style={{ marginTop: 10 }}>Sin peso o medidas en el catálogo: {res.sin_dato.join(', ')}. El resultado puede quedar corto.</div>}
              <div className="sub-pag" style={{ marginTop: 14 }}>Recomendación de unidad</div>
              {!res.unidades.length ? <div className="an-nota">No hay unidades capturadas{jefe ? ' — captúralas en “Unidades de transporte”.' : '; pídele a la jefatura que las capture.'}</div> :
                <table className="tabla"><thead><tr><th>Unidad</th><th>Peso</th><th>Volumen</th><th>Estado</th></tr></thead><tbody>
                  {res.unidades.map((e, i) => <tr key={e.unidad.id} style={i === res.recomendada ? { background: '#eef7ee' } : undefined}>
                    <td>{e.unidad.nombre}{i === res.recomendada && <span className="chip chip-raiker" style={{ marginLeft: 6 }}>Recomendada</span>}
                      <div className="an-nota">{nf(e.unidad.peso_max_kg)} kg · {e.unidad.vol_disp_m3} m³</div></td>
                    <td>{Math.round(e.uso_peso * 100)}%</td><td>{Math.round(e.uso_vol * 100)}%</td>
                    <td>{{ no: 'No cabe', justo: 'Justo', holgado: 'Holgado' }[e.estado]}{!!e.excedidas.length && i === res.recomendada && <div className="an-nota">Medidas excedidas: {e.excedidas.join(', ')}</div>}</td></tr>)}
                </tbody></table>}
              {res.recomendada == null && res.viajes && <div className="ov-aviso" style={{ marginTop: 8 }}>Excede todas las unidades: aprox. {res.viajes.n} viaje(s) en {res.viajes.unidad}.</div>}
            </>}
          </div>
        </div>)}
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
  const borra = (u) => window.confirm('¿Eliminar ' + u.nombre + '?') && api.calc.del('/unidades/' + u.id).then(carga).catch(e => toast?.(e.message, 'error'))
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
