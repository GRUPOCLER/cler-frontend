// Herramientas del gestor de un conteo: reportes, reconteo, revision de capturas, movimientos de Odoo, comprometido, reconteo externo,
// reporte final con firmas e informe imprimible, y comparacion entre conteos. Odoo solo se lee.
import { confirmar } from './Confirmar.jsx'
import { useEffect, useState, useCallback } from 'react'
import * as api from './api'
import { Modal } from './ControlOV'
import { nf } from './util'
import { fh, dinero, Ayuda, ubicTxt, irA } from './InvUI'
import Sankey from './InvSankey'
import { PorAcomodar } from './InvConsolidado'
import Informes from './InvInformes'
import Sociedades from './InvSociedades'
import SkusSociedad from './InvSkus'

const inv = api.inv
const SEC = [['reporte', 'Resumen'], ['skus', 'SKUs con diferencia'], ['reconteo', 'Reconteo'], ['capturas', 'Revisar capturas'], ['mov', 'Movimientos de Odoo'], ['comp', 'Comprometido'], ['sku', 'Reconteo externo'], ['soc', 'Sociedades'], ['final', 'Reporte final'], ['informes', 'Informes (PDF)'], ['comparar', 'Comparar con otro conteo'], ['desemp', 'Desempeño del equipo'], ['historial', 'Historial'], ['respaldos', 'Respaldos y cortes']]
// Etapas del trabajo: cada una agrupa las secciones que se usan en ese momento
const ETAPAS = [
  ['revisar', 'Revisar', 'Qué se contó y dónde hay diferencias', ['reporte', 'skus', 'reconteo', 'capturas', 'mov']],
  ['ajustar', 'Ajustar', 'Descontar lo comprometido y compensar entre sociedades', ['comp', 'sku', 'soc']],
  ['dictaminar', 'Dictaminar', 'Cifras finales para firmar y entregar', ['final', 'informes']],
  ['archivo', 'Control y archivo', 'Comparar, medir al equipo y guardar respaldos', ['comparar', 'desemp', 'historial', 'respaldos']],
]
const RES_TXT = { requiere_reconteo: 'Pide otro reconteo', discrepancia: 'Decide el supervisor', pendiente: 'Pendiente de contar', confirmada: 'Confirmada', error_conteo: 'Error del conteo original', decidida: 'Decidida', cuadra_mov: 'Cuadra con movimientos', cuadra: 'Cuadra', sin_reconteo: 'Sin reconteo' }
const MOV_TXT = { explicada: 'Explicada', parcial: 'Parcial', sin_explicar: 'Sin explicar', mal_surtido: 'Mal surtido', mal_surtido_parcial: 'Mal surtido parcial' }
const RECO_TXT = { cuadra: 'Cuadra con el sistema', cuadra_mov: 'Cuadra con movimientos', confirma: 'Confirma el conteo', se_acerca: 'Se acerca al sistema', se_aleja: 'Se aleja del sistema', sin_sistema: 'Sin existencia en sistema', sin_reconteo: 'Con diferencia, sin reconteo', fuera_conteo: 'Fuera del conteo', cuadrado: 'Sin diferencia' }
const COM_TXT = { cuadra: 'Cuadra con el faltante', parcial: 'Cubre parte', excede: 'Mayor que el faltante', sin_faltante: 'Sin faltante', fuera_conteo: 'Fuera del conteo' }

const quienEs = () => { try { const u = JSON.parse(localStorage.getItem('cler_user') || '{}'); return u.nombre || u.usuario || 'Administrador' } catch { return 'Administrador' } }
function Kpi({ t, v, n }) { return <div className="inv-kpi"><div className="inv-kpi-t">{t}</div><div className="inv-kpi-v">{v}</div>{n && <div className="inv-kpi-n">{n}</div>}</div> }
const Avisos = ({ l }) => (l || []).map((a, i) => <div key={i} className="ov-aviso ov-aviso--warn">{a}</div>)
const Num = ({ v }) => <span className={v < 0 ? 'inv-neg' : v > 0 ? 'inv-sob' : ''}>{nf(v)}</span>

// ---------- Resumen ----------
function Resumen({ id, toast }) {
  const [r, setR] = useState(null)
  useEffect(() => { inv.get(`/conteos/${id}/reporte`).then(setR).catch(e => toast(e.message, 'error')) }, [id, toast])
  if (!r) return <div className="cargando">Calculando...</div>
  const s = r.resumen
  return (
    <>
      <div className="inv-kpis">
        <Kpi t="Avance" v={s.avance_pct + '%'} n={`${s.contadas} de ${s.ubicaciones}`} />
        <Kpi t="Exactitud por ubicacion" v={s.exactitud_ubicacion_pct === null ? '-' : s.exactitud_ubicacion_pct + '%'} n={`${s.ubicaciones_con_diferencia} con diferencia`} />
        <Kpi t="Exactitud por pieza" v={s.exactitud_pieza_pct === null ? '-' : s.exactitud_pieza_pct + '%'} n={`faltan ${nf(s.faltante_unidades)} / sobran ${nf(s.sobrante_unidades)}`} />
        <Kpi t="Valor faltante" v={s.con_costos ? dinero(s.valor_faltante) : '-'} n={s.con_costos ? 'sobrante ' + dinero(s.valor_sobrante) : 'sin costos: actualiza en Reporte final'} />
      </div>
      <div className="panel">
        <div className="inv-fila" style={{ justifyContent: 'space-between' }}><div className="panel-titulo" style={{ margin: 0 }}>Diferencias ({r.diferencias.length})</div>
          <div className="inv-fila"><button className="btn-principal" onClick={() => inv.xlsx(`/conteos/${id}/resultados.xlsx`, `${id}_resultados.xlsx`).catch(e => toast(e.message, 'error'))}>Reporte completo (Excel)</button><button className="btn-sec" onClick={() => inv.csv(`/conteos/${id}/reporte/csv`)}>CSV diferencias</button><button className="btn-sec" onClick={() => inv.csv(`/conteos/${id}/reporte/csv?todas=true`)}>CSV completo</button><button className="btn-sec" onClick={() => inv.csv(`/conteos/${id}/totales-sku/csv`)}>CSV por SKU</button></div></div>
        <div className="lista-scroll"><table className="tabla"><thead><tr><th>Ubicacion</th><th>Clave</th><th>Sistema</th><th>Contado</th><th>Dif.</th><th>Valor</th><th>Contado por</th></tr></thead>
          <tbody>{r.diferencias.map((d, i) => <tr key={i} style={{ cursor: 'default' }}><td>{d.codigo}</td><td><b>{d.producto}</b>{d.inesperado && <span className="chip chip-warn" style={{ marginLeft: 6 }}>no esperado</span>}<div className="sub-pag" style={{ margin: 0 }}>{d.descripcion}</div></td><td>{nf(d.esperado)}</td><td>{nf(d.contado)}</td><td><Num v={d.diferencia} /></td><td>{s.con_costos ? dinero(d.valor) : '-'}</td><td>{d.contado_por}</td></tr>)}</tbody></table></div>
      </div>
      <div className="panel"><div className="panel-titulo">Por auditor</div>
        <table className="tabla"><thead><tr><th>Auditor</th><th>Asignadas</th><th>Contadas</th><th>Con diferencia</th></tr></thead><tbody>{r.por_asignado.map(a => <tr key={a.usuario} style={{ cursor: 'default' }}><td>{a.usuario}</td><td>{a.asignadas}</td><td>{a.contadas}</td><td>{a.con_diferencia}</td></tr>)}</tbody></table></div>
      {r.minutos_pausado > 0 && <div className="sub-pag">Tiempo total en pausa: {r.minutos_pausado} min.</div>}
    </>
  )
}

