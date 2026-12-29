// Ventas y Seguimiento: ofertas y precios de rehabilitados, ventas, rastreo de OV (Refacciones) y seguimiento de guias.
import React, { useEffect, useState, useCallback, useMemo } from 'react'
import * as api from './api'
import { nf } from './util'
import { Grado } from './Rehab.jsx'
import { Precios, Venta, Cotizador } from './ComercialVentas.jsx'
import { VistaSeguimiento } from './Seguimiento.jsx'

const com = api.com
const $ = (n) => '$' + new Intl.NumberFormat('es-MX', { maximumFractionDigits: 2 }).format(n || 0)
const Err = ({ t }) => t ? <div className="ov-aviso ov-aviso--mal" role="alert">{t}</div> : null

// ───── Ofertas: tarimas listas para vender, con precio por producto y por tarima
function Ofertas({ gerencia, toast, rol }) {
  const [d, setD] = useState(null)
  const [err, setErr] = useState('')
  const [q, setQ] = useState('')
  const [abierta, setAbierta] = useState('')
  const [form, setForm] = useState(null)      // { tarima, cliente, dias } mientras se aparta
  const [dias0, setDias0] = useState(5)
  const [ocupado, setOcupado] = useState(false)
  const [sel, setSel] = useState({})           // tarimas elegidas para descargar la oferta
  const cargar = useCallback(() => com.get('/ofertas').then(setD).catch(e => setErr(e.message)), [])
  useEffect(() => { cargar(); com.get('/config').then(c => setDias0(c.apartado_dias)).catch(() => {}) }, [cargar])
  const jefe = rol === 'admin' || rol === 'gerente_comercial'
  const apartar = async () => {
    setOcupado(true)
    try { await com.post('/apartar', form); toast('Tarima apartada', 'ok'); setForm(null); cargar() } catch (e) { toast(e.message, 'error') } finally { setOcupado(false) }
  }
  const liberar = async (t) => {
    setOcupado(true)
    try { await com.post('/apartar/liberar', { tarima: t }); toast('Apartado liberado', 'ok'); cargar() } catch (e) { toast(e.message, 'error') } finally { setOcupado(false) }
  }
  if (err) return <Err t={err} />
  if (!d) return <div className="sub-pag">Cargando…</div>
  const elegidas = Object.keys(sel).filter(k => sel[k])
  const bajar = async (fmt) => { try { await com.exportarOfertas(elegidas, fmt) } catch (e) { toast(e.message, 'error') } }
  const f = q.trim().toLowerCase()
  const coincide = (t) => !f || [t.nombre, ...t.partidas.map(p => p.modelo + ' ' + p.descripcion)].join(' ').toLowerCase().includes(f)
  const tarimas = d.tarimas.filter(coincide)
  return (
    <>
      <section className="panel">
        <div className="ov-lista-cab">
          <div className="panel-titulo" style={{ margin: 0 }}>Tarimas ofertadas · {nf(d.totales.tarimas)}</div>
          <input className="inp" placeholder="Buscar tarima, modelo o descripción" value={q} onChange={e => setQ(e.target.value)} />
        </div>
        <div className="reh-fila">
          <button type="button" className="btn-sec" onClick={() => bajar('xlsx')}>Descargar Excel ({elegidas.length ? elegidas.length + ' tarima(s) elegida(s)' : 'todas las ofertadas'})</button>
          <button type="button" className="btn-sec" onClick={() => bajar('csv')}>Descargar CSV</button>
          {elegidas.length > 0 && <button type="button" className="btn-sec" onClick={() => setSel({})}>Quitar selección</button>}
        </div>
        <div className="sub-pag">{nf(d.totales.equipos)} equipos · valor a precio de lista {$(d.totales.valor)}. Una tarima se ofrece cuando está en almacén, validada, con unidad de negocio y todos sus equipos tienen precio.</div>
        {tarimas.length === 0 && <div className="sub-pag">No hay tarimas ofertadas con ese filtro.</div>}
        {tarimas.map(t => (
          <div key={t.tarima} className="panel" style={{ marginTop: 8 }}>
            <label className="an-nota" style={{ display: 'inline-flex', gap: 6, alignItems: 'center', marginBottom: 4 }}><input type="checkbox" checked={!!sel[t.tarima]} onChange={() => setSel(x => ({ ...x, [t.tarima]: !x[t.tarima] }))} aria-label={'Elegir ' + (t.nombre || t.tarima) + ' para la oferta'} /> Incluir en la oferta</label>
            <button type="button" className="btn-sec" style={{ width: '100%', display: 'flex', justifyContent: 'space-between' }} onClick={() => setAbierta(abierta === t.tarima ? '' : t.tarima)} aria-expanded={abierta === t.tarima}>
              <span><b>{t.nombre || t.tarima}</b> · {nf(t.equipos)} equipos · {(t.ubicaciones || []).join(', ')}{t.apartada && <span className="chip chip-warn" style={{ marginLeft: 8 }}>Apartada: {t.apartada.cliente} hasta {t.apartada.hasta}</span>}</span>
              <span><b>{$(t.total)}</b> sin IVA · {$(t.total_iva)} con IVA{t.descuento_pct > 0 && <span className="an-nota"> · completa {$(t.total_con_descuento)} sin IVA / {$(t.total_con_descuento_iva)} con IVA (−{t.descuento_pct}%)</span>}</span>
            </button>
            <div style={{ display: 'flex', gap: 8, marginTop: 8, flexWrap: 'wrap', alignItems: 'center' }}>
              {t.apartada ? (
                <>
                  <span className="sub-pag" style={{ margin: 0 }}>Apartada por {t.apartada.mia ? 'ti' : t.apartada.por}</span>
                  {(t.apartada.mia || jefe) && <button type="button" className="btn-sec" disabled={ocupado} onClick={() => liberar(t.tarima)}>Liberar apartado</button>}
                </>
              ) : form && form.tarima === t.tarima ? (
                <>
                  <input className="inp" placeholder="Cliente" value={form.cliente} onChange={e => setForm({ ...form, cliente: e.target.value })} aria-label="Cliente" />
                  <select className="inp" value={form.dias} onChange={e => setForm({ ...form, dias: +e.target.value })} aria-label="Días de apartado">
                    {[1, 2, 3, 4, 5, 6, 7].map(n => <option key={n} value={n}>{n} día(s)</option>)}
                  </select>
                  <button type="button" className="btn-principal" disabled={ocupado || form.cliente.trim().length < 3} onClick={apartar}>Apartar</button>
                  <button type="button" className="btn-sec" onClick={() => setForm(null)}>Cancelar</button>
                </>
              ) : <button type="button" className="btn-sec" onClick={() => setForm({ tarima: t.tarima, cliente: '', dias: dias0 })}>Apartar para un cliente</button>}
            </div>
            {abierta === t.tarima && (
              <table className="tabla" style={{ marginTop: 8 }}>
                <thead><tr><th>SKU</th><th>Descripción</th><th>Clasif.</th><th>Cant.</th><th>Precio sin IVA</th><th>Precio con IVA</th><th>Tarima completa sin IVA</th><th>Tarima completa con IVA</th></tr></thead>
                <tbody>{t.partidas.map((p, i) => <tr key={i}><td>{p.modelo}</td><td>{p.descripcion}</td><td><Grado g={p.grado} /></td><td>{nf(p.cantidad)}</td><td>{$(p.precio)}</td><td>{$(p.precio_iva)}</td><td>{$(p.precio_tarima)}</td><td>{$(p.precio_tarima_iva)}</td></tr>)}</tbody>
              </table>
            )}
          </div>
        ))}
      </section>
      {d.sueltos.length > 0 && (
        <section className="panel">
          <div className="panel-titulo">Productos sueltos (sin tarima) · {$(d.totales.valor_sueltos)}</div>
          <table className="tabla">
            <thead><tr><th>Modelo</th><th>Descripción</th><th>Grado</th><th>Cant.</th><th>Precio sin IVA</th><th>Precio con IVA</th></tr></thead>
            <tbody>{d.sueltos.map((p, i) => <tr key={i}><td>{p.modelo}</td><td>{p.descripcion}</td><td><Grado g={p.grado} /></td><td>{nf(p.cantidad)}</td><td>{$(p.precio)}</td><td>{$(p.precio_iva)}</td></tr>)}</tbody>
          </table>
        </section>
      )}
      {gerencia && (d.no_ofertadas || []).length > 0 && (
        <section className="panel">
          <div className="panel-titulo">Aún no ofertables · {d.no_ofertadas.length}</div>
          <table className="tabla">
            <thead><tr><th>Tarima</th><th>Equipos</th><th>Motivo</th></tr></thead>
            <tbody>{d.no_ofertadas.map(n => <tr key={n.tarima}><td>{n.nombre || n.tarima}</td><td>{nf(n.equipos)}</td><td>{n.razones.join(' · ')}</td></tr>)}</tbody>
          </table>
        </section>
      )}
    </>
  )
}

