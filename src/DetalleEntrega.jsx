import { useState, useEffect, useRef } from 'react'
import { Routes, Route, Navigate, useNavigate, useLocation, useParams, useSearchParams } from 'react-router-dom'
import * as api from './api.js'
import BloqueGuias from './Guias.jsx'
import { MenuAcciones, ModalEntregaParcial, ModalEliminarEntrega, ModalConfirmar, ModalCambioSistema, ModalMotivoImpresion, ModalNuevaTarima, ModalAsignar, ModalCerrarTarima, ModalExtension, ModalSucursal, ModalCliente } from './modales.jsx'

// ── DETALLE DE ENTREGA ───────────────────────────────────
export function Detalle({ toast, verEtiquetas, verEtiquetasSueltas, verPacking }) {
  const { id } = useParams()
  const navigate = useNavigate()
  const volver = () => navigate('/embarques')
  const miRol = api.rolEn('embarques')
  const [ent, setEnt] = useState(null)
  const [sel, setSel] = useState(new Set())
  const [modalNueva, setModalNueva] = useState(false)
  const [modalAsignarPre, setModalAsignarPre] = useState(undefined) // undefined=cerrado, null|id_tarima=abierto
  const [modalCerrar, setModalCerrar] = useState(null)
  const [modalExt, setModalExt] = useState(null)
  const [modalConfirmar, setModalConfirmar] = useState(null) // { titulo, mensaje, accion, peligro } | null
  const [modalCambioSistema, setModalCambioSistema] = useState(false)
  const [modalEliminarEntrega, setModalEliminarEntrega] = useState(false)
  const [modalReapertura, setModalReapertura] = useState(null) // { idTarima } | null
  const [modalEntregaParcial, setModalEntregaParcial] = useState(null) // { excluidos } | null
  const [modoMaster, setModoMaster] = useState({}) // { clave: true } — true = va en caja master
  const [modalSucursal, setModalSucursal] = useState(false)
  const [modalCliente, setModalCliente] = useState(false)
  const [abiertas, setAbiertas] = useState(new Set())

  const cargar = async () => {
    try {
      const d = await api.detalleEntrega(id)
      const idsFusion = new Set()
      ;(d.tarimas || []).forEach(t => {
        if (t.ids_entregas_fusionadas) t.ids_entregas_fusionadas.split(',').forEach(x => idsFusion.add(x))
      })
      idsFusion.delete(id)

      if (idsFusion.size > 0) {
        const f = await api.fusionDetalle([id, ...idsFusion])
        const folios = f.entregas.map(e => e.num_entrega).filter(Boolean).join(' + ')
        const ovs    = f.entregas.map(e => e.orden).filter(Boolean).join(' + ')
        const combinado = {
          ...d,
          es_fusion:          true,
          idsFusionActivos:   [id, ...idsFusion],
          num_entrega:        folios,
          orden:              ovs,
          nombre_cliente:     f.cliente,
          productos:          f.productos,
          tarimas:            f.tarimas,
        }
        setEnt(combinado)
        setAbiertas(prev => new Set([...prev, ...(f.tarimas || []).filter(t => t.estatus === 'abierta').map(t => t.id_tarima)]))
      } else {
        setEnt(d)
        setAbiertas(prev => new Set([...prev, ...(d.tarimas || []).filter(t => t.estatus === 'abierta').map(t => t.id_tarima)]))
      }
    } catch (e) { toast(e.message, 'error') }
  }

  useEffect(() => { cargar(); setSel(new Set()) }, [id])

  if (!ent) return <div className="cargando">Cargando entrega...</div>

  const productos = ent.productos || []
  const tarimas    = ent.tarimas || []
  const abiertasT  = tarimas.filter(t => t.estatus === 'abierta')
  const pendientes = productos.filter(p => p.cantidad_pendiente > 0)
  const usaTarimas = ent.sistema === 'TAR' || ent.sistema === 'MIX'

  const toggleSel = (idProd) => {
    const n = new Set(sel)
    n.has(idProd) ? n.delete(idProd) : n.add(idProd)
    setSel(n)
  }

  const completar = async () => {
    try { await api.completarEntrega(id); toast('Entrega completada', 'ok'); cargar() }
    catch (e) { toast(e.message, 'error') }
  }

  const reabrirEnt = async () => {
    try { await api.reabrirEntrega(id); toast('Entrega reabierta', 'ok'); cargar() }
    catch (e) { toast(e.message, 'error') }
  }

  const toggleModoMaster = (clave) => setModoMaster(prev => ({ ...prev, [clave]: !prev[clave] }))

  const abrirEtiquetasSueltas = () => {
    const skus = Object.keys(modoMaster).filter(clave => modoMaster[clave])
    const pendientes = productos.filter(p => p.cantidad_pendiente > 0)
    const seleccionados = pendientes.filter(p => sel.has(p.id_producto))

    // Si no marco nada, o marco todo lo pendiente, es una entrega completa normal
    if (seleccionados.length === 0 || seleccionados.length === pendientes.length) {
      setSel(new Set())
      verEtiquetasSueltas(id, skus)
      return
    }
    // Selecciono solo una parte — pide motivo antes de continuar
    const excluidos = pendientes.filter(p => !sel.has(p.id_producto))
    setModalEntregaParcial({ excluidos, seleccionados, skus })
  }

  const confirmarEntregaParcial = async (motivo) => {
    const { seleccionados, skus } = modalEntregaParcial
    setModalEntregaParcial(null)
    setSel(new Set())
    verEtiquetasSueltas(id, skus, seleccionados.map(p => p.id_producto), motivo)
  }

  const eliminarEntregaCompleta = async (motivo) => {
    try {
      await api.eliminarEntrega(id, motivo)
      toast('Entrega eliminada', 'ok')
      setModalEliminarEntrega(false)
      navigate('/embarques')
    } catch (e) { toast(e.message, 'error') }
  }

  const solicitarCambio = async (sistemaNuevo, motivo) => {
    try {
      const res = await api.solicitarCambioSistema(id, sistemaNuevo, motivo)
      toast(res.aplicado ? 'Sistema actualizado' : 'Cambio aplicado', 'ok')
      setModalCambioSistema(false); cargar()
    } catch (e) {
      setModalCambioSistema(false)
      if (/[Ss]olicitud enviada/.test(e.message)) toast('Solicitud enviada. Espera la autorizacion de un Gerente.', 'ok')
      else toast(e.message, 'error')
    }
  }

  const crearTarimaVacia = async (pesoPaletKg, tipoBulto) => {
    try {
      await api.crearTarima(id, pesoPaletKg, ent.idsFusionActivos || null, tipoBulto)
      toast(tipoBulto === 'caja' ? 'Caja creada' : 'Tarima creada', 'ok')
      setModalNueva(false); cargar()
    } catch (e) { toast(e.message, 'error') }
  }

  const abrirAsignar = (idTarimaPre) => {
    if (abiertasT.length === 0) { toast('Crea un bulto abierto primero', 'error'); return }
    if (sel.size === 0) { toast('Selecciona productos pendientes', 'error'); return }
    setModalAsignarPre(idTarimaPre ?? null)
  }

  const confirmarAsignar = async (idTarima, asignaciones) => {
    try {
      const res = await api.asignarProductos(id, idTarima, asignaciones)
      toast(`${res.asignados} asignado(s)`, 'ok')
      if (res.advertencias) toast(res.advertencias.join(' · '), 'error')
      setSel(new Set()); setModalAsignarPre(undefined); cargar()
    } catch (e) { toast(e.message, 'error') }
  }

  const quitarUnDetalle = (idDetalle) => {
    setModalConfirmar({
      titulo: 'Quitar producto',
      mensaje: '¿Quitar este producto del bulto? La cantidad vuelve a pendiente.',
      accion: async () => {
        try { await api.quitarDetalle(id, idDetalle); toast('Devuelto', 'ok'); cargar() }
        catch (e) { toast(e.message, 'error') }
      }
    })
  }

  const eliminarUnaTarima = (idTarima) => {
    setModalConfirmar({
      titulo: 'Eliminar bulto',
      mensaje: '¿Eliminar este bulto? Todas sus cantidades vuelven a pendiente.',
      peligro: true,
      accion: async () => {
        try { await api.eliminarTarima(id, idTarima); toast('Tarima eliminada', 'ok'); cargar() }
        catch (e) { toast(e.message, 'error') }
      }
    })
  }

  const cerrarConDims = async (dims) => {
    try {
      await api.cerrarTarima(id, modalCerrar, dims)
      toast('Tarima cerrada', 'ok')
      setModalCerrar(null); cargar()
    } catch (e) { toast(e.message, 'error') }
  }

  const abrirReapertura = (idTarima) => setModalReapertura({ idTarima })
  const confirmarReapertura = async (motivo) => {
    if (!motivo || motivo.length < 5) { toast('Escribe al menos 5 caracteres de motivo', 'error'); return }
    try {
      const res = await api.solicitarReaperturaTarima(id, modalReapertura.idTarima, motivo)
      toast(res.abierta_directo ? 'Tarima reabierta' : 'Solicitud enviada — queda pendiente de autorizacion', 'ok')
      setModalReapertura(null); cargar()
    } catch (e) { toast(e.message, 'error') }
  }

  const crearExtension = async (cantidad) => {
    try {
      const res = await api.agregarExtension(id, modalExt.id_producto, cantidad)
      toast('Extension creada: ' + res.clave, 'ok')
      setModalExt(null); cargar()
    } catch (e) { toast(e.message, 'error') }
  }

  const guardarSucursal = async (sucursal) => {
    try {
      await api.actualizarEntrega(id, { sucursal })
      toast('Sucursal actualizada', 'ok')
      setModalSucursal(false); cargar()
    } catch (e) { toast(e.message, 'error') }
  }

  const guardarCliente = async (nombre_cliente, direccion) => {
    try {
      await api.actualizarEntrega(id, { nombre_cliente, direccion })
      toast('Cliente actualizado', 'ok')
      setModalCliente(false); cargar()
    } catch (e) { toast(e.message, 'error') }
  }

  const toggleAbierta = (idTarima) => {
    const n = new Set(abiertas)
    n.has(idTarima) ? n.delete(idTarima) : n.add(idTarima)
    setAbiertas(n)
  }

  const productosSeleccionados = productos.filter(p => sel.has(p.id_producto))
  const esRaiker = (ent.comercializador || '').toLowerCase().includes('raiker')

  return (
    <div className="contenedor">
      <div className="detalle-head">
        <div>
          <div style={{display:'flex',alignItems:'center',gap:10,flexWrap:'wrap'}}>
            <span className="detalle-folio">{ent.num_entrega}</span>
            <span className={'badge-sistema badge-' + ent.sistema}>{ent.sistema}</span>
            <span className={'badge-estatus badge-' + ent.estatus}>{ent.estatus}</span>
            {ent.orden && <span className="chip chip-warn">{ent.orden}</span>}
          </div>
          <div style={{marginTop:10,display:'flex',alignItems:'center',gap:8,flexWrap:'wrap'}}>
            <span className="detalle-cliente">{ent.nombre_cliente || 'Sin cliente'}</span>
            <button className="btn-quitar-mini" onClick={() => setModalCliente(true)}>Editar</button>
            {esRaiker && (
              <span className="chip chip-raiker" style={{cursor:'pointer'}} onClick={() => setModalSucursal(true)}>
                {ent.sucursal ? 'Suc: ' + ent.sucursal : 'Elegir sucursal ✎'}
              </span>
            )}
          </div>
          {ent.direccion && <div className="detalle-dir" style={{marginTop:2}}>{ent.direccion}</div>}
          {(ent.guias?.length > 0 || ent.estatus === 'completada') && <BloqueGuias guias={ent.guias} />}
        </div>
        <div className="acciones">
          <button className="btn-sec" onClick={volver}>Volver</button>
          {ent.estatus === 'pendiente' &&
            <button className="btn-principal" onClick={completar}>Completar entrega</button>}
          <MenuAcciones acciones={[
            ...(productos.some(p => p.cantidad_pendiente > 0) && (ent.sistema === 'CS' || ent.sistema === 'MIX')
              ? [{ label: 'Imprimir etiquetas sueltas', onClick: abrirEtiquetasSueltas }] : []),
            ...(tarimas.some(t => t.estatus === 'cerrada')
              ? [{ label: 'Ver etiquetas de carga agrupada', onClick: () => verEtiquetas(id) }] : []),
            ...(tarimas.some(t => t.estatus === 'cerrada') || ent.estatus === 'completada'
              ? [{ label: 'Lista de empaque', onClick: () => verPacking(id) }] : []),
            ...(ent.estatus === 'completada'
              ? [{ label: 'Reabrir entrega', onClick: reabrirEnt }] : []),
            { label: 'Corregir tipo de entrega', onClick: () => setModalCambioSistema(true) },
            ...(miRol === 'admin'
              ? [{ label: 'Eliminar entrega', onClick: () => setModalEliminarEntrega(true), peligro: true }] : []),
          ]} />
        </div>
      </div>

      <div className={usaTarimas ? 'split-cols' : ''}>
        <div>
          <div className="panel">
            <div className="panel-titulo">
              Productos
              <span className="chip chip-ok">{productos.length}</span>
            </div>
            {productos.length === 0 ? <div className="vacio">Sin productos.</div> : (
              <>
                <div style={{display:'grid',gridTemplateColumns:'20px 1fr 2fr 50px 60px 60px 50px',gap:8,padding:'6px 12px',fontSize:10,color:'var(--text3)',textTransform:'uppercase',letterSpacing:'.06em'}}>
                  <span></span><span>Clave</span><span>Descripción</span><span style={{textAlign:'right'}}>Total</span>
                  <span style={{textAlign:'right'}}>Asig.</span><span style={{textAlign:'right'}}>Pend.</span><span></span>
                </div>
                {[...productos].sort((a, b) => (a.cantidad_pendiente === 0 ? 1 : 0) - (b.cantidad_pendiente === 0 ? 1 : 0)).map(p => {
                  const done = p.cantidad_pendiente === 0
                  const esExt = p.id_producto.includes('-EXT')
                  return (
                    <div key={p.id_producto}
                      style={{display:'grid',gridTemplateColumns:'20px 1fr 2fr 50px 60px 60px 50px',gap:8,alignItems:'center',
                        padding:'8px 12px',borderBottom:'1px solid var(--border)',fontSize:12,opacity:done?0.5:1}}>
                      <input type="checkbox" disabled={done} checked={sel.has(p.id_producto)} onChange={() => toggleSel(p.id_producto)} />
                      <span style={{color:'var(--amarillo)',fontWeight:700,fontSize:11}}>{p.clave}</span>
                      <div>
                        <div style={{color:'var(--text2)',overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}}>{p.descripcion}</div>
                        {!done && p.cm_cant > 0 && (
                          <div style={{display:'flex',alignItems:'center',gap:6,marginTop:3}}>
                            <div className="cm-toggle">
                              <span className={'cm-pill' + (modoMaster[p.clave] ? ' on' : '')} onClick={() => toggleModoMaster(p.clave)}>Master</span>
                              <span className={'cm-pill' + (!modoMaster[p.clave] ? ' on' : '')} onClick={() => toggleModoMaster(p.clave)}>Pieza</span>
                            </div>
                            <span style={{fontSize:10,color:'var(--text3)'}}>x{p.cm_cant}/caja</span>
                          </div>
                        )}
                      </div>
                      <span style={{textAlign:'right',}}>{p.cantidad_total}</span>
                      <span style={{textAlign:'right',color:'var(--text3)'}}>{p.cantidad_asignada || 0}</span>
                      <span style={{textAlign:'right',color: done ? 'var(--text3)' : 'var(--amarillo)'}}>{p.cantidad_pendiente}</span>
                      <span>{!esExt && <button className="btn-quitar-mini" onClick={() => setModalExt(p)}>+Ext</button>}</span>
                    </div>
                  )
                })}
              </>
            )}
            {usaTarimas && sel.size > 0 && (
              <div style={{marginTop:12,display:'flex',gap:8}}>
                <button className="btn-principal" onClick={() => abrirAsignar()}>
                  Asignar {sel.size} producto(s) a carga agrupada
                </button>
              </div>
            )}
          </div>
        </div>

        {usaTarimas && (
          <div className="panel">
            <div className="panel-titulo">
              Carga agrupada<span className="chip chip-ok">{tarimas.length}</span>
            </div>
            <button className="btn-mini btn-mini-primario" style={{width:'100%',marginBottom:10}} onClick={() => setModalNueva(true)}>
              + Nuevo bulto
            </button>
            {tarimas.length === 0
              ? <div className="tarima-vacia">Sin bultos todavia.</div>
              : [...tarimas].sort((a, b) => (a.estatus === 'cerrada' ? 1 : 0) - (b.estatus === 'cerrada' ? 1 : 0)).map(t => {
                const abierta = abiertas.has(t.id_tarima)
                const cerrada = t.estatus === 'cerrada'
                const detalle = t.productos || []
                return (
                  <div key={t.id_tarima} className={'tarima-card' + (cerrada ? ' cerrada' : '')}>
                    <div className="tarima-head" onClick={() => toggleAbierta(t.id_tarima)}>
                      <span className="tarima-num">{t.tipo_bulto === 'caja' ? 'Caja' : 'Tarima'} {t.numero_tarima}</span>
                      <span className="tarima-count">{detalle.length} prod.</span>
                      <span className={'chip ' + (cerrada ? 'chip-ok' : 'chip-warn')}>{cerrada ? 'cerrada' : 'abierta'}</span>
                    </div>
                    {(t.largo_cm > 0 && t.ancho_cm > 0 && t.alto_cm > 0) &&
                      <div className="tarima-dims-tag">{t.largo_cm}×{t.ancho_cm}×{t.alto_cm} cm</div>}
                    {abierta && (
                      <div className="tarima-body">
                        {detalle.length === 0
                          ? <div className="tarima-vacia">Sin productos</div>
                          : detalle.map(d => (
                            <div key={d.id_detalle} className="tarima-prod-row">
                              <span className="tp-clave">{d.clave}</span>
                              <span className="tp-desc">{d.descripcion}</span>
                              <span className="tp-cant">x{d.cantidad_asignada}</span>
                              {!cerrada && <button className="btn-quitar-mini" onClick={() => quitarUnDetalle(d.id_detalle)}>Quitar</button>}
                            </div>
                          ))}
                        <div className="tarima-acciones">
                          {cerrada ? (
                            <>
                              <button className="btn-mini" onClick={() => verEtiquetas(id, t.id_tarima)}>Ver etiqueta</button>
                              <button className="btn-mini" onClick={() => abrirReapertura(t.id_tarima)}>Reabrir</button>
                            </>
                          ) : (
                            <>
                              <button className="btn-mini" onClick={() => { if (sel.size === 0) { toast('Selecciona productos pendientes arriba', 'error'); return } abrirAsignar(t.id_tarima) }}>+ Productos</button>
                              <button className="btn-mini btn-mini-exito" onClick={() => setModalCerrar(t.id_tarima)}>Cerrar</button>
                              <button className="btn-mini" onClick={() => eliminarUnaTarima(t.id_tarima)}>Eliminar</button>
                            </>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                )
              })}
          </div>
        )}
      </div>

      {modalNueva && (
        <ModalNuevaTarima onClose={() => setModalNueva(false)} onConfirmar={crearTarimaVacia} />
      )}
      {modalAsignarPre !== undefined && (
        <ModalAsignar
          tarimasAbiertas={abiertasT}
          productos={productosSeleccionados}
          idTarimaPre={modalAsignarPre}
          onClose={() => setModalAsignarPre(undefined)}
          onConfirmar={confirmarAsignar}
        />
      )}
      {modalCerrar && (
        <ModalCerrarTarima onClose={() => setModalCerrar(null)} onConfirmar={cerrarConDims} />
      )}
      {modalExt && (
        <ModalExtension producto={modalExt} onClose={() => setModalExt(null)} onConfirmar={crearExtension} />
      )}
      {modalConfirmar && (
        <ModalConfirmar titulo={modalConfirmar.titulo} mensaje={modalConfirmar.mensaje}
          textoConfirmar={modalConfirmar.peligro ? 'Eliminar' : 'Confirmar'} peligro={modalConfirmar.peligro}
          onClose={() => setModalConfirmar(null)}
          onConfirmar={async () => { await modalConfirmar.accion(); setModalConfirmar(null) }} />
      )}
      {modalCambioSistema && (
        <ModalCambioSistema sistemaActual={ent.sistema}
          onClose={() => setModalCambioSistema(false)} onConfirmar={solicitarCambio} />
      )}
      {modalEliminarEntrega && (
        <ModalEliminarEntrega numEntrega={ent.num_entrega}
          onClose={() => setModalEliminarEntrega(false)} onConfirmar={eliminarEntregaCompleta} />
      )}
      {modalReapertura && (
        <ModalMotivoImpresion titulo="Solicitar reapertura" labelMotivo="Motivo de la reapertura"
          mensaje="Indica por que se necesita reabrir esta tarima/caja ya cerrada."
          onClose={() => setModalReapertura(null)} onConfirmar={confirmarReapertura} />
      )}
      {modalEntregaParcial && (
        <ModalEntregaParcial excluidos={modalEntregaParcial.excluidos}
          onClose={() => setModalEntregaParcial(null)} onConfirmar={confirmarEntregaParcial} />
      )}
      {modalSucursal && (
        <ModalSucursal actual={ent.sucursal} onClose={() => setModalSucursal(false)} onConfirmar={guardarSucursal} />
      )}
      {modalCliente && (
        <ModalCliente nombre={ent.nombre_cliente} direccion={ent.direccion}
          onClose={() => setModalCliente(false)} onConfirmar={guardarCliente} />
      )}
    </div>
  )
}