// ---------- Reconteo ----------
function Reconteo({ id, toast, onCambio }) {
  const [cand, setCand] = useState(null)
  const [seg, setSeg] = useState(null)
  const [us, setUs] = useState([])
  const [sel, setSel] = useState({})
  const [quien, setQuien] = useState('')
  const [modo, setModo] = useState('ciego')
  const [prod, setProd] = useState('')
  const [todas, setTodas] = useState(false)
  const [recont, setRecont] = useState(false)
  const [ubq, setUbq] = useState('')
  const [forzar, setForzar] = useState(null)
  const [dec, setDec] = useState(null)
  const [canc, setCanc] = useState(null)
  const cargar = useCallback(async () => {
    try { const [c, s] = await Promise.all([inv.get(`/conteos/${id}/reconteo/candidatos?producto=${encodeURIComponent(prod)}&todas=${todas}&recontadas=${recont}&ubicacion=${encodeURIComponent(ubq)}`), inv.get(`/conteos/${id}/reconteo/seguimiento`)]); setCand(c); setSeg(s) } catch (e) { toast(e.message, 'error') }
  }, [id, prod, todas, recont, ubq, toast])
  useEffect(() => { cargar(); inv.get('/usuarios').then(setUs).catch(() => {}) }, [cargar])
  const crear = async (forz) => {
    const codigos = Object.keys(sel).filter(k => sel[k])
    try { const r = await inv.post(`/conteos/${id}/reconteo`, { codigos, email: quien, modo, forzar: forz }); toast(`${r.ubicaciones} ubicaciones a reconteo`, 'ok'); setSel({}); setForzar(null); cargar(); onCambio() }
    catch (e) { if (e.message.startsWith('REPETIDO')) setForzar(e.message); else toast(e.message, 'error') }
  }
  if (!cand || !seg) return <div className="cargando">Cargando...</div>
  const elegibles = cand.ubicaciones.filter(u => !u.en_reconteo)
  return (
    <>
      <div className="panel">
        <div className="panel-titulo">Elegir ubicaciones para recontar</div>
        <div className="sub-pag">Lo recuenta otra persona; “a ciegas” no ve la cuenta anterior.</div>
        <div className="inv-fila">
          <label className="inv-chk"><input type="checkbox" checked={todas} onChange={e => { setTodas(e.target.checked); setSel({}) }} /> Todas las ubicaciones contadas (no solo con diferencia)</label>
          <label className="inv-chk"><input type="checkbox" checked={recont} onChange={e => { setRecont(e.target.checked); setSel({}) }} /> Mostrar tambien las ya recontadas</label>
          <input className="inp" placeholder="Buscar ubicacion" value={ubq} onChange={e => setUbq(e.target.value)} />
          <input className="inp" placeholder="Buscar por producto (opcional)" value={prod} onChange={e => setProd(e.target.value)} />
          <select className="inp" value={quien} onChange={e => setQuien(e.target.value)}><option value="">Sin asignar</option>{us.map(u => <option key={u.usuario} value={u.usuario}>{u.nombre}</option>)}</select>
          <select className="inp" value={modo} onChange={e => setModo(e.target.value)}><option value="ciego">A ciegas</option><option value="previo">Viendo la cuenta previa</option></select>
          {(todas || recont) && elegibles.length > 0 && <button className="btn-sec" onClick={() => setSel(Object.fromEntries(elegibles.filter(u => u.pide_reconteo).map(u => [u.codigo, true])))}>Marcar visibles</button>}
          <button className="btn-principal" disabled={!Object.values(sel).some(Boolean)} onClick={() => crear(false)}>Mandar a reconteo</button>
        </div>
        <div className="lista-scroll"><table className="tabla"><thead><tr><th style={{ width: 40 }} /><th>Ubicacion</th><th>Lineas con dif.</th><th>Unidades</th><th>%</th><th>Detalle</th></tr></thead>
          <tbody>{elegibles.map(u => (
            <tr key={u.codigo} style={{ cursor: 'default' }}><td><input type="checkbox" aria-label={'Elegir ' + u.codigo} checked={!!sel[u.codigo]} onChange={e => setSel(s => ({ ...s, [u.codigo]: e.target.checked }))} /></td>
              <td><b>{u.codigo}</b><div className="sub-pag" style={{ margin: 0 }}>Ronda {u.ronda}{u.motivo ? ' - ' + u.motivo : ''}</div></td><td>{u.lineas_dif}</td><td>{nf(u.unidades_dif)}</td><td>{u.pct === null ? '-' : u.pct + '%'}</td>
              <td>{(u.lineas.length ? u.lineas : []).map(l => `${l.producto} ${l.esperado}/${l.contado === null ? '-' : l.contado}`).join(', ')}</td></tr>))}</tbody></table></div>
        {elegibles.length === 0 && <div className="sub-pag">{todas ? 'No hay ubicaciones contadas.' : 'No hay ubicaciones con diferencia pendientes de reconteo. Las ya recontadas y confirmadas no se vuelven a ofrecer (activa «Mostrar tambien las ya recontadas» para verlas).'}</div>}
      </div>
      <div className="panel">
        <div className="inv-fila" style={{ justifyContent: 'space-between' }}><div className="panel-titulo" style={{ margin: 0 }}>Seguimiento de reconteos</div>
          <div className="inv-fila"><button className="btn-sec" onClick={() => inv.csv(`/conteos/${id}/reconteo/historial/csv`)}>Historial CSV</button>{seg.ubicaciones.length > 0 && <button className="btn-sec" onClick={() => setCanc(true)}>Cancelar reconteos</button>}</div></div>
        <Avisos l={seg.aviso_mov ? [seg.aviso_mov] : []} />
        <div className="inv-chips">{Object.entries(seg.cuenta).map(([k, n]) => <span key={k} className="chip">{RES_TXT[k]}: {n}</span>)}</div>
        {seg.ubicaciones.length === 0 ? <div className="sub-pag" style={{ marginTop: 10 }}>Aun no hay reconteos.</div> : seg.ubicaciones.map(o => (
          <div key={o.codigo} className="inv-prod"><div><b>{o.codigo}</b> - {o.estado === 'reconteo' ? `en reconteo (ronda ${o.ronda}) ${o.asignado_a ? 'asignado a ' + o.asignado_a : 'sin asignar'}` : `ronda ${o.ronda}`}</div>
            <table className="tabla"><thead><tr><th>Clave</th><th>Sistema</th><th>Cuentas</th><th>Resultado</th><th /></tr></thead>
              <tbody>{o.lineas.map(l => <tr key={l.producto} style={{ cursor: 'default' }}><td><b>{l.producto}</b></td><td>{nf(l.esperado)}</td><td>{l.final ? `Final ${nf(l.final.valor)}` : l.rondas.map(r => `${r.ronda}: ${nf(r.contado)}`).join(' / ') || '-'}</td>
                <td>{RES_TXT[l.resultado]}<div className="sub-pag" style={{ margin: 0 }}>{l.nota}</div></td>
                <td>{o.estado === 'contada' && <button className="btn-sec" onClick={() => setDec({ codigo: o.codigo, producto: l.producto, valor: l.rondas.length ? String(l.rondas[l.rondas.length - 1].contado) : '', nota: '' })}>Decidir valor</button>}</td></tr>)}</tbody></table></div>
        ))}
        {seg.anulados.length > 0 && <div className="sub-pag">Reconteos cancelados (quedan en el registro): {seg.anulados.map(a => `${a.codigo} (${a.por}: ${a.motivo})`).join('; ')}</div>}
      </div>
      {forzar && <Modal titulo="Misma persona" onClose={() => setForzar(null)}><div style={{ marginBottom: 14 }}>{forzar}</div><div className="inv-fila" style={{ justifyContent: 'flex-end' }}><button className="btn-sec" onClick={() => setForzar(null)}>Elegir a otra persona</button><button className="btn-principal" onClick={() => crear(true)}>Forzar de todos modos</button></div></Modal>}
      {dec && <Modal titulo={`Valor final: ${dec.producto}`} sub={`${dec.codigo}. Este valor es el que usan los reportes.`} onClose={() => setDec(null)}>
        <div className="inv-form"><label>Cantidad final<input className="inp" type="number" min="0" value={dec.valor} onChange={e => setDec({ ...dec, valor: e.target.value })} /></label>
          <label>Nota<input className="inp" value={dec.nota} onChange={e => setDec({ ...dec, nota: e.target.value })} /></label>
          <div className="inv-fila" style={{ justifyContent: 'flex-end' }}><button className="btn-sec" onClick={() => setDec(null)}>Cancelar</button><button className="btn-principal" disabled={dec.valor === ''} onClick={async () => { try { await inv.post(`/conteos/${id}/reconteo/decidir`, { ...dec, valor: Number(dec.valor) }); setDec(null); cargar(); onCambio() } catch (e) { toast(e.message, 'error') } }}>Guardar decision</button></div></div></Modal>}
      {canc && <Modal titulo="Cancelar reconteos" sub="Las ubicaciones vuelven a su conteo original. Las cuentas canceladas se conservan como anuladas." onClose={() => setCanc(null)}>
        <div className="inv-form"><label>Motivo (obligatorio)<input className="inp" value={canc === true ? '' : canc} onChange={e => setCanc(e.target.value || true)} /></label>
          <div className="inv-fila" style={{ justifyContent: 'flex-end' }}><button className="btn-sec" onClick={() => setCanc(null)}>Cerrar</button><button className="btn-principal" disabled={typeof canc !== 'string' || canc.trim().length < 3} onClick={async () => { try { const r = await inv.post(`/conteos/${id}/reconteo/cancelar`, { todos: true, motivo: canc }); toast(r.ubicaciones + ' reconteos cancelados', 'ok'); setCanc(null); cargar(); onCambio() } catch (e) { toast(e.message, 'error') } }}>Cancelar todos los reconteos</button></div></div></Modal>}
    </>
  )
}

// ---------- Revisar capturas ----------
function Capturas({ id, toast, onCambio }) {
  const [v, setV] = useState(null)
  const [esp, setEsp] = useState(null)
  const [nu, setNu] = useState({})
  const cargar = useCallback(() => inv.get(`/conteos/${id}/capturas/validar`).then(setV).catch(e => toast(e.message, 'error')), [id, toast])
  useEffect(() => { cargar() }, [cargar])
  const [cl, setCl] = useState(null)
  const [sel, setSel] = useState({})
  const cargaCl = useCallback(() => inv.get(`/conteos/${id}/claves/propuestas`).then(x => { setCl(x); setSel(Object.fromEntries(x.propuestas.filter(p => p.tipo === 'formato').map(p => [p.de, true]))) }).catch(e => toast(e.message, 'error')), [id, toast])
  useEffect(() => { cargaCl() }, [cargaCl])
  const fusionaClaves = async () => {
    const items = cl.propuestas.filter(p => sel[p.de]).map(p => ({ de: p.de, a: p.a }))
    if (!items.length) return toast('Elige al menos una clave', 'error')
    if (!(await confirmar({ titulo: 'Corregir claves', mensaje: `Se corregirán ${items.length} claves en todo el conteo (se guarda antes un respaldo automático). ¿Continuar?`, textoConfirmar: 'Corregir' }))) return
    try { const r = await inv.post(`/conteos/${id}/claves/fusionar`, { items }); toast(`${r.fusionadas.length} claves corregidas. Respaldo previo ${r.respaldo_previo}`, 'ok'); cargaCl(); cargar(); onCambio && onCambio() } catch (e) { toast(e.message, 'error') }
  }
  const resolver = async (h, accion) => {
    const k = h.codigo + h.producto
    try { await inv.post(`/conteos/${id}/capturas/resolver`, { items: [{ codigo: h.codigo, producto: h.producto, accion, nuevo: nu[k], motivo: accion === 'corregir' ? 'Correccion desde revision de capturas' : 'Confirmada como correcta' }] }); toast('Listo', 'ok'); cargar(); onCambio() } catch (e) { toast(e.message, 'error') }
  }
  const fusionar = async (h) => { try { await inv.post(`/conteos/${id}/capturas/fusionar`, { items: [{ codigo: h.codigo, de: h.de, a: h.a }] }); toast('Fusionado', 'ok'); cargar(); onCambio() } catch (e) { toast(e.message, 'error') } }
  const completar = async (aplicar) => { try { setEsp(await inv.post(`/conteos/${id}/completar-esperado`, { aplicar, incluir_no_contados: false })); if (aplicar) { toast('Esperados corregidos', 'ok'); cargar(); onCambio() } } catch (e) { toast(e.message, 'error') } }
  if (!v) return <div className="cargando">Revisando...</div>
  return (
    <>
      <div className="panel">
        <div className="panel-titulo">Claves mal escritas o con otras mayusculas {cl ? `(${cl.propuestas.length})` : ''}</div>
        <div className="sub-pag">{cl ? cl.nota : 'Buscando...'}</div>
        {cl && cl.propuestas.length === 0 && <div className="sub-pag">No hay claves por corregir.</div>}
        {cl && cl.propuestas.length > 0 && <>
          <div className="lista-scroll"><table className="tabla"><thead><tr><th /><th>Clave capturada</th><th>Clave del sistema</th><th>Tipo</th><th>Piezas</th><th>Ubicaciones</th><th>Valor</th></tr></thead>
            <tbody>{cl.propuestas.map(p => (
              <tr key={p.de} style={{ cursor: 'default' }}>
                <td><input type="checkbox" checked={!!sel[p.de]} onChange={e => setSel({ ...sel, [p.de]: e.target.checked })} /></td>
                <td><b>{p.de}</b></td><td><b>{p.a}</b></td>
                <td><span className={'chip ' + (p.tipo === 'formato' ? '' : 'chip-warn')}>{p.tipo === 'formato' ? 'Formato' : 'Parecida (revisar)'}</span></td>
                <td>{nf(p.piezas)}</td><td title={p.ubicaciones.join(', ')}>{p.n_ubicaciones}</td><td>{dinero(p.valor)}</td>
              </tr>))}</tbody></table></div>
          <div className="inv-fila" style={{ marginTop: 8 }}>
            <button className="btn-principal" onClick={fusionaClaves}>Corregir las {Object.values(sel).filter(Boolean).length} elegidas</button>
            <button className="btn-sec" onClick={() => setSel(Object.fromEntries(cl.propuestas.filter(p => p.tipo === 'formato').map(p => [p.de, true])))}>Elegir solo las de formato</button>
            <button className="btn-sec" onClick={() => setSel({})}>Quitar todas</button>
          </div></>}
      </div>
      <div className="panel"><div className="panel-titulo">Hallazgos ({v.total})</div><div className="sub-pag">{v.nota}</div>
        {v.hallazgos.length === 0 ? <div className="sub-pag">No hay capturas sospechosas.</div> : v.hallazgos.map(h => {
          const k = h.codigo + h.producto
          return <div key={k + h.tipo} className="inv-prod"><div><b>{h.codigo}</b> - {h.producto} <span className="chip chip-warn">{{ clave_inexistente: 'Clave no existe', cantidad_atipica: 'Cantidad atipica', posible_fusion: 'Posible error de escritura' }[h.tipo]}</span></div>
            <div className="sub-pag">{h.explicacion}</div><div className="sub-pag">{h.accion}</div>
            <div className="inv-fila">
              {h.tipo === 'posible_fusion' && <button className="btn-principal" onClick={() => fusionar(h)}>Fusionar con {h.a}</button>}
              {h.tipo === 'cantidad_atipica' && <><input className="inp inv-cant" type="number" min="0" placeholder="Cantidad correcta" value={nu[k] || ''} onChange={e => setNu({ ...nu, [k]: e.target.value })} /><button className="btn-sec" disabled={nu[k] === undefined || nu[k] === ''} onClick={() => resolver(h, 'corregir')}>Corregir cantidad</button><button className="btn-sec" onClick={() => resolver(h, 'confirmar')}>Confirmar que es correcta</button></>}
            </div></div>
        })}
      </div>
      <div className="panel"><div className="panel-titulo">Completar esperado</div><div className="sub-pag">Si un producto se capturo como no esperado pero si existia en el sistema al inicio, esto corrige el esperado usando las existencias sincronizadas y los movimientos de Odoo (solo lectura).</div>
        <button className="btn-sec" onClick={() => completar(false)}>Ver que cambiaria</button>
        {esp && (esp.lineas.length === 0 ? <div className="sub-pag" style={{ marginTop: 10 }}>No hay nada que corregir.</div> : <>
          <table className="tabla"><thead><tr><th>Ubicacion</th><th>Clave</th><th>Esperado al inicio</th><th>Contado</th><th>Dif. despues</th></tr></thead><tbody>{esp.lineas.map((l, i) => <tr key={i} style={{ cursor: 'default' }}><td>{l.codigo}</td><td>{l.producto}</td><td>{nf(l.esperado_inicio)}</td><td>{nf(l.contado)}</td><td><Num v={l.diferencia_despues} /></td></tr>)}</tbody></table>
          {!esp.aplicado && <button className="btn-principal" style={{ marginTop: 10 }} onClick={() => completar(true)}>Aplicar correccion</button>}</>)}
      </div>
    </>
  )
}

