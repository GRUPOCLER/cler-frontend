// Ventas de rehabilitados: ofertas, precios y venta. (OV y guías viven en Seguimiento de OV y guías.)
import React, { useEffect, useState, useCallback } from 'react'
import { useSearchParams } from 'react-router-dom'
import * as api from './api'
import { nf } from './util'
import { Grado } from './Rehab.jsx'
import { Precios, Venta, Cotizador } from './ComercialVentas.jsx'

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
        <div className="sub-pag">{nf(d.totales.equipos)} equipos · valor a precio de lista {$(d.totales.valor)}. Se ofertan las tarimas en almacén, validadas y con precio en todos sus equipos.</div>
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
      <div className="sub-pag">Precio = costo de Odoo ÷ 0.85, menos el descuento de la clasificación; si queda bajo el costo, costo ÷ 0.99. Sin IVA y terminado en 5 o 9. Sin descuento definido, el equipo no se oferta.</div>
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
      <div className="sub-pag">0.85 = costo + 15 %. 0.99 = piso de costo + 1 %.</div>
      <div className="an-campo"><label>Descuento al comprar la tarima completa (%)</label>
        <input className="inp" type="number" min="0" max="100" step="0.5" value={c.desc_tarima} onChange={e => setC({ ...c, desc_tarima: e.target.value })} />
        <div className="sub-pag">Sobre el total de la tarima completa; equipos sueltos van a precio de lista.</div></div>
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

export default function Comercial({ toast }) {
  const rol = api.rolEn('comercial')
  const gerencia = rol === 'admin' || rol === 'comercial' || rol === 'gerente_comercial'
  const cancela = rol === 'admin' || rol === 'gerente_comercial'
  const vende = gerencia || rol === 'garantias'
  const [sp] = useSearchParams()
  const [tab, setTab] = useState(sp.get('tab') || 'ofertas')
  useEffect(() => { setTab(sp.get('tab') || 'ofertas') }, [sp])
  const [pend, setPend] = useState(null)
  const refrescar = useCallback(() => { if (gerencia) com.get('/pendientes').then(setPend).catch(() => {}) }, [gerencia])
  useEffect(() => { refrescar() }, [refrescar])
  const tabs = [['ofertas', 'Ofertas'], ...(gerencia ? [['precios', 'Precios'], ['cotizador', 'Cotizador de rehabilitados']] : []), ...(vende ? [['venta', 'Venta']] : []), ...(cancela ? [['reglas', 'Reglas']] : [])]
  return (
    <div className="contenedor">
      <div className="titulo-pag">Ventas de rehabilitados</div>
      <AvisoPrecios datos={pend} onIr={() => setTab('precios')} />
      <div className="seg-ctl reh-tabs" role="tablist">
        {tabs.map(([k, x]) => <button key={k} role="tab" aria-selected={tab === k} className={'seg-btn' + (tab === k ? ' on' : '')} onClick={() => setTab(k)}>{x}{k === 'precios' && pend && pend.total ? ` (${pend.total})` : ''}</button>)}
      </div>
      {tab === 'ofertas' && <Ofertas gerencia={gerencia} toast={toast} rol={rol} />}
      {tab === 'precios' && gerencia && <><PorPrecio datos={pend} /><Precios toast={toast} /></>}
      {tab === 'cotizador' && gerencia && <Cotizador />}
      {tab === 'venta' && vende && <Venta toast={toast} puedeCancelar={cancela} />}
      {tab === 'reglas' && cancela && <Reglas toast={toast} />}
    </div>
  )
}
