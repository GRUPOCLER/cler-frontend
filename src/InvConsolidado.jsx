// Consolidado de varios conteos (por ejemplo uno por nave) en un solo reporte, y panel "Por acomodar (Exis)". Solo lectura.
import { useEffect, useState } from 'react'
import * as api from './api'
import { nf } from './util'
import { fh, dinero, Ayuda } from './InvUI'
import Sociedades from './InvSociedades'
import { Modal } from './ControlOV'

const inv = api.inv
function Kpi({ t, v, n }) { return <div className="inv-kpi"><div className="inv-kpi-t">{t}</div><div className="inv-kpi-v">{v}</div>{n && <div className="inv-kpi-n">{n}</div>}</div> }

// Productos que estan fisicamente contados pero que Odoo todavia tiene en Exis (sin ubicacion cargada)
export function PorAcomodar({ r }) {
  const pa = r.por_acomodar
  const [ver, setVer] = useState(false)
  if (!pa || (!pa.productos && !pa.exis_sin_cubrir_total)) return null
  return (
    <div className="panel">
      <div className="panel-titulo">Por acomodar en Odoo (producto contado que Odoo aun tiene en Exis)</div>
      <div className="sub-pag">{pa.productos > 0
        ? <>{pa.productos} productos por {dinero(pa.valor)} ya estan fisicamente en una ubicacion pero en Odoo siguen en Exis. No son un sobrante real: falta cargarles ubicacion. Sobrante real (despues de esto): {dinero(pa.sobrante_real_valor)}.</>
        : 'Ningun sobrante coincide con lo que Odoo tiene en Exis.'}</div>
      {pa.productos > 0 && <div className="lista-scroll"><table className="tabla"><thead><tr><th>Clave</th><th>Descripcion</th><th>En Exis</th><th>Sobrante contado</th><th>Por acomodar</th><th>Sobrante real</th><th>Valor</th></tr></thead>
        <tbody>{pa.detalle.map(x => <tr key={x.producto} style={{ cursor: 'default' }}><td><b>{x.producto}</b></td><td>{x.descripcion}</td><td>{nf(x.exis)}</td><td>{nf(x.sobrante_fisico)}</td><td>{nf(x.por_acomodar)}</td><td>{nf(x.sobrante_real)}</td><td>{dinero(x.valor)}</td></tr>)}</tbody></table></div>}
      {pa.exis_sin_cubrir_total > 0 && <div className="sub-pag" style={{ marginTop: 8 }}>En Exis hay {pa.exis_sin_cubrir_total} productos que no se encontraron fisicamente en lo contado (informativo; puede ser mercancia aun no contada). <button className="btn-sec" onClick={() => setVer(!ver)}>{ver ? 'Ocultar' : 'Ver lista'}</button></div>}
      {ver && <div className="lista-scroll"><table className="tabla"><thead><tr><th>Clave</th><th>Descripcion</th><th>En Exis sin contraparte</th></tr></thead>
        <tbody>{pa.exis_sin_cubrir.map(x => <tr key={x.producto} style={{ cursor: 'default' }}><td><b>{x.producto}</b></td><td>{x.descripcion}</td><td>{nf(x.exis)}</td></tr>)}</tbody></table></div>}
    </div>
  )
}

