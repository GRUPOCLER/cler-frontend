// Reporte de SKUs con diferencia por sociedad: contado / sistema de cada sociedad y total, para que el equipo valide en piso y vea posibles compensaciones.
import { useEffect, useMemo, useState } from 'react'
import * as api from './api'
import { nf } from './util'
import { dinero } from './InvUI'

const inv = api.inv
const ESTADO = { compensa: ['Se compensa entre sociedades', 'chip-in'], parcial: ['Compensa en parte', 'chip-warn'], falta: ['Falta', 'chip-mal'], sobra: ['Sobra', 'chip-warn'] }
const POR_PAG = 100

export default function SkusSociedad({ id, toast }) {
  const [d, setD] = useState(null)
  const [q, setQ] = useState('')
  const [est, setEst] = useState('')
  const [soc, setSoc] = useState('')
  const [n, setN] = useState(POR_PAG)
  const [bajando, setBajando] = useState(false)
  useEffect(() => { inv.get(`/conteos/${id}/sociedades/skus`).then(setD).catch(e => toast(e.message, 'error')) }, [id, toast])
  const filas = useMemo(() => {
    if (!d) return []
    const t = q.trim().toLowerCase()
    return d.filas.filter(f => (!est || f.estado === est) && (!soc || (f.por_sociedad[soc] && Math.abs(f.por_sociedad[soc].contado - f.por_sociedad[soc].sistema) > 0.0001)) && (!t || f.producto.toLowerCase().includes(t) || (f.descripcion || '').toLowerCase().includes(t)))
  }, [d, q, est, soc])
  useEffect(() => { setN(POR_PAG) }, [q, est, soc])
  if (!d) return <div className="cargando">Calculando los SKUs con diferencia...</div>
  const nombre = (s) => s === d.base ? s + ' (Odoo)' : s
  const baja = async (tipo) => { setBajando(true); try { if (tipo === 'csv') await inv.csv(`/conteos/${id}/sociedades/skus.csv`); else await inv.xlsx(`/conteos/${id}/sociedades/skus.xlsx`, `${id}_skus_por_sociedad.xlsx`) } catch (e) { toast(e.message, 'error') } finally { setBajando(false) } }
  return (
    <div className="panel">
      <div className="panel-titulo">SKUs con diferencia, por sociedad</div>
      <div className="sub-pag">Cada renglón muestra <b>contado / sistema</b> de cada sociedad ({d.base} es lo que viene de Odoo) y el total. Si el total cuadra o la diferencia se reparte entre sociedades, el SKU se puede compensar. Úsalo para que el equipo valide en piso.</div>
      {(d.avisos || []).map((a, i) => <div key={i} className="ov-aviso ov-aviso--warn">{a}</div>)}
      {d.cobertura && <div className="sub-pag"><b>Qué incluye:</b> {nf(d.cobertura.skus)} SKUs de {nf(d.cobertura.ubicaciones_contadas)} de {nf(d.cobertura.ubicaciones)} ubicaciones contadas, más lo que Odoo tiene en Exis (sin ubicación), que se suma al sistema de {d.base}.{d.cobertura.ubicaciones_sin_contar > 0 && <> <b className="inv-neg">No incluye las {nf(d.cobertura.ubicaciones_sin_contar)} ubicaciones sin contar.</b></>}{d.cobertura.skus_solo_en_exis > 0 && <> {nf(d.cobertura.skus_solo_en_exis)} SKUs están solo en Exis de Odoo y no se encontraron en lo contado.</>} Aquí se listan solo los SKUs con diferencia.</div>}
      <div className="inv-fila" style={{ flexWrap: 'wrap', alignItems: 'center' }}>
        <b>{nf(d.con_diferencia)}</b> SKUs con diferencia · <b>{nf(d.compensan)}</b> se compensan entre sociedades · <b>{nf(d.parciales)}</b> se compensan en parte
        <span style={{ flex: 1 }} />
        <button className="btn-principal" disabled={bajando} onClick={() => baja('xlsx')}>{bajando ? 'Preparando...' : 'Descargar Excel'}</button>
        <button className="btn-sec" disabled={bajando} onClick={() => baja('csv')}>Descargar CSV</button>
      </div>
      <div className="inv-fila" style={{ flexWrap: 'wrap' }}>
        <input className="inp" style={{ minHeight: 36, maxWidth: 260 }} type="search" placeholder="Buscar SKU o descripción" aria-label="Buscar SKU o descripción" value={q} onChange={e => setQ(e.target.value)} />
        <select className="inp" style={{ minHeight: 36 }} aria-label="Estado" value={est} onChange={e => setEst(e.target.value)}>
          <option value="">Todos los estados</option>{Object.entries(ESTADO).map(([k, v]) => <option key={k} value={k}>{v[0]}</option>)}</select>
        <select className="inp" style={{ minHeight: 36 }} aria-label="Sociedad con diferencia" value={soc} onChange={e => setSoc(e.target.value)}>
          <option value="">Cualquier sociedad</option>{d.sociedades.map(s => <option key={s} value={s}>{'Con diferencia en ' + nombre(s)}</option>)}</select>
      </div>
      <div className="sub-pag">Mostrando {nf(Math.min(n, filas.length))} de {nf(filas.length)}.</div>
      <div className="lista-scroll"><table className="tabla">
        <thead><tr><th>SKU</th>{d.sociedades.map(s => <th key={s}>{nombre(s)}<div className="sub-pag" style={{ margin: 0 }}>contado / sistema</div></th>)}<th>Total<div className="sub-pag" style={{ margin: 0 }}>contado / sistema</div></th><th>Diferencia</th><th>Valor</th><th>Estado</th><th>Dónde se contó</th></tr></thead>
        <tbody>{filas.slice(0, n).map(f => <tr key={f.producto} style={{ cursor: 'default' }}>
          <td><b>{f.producto}</b><div className="sub-pag" style={{ margin: 0 }}>{f.descripcion}</div></td>
          {d.sociedades.map(s => { const v = f.por_sociedad[s]; if (!v) return <td key={s}>-</td>; const x = v.contado - v.sistema
            return <td key={s}><span className={x < -0.0001 ? 'inv-neg' : x > 0.0001 ? 'inv-sob' : ''}>{nf(v.contado)} / {nf(v.sistema)}</span>{s === d.base && f.exis > 0 && <div className="sub-pag" style={{ margin: 0 }}>incluye {nf(f.exis)} en Exis</div>}</td> })}
          <td><b>{nf(f.contado)} / {nf(f.sistema)}</b></td>
          <td><span className={f.diferencia < -0.0001 ? 'inv-neg' : f.diferencia > 0.0001 ? 'inv-sob' : ''}>{nf(f.diferencia)}</span></td>
          <td>{f.costo > 0 ? dinero(f.valor) : <span className="sub-pag" style={{ margin: 0 }}>sin costo</span>}</td>
          <td><span className={'chip ' + ESTADO[f.estado][1]}>{ESTADO[f.estado][0]}</span>{f.compensable > 0 && f.estado !== 'compensa' && <div className="sub-pag" style={{ margin: 0 }}>{nf(f.compensable)} pzs compensables</div>}</td>
          <td className="sub-pag" style={{ minWidth: 160 }}>{f.ubicaciones}</td></tr>)}</tbody></table></div>
      {filas.length > n && <button className="btn-sec" onClick={() => setN(n + POR_PAG)}>Ver {nf(Math.min(POR_PAG, filas.length - n))} más</button>}
    </div>
  )
}