// ───── Aviso: rehabilitados que ya estan o van a llegar y no tienen precio
function AvisoPrecios({ datos, onIr }) {
  if (!datos || !datos.visible || !datos.total) return null
  return (
    <div className="ov-aviso" role="status">
      <b>{nf(datos.total)} modelo(s) de rehabilitados sin precio (falta costo en Odoo o descuento de su clasificación).</b> {nf(datos.equipos)} equipo(s) en almacén en {nf(datos.tarimas)} tarima(s) no se pueden ofertar{datos.por_llegar ? ` y ${nf(datos.por_llegar)} más están por llegar` : ''}.{' '}
      <button type="button" className="btn-sec" onClick={onIr}>Ver precios</button>
    </div>
  )
}

function Reglas({ toast }) {
  const [c, setC] = useState(null)
  const [ocupado, setOcupado] = useState(false)
  useEffect(() => { com.get('/config').then(setC).catch(e => toast(e.message, 'error')) }, [toast])
  if (!c) return <div className="sub-pag">Cargando…</div>
  const guardar = async () => {
    setOcupado(true)
    try { await com.put('/config', { apartado_dias: c.apartado_dias, desc_tarima: c.desc_tarima, base_div: c.base_div, piso_div: c.piso_div, descuentos: c.descuentos }); toast('Reglas guardadas', 'ok') } catch (e) { toast(e.message, 'error') } finally { setOcupado(false) }
  }
  const mg = (g) => c.descuentos[g] != null && c.descuentos[g] >= 0 ? c.descuentos[g] : ''
  return (
    <section className="panel">
      <div className="panel-titulo">Reglas de venta</div>
      <div className="sub-pag">El precio de lista de cada equipo parte de la lista costo + 15 (costo de Odoo ÷ 0.85, sin IVA) menos el descuento de su clasificación; si queda bajo el costo se usa costo + 1 %, y termina en 5 o 9. Una clasificación sin descuento no tiene precio y no se oferta ni se vende (hasta que se defina).</div>
      <div className="reh-fila">
        {['AA', 'A', 'B', 'C'].map(g => (
          <label className="an-campo" key={g}>Descuento clasificación {g} (%)
            <input className="inp" type="number" min="0" max="100" step="0.5" style={{ width: 110 }} placeholder="sin definir" value={mg(g)} onChange={e => setC({ ...c, descuentos: { ...c.descuentos, [g]: e.target.value === '' ? null : e.target.value } })} /></label>
        ))}
      </div>
      <div className="reh-fila">
        <label className="an-campo">Divisor de la lista base (costo ÷ …)
          <input className="inp" type="number" min="0.01" max="1" step="0.01" style={{ width: 110 }} value={c.base_div} onChange={e => setC({ ...c, base_div: e.target.value })} /></label>
        <label className="an-campo">Divisor del piso si queda bajo costo (costo ÷ …)
          <input className="inp" type="number" min="0.01" max="1" step="0.01" style={{ width: 110 }} value={c.piso_div} onChange={e => setC({ ...c, piso_div: e.target.value })} /></label>
      </div>
      <div className="sub-pag">0.85 = lista costo + 15 (como la hoja); 0.99 = piso costo + 1 %.</div>
      <div className="an-campo"><label>Descuento al comprar la tarima completa (%)</label>
        <input className="inp" type="number" min="0" max="100" step="0.5" value={c.desc_tarima} onChange={e => setC({ ...c, desc_tarima: e.target.value })} />
        <div className="sub-pag">Se aplica sobre el total de la tarima (suma de los precios de sus equipos). Equipos sueltos o tarima incompleta: precio de lista.</div></div>
      <div className="an-campo"><label>Días de apartado por defecto (máximo {c.apartado_max})</label>
        <input className="inp" type="number" min="1" max={c.apartado_max} value={c.apartado_dias} onChange={e => setC({ ...c, apartado_dias: e.target.value })} /></div>
      <button className="btn-principal" disabled={ocupado} onClick={guardar}>Guardar reglas</button>
    </section>
  )
}