export default function Consolidado({ ids, toast, onClose, onCreado }) {
  const q = ids.join(',')
  const [r, setR] = useState(null)
  const [an, setAn] = useState(null)
  const [solo, setSolo] = useState(true)
  const [lim, setLim] = useState(300)
  const [busca, setBusca] = useState('')
  const [crea, setCrea] = useState(false)
  const [ocupado, setOcupado] = useState(false)
  const [nombre, setNombre] = useState('')
  useEffect(() => {
    setR(null)
    inv.get(`/consolidado/final?ids=${encodeURIComponent(q)}`).then(setR).catch(e => { toast(e.message, 'error'); onClose() })
    inv.get(`/consolidado/analisis?ids=${encodeURIComponent(q)}`).then(setAn).catch(() => {})
  }, [q]) // eslint-disable-line
  if (!r) return <div className="cargando">Consolidando conteos...</div>
  const v = r.valor, cn = r.compensados, pa = r.por_acomodar
  const b = busca.trim().toLowerCase()
  const filas = r.inventario.filter(s => (!solo || Math.abs(s.diferencia) > 0.0001 || s.falt > 0 || s.sobr > 0) && (!b || (s.producto + ' ' + s.descripcion).toLowerCase().includes(b)))
  return (
    <>
      <div className="panel inv-no-print">
        <div className="inv-fila" style={{ justifyContent: 'space-between' }}>
          <div className="panel-titulo" style={{ margin: 0 }}>Consolidado de {ids.length} conteos</div>
          <div className="inv-fila">
            <button className="btn-sec" onClick={() => inv.xlsx(`/consolidado/resultados.xlsx?ids=${encodeURIComponent(q)}`, 'consolidado_inventario.xlsx').catch(e => toast(e.message, 'error'))}>Reporte completo (Excel)</button>
            <button className="btn-sec" onClick={() => inv.docx(`/consolidado/dictamen.docx?ids=${encodeURIComponent(q)}`, 'consolidado_dictamen.docx').catch(e => toast(e.message, 'error'))}>Dictamen (Word)</button>
            <button className="btn-principal" onClick={() => setCrea(true)}>Crear conteo consolidado (para ajustar y revisar)</button>
            <button className="btn-sec" onClick={onClose}>Volver a los conteos</button>
          </div>
        </div>
        <div className="sub-pag">Se calcula sobre la union de todas las ubicaciones. Lo que falta en una nave y sobra en otra se compensa por producto. Los conteos originales no se modifican.</div>
      </div>
      <div className="panel">
        <div className="panel-titulo">{r.conteo.nombre}</div>
        {r.avisos.length > 0 && r.avisos.map((a, i) => <div key={i} className="ov-aviso ov-aviso--warn">{a}</div>)}
        {r.sin_costo.length > 0 && <div className="ov-aviso ov-aviso--warn">{r.sin_costo.length} productos sin costo en Odoo: {r.sin_costo.slice(0, 12).join(', ')}</div>}
        <div className="inv-kpis">
          <Kpi t="Valor sistema" v={dinero(v.valor_sistema)} /><Kpi t="Valor contado" v={dinero(v.valor_contado)} />
          <Kpi t="Diferencia" v={dinero(v.diferencia)} n={`faltante ${dinero(v.faltante)} / sobrante ${dinero(v.sobrante)}`} />
          <Kpi t={<>Compensado entre ubicaciones <Ayuda k="ubic" /></>} v={dinero(cn.valor_compensado)} n={`${cn.productos} productos`} />
          <Kpi t={<>Faltante neto <Ayuda k="neto" /></>} v={dinero(cn.faltante_neto_valor)} /><Kpi t="Sobrante neto" v={dinero(cn.sobrante_neto_valor)} n={pa.disponible ? `por acomodar ${dinero(pa.valor)} - real ${dinero(pa.sobrante_real_valor)}` : null} />
        </div>
        {an && <div style={{ marginTop: 10 }}><b>{an.titular}</b></div>}
      </div>
      <div className="panel"><div className="panel-titulo">Por conteo (nave)</div>
        <table className="tabla"><thead><tr><th>Conteo</th><th>Estatus</th><th>Valor sistema</th><th>Valor contado</th><th>Faltante</th><th>Sobrante</th><th>Lineas con dif.</th></tr></thead>
          <tbody>{r.por_conteo.map(c => <tr key={c.id} style={{ cursor: 'default' }}><td><b>{c.nombre}</b><div className="sub-pag" style={{ margin: 0 }}>{c.id}</div></td><td>{c.estatus}</td><td>{dinero(c.valor_sistema)}</td><td>{dinero(c.valor_contado)}</td><td>{dinero(c.faltante)}</td><td>{dinero(c.sobrante)}</td><td>{c.lineas_dif}</td></tr>)}</tbody></table>
        <div className="sub-pag">Estos faltantes y sobrantes son por nave; el neto de arriba ya los compensa entre ubicaciones.</div>
      </div>
      <PorAcomodar r={r} />
      {crea && (
        <Modal titulo="Crear conteo consolidado" sub="Junta estos conteos en uno nuevo (copia de lo contado). Ahí haces todo lo de un conteo normal: revisar capturas, reconteos, comprometido, reconteo externo, movimientos de Odoo, reporte final y sociedades. Los conteos originales no se tocan." onClose={() => setCrea(false)}>
          <div className="inv-form">
            <label>Nombre (opcional)<input className="inp" value={nombre} onChange={e => setNombre(e.target.value)} /></label>
            <div className="sub-pag" style={{ margin: 0 }}>Conteos: {ids.join(', ')}. Los traspasos y decisiones que ya hayas capturado en esta vista no se copian: se vuelven a hacer en el consolidado.</div>
            <div className="inv-fila" style={{ justifyContent: 'flex-end' }}><button className="btn-sec" onClick={() => setCrea(false)}>Cancelar</button>
              <button className="btn-principal" disabled={ocupado} onClick={async () => { setOcupado(true); try { const c = await inv.post('/consolidado/crear', { ids, nombre }); toast('Consolidado creado: ' + c.id, 'ok'); onCreado && onCreado(c.id) } catch (e) { toast(e.message, 'error'); setOcupado(false) } }}>{ocupado ? 'Creando...' : 'Crear'}</button></div>
          </div>
        </Modal>)}
      <Sociedades ids={ids} toast={toast} />
      <div className="panel"><div className="panel-titulo">Por producto (suma de las naves)</div>
        <div className="inv-fila" style={{ marginBottom: 8 }}><input className="inp" placeholder="Buscar clave o descripcion" value={busca} onChange={e => setBusca(e.target.value)} />
          <label className="inv-chk"><input type="checkbox" checked={solo} onChange={e => setSolo(e.target.checked)} /> Solo con diferencia</label></div>
        <div className="lista-scroll"><table className="tabla"><thead><tr><th>Clave</th><th>Descripcion</th><th>Sistema</th><th>Contado</th><th>Dif.</th><th>Compensado <Ayuda k="ubic" /></th><th>Falt. neto</th><th>Sobr. neto</th><th>En Exis</th><th>Por acomodar</th><th>Sobr. real</th><th>Por nave (sist. / cont.)</th></tr></thead>
          <tbody>{filas.slice(0, lim).map(s => <tr key={s.producto} style={{ cursor: 'default' }}><td><b>{s.producto}</b></td><td>{s.descripcion}</td><td>{nf(s.sistema)}</td><td>{nf(s.contado)}</td><td>{nf(s.diferencia)}</td><td>{nf(s.compensado)}</td><td>{nf(s.falt_neto)}</td><td>{nf(s.sobr_neto)}</td><td>{s.exis ? nf(s.exis) : ''}</td><td>{s.por_acomodar ? nf(s.por_acomodar) : ''}</td><td>{nf(s.sobr_real)}</td>
            <td>{Object.entries(s.naves || {}).map(([i, n]) => <div key={i} className="sub-pag" style={{ margin: 0 }}>{i}: {nf(n.sistema)} / {nf(n.contado)}</div>)}</td></tr>)}</tbody></table></div>
        <div className="sub-pag" style={{ padding: '8px 0' }}>Mostrando {Math.min(lim, filas.length)} de {filas.length}{filas.length > lim && <> · <button type="button" className="btn-sec" onClick={() => setLim(lim + 500)}>Mostrar 500 mas</button> <button type="button" className="btn-sec" onClick={() => setLim(filas.length)}>Mostrar todos</button></>}</div>
      </div>
      <div className="sub-pag">{r.conteo.alcance}{r.conteo.fecha ? ' - ' + fh(r.conteo.fecha) : ''}</div>
    </>
  )
}