// ---------- Movimientos de Odoo ----------
function Movimientos({ id, toast }) {
  const [m, setM] = useState(null)
  const [err, setErr] = useState('')
  useEffect(() => { inv.get(`/conteos/${id}/movimientos`).then(setM).catch(e => setErr(e.message)) }, [id])
  if (err) return <div className="ov-aviso ov-aviso--mal">{err}</div>
  if (!m) return <div className="cargando">Consultando movimientos de Odoo...</div>
  const r = m.resumen
  return (
    <>
      <div className="sub-pag">Ventana: {m.ventana.desde} a {m.ventana.hasta}. Una diferencia puede deberse a una OV o traslado entre la sincronizacion y el conteo.</div>
      <Avisos l={m.ventana.aviso_mal_surtido ? [m.ventana.aviso_mal_surtido] : []} />
      <div className="inv-kpis"><Kpi t="Diferencias" v={r.diferencias} /><Kpi t="Explicadas" v={r.explicada} /><Kpi t="Sin explicar" v={r.sin_explicar} /><Kpi t="OV surtidas" v={r.ovs} n={nf(r.unidades_ov) + ' unidades'} /></div>
      <div className="panel"><div className="inv-fila" style={{ justifyContent: 'space-between' }}><div className="panel-titulo" style={{ margin: 0 }}>Diferencias vs movimientos</div><button className="btn-sec" onClick={() => inv.csv(`/conteos/${id}/movimientos/csv`)}>Descargar CSV</button></div>
        <div className="lista-scroll"><table className="tabla"><thead><tr><th>Ubicacion</th><th>Clave</th><th>Dif.</th><th>Movimiento neto</th><th>Sin explicar</th><th>Estado</th><th>Documentos</th></tr></thead>
          <tbody>{m.diferencias.map((d, i) => <tr key={i} style={{ cursor: 'default' }}><td>{d.codigo}</td><td><b>{d.producto}</b></td><td><Num v={d.diferencia} /></td><td><Num v={d.movimiento_neto} /></td><td><Num v={d.diferencia_sin_explicar} /></td><td>{(d.estado === 'mal_surtido' || d.estado === 'mal_surtido_parcial') && d.posible_origen.length > 0 && d.posible_origen.every(o => o.tipo === 'cruce') ? (d.estado === 'mal_surtido' ? 'Se compensa' : 'Se compensa en parte') : MOV_TXT[d.estado]}</td><td>{d.docs.map(x => x.documento).filter(Boolean).join(', ')}{d.posible_origen.map((o, j) => <div key={j} className="sub-pag" style={{ margin: 0 }}>{o.tipo === 'cruce' ? `Cruce con ${o.ubicacion} (${o.cantidad})` : `OV ${o.documento || ''} desde ${o.ubicacion} (${o.cantidad})`}</div>)}</td></tr>)}</tbody></table></div></div>
    </>
  )
}

// ---------- Comprometido ----------
function Comprometido({ id, toast }) {
  const [c, setC] = useState(null)
  const [alm, setAlm] = useState([])
  const [modo, setModo] = useState('tope')
  const [texto, setTexto] = useState('')
  const [cant, setCant] = useState({})
  const cargar = useCallback(() => inv.get(`/conteos/${id}/comprometido`).then(x => { setC(x); setAlm(x.config.almacenes); setModo(x.config.modo) }).catch(e => toast(e.message, 'error')), [id, toast])
  useEffect(() => { cargar() }, [cargar])
  if (!c) return <div className="cargando">Calculando...</div>
  const t = c.totales
  const guardaCfg = async () => { try { await inv.post(`/conteos/${id}/comprometido/config`, { almacenes: alm, modo }); toast('Configuracion guardada', 'ok'); cargar() } catch (e) { toast(e.message, 'error') } }
  const carga = async () => { try { const r = await inv.post(`/conteos/${id}/comprometido/cargar`, { texto }); toast(r.importados + ' productos cargados', 'ok'); setTexto(''); cargar() } catch (e) { toast(e.message, 'error') } }
  const descuenta = async (f, n) => { try { await inv.post(`/conteos/${id}/comprometido/descontar`, { items: [{ producto: f.producto, cantidad: n }] }); cargar() } catch (e) { toast(e.message, 'error') } }
  return (
    <>
      <div className="sub-pag">{c.nota}</div><Avisos l={c.avisos} />
      <div className="inv-kpis"><Kpi t="Faltante original" v={dinero(t.falt_v0)} /><Kpi t="Faltante ajustado" v={dinero(t.falt_v1)} /><Kpi t="Sobrante original" v={dinero(t.sobr_v0)} /><Kpi t="Sobrante ajustado" v={dinero(t.sobr_v1)} /></div>
      <div className="panel"><div className="panel-titulo">Configuracion</div>
        <div className="inv-fila">{(c.almacenes_disponibles || []).map(a => <label key={a.nombre} className="inv-chk"><input type="checkbox" checked={alm.includes(a.nombre)} onChange={e => setAlm(e.target.checked ? [...alm, a.nombre] : alm.filter(x => x !== a.nombre))} /> {a.nombre}</label>)}
          <select className="inp" value={modo} onChange={e => setModo(e.target.value)}><option value="tope">Descontar solo hasta el tope</option><option value="exacto">Descontar solo lo que cuadra exacto</option><option value="manual">Todo manual</option></select>
          <button className="btn-sec" disabled={!alm.length} onClick={guardaCfg}>Guardar</button></div></div>
      <div className="panel"><div className="panel-titulo">Cargar comprometido manual</div><div className="sub-pag">Pega columnas: Producto, Cantidad, Motivo (cantidad 0 quita lo capturado).</div>
        <textarea className="inp inv-area" value={texto} onChange={e => setTexto(e.target.value)} /><button className="btn-sec" disabled={!texto.trim()} onClick={carga}>Cargar</button></div>
      <div className="panel"><div className="inv-fila" style={{ justifyContent: 'space-between' }}><div className="panel-titulo" style={{ margin: 0 }}>Productos con comprometido ({c.filas.length})</div><button className="btn-sec" onClick={() => inv.csv(`/conteos/${id}/comprometido/csv`)}>Descargar CSV</button></div>
        <div className="lista-scroll"><table className="tabla"><thead><tr><th>Producto</th><th>Tipo</th><th>Diferencia</th><th>Comprometido</th><th>Descontado</th><th>Resultado</th><th /></tr></thead>
          <tbody>{c.filas.map(f => <tr key={f.producto} style={{ cursor: 'default' }}><td><b>{f.producto}</b><div className="sub-pag" style={{ margin: 0 }}>{f.explicacion}</div></td><td>{f.tipo}</td><td>{nf(f.faltante)}</td><td>{nf(f.comprometido)}</td><td>{nf(f.descontar)}{f.auto && ' (auto)'}</td><td>{COM_TXT[f.estado]}</td>
            <td>{f.tipo !== 'ninguno' && <div className="inv-fila"><input className="inp inv-cant" type="number" min="0" aria-label="Cantidad a descontar" value={cant[f.producto] ?? ''} placeholder={String(f.sugerido)} onChange={e => setCant({ ...cant, [f.producto]: e.target.value })} /><button className="btn-sec" onClick={() => descuenta(f, cant[f.producto] === undefined || cant[f.producto] === '' ? f.sugerido : Number(cant[f.producto]))}>Descontar</button></div>}</td></tr>)}</tbody></table></div></div>
    </>
  )
}

// ---------- Reconteo externo por SKU ----------
function RecoSku({ id, toast }) {
  const [r, setR] = useState(null)
  const [texto, setTexto] = useState('')
  const [mov, setMov] = useState(false)
  const cargar = useCallback(() => inv.get(`/conteos/${id}/reconteo-sku?movimientos_=${mov}`).then(setR).catch(e => toast(e.message, 'error')), [id, mov, toast])
  useEffect(() => { cargar() }, [cargar])
  const carga = async () => { try { const x = await inv.post(`/conteos/${id}/reconteo-sku`, { texto }); toast(x.importados + ' productos cargados' + (x.avisos.length ? ` (${x.avisos.length} avisos)` : ''), 'ok'); setTexto(''); cargar() } catch (e) { toast(e.message, 'error') } }
  return (
    <>
      <div className="panel"><div className="panel-titulo">Cargar reconteo hecho fuera del sistema</div><div className="sub-pag">Pega columnas: Producto, Recontado, Observacion (opcional). Es por producto, sin ubicacion.</div>
        <textarea className="inp inv-area" value={texto} onChange={e => setTexto(e.target.value)} /><button className="btn-principal" disabled={!texto.trim()} onClick={carga}>Cargar reconteo</button></div>
      {!r ? <div className="cargando">Calculando...</div> : (
        <div className="panel"><Avisos l={r.avisos} />
          <div className="inv-fila" style={{ justifyContent: 'space-between' }}><div className="panel-titulo" style={{ margin: 0 }}>Resultado ({r.recontados} recontados)</div>
            <div className="inv-fila"><label className="inv-chk"><input type="checkbox" checked={mov} onChange={e => setMov(e.target.checked)} /> Considerar movimientos de Odoo</label><button className="btn-sec" onClick={() => inv.csv(`/conteos/${id}/reconteo-sku/csv?movimientos_=${mov}`)}>Descargar CSV</button></div></div>
          <div className="inv-chips">{Object.entries(r.cuenta).map(([k, n]) => <span key={k} className="chip">{RECO_TXT[k]}: {n}</span>)}</div>
          <div className="lista-scroll"><table className="tabla"><thead><tr><th>Producto</th><th>Sistema</th><th>Contado</th><th>Recontado</th><th>Resultado</th></tr></thead>
            <tbody>{r.filas.map(f => <tr key={f.producto} style={{ cursor: 'default' }}><td><b>{f.producto}</b><div className="sub-pag" style={{ margin: 0 }}>{f.explicacion}</div></td><td>{nf(f.sistema)}</td><td>{nf(f.contado)}</td><td>{f.recontado === null ? '-' : nf(f.recontado)}</td><td>{RECO_TXT[f.estado]}</td></tr>)}</tbody></table></div>
          <div className="sub-pag">{r.nota_final}</div></div>
      )}
    </>
  )
}


