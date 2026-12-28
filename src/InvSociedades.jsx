// Reporte por sociedad (multisociedades en un mismo almacen): resumen, compensacion, compensacion ENTRE sociedades, traspasos y no encontrados.
// Sirve para un conteo (id) o para varios consolidados (ids).
import { useEffect, useState, useCallback } from 'react'
import * as api from './api'
import { Modal } from './ControlOV'
import { nf } from './util'
import { fh, dinero, Ayuda } from './InvUI'

const inv = api.inv
const pct = (x) => (x === null || x === undefined ? '-' : (x * 100).toFixed(1) + '%')

function CargarCostos({ toast, onClose, onListo }) {
  const [arch, setArch] = useState(null), [hojas, setHojas] = useState(null), [hoja, setHoja] = useState(''), [err, setErr] = useState(''), [oc, setOc] = useState(false)
  const elige = async (e) => {
    const a = e.target.files && e.target.files[0]; setArch(a || null); setHojas(null); setHoja(''); setErr('')
    if (!a) return
    setOc(true)
    try { const r = await inv.archivo('/conteos-externos/hojas', a); setHojas(r.hojas); if (r.hojas.length === 1) setHoja(r.hojas[0].hoja); if (!r.hojas.length) setErr('No encontré hojas con encabezados de conteo.') } catch (x) { setErr(x.message) } finally { setOc(false) }
  }
  const sube = async () => {
    setOc(true); setErr('')
    try { const r = await inv.archivo('/conteos-externos/costos', arch, { hoja }); toast(`Costos cargados: ${r.costos_nuevos} nuevos (Odoo manda donde ya había costo)`, 'ok'); onListo() } catch (x) { setErr(x.message); setOc(false) }
  }
  return (
    <Modal titulo="Cargar costos desde un Excel" sub="Toma la columna de costo de una hoja de conteo (por ejemplo la de otra sociedad) y la guarda solo para los productos que Odoo no tiene costeados." onClose={onClose}>
      <div className="inv-form">
        <label>Archivo de Excel (.xlsx)<input className="inp" type="file" accept=".xlsx" onChange={elige} /></label>
        {hojas && hojas.length > 0 && <label>Hoja<select className="inp" value={hoja} onChange={e => setHoja(e.target.value)}><option value="">Elige la hoja</option>{hojas.map(h => <option key={h.hoja} value={h.hoja}>{h.hoja}</option>)}</select></label>}
        {err && <div className="inv-aviso" style={{ color: '#b91c1c' }}>{err}</div>}
        <div className="inv-fila" style={{ justifyContent: 'flex-end' }}><button className="btn-sec" onClick={onClose}>Cancelar</button><button className="btn-principal" disabled={oc || !arch || !hoja} onClick={sube}>{oc ? 'Leyendo...' : 'Cargar costos'}</button></div>
      </div>
    </Modal>
  )
}

