// ============================================================
//  CUADRILLAS DE REFACCIONES: equipos de surtido por almacen, cada uno con su jefe.
//  La OV cae sola en la cuadrilla segun su almacen de SAP; un gerente puede moverla.
//  Los operadores solo ven y trabajan las OV de su cuadrilla.
// ============================================================
import React, { useCallback, useEffect, useState } from 'react'
import * as api from './api'
import { Modal } from './compartido'
import { SubNav } from './ControlOV'

function Editor({ c, datos, onClose, onGuardado, toast }) {
  const [nombre, setNombre] = useState(c?.nombre || '')
  const [alms, setAlms] = useState(c?.almacenes || [])
  const [otro, setOtro] = useState('')
  const [miembros, setMiembros] = useState(() => Object.fromEntries((c?.miembros || []).map(m => [m.usuario, { es_jefe: m.es_jefe }])))
  const [activa, setActiva] = useState(c ? c.activa : true)
  const [env, setEnv] = useState(false)
  const detectados = datos.almacenes_detectados.map(a => a.almacen).filter(a => a !== '(vacio)')
  const opciones = [...new Set([...detectados, ...alms])]
  const alterna = (a) => setAlms(x => x.includes(a) ? x.filter(y => y !== a) : [...x, a])
  const agrega = () => { const v = otro.trim(); if (v && !alms.includes(v)) setAlms(x => [...x, v]); setOtro('') }
  const poner = (u, en) => setMiembros(m => { const n = { ...m }; if (en) n[u] = { es_jefe: false }; else delete n[u]; return n })
  const jefe = (u, v) => setMiembros(m => ({ ...m, [u]: { es_jefe: v } }))
  const listo = nombre.trim().length >= 2 && alms.length > 0
  const guardar = async () => {
    setEnv(true)
    try {
      await api.cuadrillaGuardar(c?.id, { nombre: nombre.trim(), almacenes: alms, activa, miembros: Object.entries(miembros).map(([usuario, v]) => ({ usuario, es_jefe: !!v.es_jefe })) })
      toast('Cuadrilla guardada', 'ok'); onGuardado()
    } catch (e) { toast(e.message, 'error') } finally { setEnv(false) }
  }
  return (
    <Modal titulo={c ? 'Editar cuadrilla' : 'Nueva cuadrilla'} sub="Un almacén solo puede pertenecer a una cuadrilla." onClose={onClose} ancho="lg"
      footer={<><button className="btn-sec" onClick={onClose} disabled={env}>Cancelar</button><button className="btn-principal" disabled={!listo || env} onClick={guardar}>Guardar</button></>}>
      <label className="an-campo">Nombre de la cuadrilla<input className="inp" value={nombre} onChange={e => setNombre(e.target.value)} placeholder="Ej. Almacén 1" autoFocus /></label>

      <div className="panel-titulo" style={{ marginTop: 14 }}>Almacenes de SAP que surte</div>
      <div className="sub-pag">Se usan para asignar solas las OV nuevas. Marca los que aparecen en las OV cargadas o agrega otro.</div>
      <div className="cuad-alms">
        {opciones.map(a => {
          const info = datos.almacenes_detectados.find(x => x.almacen === a)
          return <label key={a} className="ov-check"><input type="checkbox" checked={alms.includes(a)} onChange={() => alterna(a)} /> {a}{info ? <span className="an-nota"> ({info.ovs} OV)</span> : ''}</label>
        })}
        {opciones.length === 0 && <div className="an-nota">Todavía no hay OV cargadas; escribe el almacén abajo.</div>}
      </div>
      <div className="reh-fila"><label className="an-campo">Agregar otro almacén<input className="inp" value={otro} onChange={e => setOtro(e.target.value)} onKeyDown={e => e.key === 'Enter' && agrega()} /></label>
        <button className="btn-sec" onClick={agrega} disabled={!otro.trim()}>Agregar</button></div>

      <div className="panel-titulo" style={{ marginTop: 14 }}>Equipo</div>
      <div className="sub-pag">Marca a quienes forman la cuadrilla. El jefe debe ser gerente.</div>
      <div className="cuad-equipo">
        {datos.usuarios.map(u => {
          const en = !!miembros[u.usuario]
          return (
            <div key={u.usuario} className={'cuad-fila' + (en ? ' en' : '')}>
              <label className="ov-check"><input type="checkbox" checked={en} onChange={e => poner(u.usuario, e.target.checked)} /> {u.nombre} <span className="an-nota">{u.rol}</span></label>
              {en && ['gerente', 'admin'].includes(u.rol) && <label className="ov-check"><input type="checkbox" checked={!!miembros[u.usuario].es_jefe} onChange={e => jefe(u.usuario, e.target.checked)} /> Jefe de la cuadrilla</label>}
            </div>
          )
        })}
      </div>
      {c && <label className="ov-check" style={{ marginTop: 10 }}><input type="checkbox" checked={activa} onChange={e => setActiva(e.target.checked)} /> Cuadrilla activa</label>}
    </Modal>
  )
}