// ---------- Analisis (hallazgos y recomendaciones; Claude opcional, solo en este modulo) ----------
const PRIO = { Alta: 'chip-warn', Media: '', Baja: 'chip-ok' }
function Analisis({ id, mov, toast }) {
  const [a, setA] = useState(null)
  const [ia, setIa] = useState(null)
  const [pensando, setPensando] = useState(false)
  useEffect(() => { setIa(null); inv.get(`/conteos/${id}/analisis?movimientos_=${mov}`).then(setA).catch(e => toast(e.message, 'error')) }, [id, mov, toast])
  const pulir = async () => { setPensando(true); try { setIa(await inv.post(`/conteos/${id}/analisis/claude`, { movimientos: mov })) } catch (e) { toast(e.message, 'error') } finally { setPensando(false) } }
  if (!a) return <div className="panel"><div className="cargando">Analizando...</div></div>
  return (
    <div className="panel">
      <div className="inv-fila" style={{ justifyContent: 'space-between' }}><div className="panel-titulo" style={{ margin: 0 }}>Análisis y recomendaciones</div>
        <button className="btn-principal inv-no-print" disabled={pensando || !a.claude_disponible} title={a.claude_disponible ? '' : 'Falta configurar ANTHROPIC_API_KEY en el servidor'} onClick={pulir}>{pensando ? 'Redactando...' : 'Pulir con Claude'}</button></div>
      <p className="lead" style={{ fontWeight: 600 }}>{a.titular}</p>
      <div className="sub-pag">Explicado: {a.explicado_pct}% de la diferencia del conteo.{!a.claude_disponible && ' Claude no está configurado; el análisis se genera con reglas.'}</div>
      {ia && <div className="ov-aviso" style={{ whiteSpace: 'pre-wrap', margin: '10px 0' }}><b>Análisis redactado por Claude</b> <span className="sub-pag">({ia.modelo}; solo cifras agregadas, revísalo antes de usarlo)</span>{'\n\n'}{ia.texto}</div>}
      <div className="panel-titulo" style={{ marginTop: 12 }}>Hallazgos</div>
      <ul className="pasos">{a.hallazgos.map((h, i) => <li key={i}><b>{h.titulo}.</b> {h.texto}</li>)}{a.hallazgos.length === 0 && <li>Sin hallazgos relevantes.</li>}</ul>
      <div className="panel-titulo" style={{ marginTop: 12 }}>Recomendaciones</div>
      <table className="tabla"><tbody>{a.recomendaciones.map((r, i) => <tr key={i} style={{ cursor: 'default' }}><td style={{ width: 80 }}><span className={'chip ' + (PRIO[r.prioridad] || '')}>{r.prioridad}</span></td><td><b>{r.accion}</b><div className="sub-pag" style={{ margin: 0 }}>{r.motivo}</div></td></tr>)}</tbody></table>
    </div>
  )
}

// ---------- Carga del maestro de clasificacion (division y grupo) ----------
export function CargarClasificacion({ onClose, onListo }) {
  const [est, setEst] = useState(null)
  const [sub, setSub] = useState(false)
  const [msg, setMsg] = useState(null)
  useEffect(() => { inv.get('/clasificacion').then(setEst).catch(() => {}) }, [])
  const subir = async (f) => {
    if (!f) return
    setSub(true); setMsg(null)
    try { const r = await inv.archivo('/clasificacion/importar', f); setEst(r); setMsg({ ok: true, t: `Listo: ${nf(r.productos)} productos cargados.` }); onListo && onListo() }
    catch (e) { setMsg({ ok: false, t: e.message }) } finally { setSub(false) }
  }
  return (
    <Modal titulo="Clasificación de productos" sub={est ? `${nf(est.productos)} productos · ${nf(est.productos - est.sin_clasificar)} con división` : ''} onClose={onClose}
      footer={<button className="btn-sec" onClick={onClose}>Cerrar</button>}>
      <p className="an-nota" style={{ marginTop: 0 }}>Sube el Excel de categorías (DF CATEGORIAS) con las columnas CODIGO, DIVISION y GRUPO; TIPO, MARCA y DESCRIPCION son opcionales. La <b>división</b> es el nivel principal y el <b>grupo</b> va debajo. «NO APLICA» cuenta como sin clasificar. Volver a subirlo actualiza lo que ya existe y agrega lo nuevo.</p>
      <input type="file" accept=".xlsx" className="inp" disabled={sub} onChange={e => subir(e.target.files[0])} aria-label="Archivo de clasificación" />
      {sub && <div className="cargando">Importando, puede tardar un minuto con más de 50,000 productos...</div>}
      {msg && <div className={msg.ok ? 'inv-pos' : 'inv-neg'} role="status" style={{ marginTop: 8 }}>{msg.t}</div>}
      {est && est.divisiones.length > 0 && <div className="lista-scroll" style={{ marginTop: 10 }}><table className="tabla"><thead><tr><th>División</th><th>Productos</th></tr></thead>
        <tbody>{est.divisiones.map(d => <tr key={d.nombre} style={{ cursor: 'default' }}><td>{d.nombre}</td><td>{nf(d.productos)}</td></tr>)}<tr style={{ cursor: 'default' }}><td>Sin clasificar</td><td>{nf(est.sin_clasificar)}</td></tr></tbody></table></div>}
    </Modal>
  )
}

// ---------- Por division y grupo (familias de producto; sirve para compensar por familia) ----------
function Familias({ r, id }) {
  const cl = r.clasificacion
  const [por, setPor] = useState('division')
  const [abierto, setAbierto] = useState(null)
  const [cargar, setCargar] = useState(false)
  if (!cl) return null
  const filas = por === 'division' ? cl.por_division : cl.por_grupo
  if (!cl.disponible) return <div className="panel"><div className="panel-titulo">Diferencias por división y grupo</div><div className="sub-pag">Ningún producto de este conteo tiene división asignada. Carga la clasificación de productos para ver esta vista.</div><button className="btn-pri" onClick={() => setCargar(true)}>Cargar clasificación</button>{cargar && <CargarClasificacion onClose={() => setCargar(false)} />}</div>
  const campo = por === 'division' ? 'division' : 'grupo'
  return (
    <div className="panel">
      <div className="inv-fila" style={{ justifyContent: 'space-between' }}><div className="panel-titulo" style={{ margin: 0 }}>Diferencias por {por === 'division' ? 'división' : 'grupo'} de producto</div>
        <div className="inv-fila inv-no-print"><select className="inp" value={por} onChange={e => { setPor(e.target.value); setAbierto(null) }}><option value="division">Por división</option><option value="grupo">Por grupo</option></select>
          <button className="btn-sec" onClick={() => inv.csv(`/conteos/${id}/final/csv?seccion=${por}`)}>CSV</button><button className="btn-sec" onClick={() => setCargar(true)}>Cargar clasificación</button></div></div>
      {cargar && <CargarClasificacion onClose={() => setCargar(false)} />}
      <div className="sub-pag">{cl.cobertura.clasificados} de {cl.cobertura.total} productos tienen división; el resto aparece como «Sin clasificar». «Compensado» es lo que un faltante cubre con un sobrante de otro producto de la misma familia.</div>
      <div className="lista-scroll"><table className="tabla"><thead><tr><th>{por === 'division' ? 'División' : 'Grupo'}</th><th>Prod.</th><th>Con dif.</th><th>Sistema</th><th>Contado</th><th>Diferencia</th><th>Faltante</th><th>Sobrante</th><th>Compensado <Ayuda k="familia" /></th><th>Falt. neto</th><th>Sobr. neto</th></tr></thead>
        <tbody>{filas.map(g => <>
          <tr key={g.nombre} style={{ cursor: 'pointer' }} onClick={() => setAbierto(abierto === g.nombre ? null : g.nombre)}><td><b>{g.nombre}</b>{g.division && <div className="sub-pag" style={{ margin: 0 }}>{g.division}</div>}</td><td>{g.productos}</td><td>{g.con_diferencia}</td><td>{dinero(g.sistema)}</td><td>{dinero(g.contado)}</td>
            <td style={{ color: g.diferencia < 0 ? 'var(--danger, #b3261e)' : g.diferencia > 0 ? 'var(--warning, #8a5a00)' : undefined }}>{dinero(g.diferencia)}</td><td>{dinero(g.faltante)}</td><td>{dinero(g.sobrante)}</td><td>{dinero(g.compensado)}</td><td>{dinero(g.faltante_neto)}</td><td>{dinero(g.sobrante_neto)}</td></tr>
          {abierto === g.nombre && <tr key={g.nombre + '-d'} style={{ cursor: 'default' }}><td colSpan={11}><table className="tabla"><thead><tr><th>Clave</th><th>Descripción</th><th>Sistema</th><th>Contado</th><th>Dif.</th><th>Valor dif.</th></tr></thead>
            <tbody>{r.inventario.filter(s => s[campo] === g.nombre && Math.abs(s.diferencia) > 0).sort((a, b) => Math.abs(b.valor_dif) - Math.abs(a.valor_dif)).map(s => <tr key={s.producto} style={{ cursor: 'default' }}><td><b>{s.producto}</b></td><td>{s.descripcion}</td><td>{nf(s.sistema)}</td><td>{nf(s.contado)}</td><td>{nf(s.diferencia)}</td><td>{dinero(s.valor_dif)}</td></tr>)}</tbody></table></td></tr>}</>)}</tbody></table></div>
    </div>
  )
}