function PorPrecio({ datos }) {
  if (!datos || !datos.visible || !datos.filas.length) return null
  return (
    <section className="panel">
      <div className="panel-titulo">Modelos por poner precio</div>
      <table className="tabla">
        <thead><tr><th>Modelo</th><th>Descripción</th><th>Grado</th><th>En almacén</th><th>Por llegar</th><th>Tarimas</th><th>Desde</th></tr></thead>
        <tbody>{datos.filas.map((f, i) => <tr key={i}><td>{f.modelo} {f.nuevo && <span className="chip chip-warn">Nuevo</span>}</td><td>{f.descripcion}</td><td><Grado g={f.grado} /></td><td>{nf(f.en_almacen)}</td><td>{nf(f.por_llegar)}</td><td>{nf(f.tarimas)}</td><td>{f.desde}</td></tr>)}</tbody>
      </table>
    </section>
  )
}

// ───── Rastreo de OV (Refacciones)
function RastreoOV() {
  const [num, setNum] = useState('')
  const [d, setD] = useState(null)
  const [err, setErr] = useState('')
  const [carga, setCarga] = useState(false)
  const buscar = async (e) => {
    e.preventDefault(); setErr(''); setD(null); setCarga(true)
    try { setD(await com.get('/ov/' + encodeURIComponent(num.trim()))) } catch (x) { setErr(x.message) } finally { setCarga(false) }
  }
  return (
    <>
      <section className="panel">
        <div className="panel-titulo">Rastreo de orden de venta (Refacciones)</div>
        <form onSubmit={buscar} className="an-campo" style={{ display: 'flex', gap: 8 }}>
          <input className="inp" placeholder="Número de OV, por ejemplo S103403" value={num} onChange={e => setNum(e.target.value)} aria-label="Número de OV" />
          <button className="btn-principal" disabled={carga || num.trim().length < 3}>{carga ? 'Buscando…' : 'Consultar'}</button>
        </form>
        <Err t={err} />
      </section>
      {d && <VistaSeguimiento d={d} />}
    </>
  )
}