function CargarSistema({ conteo, toast, onClose, onListo }) {
  const [modo, setModo] = useState('sap'), [agrega, setAgrega] = useState(false)
  const [arch, setArch] = useState(null), [hojas, setHojas] = useState(null), [hoja, setHoja] = useState(''), [err, setErr] = useState(''), [oc, setOc] = useState(false), [prev, setPrev] = useState(null)
  const sap = modo === 'sap'
  const lee = async (a, m) => {
    setHojas(null); setHoja(''); setErr(''); setPrev(null)
    if (!a) return
    setOc(true)
    try { const r = await inv.archivo(m === 'sap' ? '/existencias-sap/hojas' : '/conteos-externos/hojas', a); setHojas(r.hojas); if (r.hojas.length === 1) setHoja(r.hojas[0].hoja); if (!r.hojas.length) setErr(m === 'sap' ? 'No encontré hojas con una columna de clave y otra de existencia.' : 'No encontré hojas con encabezados de conteo.') } catch (x) { setErr(x.message) }
    setOc(false)
  }
  const elige = (e) => { const a = e.target.files && e.target.files[0]; setArch(a || null); lee(a, modo) }
  const cambiaModo = (m) => { setModo(m); lee(arch, m) }
  const manda = async (aplicar) => {
    setOc(true); setErr('')
    try {
      const campos = { hoja, aplicar: aplicar ? 'true' : 'false' }
      if (sap) campos.agregar_no_contados = agrega ? 'true' : 'false'
      const r = await inv.archivo(`/conteos/${conteo.id}/${sap ? 'sistema-sap' : 'sistema-archivo'}`, arch, campos)
      if (aplicar) { toast(`Sistema cargado: ${r.cambian} renglones actualizados${r.agregan ? ' y ' + r.agregan + ' agregados' : ''}`, 'ok'); onListo() } else setPrev(r)
    } catch (x) { setErr(x.message) }
    setOc(false)
  }
  return (
    <Modal titulo="Cargar el sistema de este conteo" sub={'Pone la existencia del sistema a ' + conteo.nombre + ' y a los consolidados que lo contienen. Lo contado no cambia.'} onClose={onClose}>
      <div className="inv-form">
        <label>De dónde sale<select className="inp" value={modo} onChange={e => cambiaModo(e.target.value)}><option value="sap">Reporte de existencias del sistema (SAP): clave y existencia</option><option value="hoja">Hoja de trabajo con la columna de stock</option></select></label>
        <label>Archivo de Excel (.xlsx)<input className="inp" type="file" accept=".xlsx" onChange={elige} /></label>
        {hojas && hojas.length > 0 && <label>Hoja<select className="inp" value={hoja} onChange={e => { setHoja(e.target.value); setPrev(null) }}><option value="">Elige la hoja</option>{hojas.map(h => <option key={h.hoja} value={h.hoja}>{h.hoja} ({nf(h.renglones)} renglones)</option>)}</select></label>}
        {sap && <label className="inv-fila" style={{ alignItems: 'center', gap: 8 }}><input type="checkbox" checked={agrega} onChange={e => { setAgrega(e.target.checked); setPrev(null) }} /> Agregar como faltante lo que tiene existencia y no se contó (un reporte puede traer todo el catálogo de la sociedad)</label>}
        {prev && sap && <div className="inv-aviso"><b>{nf(prev.cambian)}</b> renglones contados reciben su existencia del reporte ({nf(prev.en_reporte)} productos en el reporte). {nf(prev.no_contados)} productos con existencia no se contaron ({dinero(prev.valor_no_contados)}){agrega ? ': se agregan como faltante.' : ': no se agregan.'} Afecta a {prev.conteos.length} conteo(s).</div>}
        {prev && !sap && <div className="inv-aviso"><b>{nf(prev.cambian)}</b> renglones cambian su sistema y <b>{nf(prev.agregan)}</b> productos con sistema que no se contaron se agregan ({dinero(prev.valor_agregado)} como faltante). Afecta a {prev.conteos.length} conteo(s).</div>}
        {err && <div className="inv-aviso" style={{ color: '#b91c1c' }}>{err}</div>}
        <div className="inv-fila" style={{ justifyContent: 'flex-end' }}><button className="btn-sec" onClick={onClose}>Cancelar</button>
          {!prev ? <button className="btn-principal" disabled={oc || !arch || !hoja} onClick={() => manda(false)}>{oc ? 'Leyendo...' : 'Ver qué cambia'}</button> : <button className="btn-principal" disabled={oc} onClick={() => manda(true)}>{oc ? 'Cargando...' : 'Cargar el sistema'}</button>}</div>
      </div>
    </Modal>
  )
}