const VAL_TXT = { ok: ['Hay en Odoo', 'inv-pos'], parcial: ['Parcial en Odoo', ''], sin_existencia: ['Sin existencia en Odoo', 'inv-neg'], no_en_odoo: ['No existe en Odoo', 'inv-neg'], sin_validar: ['Sin validar', ''] }
function VirtualFisico({ id, toast }) {
  const [d, setD] = useState(null)
  const [ocupado, setOcupado] = useState(false)
  useEffect(() => { inv.get(`/conteos/${id}/virtual-fisico`).then(setD).catch(() => {}) }, [id])
  const validar = async () => {
    setOcupado(true)
    try { const r = await inv.post(`/conteos/${id}/virtual-fisico/validar`, {}); setD(r); toast(r.sin_respuesta_odoo ? 'Odoo no respondio para ' + r.sin_respuesta_odoo + ' registro(s)' : `${r.validados} registro(s) validados contra Odoo`, r.sin_respuesta_odoo ? 'error' : 'ok') }
    catch (e) { toast(e.message, 'error') } finally { setOcupado(false) }
  }
  if (!d || d.filas.length === 0) return null
  const malos = d.filas.filter(x => ['sin_existencia', 'no_en_odoo', 'parcial'].includes(x.validacion_odoo)).length
  return (
    <div className="panel"><div className="inv-fila" style={{ justifyContent: 'space-between' }}><div className="panel-titulo" style={{ margin: 0 }}>Virtual en fisico: productos de otros almacenes de Odoo que estan en PT</div>
      <button className="btn-sec inv-no-print" disabled={ocupado} onClick={validar}>{ocupado ? 'Validando...' : 'Validar contra Odoo'}</button></div>
      <div className="sub-pag">Estan fisicamente aqui (por ejemplo apartados para despachar) y cuentan en el conteo; aqui se identifica a que almacen de Odoo pertenecen y se valida que Odoo tenga existencia ahi. {nf(d.piezas)} piezas · {dinero(d.valor)}.</div>
      {malos > 0 && <div className="ov-aviso ov-aviso--warn">{malos} registro(s) no coinciden con la existencia del almacen virtual en Odoo: revisalos abajo.</div>}
      <table className="tabla"><thead><tr><th>Almacen de Odoo</th><th>Productos</th><th>Piezas</th><th>Valor</th></tr></thead><tbody>{d.por_almacen.map(g => <tr key={g.almacen} style={{ cursor: 'default' }}><td>{g.almacen}</td><td>{g.productos}</td><td>{nf(g.piezas)}</td><td>{dinero(g.valor)}</td></tr>)}</tbody></table>
      <table className="tabla" style={{ marginTop: 8 }}><thead><tr><th>Ubicacion</th><th>Producto</th><th>Almacen</th><th>Piezas</th><th>En Odoo (almacen)</th><th>Registro</th></tr></thead><tbody>{d.filas.map(x => { const v = VAL_TXT[x.validacion_odoo] || VAL_TXT.sin_validar; return <tr key={x.id} style={{ cursor: 'default' }}><td>{x.codigo}</td><td>{x.producto}</td><td>{x.almacen_virtual}</td><td>{nf(x.cantidad)}</td>
        <td><span className={v[1]}>{v[0]}</span>{x.odoo_cantidad !== null && x.odoo_cantidad !== undefined && <div className="sub-pag" style={{ margin: 0 }}>hay {nf(x.odoo_cantidad)}{x.odoo_reservado ? `, reservadas ${nf(x.odoo_reservado)}` : ''}</div>}</td><td className="sub-pag">{x.detalle}</td></tr> })}</tbody></table>
    </div>
  )
}

// ---------- Reporte final + firmas + informe ----------
// Resumen ejecutivo: la conclusion primero (confiabilidad = 1 - diferencia absoluta / valor del sistema)
function ResumenEjecutivo({ r }) {
  const v = r.valor, base = v.valor_sistema || 0
  if (!base || !r.avance) return null
  // De la cifra bruta (cada ubicacion por separado) a lo que realmente no cuadra
  const bruta = v.faltante + v.sobrante, confBruta = Math.max(0, 1 - bruta / base)
  const comp = r.compensados || {}, pa = r.por_acomodar && r.por_acomodar.disponible ? r.por_acomodar : null
  const falt = r.real ? r.real.faltante : (comp.faltante_neto_valor ?? v.faltante)
  let sobr = r.real ? r.real.sobrante : (comp.sobrante_neto_valor ?? v.sobrante)
  if (pa) sobr = Math.max(0, sobr - pa.valor)
  const abs = falt + sobr, conf = Math.max(0, 1 - abs / base)
  const dComp = 2 * (comp.valor_compensado || 0), dPa = pa ? pa.valor : 0
  const dAj = Math.max(0, bruta - dComp - dPa - abs)
  const puente = [['Diferencia bruta (cada ubicación por separado)', bruta], ['Compensado entre ubicaciones (mismo producto)', -dComp], pa && ['Por acomodar: ya está en su ubicación, falta cargarla en Odoo', -dPa], r.real && dAj > 0.5 && ['Ajustes: comprometido, reconteo externo y movimientos', -dAj], ['Lo que realmente no cuadra', abs]].filter(Boolean)
  const nivel = conf >= 0.98 ? ['Confiable', 'rs-ok'] : conf >= 0.95 ? ['Con observaciones', 'rs-aten'] : ['Requiere atención', 'rs-mal']
  const sinContar = r.avance.ubicaciones - r.avance.contadas
  const pend = [
    sinContar > 0 && [`${nf(sinContar)} ubicaciones sin contar`, () => irA('avance')],
    r.incidencias && r.incidencias.abiertas > 0 && [`${nf(r.incidencias.abiertas)} incidencias abiertas`, () => irA('incidencias')],
    r.sin_costo && r.sin_costo.length > 0 && [`${nf(r.sin_costo.length)} productos sin costo: su valor no se incluye y la diferencia real puede ser mayor`, null],
    pa && [`${nf(pa.productos || 0)} productos por acomodar en Odoo`, null],
    falt > 0.5 && [`Faltantes de ${dinero(falt)}: revisa si el producto está en otra sociedad (Sociedades)`, () => irA('gestion', 'soc')],
  ].filter(Boolean)
  // Posible compensacion por grupo de producto: lo que falta de un producto contra lo que sobra de otro del mismo grupo (ya sin lo compensado entre ubicaciones ni lo por acomodar)
  const cl = r.clasificacion
  let gr = null
  if (cl && cl.disponible) {
    const g = {}
    for (const x of (r.inventario || [])) {
      if (!x.grupo || x.grupo === 'Sin clasificar') continue
      const a = g[x.grupo] || (g[x.grupo] = { nombre: x.grupo, division: x.division, f: 0, so: 0 })
      a.f += x.valor_falt_neto || 0; a.so += x.valor_sobr_real ?? x.valor_sobr_neto ?? 0
    }
    const filas = Object.values(g).map(a => ({ ...a, c: Math.min(a.f, a.so) })).filter(a => a.c > 0.5).sort((a, b) => b.c - a.c)
    const total = Math.min(abs / 2, filas.reduce((t, a) => t + a.c, 0))
    gr = { filas, total, queda: Math.max(0, abs - 2 * total), conf2: base ? Math.max(0, 1 - Math.max(0, abs - 2 * total) / base) : 0 }
  }
  return (
    <div className={'panel rs ' + nivel[1]} aria-label="Resumen ejecutivo">
      <div className="rs-cab"><div><div className="rs-t">Confiabilidad con ajustes <Ayuda k="conf" /></div><div className="rs-conf">{(conf * 100).toFixed(1)}%</div></div><span className="rs-nivel">{nivel[0]}</span></div>
      <div className="rs-txt">De {dinero(base)} en el sistema, lo que realmente no cuadra es <b>{dinero(abs)}</b>: faltan <b className="inv-neg">{dinero(falt)}</b> y sobran <b className="inv-sob">{dinero(sobr)}</b>.</div>
      <table className="rs-puente"><tbody>{puente.map(([t, x], i) => <tr key={i} className={i === puente.length - 1 ? 'rs-total' : ''}><td>{t}</td><td>{x < 0 ? '−' : ''}{dinero(Math.abs(x))}</td></tr>)}</tbody></table>
      <div className="rs-nota">Sin ajustes la confiabilidad parece de {(confBruta * 100).toFixed(1)}%. Con ajustes es {(conf * 100).toFixed(1)}%.</div>
      {gr && gr.filas.length > 0 && <details className="rs-grupo"><summary><b>Posible compensación por grupo de producto (a validar): {dinero(gr.total)}</b> por cada lado. Lo que no cuadra bajaría a {dinero(gr.queda)} ({(gr.conf2 * 100).toFixed(1)}%).</summary>
        <div className="sub-pag">Un faltante se explica con un sobrante de otro producto del mismo grupo, por ejemplo un código equivocado entre productos parecidos. Un grupo puede juntar muchas marcas: confirma en piso que sean intercambiables antes de ajustar.</div>
        <table className="tabla"><thead><tr><th>Grupo</th><th>Falta</th><th>Sobra</th><th>Se compensaría</th></tr></thead>
          <tbody>{gr.filas.slice(0, 10).map(a => <tr key={a.nombre} style={{ cursor: 'default' }}><td><b>{a.nombre}</b><div className="sub-pag" style={{ margin: 0 }}>{a.division}</div></td><td className="inv-neg">{dinero(a.f)}</td><td className="inv-sob">{dinero(a.so)}</td><td>{dinero(a.c)}</td></tr>)}</tbody></table>
        {gr.filas.length > 10 && <div className="sub-pag">Se muestran 10 de {nf(gr.filas.length)} grupos. El CSV por grupo del panel «Diferencias por división y grupo» trae todos.</div>}</details>}
      {cl && !cl.disponible && <div className="rs-nota">Para ver cuánto se compensaría por grupo de producto, carga la clasificación (Conteos → Clasificación de productos).</div>}
      {pend.length > 0 ? <div className="rs-pend"><b>Antes de decidir:</b><ul className="rs-lista">{pend.map(([t, f], i) => <li key={i}>{f ? <button type="button" className="rs-link" onClick={f}>{t}</button> : t}</li>)}</ul></div> : <div className="rs-pend">Sin pendientes que bloqueen la lectura.</div>}
      <div className="rs-nota">Referencia: Confiable desde 98%; con observaciones de 95% a 98%; requiere atención por debajo de 95%.</div>
    </div>
  )
}

// Producto por producto: que es cada diferencia y que hacer (ya compensado entre ubicaciones y sin lo que falta acomodar)
function QueResolver({ r }) {
  const [todos, setTodos] = useState(false)
  const filas = (r.inventario || []).map(s => {
    const f = s.valor_falt_neto || 0, so = s.valor_sobr_real ?? s.valor_sobr_neto ?? 0, pa = s.valor_por_acomodar || 0
    const tipo = f >= so && f >= pa ? 'faltante' : pa >= so ? 'acomodar' : 'sobrante'
    return { s, f, so, pa, tot: f + so + pa, tipo }
  }).filter(x => x.tot > 0.5).sort((a, b) => b.tot - a.tot)
  if (!filas.length) return null
  const QUE = { faltante: ['Buscar el faltante', 'Revisa Movimientos de Odoo y Sociedades: puede estar en otra ubicación o sociedad', 'chip-mal'], acomodar: ['Cargar ubicación en Odoo', 'Ya está contado en su ubicación; Odoo lo tiene en Exis', 'chip-in'], sobrante: ['Confirmar el sobrante', 'Pide un reconteo antes de ajustar', 'chip-warn'] }
  const vis = todos ? filas : filas.slice(0, 20)
  return (
    <div className="panel">
      <div className="panel-titulo">Qué hay que resolver, producto por producto</div>
      <div className="sub-pag">Ya compensado entre ubicaciones. Ordenado por valor. {nf(filas.length)} productos.</div>
      <div className="lista-scroll"><table className="tabla"><thead><tr><th>Producto</th><th>Falta</th><th>Sobra</th><th>Por acomodar</th><th>Qué hacer</th></tr></thead>
        <tbody>{vis.map(({ s, f, so, pa, tipo }) => <tr key={s.producto} style={{ cursor: 'default' }}>
          <td><b>{s.producto}</b><div className="sub-pag" style={{ margin: 0 }}>{s.descripcion}</div>{s.division && s.division !== 'Sin clasificar' && <div className="sub-pag" style={{ margin: 0 }}>{s.division}{s.grupo && s.grupo !== 'Sin clasificar' ? ' / ' + s.grupo : ''}</div>}</td>
          <td>{f > 0.5 ? <span className="inv-neg">{dinero(f)}<div className="sub-pag" style={{ margin: 0 }}>{nf(s.falt_neto)} pzs</div></span> : '-'}</td>
          <td>{so > 0.5 ? <span className="inv-sob">{dinero(so)}<div className="sub-pag" style={{ margin: 0 }}>{nf(s.sobr_real ?? s.sobr_neto)} pzs</div></span> : '-'}</td>
          <td>{pa > 0.5 ? <>{dinero(pa)}<div className="sub-pag" style={{ margin: 0 }}>{nf(s.por_acomodar)} pzs</div></> : '-'}</td>
          <td>{tipo === 'faltante' ? <button type="button" className={'chip ' + QUE[tipo][2]} style={{ cursor: 'pointer', minHeight: 36 }} title={QUE[tipo][1]} onClick={() => irA('gestion', 'soc')}>{QUE[tipo][0]} &rsaquo;</button> : <span className={'chip ' + QUE[tipo][2]} title={QUE[tipo][1]}>{QUE[tipo][0]}</span>}</td></tr>)}</tbody></table></div>
      {filas.length > 20 && <button className="btn-sec" onClick={() => setTodos(!todos)}>{todos ? 'Ver solo los 20 mayores' : `Ver los ${nf(filas.length)}`}</button>}
    </div>
  )
}