// ───── Guias: el numero de guia lleva a la pagina oficial de la paqueteria
export function EnlaceGuia({ g }) {
  const r = g.rastreo
  if (!r || !r.url) return <span>{g.guia}</span>
  const abrir = () => { if (!r.directo && navigator.clipboard) navigator.clipboard.writeText(g.guia).catch(() => {}) }
  return (
    <a href={r.url} target="_blank" rel="noopener noreferrer" onClick={abrir}
      title={r.directo ? 'Abrir el rastreo oficial de ' + g.paqueteria : 'Se copia la guía; pégala en el rastreo de ' + g.paqueteria}>
      {g.guia} ↗
    </a>
  )
}

function Guias({ gerencia }) {
  const [q, setQ] = useState('')
  const [dias, setDias] = useState(30)
  const [paq, setPaq] = useState('')
  const [d, setD] = useState(null)
  const [err, setErr] = useState('')
  const [carga, setCarga] = useState(false)
  const [carriers, setCarriers] = useState([])   // opciones de paquetería: se conservan aunque el filtro deje una sola
  const cargar = useCallback(async (texto) => {
    setErr(''); setCarga(true)
    try {
      if (gerencia) { const r = await com.get('/guias?' + new URLSearchParams({ dias, paqueteria: paq, q: texto || '' })); setD(r); if (!paq) setCarriers(r.paqueterias || []) }
      else if ((texto || '').trim().length >= 3) setD(await com.get('/guias/buscar?q=' + encodeURIComponent(texto.trim())))
    } catch (x) { setErr(x.message); setD(null) } finally { setCarga(false) }
  }, [gerencia, dias, paq])
  useEffect(() => { if (gerencia) cargar(q) }, [gerencia, dias, paq]) // eslint-disable-line react-hooks/exhaustive-deps
  const lista = useMemo(() => (d && d.guias) || [], [d])
  return (
    <>
      <section className="panel">
        <div className="panel-titulo">Seguimiento de guías</div>
        <form onSubmit={e => { e.preventDefault(); cargar(q) }} className="an-campo" style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <input className="inp" placeholder="OV, factura, entrega o número de guía" value={q} onChange={e => setQ(e.target.value)} aria-label="Buscar guía" />
          {gerencia && (
            <>
              <select className="inp" value={dias} onChange={e => setDias(+e.target.value)} aria-label="Periodo">
                {[7, 15, 30, 60, 90].map(n => <option key={n} value={n}>Últimos {n} días</option>)}
              </select>
              <select className="inp" value={paq} onChange={e => setPaq(e.target.value)} aria-label="Paquetería">
                <option value="">Todas las paqueterías</option>
                {carriers.map(p => <option key={p.paqueteria} value={p.paqueteria}>{p.paqueteria} ({p.guias})</option>)}
              </select>
            </>
          )}
          <button className="btn-principal" disabled={carga}>{carga ? 'Buscando…' : 'Buscar'}</button>
        </form>
        <div className="sub-pag">Haz clic en el número de guía para abrir el rastreo oficial de la paquetería. El estatus de entrega lo muestra la paquetería.</div>
        <Err t={err} />
      </section>
      {d && (
        <section className="panel">
          <div className="panel-titulo">{nf(lista.length)} guía(s){d.truncado ? ' (se muestran las más recientes)' : ''}</div>
          {d.ocultas > 0 && <div className="sub-pag">{d.ocultas} guía(s) de esa búsqueda pertenecen a otro vendedor y no se muestran.</div>}
          {lista.length === 0 ? <div className="sub-pag">Sin resultados.</div> : (
            <div className="lista-scroll">
              <table className="tabla">
                <thead><tr><th>Envío</th><th>OV</th><th>Factura</th><th>Paquetería</th><th>Guía</th><th>Bultos</th><th>Destino</th><th>Cliente</th><th>Estatus</th></tr></thead>
                <tbody>{lista.map(g => (
                  <tr key={g.llave || g.guia + g.orden}>
                    <td>{g.fecha_envio}</td><td>{g.orden}</td><td>{g.factura}</td><td>{g.paqueteria}</td>
                    <td><EnlaceGuia g={g} /></td><td>{nf(g.bultos)}</td>
                    <td>{[g.municipio, g.estado].filter(Boolean).join(', ')}</td><td>{g.cliente}</td><td>{g.estatus}</td>
                  </tr>))}</tbody>
              </table>
            </div>
          )}
        </section>
      )}
    </>
  )
}