export default function Sociedades({ id, ids, toast }) {
  const lista = ids && ids.length > 1 ? ids : null
  const raiz = lista ? lista[0] : id
  const [d, setD] = useState(null)
  const [sel, setSel] = useState({})
  const [folio, setFolio] = useState('')
  const [conf, setConf] = useState(false)
  const [abierta, setAbierta] = useState('')
  const [marca, setMarca] = useState({ sociedad: '', productos: '', texto: '' })
  const [tr, setTr] = useState({ sociedad: '', tipo: 'entrada', producto: '', cantidad: '', folio: '', nota: '' })
  const [ocupado, setOcupado] = useState(false)
  const [costos, setCostos] = useState(false)
  const [sisCon, setSisCon] = useState(null)
  const cargar = useCallback(() => inv.get(lista ? `/consolidado/sociedades?ids=${encodeURIComponent(lista.join(','))}` : `/conteos/${raiz}/sociedades`).then(setD).catch(e => toast(e.message, 'error')), [lista?.join(','), raiz, toast]) // eslint-disable-line
  useEffect(() => { cargar() }, [cargar])
  if (!d) return <div className="cargando">Calculando por sociedad...</div>
  const act = async (fn, ok) => { setOcupado(true); try { await fn(); if (ok) toast(ok, 'ok'); await cargar() } catch (e) { toast(e.message, 'error') } finally { setOcupado(false) } }
  const sug = d.entre_sociedades.sugeridas
  const clave = (x) => x.producto + '|' + x.sociedad_sobrante + '|' + x.sociedad_faltante
  const elegidas = sug.filter(x => sel[clave(x)])
  const aplicar = () => act(async () => {
    await inv.post(`/conteos/${raiz}/sociedades/aplicar-compensacion`, { ids: lista || [raiz], folio, items: elegidas.map(x => ({ producto: x.producto, sociedad_sobrante: x.sociedad_sobrante, sociedad_faltante: x.sociedad_faltante, cantidad: x.cantidad })) })
    setSel({}); setFolio(''); setConf(false)
  }, 'Compensacion aplicada: quedo como traspaso entre sociedades')
  const opciones = [d.base, ...d.unidades.filter(u => u !== d.base)]
  return (
    <>
      {d.aviso && <div className="ov-aviso ov-aviso--warn">{d.aviso}</div>}
      {(d.avisos || []).map((a, i) => <div key={i} className="ov-aviso ov-aviso--warn">{a}</div>)}

      {(d.origenes || []).length > 0 && <div className="panel"><div className="panel-titulo">Sociedad de cada conteo importado</div>
        <div className="sub-pag">Lo que no tiene sociedad queda como «Pendiente por aclarar». Elige la de cada archivo importado: aplica a todos sus productos.</div>
        <div className="lista-scroll"><table className="tabla"><thead><tr><th>Conteo importado</th><th>Renglones</th><th>Sociedad</th><th>Sistema</th></tr></thead>
          <tbody>{d.origenes.map(o => <tr key={o.id} style={{ cursor: 'default' }}><td><b>{o.nombre}</b><div className="sub-pag" style={{ margin: 0 }}>{o.id}</div></td><td>{nf(o.renglones)}</td>
            <td><select className="inp" style={{ minHeight: 36 }} aria-label={'Sociedad de ' + o.nombre} value={o.sociedad} disabled={ocupado} onChange={e => act(() => inv.post(`/conteos/${o.id}/sociedad`, { sociedad: e.target.value }), 'Sociedad guardada')}>
              <option value="">Sin sociedad (pendiente por aclarar)</option>{d.unidades.map(u => <option key={u} value={u}>{u}</option>)}</select></td>
            <td><button className="btn-sec" disabled={ocupado} onClick={() => setSisCon(o)}>Cargar sistema</button></td></tr>)}</tbody></table></div>
      </div>}

      <div className="panel"><div className="panel-titulo">Resumen por sociedad (a costo)</div>
        <div className="sub-pag">Variación = absoluto / total del inventario; confiabilidad = 1 − variación. «Ajustado» descuenta los traspasos entre sociedades ya registrados.</div>
        <div className="lista-scroll"><table className="tabla"><thead><tr><th>Sociedad</th><th>Productos</th><th>Total inventario</th><th>Faltantes</th><th>Sobrantes</th><th>Absoluto</th><th>Variación</th><th>Confiabilidad</th><th>Traspasos ent. / sal.</th><th>Absoluto ajustado</th><th>Confiab. ajustada</th></tr></thead>
          <tbody>{d.sociedades.map(x => <tr key={x.sociedad} style={{ cursor: 'pointer' }} onClick={() => setAbierta(abierta === x.sociedad ? '' : x.sociedad)}>
            <td><b>{x.sociedad}</b>{x.es_base && <span className="chip" style={{ marginLeft: 6 }}>base</span>}{x.sociedad === 'Pendiente por aclarar' && <span className="chip chip-warn" style={{ marginLeft: 6 }}>sin sociedad</span>}{x.sin_costo.length > 0 && <div className="sub-pag" style={{ margin: 0, color: '#b45309' }}>{x.sin_costo.length} productos sin costo</div>}</td>
            <td>{nf(x.skus)}</td><td>{dinero(x.total_inventario)}</td><td>{dinero(x.faltantes)}</td><td>{dinero(x.sobrantes)}</td><td>{dinero(x.absoluto)}</td><td>{pct(x.variacion)}</td><td>{pct(x.confiabilidad)}</td>
            <td>{dinero(x.traspaso_entrada)} / {dinero(x.traspaso_salida)}</td><td>{dinero(x.absoluto_ajustado)}</td><td>{pct(x.confiabilidad_ajustada)}</td></tr>)}</tbody></table></div>
        <div className="sub-pag">Toca una sociedad para ver su compensación (sobrantes y faltantes) y los productos no encontrados en el sistema.</div>
      </div>

      <div className="panel"><div className="panel-titulo">Compensación entre sociedades <Ayuda k="soc" />{lista ? '' : ' (con un solo conteo no hay con quién compensar: consolida varios)'}</div>
        {sug.length === 0 ? <div className="sub-pag">No hay productos que sobren en una sociedad y falten en otra.</div> : <>
          <div className="sub-pag">El mismo producto sobra en una sociedad y falta en otra: la mercancía está físicamente en los almacenes contados. Al aplicar queda como traspaso (entrada en la que sobra, salida en la que falta) y ajusta ambos resúmenes. Total por compensar: <b>{dinero(d.entre_sociedades.total)}</b></div>
          <div className="lista-scroll"><table className="tabla"><thead><tr><th /><th>Producto</th><th>Sobra en</th><th>Falta en</th><th>Cantidad</th><th>Costo</th><th>Importe</th></tr></thead>
            <tbody>{sug.map(x => <tr key={clave(x)} style={{ cursor: 'default' }}><td><input type="checkbox" aria-label="Elegir" checked={!!sel[clave(x)]} onChange={e => setSel({ ...sel, [clave(x)]: e.target.checked })} /></td><td><b>{x.producto}</b><div className="sub-pag" style={{ margin: 0 }}>{x.descripcion}</div></td><td>{x.sociedad_sobrante}</td><td>{x.sociedad_faltante}</td><td>{nf(x.cantidad)}</td><td>{dinero(x.costo)}</td><td>{dinero(x.importe)}</td></tr>)}</tbody></table></div>
          <div className="inv-fila" style={{ marginTop: 8 }}>
            <button className="btn-sec" onClick={() => { const t = {}; sug.forEach(x => { t[clave(x)] = true }); setSel(t) }}>Elegir todas</button>
            <button className="btn-principal" disabled={!elegidas.length || ocupado} onClick={() => setConf(true)}>Aplicar compensación ({elegidas.length})</button>
          </div></>}
      </div>

      {abierta && d.sociedades.filter(x => x.sociedad === abierta).map(x => (
        <div className="panel" key={x.sociedad}><div className="panel-titulo">Compensación de inventario · {x.sociedad}</div>
          <div className="sub-pag">Compensado entre ubicaciones <Ayuda k="ubic" />: {dinero(x.compensado)} · Sobrantes {dinero(x.sobrantes)} · Faltantes {dinero(x.faltantes)}</div>
          <div className="inv-fila" style={{ alignItems: 'flex-start' }}>
            {[['Sobrantes', x.sobrantes_det], ['Faltantes', x.faltantes_det]].map(([t, f]) => (
              <div key={t} style={{ flex: 1, minWidth: 320 }}><b>{t}</b>
                <div className="lista-scroll"><table className="tabla"><thead><tr><th>Código</th><th>Descripción</th><th>P.U.</th><th>Dif.</th><th>Importe</th></tr></thead>
                  <tbody>{f.slice(0, 300).map(y => <tr key={y.codigo} style={{ cursor: 'default' }}><td><b>{y.codigo}</b></td><td>{y.descripcion}</td><td>{dinero(y.pu)}</td><td>{nf(y.diferencia)}</td><td>{dinero(y.importe)}</td></tr>)}</tbody></table></div>
                {f.length > 300 && <div className="sub-pag">Se muestran 300 de {f.length}; el Excel trae todos.</div>}</div>))}
          </div>
          <div style={{ marginTop: 10 }}><b>Productos no encontrados en el sistema</b> ({x.no_encontrados.length})
            {x.no_encontrados.length === 0 ? <div className="sub-pag">Ninguno.</div> : <div className="lista-scroll"><table className="tabla"><thead><tr><th>Código</th><th>Descripción</th><th>Cantidad</th><th>Ubicación(es)</th></tr></thead>
              <tbody>{x.no_encontrados.slice(0, 300).map(y => <tr key={y.codigo} style={{ cursor: 'default' }}><td><b>{y.codigo}</b></td><td>{y.descripcion}</td><td>{nf(y.cantidad)}</td><td>{y.ubicacion}</td></tr>)}</tbody></table></div>}</div>
        </div>))}

      <div className="panel"><div className="panel-titulo">Traspasos entre sociedades</div>
        <div className="sub-pag">Explican un sobrante (entrada) o un faltante (salida) de una sociedad. Importe = cantidad × costo.</div>
        {d.traspasos.length > 0 && <div className="lista-scroll"><table className="tabla"><thead><tr><th>Sociedad</th><th>Tipo</th><th>Producto</th><th>Cant.</th><th>Importe</th><th>Folio</th><th>Nota</th><th>Registró</th><th /></tr></thead>
          <tbody>{d.traspasos.map(t => <tr key={t.id} style={{ cursor: 'default' }}><td>{t.sociedad}</td><td>{t.tipo}</td><td><b>{t.producto}</b></td><td>{nf(t.cantidad)}</td><td>{dinero(t.importe)}</td><td>{t.folio}</td><td>{t.nota}</td><td>{t.creado_por}<div className="sub-pag" style={{ margin: 0 }}>{fh(t.fecha)}</div></td>
            <td><button className="btn-sec" disabled={ocupado} onClick={() => act(() => inv.post(`/conteos/${t.id_conteo || raiz}/traspasos/${t.id}/quitar`, {}), 'Traspaso quitado')}>Quitar</button></td></tr>)}</tbody></table></div>}
        <div className="inv-fila" style={{ marginTop: 8, flexWrap: 'wrap' }}>
          <select className="inp" aria-label="Sociedad" value={tr.sociedad} onChange={e => setTr({ ...tr, sociedad: e.target.value })}><option value="">Sociedad ({d.base})</option>{opciones.map(o => <option key={o} value={o}>{o}</option>)}</select>
          <select className="inp" aria-label="Tipo" value={tr.tipo} onChange={e => setTr({ ...tr, tipo: e.target.value })}><option value="entrada">Entrada (explica sobrante)</option><option value="salida">Salida (explica faltante)</option></select>
          <input className="inp" placeholder="Producto" value={tr.producto} onChange={e => setTr({ ...tr, producto: e.target.value })} />
          <input className="inp inv-cant" type="number" min="0" placeholder="Cantidad" value={tr.cantidad} onChange={e => setTr({ ...tr, cantidad: e.target.value })} />
          <input className="inp" placeholder="Folio de traspaso" value={tr.folio} onChange={e => setTr({ ...tr, folio: e.target.value })} />
          <button className="btn-principal" disabled={ocupado || !tr.producto || !(Number(tr.cantidad) > 0)} onClick={() => act(async () => { await inv.post(`/conteos/${raiz}/traspasos`, { ...tr, cantidad: Number(tr.cantidad), sociedad: tr.sociedad || d.base }); setTr({ ...tr, producto: '', cantidad: '', folio: '' }) }, 'Traspaso registrado')}>Agregar traspaso</button>
        </div>
      </div>

      <div className="panel"><div className="panel-titulo">Costos de las hojas importadas</div>
        <div className="sub-pag">Los productos sin costo en Odoo no suman a la diferencia. Si la hoja de la otra sociedad trae el costo, cárgalo aquí (Odoo manda donde ya hay costo).</div>
        <button className="btn-sec" onClick={() => setCostos(true)}>Cargar costos desde un Excel</button>
        {sisCon && <CargarSistema conteo={sisCon} toast={toast} onClose={() => setSisCon(null)} onListo={() => { setSisCon(null); cargar() }} />}
        {costos && <CargarCostos toast={toast} onClose={() => setCostos(false)} onListo={() => { setCostos(false); cargar() }} />}
      </div>

      <div className="panel"><div className="panel-titulo">Marcar la sociedad de los productos</div>
        <div className="sub-pag">Se guarda en «Otras unidades de negocio» y vale para todos los conteos. Lo que viene de Odoo cuenta como {d.base}; lo importado trae su sociedad y, si no la trae, queda como «Pendiente por aclarar» hasta que la marques aquí o se la pongas al conteo.</div>
        <div className="inv-fila" style={{ alignItems: 'flex-start', flexWrap: 'wrap' }}>
          <div style={{ flex: 1, minWidth: 280 }}><b>Una sociedad para varias claves</b>
            <select className="inp" aria-label="Sociedad a marcar" value={marca.sociedad} onChange={e => setMarca({ ...marca, sociedad: e.target.value })}><option value="">Elige la sociedad</option>{d.unidades.map(o => <option key={o} value={o}>{o}</option>)}</select>
            <textarea className="inp" rows={4} placeholder="Una clave por línea" value={marca.productos} onChange={e => setMarca({ ...marca, productos: e.target.value })} />
            <button className="btn-sec" disabled={ocupado || !marca.sociedad || !marca.productos.trim()} onClick={() => act(async () => { const r = await inv.post(`/conteos/${raiz}/sociedades/asignar`, { sociedad: marca.sociedad, productos: marca.productos }); setMarca({ ...marca, productos: '' }); toast(r.asignados + ' productos marcados', 'ok') })}>Marcar</button></div>
          <div style={{ flex: 1, minWidth: 280 }}><b>Pegar columnas desde Excel</b>
            <textarea className="inp" rows={5} placeholder="clave [tab] sociedad" value={marca.texto} onChange={e => setMarca({ ...marca, texto: e.target.value })} />
            <button className="btn-sec" disabled={ocupado || !marca.texto.trim()} onClick={() => act(async () => { const r = await inv.post(`/conteos/${raiz}/sociedades/asignar`, { texto: marca.texto }); setMarca({ ...marca, texto: '' }); toast(r.asignados + ' productos marcados', 'ok') })}>Cargar</button></div>
          {!lista && <div style={{ flex: 1, minWidth: 240 }}><b>Sociedad de este conteo</b>
            <select className="inp" aria-label="Sociedad del conteo" defaultValue="" onChange={e => act(() => inv.post(`/conteos/${raiz}/sociedad`, { sociedad: e.target.value }), 'Sociedad del conteo guardada')}><option value="">{d.base} (base)</option>{d.unidades.filter(o => o !== d.base).map(o => <option key={o} value={o}>{o}</option>)}</select></div>}
        </div>
      </div>

      {conf && (
        <Modal titulo="Aplicar compensación entre sociedades" sub="Queda registrada como traspaso entre sociedades. Odoo no se modifica: el traspaso real se hace en el sistema." onClose={() => setConf(false)}>
          <div className="inv-form">
            <div className="lista-scroll"><table className="tabla"><tbody>{elegidas.map(x => <tr key={clave(x)} style={{ cursor: 'default' }}><td><b>{x.producto}</b></td><td>{x.sociedad_faltante} → {x.sociedad_sobrante}</td><td>{nf(x.cantidad)}</td><td>{dinero(x.importe)}</td></tr>)}</tbody></table></div>
            <label>Folio de traspaso (opcional)<input className="inp" value={folio} onChange={e => setFolio(e.target.value)} /></label>
            <div className="inv-fila" style={{ justifyContent: 'flex-end' }}><button className="btn-sec" onClick={() => setConf(false)}>Cancelar</button><button className="btn-principal" disabled={ocupado} onClick={aplicar}>Aplicar</button></div>
          </div>
        </Modal>)}
    </>
  )
}