function Final({ id, conteo, toast }) {
  const [r, setR] = useState(null)
  const [op, setOp] = useState({ mov: false, ajustado: true })
  const [firmas, setFirmas] = useState([{ nombre: '', cargo: '' }])
  const [ocupado, setOcupado] = useState(false)
  const [ne, setNe] = useState(null)
  const [dic, setDic] = useState(null)
  const cargar = useCallback(async (actualizar = false) => {
    setOcupado(true)
    try { const x = await inv.get(`/conteos/${id}/final?actualizar_costos=${actualizar}&movimientos_=${op.mov}&ajustado=${op.ajustado}`); setR(x); if (x.firmas.length) setFirmas(x.firmas) } catch (e) { toast(e.message, 'error') } finally { setOcupado(false) }
  }, [id, op, toast])
  useEffect(() => { cargar() }, [cargar])
  const guardaFirmas = async () => { try { await inv.post(`/conteos/${id}/firmas`, { firmas }); toast('Firmas guardadas', 'ok') } catch (e) { toast(e.message, 'error') } }
  const verNe = async () => { try { setNe(await inv.get(`/conteos/${id}/no-esperados`)) } catch (e) { toast(e.message, 'error') } }
  const clasifica = async (p, unidad) => { try { await inv.post(`/conteos/${id}/otras-un`, { items: [{ producto: p, unidad, quitar: !unidad }] }); verNe(); cargar() } catch (e) { toast(e.message, 'error') } }
  if (!r) return <div className="cargando">Calculando reporte final...</div>
  const v = r.valor, real = r.real
  return (
    <>
      <div className="panel inv-no-print">
        <div className="inv-fila" style={{ justifyContent: 'space-between' }}>
          <div className="inv-fila"><label className="inv-chk"><input type="checkbox" checked={op.ajustado} onChange={e => setOp({ ...op, ajustado: e.target.checked })} /> Ajustar por comprometido y reconteo externo</label>
            <label className="inv-chk"><input type="checkbox" checked={op.mov} onChange={e => setOp({ ...op, mov: e.target.checked })} /> Incluir movimientos de Odoo</label></div>
          <div className="inv-fila"><button className="btn-sec" disabled={ocupado} onClick={() => cargar(true)}>Actualizar costos desde Odoo</button><button className="btn-sec" onClick={() => setDic({ unidad: '', ubicacion: '', ciudad: '', auditado: '' })}>Dictamen (Word)</button><button className="btn-principal" onClick={() => window.print()}>Imprimir informe</button></div></div>
        <div className="inv-fila" style={{ marginTop: 10 }}>{['valor', 'faltantes', 'inventario', 'compensados', 'defectuosos', 'movimientos', 'causas', 'otras_un'].map(s => <button key={s} className="btn-sec" onClick={() => inv.csv(`/conteos/${id}/final/csv?seccion=${s}`).catch(e => toast(e.message, 'error'))}>CSV {s.replace('_', ' ')}</button>)}</div>
      </div>
      <div className="inv-informe">
        <div className="panel">
          <div className="panel-titulo">Informe de auditoria de inventario - {r.conteo.nombre}</div>
          <div className="sub-pag">{r.conteo.id} - {r.conteo.alcance} - {r.conteo.estatus} - {fh(r.conteo.fecha)}{r.conteo.fecha_cierre ? ' a ' + fh(r.conteo.fecha_cierre) : ''} - {r.avance.contadas} de {r.avance.ubicaciones} ubicaciones contadas</div>
          <Avisos l={r.avisos} />{r.sin_costo.length > 0 && <div className="ov-aviso ov-aviso--warn">{r.sin_costo.length} productos sin costo en Odoo: {r.sin_costo.slice(0, 12).join(', ')}</div>}
          <ResumenEjecutivo r={r} />
          <div className="inv-kpis"><Kpi t="Valor sistema" v={dinero(v.valor_sistema)} /><Kpi t="Valor contado" v={dinero(v.valor_contado)} /><Kpi t="Diferencia" v={dinero(v.diferencia)} n={`faltante ${dinero(v.faltante)} / sobrante ${dinero(v.sobrante)}`} /><Kpi t="Incidencias" v={r.incidencias.total} n={`${r.incidencias.abiertas} abiertas`} /></div>
        </div>
        <Analisis id={id} mov={op.mov} toast={toast} />
        <Familias r={r} id={id} />
        <QueResolver r={r} />
        <PorAcomodar r={r} />
        {r.movimientos && <div className="panel"><div className="panel-titulo">Flujo de la diferencia (Sankey): de qué viene lo que no cuadra</div><Sankey mv={r.movimientos} fmtV={dinero} fmtU={nf} /></div>}
        {real && <div className="panel"><div className="panel-titulo">Cifra real (despues de ajustes)</div>
          <table className="tabla"><tbody>{real.puente.map(p => <tr key={p.clave} style={{ cursor: 'default' }}><td><b>{p.etiqueta}</b><div className="sub-pag" style={{ margin: 0 }}>{p.detalle}</div></td><td style={{ textAlign: 'right' }}>{dinero(p.valor)}</td></tr>)}</tbody></table>
          <div className="sub-pag">Real: faltante {dinero(real.faltante)} ({nf(real.faltante_u)} piezas) / sobrante {dinero(real.sobrante)} ({nf(real.sobrante_u)} piezas). No vendible: {dinero(real.no_vendible)}.</div></div>}
        <details className="panel"><summary className="panel-titulo">Mayores diferencias por ubicación (bruto, sin compensar)</summary>
          <table className="tabla"><thead><tr><th>Ubicacion</th><th>Clave</th><th>Dif.</th><th>Valor</th></tr></thead><tbody>{r.faltantes_sobrantes.detalle.slice(0, 15).map((d, i) => <tr key={i} style={{ cursor: 'default' }}><td>{ubicTxt(d.codigo)}</td><td>{d.producto}</td><td><Num v={d.diferencia} /></td><td>{dinero(d.valor)}</td></tr>)}</tbody></table></details>
        {r.movimientos && <div className="panel"><div className="panel-titulo">Causas de las diferencias</div>
          <table className="tabla"><thead><tr><th>Causa</th><th>Unidades</th><th>Valor</th></tr></thead><tbody>{r.movimientos.causas.categorias.map(c => <tr key={c.clave} style={{ cursor: 'default' }}><td>{c.nombre}</td><td>{nf(c.unidades)}</td><td>{dinero(c.valor)}</td></tr>)}</tbody></table></div>}
        <VirtualFisico id={id} toast={toast} />
        {r.otras_un.productos > 0 && <div className="panel"><div className="panel-titulo">Mercancia de otras unidades de negocio</div><div className="sub-pag">{r.otras_un.productos} productos, {nf(r.otras_un.unidades)} unidades. No cuentan como sobrante.</div></div>}
        <div className="panel inv-firmas"><div className="panel-titulo">Firmas de recibido</div>
          <div className="inv-firmas-grid">{firmas.map((f, i) => <div key={i} className="inv-firma"><div className="inv-firma-linea" /><div>{f.nombre || ' '}</div><div className="sub-pag" style={{ margin: 0 }}>{f.cargo}</div></div>)}</div></div>
      </div>
      {dic && <Modal titulo="Dictamen de revisión de auditoría" sub="Formato F-CLE-AUD-12. Se llena con las cifras del conteo; lo demás lo completa el auditor en Word." onClose={() => setDic(null)}>
        {[['unidad', 'Unidad de negocio'], ['ubicacion', 'Ubicación (dirección)'], ['ciudad', 'Ciudad de la firma'], ['auditado', 'Personal auditado']].map(([k, t]) => <label key={k} className="inv-fila" style={{ display: 'block', marginBottom: 8 }}>{t}<input className="inp" value={dic[k]} onChange={e => setDic({ ...dic, [k]: e.target.value })} /></label>)}
        <div className="sub-pag">Las firmas salen de la lista "Firmas del informe". Los riesgos marcados son una sugerencia que el auditor confirma.</div>
        <div className="inv-fila" style={{ justifyContent: 'flex-end' }}><button className="btn-sec" onClick={() => setDic(null)}>Cancelar</button><button className="btn-principal" onClick={async () => { try { const q = new URLSearchParams({ ...dic, movimientos_: op.mov }); await inv.docx(`/conteos/${id}/dictamen.docx?${q}`, `${id}_dictamen.docx`); setDic(null) } catch (e) { toast(e.message, 'error') } }}>Generar Word</button></div></Modal>}
      <div className="panel inv-no-print"><div className="panel-titulo">Firmas del informe (hasta 6)</div>
        {firmas.map((f, i) => <div key={i} className="inv-fila" style={{ marginBottom: 6 }}><input className="inp" placeholder="Nombre" value={f.nombre} onChange={e => setFirmas(firmas.map((x, j) => j === i ? { ...x, nombre: e.target.value } : x))} /><input className="inp" placeholder="Cargo" value={f.cargo} onChange={e => setFirmas(firmas.map((x, j) => j === i ? { ...x, cargo: e.target.value } : x))} /><button className="btn-sec" onClick={() => setFirmas(firmas.filter((_, j) => j !== i))}>Quitar</button></div>)}
        <div className="inv-fila">{firmas.length < 6 && <button className="btn-sec" onClick={() => setFirmas([...firmas, { nombre: '', cargo: '' }])}>Agregar persona</button>}<button className="btn-principal" onClick={guardaFirmas}>Guardar firmas</button></div></div>
      <div className="panel inv-no-print"><div className="panel-titulo">Mercancia no esperada</div><div className="sub-pag">Marca los productos que son de otra unidad de negocio para que no cuenten como sobrante.</div>
        <button className="btn-sec" onClick={verNe}>Ver productos no esperados</button>
        {ne && (ne.productos.length === 0 ? <div className="sub-pag" style={{ marginTop: 8 }}>No hay productos no esperados.</div> : <table className="tabla"><thead><tr><th>Clave</th><th>Unidades</th><th>Ubicaciones</th><th>Unidad de negocio</th></tr></thead>
          <tbody>{ne.productos.map(p => <tr key={p.producto} style={{ cursor: 'default' }}><td><b>{p.producto}</b></td><td>{nf(p.unidades)}</td><td>{p.ubicaciones.slice(0, 4).join(', ')}</td><td><select className="inp" value={p.unidad} onChange={e => clasifica(p.producto, e.target.value)}><option value="">Es del sistema (sobrante)</option>{ne.unidades_negocio.map(u => <option key={u}>{u}</option>)}</select></td></tr>)}</tbody></table>)}</div>
    </>
  )
}