export default function Comercial({ toast }) {
  const rol = api.rolEn('comercial')
  const gerencia = rol === 'admin' || rol === 'comercial' || rol === 'gerente_comercial'
  const cancela = rol === 'admin' || rol === 'gerente_comercial'
  const vende = gerencia || rol === 'garantias'
  const [tab, setTab] = useState('ofertas')
  const [pend, setPend] = useState(null)
  const refrescar = useCallback(() => { if (gerencia) com.get('/pendientes').then(setPend).catch(() => {}) }, [gerencia])
  useEffect(() => { refrescar() }, [refrescar])
  const tabs = [['ofertas', 'Ofertas'], ...(gerencia ? [['precios', 'Precios'], ['cotizador', 'Cotizador de rehabilitados']] : []), ...(vende ? [['venta', 'Venta']] : []), ['ov', 'Rastreo de OV'], ['guias', 'Guías'], ...(cancela ? [['reglas', 'Reglas']] : [])]
  return (
    <div className="contenedor">
      <div className="titulo-pag">Ventas y Seguimiento</div>
      <div className="sub-pag">Ofertas de rehabilitados, ventas, rastreo de OV y seguimiento de guías</div>
      <AvisoPrecios datos={pend} onIr={() => setTab('precios')} />
      <div className="seg-ctl reh-tabs" role="tablist">
        {tabs.map(([k, x]) => <button key={k} role="tab" aria-selected={tab === k} className={'seg-btn' + (tab === k ? ' on' : '')} onClick={() => setTab(k)}>{x}{k === 'precios' && pend && pend.total ? ` (${pend.total})` : ''}</button>)}
      </div>
      {tab === 'ofertas' && <Ofertas gerencia={gerencia} toast={toast} rol={rol} />}
      {tab === 'precios' && gerencia && <><PorPrecio datos={pend} /><Precios toast={toast} /></>}
      {tab === 'cotizador' && gerencia && <Cotizador />}
      {tab === 'venta' && vende && <Venta toast={toast} puedeCancelar={cancela} />}
      {tab === 'ov' && <RastreoOV />}
      {tab === 'guias' && <Guias gerencia={gerencia} />}
      {tab === 'reglas' && cancela && <Reglas toast={toast} />}
    </div>
  )
}