export default function Cuadrillas({ toast }) {
  const rol = api.rolEn('refacciones')
  const admin = rol === 'admin'
  const [d, setD] = useState(null)
  const [error, setError] = useState(null)
  const [edit, setEdit] = useState(null)   // null | {} (nueva) | cuadrilla
  const [env, setEnv] = useState(false)
  const cargar = useCallback(() => api.cuadrillasListar().then(x => { setD(x); setError(null) }).catch(e => setError(e.message)), [])
  useEffect(() => { cargar() }, [cargar])
  const aplicar = async () => {
    setEnv(true)
    try { const r = await api.cuadrillasAplicar(); toast(r.asignadas ? `${r.asignadas} OV asignadas a su cuadrilla` : 'No había OV por asignar', 'ok'); cargar() }
    catch (e) { toast(e.message, 'error') } finally { setEnv(false) }
  }
  const sin = d?.almacenes_detectados?.reduce((a, x) => a + x.sin_cuadrilla, 0) || 0
  return (
    <div className="contenedor ov-pagina">
      <div className="ov-cab">
        <h1 className="an-h1">Control de OV</h1>
        <div className="ov-cab-acc">{admin && <button className="btn-principal" onClick={() => setEdit({})}>Nueva cuadrilla</button>}</div>
      </div>
      <SubNav activa="cuadrillas" />
      <p className="an-nota" style={{ marginTop: 0 }}>Cada cuadrilla surte uno o varios almacenes y depende de un jefe. Los operadores solo ven y trabajan las OV de su cuadrilla; los gerentes ven todo.</p>
      {error && <div className="an-estado an-estado--error">{error} <button className="btn-sec" onClick={cargar}>Reintentar</button></div>}
      {!d && !error && <div className="cargando">Cargando...</div>}
      {d && d.cuadrillas.length === 0 && <div className="an-estado">Todavía no hay cuadrillas. {admin ? 'Crea la primera con "Nueva cuadrilla".' : 'Pide al administrador que las configure.'} Mientras tanto todos ven todas las OV.</div>}
      {d && d.cuadrillas.length > 0 && sin > 0 && (
        <div className="ov-aviso">Hay {sin} OV sin cuadrilla. Las nuevas se asignan solas por almacén; <button className="btn-mini" disabled={env} onClick={aplicar}>Asignar las existentes por almacén</button></div>
      )}
      <div className="cuad-grid">
        {d?.cuadrillas.map(c => (
          <section key={c.id} className={'panel cuad-card' + (c.activa ? '' : ' cuad-card--off')}>
            <div className="ov-lista-cab"><div className="panel-titulo" style={{ margin: 0 }}>{c.nombre}</div>
              {admin && <button className="btn-mini" onClick={() => setEdit(c)}>Editar</button>}</div>
            <div className="aco-chips">{c.activa ? <span className="chip chip-ok">Activa</span> : <span className="chip">Desactivada</span>}<span className="chip">{c.ovs_abiertas} OV abiertas</span></div>
            <div className="an-nota">Almacenes: {c.almacenes.join(', ') || '-'}</div>
            <div className="cuad-miembros">
              {c.miembros.filter(m => m.es_jefe).map(m => <div key={m.usuario}><b>{m.nombre}</b> <span className="chip chip-warn">Jefe</span></div>)}
              {c.miembros.filter(m => !m.es_jefe).map(m => <div key={m.usuario}>{m.nombre}</div>)}
              {c.miembros.length === 0 && <div className="an-nota">Sin equipo todavía</div>}
            </div>
          </section>
        ))}
      </div>
      {d?.almacenes_detectados && d.almacenes_detectados.length > 0 && (
        <section className="panel" style={{ marginTop: 14 }}>
          <div className="panel-titulo">Almacenes en las OV cargadas</div>
          <div className="an-tabla-wrap"><table className="an-tabla"><thead><tr><th>Almacén</th><th className="num">OV</th><th className="num">Sin cuadrilla</th></tr></thead>
            <tbody>{d.almacenes_detectados.map(a => <tr key={a.almacen}><td>{a.almacen}</td><td className="num">{a.ovs}</td><td className="num">{a.sin_cuadrilla}</td></tr>)}</tbody></table></div>
        </section>
      )}
      {edit && d && <Editor c={edit.id ? edit : null} datos={d} toast={toast} onClose={() => setEdit(null)} onGuardado={() => { setEdit(null); cargar() }} />}
    </div>
  )
}