// ---------- Comparar ----------
function Comparar({ id, toast }) {
  const [conteos, setConteos] = useState([])
  const [otro, setOtro] = useState('')
  const [r, setR] = useState(null)
  useEffect(() => { inv.get('/conteos').then(l => setConteos(l.filter(c => c.id !== id))).catch(() => {}) }, [id])
  const comparar = async () => { try { setR(await inv.get(`/comparar?a=${id}&b=${otro}`)) } catch (e) { toast(e.message, 'error') } }
  const K = ({ k }) => <><td>{r.kpi_a[k] === null ? '-' : nf(r.kpi_a[k])}</td><td>{r.kpi_b[k] === null ? '-' : nf(r.kpi_b[k])}</td></>
  return (
    <div className="panel"><div className="panel-titulo">Comparar contra otro conteo</div>
      <div className="inv-fila"><select className="inp" value={otro} onChange={e => setOtro(e.target.value)}><option value="">Elige otro conteo...</option>{conteos.map(c => <option key={c.id} value={c.id}>{c.nombre} ({c.id})</option>)}</select><button className="btn-principal" disabled={!otro} onClick={comparar}>Comparar</button></div>
      {r && <>
        <div className="sub-pag" style={{ marginTop: 12 }}>Anterior: {r.a.nombre} ({fh(r.a.fecha)}) - Reciente: {r.b.nombre} ({fh(r.b.fecha)}). Ubicaciones en comun: {r.alcance.comunes}.</div>
        <div className="inv-chips"><span className="chip chip-ok">Mejoraron: {r.cuenta.mejoro}</span><span className="chip chip-warn">Empeoraron: {r.cuenta.empeoro}</span><span className="chip">Persisten: {r.cuenta.persiste}</span><span className="chip">Sin diferencia: {r.cuenta.sin_dif}</span></div>
        <table className="tabla"><thead><tr><th>Indicador</th><th>Anterior</th><th>Reciente</th></tr></thead><tbody>
          <tr style={{ cursor: 'default' }}><td>Exactitud por ubicacion (%)</td><K k="exactitud_ubicacion_pct" /></tr><tr style={{ cursor: 'default' }}><td>Exactitud por pieza (%)</td><K k="exactitud_pieza_pct" /></tr>
          <tr style={{ cursor: 'default' }}><td>Faltante (unidades)</td><K k="faltante_unidades" /></tr><tr style={{ cursor: 'default' }}><td>Sobrante (unidades)</td><K k="sobrante_unidades" /></tr></tbody></table>
        <div className="inv-fila" style={{ marginTop: 10 }}><button className="btn-sec" onClick={() => inv.csv(`/comparar/csv?a=${id}&b=${otro}`)}>CSV por ubicacion</button><button className="btn-sec" onClick={() => inv.csv(`/comparar/csv?a=${id}&b=${otro}&seccion=productos`)}>CSV reincidentes</button></div>
        {r.reincidentes.length > 0 && <><div className="panel-titulo" style={{ marginTop: 14 }}>Reincidentes (con diferencia en ambos)</div><table className="tabla"><thead><tr><th>Ubicacion</th><th>Clave</th><th>Dif. anterior</th><th>Dif. reciente</th></tr></thead><tbody>{r.reincidentes.slice(0, 30).map((x, i) => <tr key={i} style={{ cursor: 'default' }}><td>{x.codigo}</td><td>{x.producto}</td><td><Num v={x.dif_a} /></td><td><Num v={x.dif_b} /></td></tr>)}</tbody></table></>}
      </>}
    </div>
  )
}

// ---------- Historial ----------
function Historial({ id, toast }) {
  const [d, setD] = useState(null)
  const [f, setF] = useState({ accion: '', usuario: '', q: '', desde: '', hasta: '' })
  const qs = () => Object.entries(f).filter(([, v]) => v).map(([k, v]) => `${k}=${encodeURIComponent(v)}`).join('&')
  const cargar = useCallback(() => inv.get(`/conteos/${id}/historial?${qs()}`).then(setD).catch(e => toast(e.message, 'error')), [id, toast, f]) // eslint-disable-line
  useEffect(() => { cargar() }, [cargar])
  if (!d) return <div className="cargando">Cargando...</div>
  return (
    <div className="panel">
      <div className="panel-titulo">Historial del conteo ({d.filas.length}{d.tope ? '+' : ''})</div>
      <div className="sub-pag">Todo lo que se hizo queda guardado aqui: capturas corregidas, fusiones de claves, reconteos, esperado completado, costos, comprometido, respaldos, cortes y sincronizaciones con Odoo.</div>
      <div className="inv-fila" style={{ margin: '8px 0', flexWrap: 'wrap' }}>
        <select className="inp" value={f.accion} onChange={e => setF({ ...f, accion: e.target.value })}><option value="">Todas las acciones</option>{d.acciones.map(a => <option key={a} value={a}>{a}</option>)}</select>
        <input className="inp" placeholder="Usuario" value={f.usuario} onChange={e => setF({ ...f, usuario: e.target.value })} />
        <input className="inp" placeholder="Buscar texto (clave, ubicacion...)" value={f.q} onChange={e => setF({ ...f, q: e.target.value })} />
        <input className="inp" type="date" value={f.desde} onChange={e => setF({ ...f, desde: e.target.value })} aria-label="Desde" />
        <input className="inp" type="date" value={f.hasta} onChange={e => setF({ ...f, hasta: e.target.value })} aria-label="Hasta" />
        <button className="btn-sec" onClick={() => inv.xlsx(`/conteos/${id}/historial.xlsx?${qs()}`, `${id}_historial.xlsx`).catch(e => toast(e.message, 'error'))}>Excel</button>
      </div>
      {d.filas.length === 0 ? <div className="sub-pag">Sin movimientos con esos filtros.</div> : (
        <div className="lista-scroll"><table className="tabla"><thead><tr><th>Fecha</th><th>Usuario</th><th>Accion</th><th>Detalle</th></tr></thead>
          <tbody>{d.filas.map((x, i) => <tr key={i} style={{ cursor: 'default' }}><td style={{ whiteSpace: 'nowrap' }}>{fh(x.fecha)}</td><td>{x.usuario}</td><td><span className="chip">{x.accion}</span></td><td>{x.detalle}</td></tr>)}</tbody></table></div>)}
    </div>
  )
}

// ---------- Desempeno del equipo ----------
const hrs = m => m === null || m === undefined ? '-' : m >= 60 ? `${Math.floor(m / 60)} h ${Math.round(m % 60)} min` : `${Math.round(m)} min`
function Desempeno({ id, toast }) {
  const [d, setD] = useState(null)
  const [ver, setVer] = useState(null)
  useEffect(() => { inv.get(`/conteos/${id}/desempeno`).then(setD).catch(e => toast(e.message, 'error')) }, [id, toast])
  if (!d) return <div className="cargando">Calculando...</div>
  const r = d.resumen
  return (
    <>
      <div className="inv-kpis">
        <Kpi t="Contadores" v={r.contadores} n={`${r.ubicaciones_con_captura} ubicaciones con captura`} />
        <Kpi t="Ritmo del equipo" v={r.ubic_hora_equipo === null ? '-' : r.ubic_hora_equipo + ' ubic./h'} n={`${r.horas_activas} h de trabajo activo`} />
        <Kpi t="Exactitud vs valor final" v={r.exactitud_equipo_pct === null ? '-' : r.exactitud_equipo_pct + '%'} n={`${r.capturas_contrastadas} capturas contrastadas`} />
        <Kpi t="Pidieron reconteo" v={r.reconteo_pct + '%'} n={`${r.ubicaciones_con_reconteo} ubicaciones`} />
      </div>
      {d.por_division && d.por_division.length > 0 && <div className="panel"><div className="panel-titulo">Dónde se concentran las diferencias</div>
        <div className="sub-pag">Renglones contados que no coinciden con el sistema, por división del producto.</div>
        <div className="lista-scroll"><table className="tabla"><thead><tr><th>División</th><th>Renglones contados</th><th>Con diferencia</th><th>% con diferencia</th></tr></thead>
          <tbody>{d.por_division.map(x => <tr key={x.nombre} style={{ cursor: 'default' }}><td><b>{x.nombre}</b></td><td>{nf(x.lineas)}</td><td>{nf(x.con_diferencia)}</td><td><span className="cnt-barra"><span style={{ width: Math.min(100, x.pct) + '%' }} /></span> {x.pct}%</td></tr>)}</tbody></table></div></div>}
      <div className="panel">
        <div className="panel-titulo">Por persona</div>
        {d.personas.length === 0 ? <div className="sub-pag">Aun no hay capturas.</div> : (
          <div className="lista-scroll"><table className="tabla"><thead><tr><th>Persona</th><th>Ubicaciones</th><th>Renglones</th><th>Piezas</th><th>Tiempo activo</th><th>Ubic./hora</th><th>Exactitud</th><th>Errores</th><th>Sin contraste</th><th>Recuentos hechos</th><th>1a captura sin dif.</th></tr></thead>
            <tbody>{d.personas.map(x => (
              <tr key={x.persona} style={{ cursor: x.errores ? 'pointer' : 'default' }} onClick={() => x.errores && setVer(x)}>
                <td>{x.persona}</td><td>{x.ubicaciones}</td><td>{x.renglones}</td><td>{nf(x.piezas)}</td><td>{hrs(x.minutos_activos)}</td><td>{x.ubic_hora ?? '-'}</td>
                <td>{x.exactitud_pct === null ? '-' : <b className={x.exactitud_pct < 90 ? 'inv-neg' : ''}>{x.exactitud_pct}%</b>}</td>
                <td>{x.errores ? <span className="chip">{x.errores} ver</span> : 0}</td><td>{x.sin_contraste}</td><td>{x.recuentos_hechos}</td><td>{x.primera_sin_dif_pct === null ? '-' : x.primera_sin_dif_pct + '%'}</td></tr>))}</tbody></table></div>)}
        {d.notas.map((n, i) => <div key={i} className="sub-pag" style={{ marginTop: 4 }}>{n}</div>)}
      </div>
      {d.por_dia.length > 0 && <div className="panel"><div className="panel-titulo">Avance por dia</div>
        <table className="tabla"><thead><tr><th>Dia</th><th>Ubicaciones</th><th>Contadores</th><th>Renglones</th></tr></thead>
          <tbody>{d.por_dia.map(x => <tr key={x.fecha} style={{ cursor: 'default' }}><td>{x.fecha}</td><td>{x.ubicaciones}</td><td>{x.contadores}</td><td>{x.renglones}</td></tr>)}</tbody></table></div>}
      {ver && <Modal titulo={`Capturas que no coincidieron: ${ver.persona}`} sub="Comparadas con el valor final (decision del supervisor o ultimo reconteo)." onClose={() => setVer(null)}>
        <div className="lista-scroll"><table className="tabla"><thead><tr><th>Ubicacion</th><th>Producto</th><th>Ronda</th><th>Conto</th><th>Valor final</th></tr></thead>
          <tbody>{ver.detalle_errores.map((e, i) => <tr key={i} style={{ cursor: 'default' }}><td>{e.ubicacion}</td><td>{e.producto}</td><td>{e.ronda}</td><td>{nf(e.contado)}</td><td>{nf(e.final)}</td></tr>)}</tbody></table></div>
        {ver.errores > ver.detalle_errores.length && <div className="sub-pag">Se muestran {ver.detalle_errores.length} de {ver.errores}; el Excel trae todos.</div>}</Modal>}
    </>
  )
}

// ---------- Respaldos ----------
function Respaldos({ id, toast, onCambio }) {
  const [lista, setLista] = useState(null)
  const [nota, setNota] = useState('')
  const [ver, setVer] = useState(null)
  const [ocupado, setOcupado] = useState(false)
  const [cortes, setCortes] = useState([])
  const [conCorte, setConCorte] = useState(true)
  const [conMov, setConMov] = useState(false)
  const cargar = useCallback(() => { inv.get(`/conteos/${id}/respaldos`).then(setLista).catch(e => toast(e.message, 'error')); inv.get(`/conteos/${id}/cortes`).then(setCortes).catch(() => {}) }, [id, toast])
  useEffect(() => { cargar() }, [cargar])
  const crear = async () => {
    setOcupado(true)
    try {
      const r = await inv.post(`/conteos/${id}/respaldos`, { nota }); let msg = 'Respaldo ' + r.id + ' guardado'
      if (conCorte) { const k = await inv.post(`/conteos/${id}/cortes`, { nota, movimientos: conMov }); msg += ' y corte del reporte final ' + k.id }
      toast(msg, 'ok'); setNota(''); cargar()
    } catch (e) { toast(e.message, 'error') }
    setOcupado(false)
  }
  const verificar = async r => { try { setVer({ id: r.id, ...(await inv.get(`/respaldos/${r.id}/verificar`)) }) } catch (e) { toast(e.message, 'error') } }
  const restaurar = async r => {
    const t = window.prompt(`Esto devuelve el conteo ${id} al estado del respaldo ${r.id} (${fh(r.fecha)}). Antes se guarda un respaldo del estado actual.\nPara confirmar escribe el codigo del conteo:`)
    if (t === null) return
    try { await inv.post(`/respaldos/${r.id}/restaurar`, { confirmar: t.trim() }); toast('Conteo restaurado', 'ok'); setVer(null); cargar(); onCambio && onCambio() } catch (e) { toast(e.message, 'error') }
  }
  if (!lista) return <div className="cargando">Cargando...</div>
  return (
    <>
      <div className="panel">
        <div className="panel-titulo">Respaldo del conteo</div>
        <div className="sub-pag">Guarda una foto completa del conteo (ubicaciones, capturas, rondas, incidencias, comprometido) y de las existencias de Odoo y costos al momento. Se guarda aqui mismo; no modifica Odoo. Tambien se guarda uno automatico al cerrar el conteo.</div>
        <div className="inv-fila" style={{ marginTop: 8 }}>
          <input className="inp" style={{ flex: 1 }} placeholder="Nota (ej. antes de ajustes y movimientos)" value={nota} onChange={e => setNota(e.target.value)} maxLength={200} />
          <button className="btn-principal" disabled={ocupado} onClick={crear}>{ocupado ? 'Guardando...' : 'Crear respaldo ahora'}</button>
        </div>
        <label className="sub-pag" style={{ display: 'block', marginTop: 6 }}><input type="checkbox" checked={conCorte} onChange={e => setConCorte(e.target.checked)} /> Guardar tambien un corte del reporte final (comparacion contra Odoo, compensaciones, comprometido, por acomodar)</label>
        {conCorte && <label className="sub-pag" style={{ display: 'block', marginLeft: 22 }}><input type="checkbox" checked={conMov} onChange={e => setConMov(e.target.checked)} /> Incluir movimientos de Odoo (consulta a Odoo, tarda mas)</label>}
      </div>
      <div className="panel">
        <div className="panel-titulo">Respaldos guardados ({lista.length})</div>
        {lista.length === 0 ? <div className="sub-pag">Aun no hay respaldos.</div> : (
          <div className="lista-scroll"><table className="tabla"><thead><tr><th>Respaldo</th><th>Fecha</th><th>Tipo</th><th>Nota</th><th>Hecho por</th><th>Contenido</th><th /></tr></thead>
            <tbody>{lista.map(r => (
              <tr key={r.id} style={{ cursor: 'default' }}>
                <td><b>{r.id}</b><div className="sub-pag">{r.kb} KB - {r.sha256.slice(0, 8)}</div></td><td>{fh(r.fecha)}</td><td>{r.tipo === 'previo' ? 'previo a restaurar' : r.tipo}</td><td>{r.nota}</td><td>{r.usuario}</td>
                <td className="sub-pag">{r.filas.lineas} lineas, {r.filas.ubicaciones} ubic., {r.filas.existencias_odoo} exist. Odoo</td>
                <td><div className="inv-fila">
                  <button className="btn-sec" onClick={() => verificar(r)}>Comparar con hoy</button>
                  <button className="btn-sec" onClick={() => inv.xlsx(`/respaldos/${r.id}/xlsx`, `${id}_${r.id}.xlsx`).catch(e => toast(e.message, 'error'))}>Excel</button>
                  <button className="btn-sec" onClick={() => inv.gz(`/respaldos/${r.id}/descargar`, `${id}_${r.id}.json.gz`).catch(e => toast(e.message, 'error'))}>Archivo</button>
                  <button className="btn-sec" onClick={() => restaurar(r)}>Restaurar</button>
                </div></td>
              </tr>))}</tbody></table></div>)}
      </div>
      <div className="panel">
        <div className="panel-titulo">Cortes del reporte final ({cortes.length})</div>
        <div className="sub-pag">Cada corte guarda las cifras ya calculadas en ese momento (valor sistema vs contado, faltantes, sobrantes, compensaciones, comprometido, por acomodar), para poder revisarlas despues aunque cambien los datos.</div>
        {cortes.length > 0 && <div className="lista-scroll"><table className="tabla"><thead><tr><th>Corte</th><th>Fecha</th><th>Nota</th><th>Hecho por</th><th>Valor sistema</th><th>Valor contado</th><th>Diferencia</th><th /></tr></thead>
          <tbody>{cortes.map(k => { const v = (k.resumen || {}).valor || {}; return (
            <tr key={k.id} style={{ cursor: 'default' }}><td><b>{k.id}</b><div className="sub-pag">{k.kb} KB{k.parametros.movimientos ? ' - con movimientos' : ''}</div></td><td>{fh(k.fecha)}</td><td>{k.nota}</td><td>{k.usuario}</td>
              <td>{v.valor_sistema === undefined ? '-' : dinero(v.valor_sistema)}</td><td>{v.valor_contado === undefined ? '-' : dinero(v.valor_contado)}</td><td>{v.diferencia === undefined ? '-' : dinero(v.diferencia)}</td>
              <td><div className="inv-fila">
                <button className="btn-sec" onClick={() => inv.xlsx(`/cortes/${k.id}/xlsx`, `${id}_${k.id}.xlsx`).catch(e => toast(e.message, 'error'))}>Excel</button>
                <button className="btn-sec" onClick={() => inv.gz(`/cortes/${k.id}/descargar`, `${id}_${k.id}.json.gz`).catch(e => toast(e.message, 'error'))}>Archivo</button>
              </div></td></tr>) })}</tbody></table></div>}
      </div>
      {ver && (
        <div className="panel">
          <div className="panel-titulo">Comparacion: respaldo {ver.id} contra el estado actual</div>
          {ver.sin_cambios ? <div className="sub-pag">Sin cambios: el conteo esta igual que en el respaldo.</div> : (
            <>
              <div className="sub-pag">{ver.lineas_cambiadas.length} lineas y {ver.ubicaciones_cambiadas.length} ubicaciones han cambiado desde el respaldo.</div>
              {ver.lineas_cambiadas.length > 0 && <div className="lista-scroll"><table className="tabla"><thead><tr><th>Ubicacion</th><th>Producto</th><th>Cambio</th><th>Contado antes</th><th>Contado ahora</th></tr></thead>
                <tbody>{ver.lineas_cambiadas.map((x, i) => <tr key={i} style={{ cursor: 'default' }}><td>{x.codigo}</td><td><b>{x.producto}</b></td><td>{x.cambio}</td><td>{x.contado_antes ?? '-'}</td><td>{x.contado_ahora ?? '-'}</td></tr>)}</tbody></table></div>}
              {ver.ubicaciones_cambiadas.length > 0 && <div className="lista-scroll" style={{ marginTop: 8 }}><table className="tabla"><thead><tr><th>Ubicacion</th><th>Antes</th><th>Ahora</th></tr></thead>
                <tbody>{ver.ubicaciones_cambiadas.map((x, i) => <tr key={i} style={{ cursor: 'default' }}><td>{x.codigo}</td><td>{x.antes}</td><td>{x.ahora}</td></tr>)}</tbody></table></div>}
            </>)}
        </div>)}
    </>
  )
}

export default function Gestion({ id, conteo, toast, onCambio }) {
  const [s, setS] = useState('reporte')
  useEffect(() => { const f = (e) => { if (e.detail && e.detail.sec) setS(e.detail.sec) }; window.addEventListener('inv-ir', f); return () => window.removeEventListener('inv-ir', f) }, [])
  const et = ETAPAS.find(e => e[3].includes(s)) || ETAPAS[0]
  const nombre = Object.fromEntries(SEC)
  return (
    <>
      <div className="seg-ctl inv-tabs inv-no-print etapas" role="tablist" aria-label="Etapa">{ETAPAS.map(e => <button key={e[0]} role="tab" aria-selected={et[0] === e[0]} className={'seg-btn' + (et[0] === e[0] ? ' on' : '')} onClick={() => setS(e[3][0])}>{e[1]}</button>)}</div>
      <div className="etapa-sub inv-no-print"><span className="etapa-desc">{et[2]}</span>
        <div className="etapa-secs" role="tablist" aria-label="Sección">{et[3].map(k => <button key={k} role="tab" aria-selected={s === k} className={'etapa-chip' + (s === k ? ' on' : '')} onClick={() => setS(k)}>{nombre[k]}</button>)}</div></div>
      {s === 'reporte' && <Resumen id={id} toast={toast} />}
      {s === 'reconteo' && <Reconteo id={id} toast={toast} onCambio={onCambio} />}
      {s === 'capturas' && <Capturas id={id} toast={toast} onCambio={onCambio} />}
      {s === 'mov' && <Movimientos id={id} toast={toast} />}
      {s === 'comp' && <Comprometido id={id} toast={toast} />}
      {s === 'sku' && <RecoSku id={id} toast={toast} />}
      {s === 'final' && <Final id={id} conteo={conteo} toast={toast} />}
      {s === 'informes' && <Informes id={id} toast={toast} quien={quienEs()} />}
      {s === 'skus' && <SkusSociedad id={id} toast={toast} />}
      {s === 'soc' && <Sociedades id={id} toast={toast} />}
      {s === 'comparar' && <Comparar id={id} toast={toast} />}
      {s === 'desemp' && <Desempeno id={id} toast={toast} />}
      {s === 'historial' && <Historial id={id} toast={toast} />}
      {s === 'respaldos' && <Respaldos id={id} toast={toast} onCambio={onCambio} />}
    </>
  )
}
