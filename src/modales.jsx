import { useState, useEffect, useRef } from 'react'
import * as api from './api.js'
import { Modal } from './compartido.jsx'

// ── TOAST ────────────────────────────────────────────────
// ── MODAL: MOTIVO DE REIMPRESION ──────────────────────────
// ── MODAL: CONFIRMACION GENERICA ─────────────────────────
// ── MENU DE ACCIONES SECUNDARIAS (dropdown) ──────────────
export function MenuAcciones({ acciones }) {
  const [abierto, setAbierto] = useState(false)
  const ref = useRef(null)

  useEffect(() => {
    const handler = (e) => { if (ref.current && !ref.current.contains(e.target)) setAbierto(false) }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [])

  if (!acciones.length) return null

  return (
    <div className="menu-acciones-wrap" ref={ref}>
      <button className="btn-sec" onClick={() => setAbierto(a => !a)}>Mas acciones ⌄</button>
      {abierto && (
        <div className="menu-acciones-pop">
          {acciones.map((a, i) => (
            <button key={i} className="menu-acciones-item"
              style={a.peligro ? {color:'var(--rojo)'} : undefined}
              onClick={() => { setAbierto(false); a.onClick() }}>
              {a.label}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

// ── AVISO FLOTANTE: nueva solicitud pendiente de autorizar ────
export function AvisoPendiente({ aviso, onVer, onCerrar }) {
  if (!aviso) return null
  return (
    <div className="aviso-flotante">
      <div className="aviso-icono">⚠</div>
      <div className="aviso-texto">
        <div className="aviso-titulo">
          {aviso.cantidadNueva === 1 ? 'Nueva solicitud pendiente' : `${aviso.cantidadNueva} solicitudes nuevas pendientes`}
        </div>
        <div className="aviso-sub">Requiere tu autorizacion — {aviso.total} en total</div>
      </div>
      <button className="aviso-btn-ver" onClick={onVer}>Ver</button>
      <button className="aviso-btn-cerrar" onClick={onCerrar}>✕</button>
    </div>
  )
}

// ── MODAL: MOTIVO DE ENTREGA PARCIAL ──────────────────────
export function ModalEntregaParcial({ excluidos, onClose, onConfirmar }) {
  const [motivo, setMotivo] = useState('')
  const [enviando, setEnviando] = useState(false)
  const valido = motivo.trim().length >= 5

  const confirmar = async () => {
    if (!valido || enviando) return
    setEnviando(true)
    try { await onConfirmar(motivo.trim()) }
    finally { setEnviando(false) }
  }

  return (
    <Modal titulo="Entrega parcial" sub="Dejaste productos sin marcar — se quedaran pendientes en esta entrega" onClose={onClose}
      footer={<>
        <button className="btn-sec" onClick={onClose} disabled={enviando}>Cancelar</button>
        <button className="btn-principal" onClick={confirmar} disabled={!valido || enviando}>
          {enviando ? 'Generando...' : 'Confirmar e imprimir'}
        </button>
      </>}>
      <div style={{fontSize:12,color:'var(--text3)',marginBottom:10,lineHeight:1.5}}>
        Estos productos <b>no</b> se van a imprimir ni marcar como entregados ahora:
      </div>
      <div style={{display:'flex',flexDirection:'column',gap:4,marginBottom:14,maxHeight:140,overflowY:'auto'}}>
        {excluidos.map(p => (
          <div key={p.id_producto} style={{fontSize:12,padding:'5px 8px',background:'var(--bg3)',borderRadius:6}}>
            <b>{p.clave}</b> — {p.descripcion}
          </div>
        ))}
      </div>
      <label className="dim-label">Motivo de la entrega parcial</label>
      <textarea className="inp" rows={3} placeholder="Ej. Faltante de stock, se completa despues"
        value={motivo} onChange={e => setMotivo(e.target.value)} disabled={enviando} autoFocus />
      {motivo.trim().length > 0 && !valido && (
        <div style={{fontSize:11,color:'var(--danger)',marginTop:6}}>Escribe al menos 5 caracteres</div>
      )}
    </Modal>
  )
}

// ── MODAL: ELIMINAR ENTREGA (exige motivo, solo Admin) ────
export function ModalEliminarEntrega({ numEntrega, onClose, onConfirmar }) {
  const [motivo, setMotivo] = useState('')
  const [enviando, setEnviando] = useState(false)
  const valido = motivo.trim().length >= 5

  const confirmar = async () => {
    if (!valido || enviando) return
    setEnviando(true)
    try { await onConfirmar(motivo.trim()) }
    finally { setEnviando(false) }
  }

  return (
    <Modal titulo="Eliminar entrega" sub={`Esta a punto de eliminar ${numEntrega} de forma permanente`} onClose={onClose}
      footer={<>
        <button className="btn-sec" onClick={onClose} disabled={enviando}>Cancelar</button>
        <button className="btn-principal" style={{background:'var(--danger-fill)',borderColor:'var(--danger-fill)',color:'var(--on-danger)'}}
          onClick={confirmar} disabled={!valido || enviando}>
          {enviando ? 'Eliminando...' : 'Eliminar entrega'}
        </button>
      </>}>
      <div style={{fontSize:12,color:'var(--text3)',marginBottom:12,lineHeight:1.5}}>
        Esta accion no se puede deshacer — se borran tambien sus productos, tarimas y cajas.
        Escribe el motivo de la eliminacion (queda guardado en la Bitacora).
      </div>
      <label className="dim-label">Motivo</label>
      <textarea className="inp" rows={3} placeholder="Ej. Entrega duplicada por error al importar el PDF"
        value={motivo} onChange={e => setMotivo(e.target.value)} disabled={enviando} autoFocus />
      {motivo.trim().length > 0 && !valido && (
        <div style={{fontSize:11,color:'var(--danger)',marginTop:6}}>Escribe al menos 5 caracteres</div>
      )}
    </Modal>
  )
}

export function ModalConfirmar({ titulo, mensaje, textoConfirmar = 'Confirmar', peligro, onClose, onConfirmar }) {
  return (
    <Modal titulo={titulo} onClose={onClose}
      footer={<>
        <button className="btn-sec" onClick={onClose}>Cancelar</button>
        <button className={peligro ? 'btn-mini' : 'btn-principal'}
          style={peligro ? {background:'var(--danger-fill)',borderColor:'var(--danger-fill)',color:'var(--on-danger)'} : undefined}
          onClick={onConfirmar}>{textoConfirmar}</button>
      </>}>
      <p style={{fontSize:13,color:'var(--text2)',lineHeight:1.5}}>{mensaje}</p>
    </Modal>
  )
}

// ── MODAL: CORREGIR SISTEMA (TAR/CS/MIX) ──────────────────
export function ModalCambioSistema({ sistemaActual, onClose, onConfirmar }) {
  const opciones = [
    { valor: 'TAR', nombre: 'Carga agrupada' },
    { valor: 'CS',  nombre: 'Carga suelta' },
    { valor: 'MIX', nombre: 'Mixto' },
  ].filter(o => o.valor !== sistemaActual)
  const [nuevo, setNuevo] = useState(opciones[0]?.valor || '')
  const [motivo, setMotivo] = useState('')
  const [enviando, setEnviando] = useState(false)

  const confirmar = async () => {
    setEnviando(true)
    await onConfirmar(nuevo, motivo.trim())
    setEnviando(false)
  }

  return (
    <Modal titulo="Corregir tipo de entrega" sub={`Actualmente: ${sistemaActual}`} onClose={onClose}
      footer={<>
        <button className="btn-sec" onClick={onClose}>Cancelar</button>
        <button className="btn-principal" disabled={!motivo.trim() || enviando} onClick={confirmar}>
          {enviando ? 'Enviando...' : 'Solicitar cambio'}
        </button>
      </>}>
      <label className="dim-label">Cambiar a</label>
      <select className="inp" style={{marginBottom:12}} value={nuevo} onChange={e => setNuevo(e.target.value)}>
        {opciones.map(o => <option key={o.valor} value={o.valor}>{o.nombre}</option>)}
      </select>
      <label className="dim-label">Motivo de la correccion</label>
      <textarea className="inp" rows={3} style={{resize:'vertical'}} value={motivo}
        onChange={e => setMotivo(e.target.value)} autoFocus />
      <p style={{fontSize:11,color:'var(--text3)',marginTop:10,lineHeight:1.5}}>
        Si tu usuario no es Gerente o Administrador, esto crea una solicitud pendiente de autorizacion.
      </p>
    </Modal>
  )
}

export function ModalMotivoImpresion({ titulo = 'Justificar reimpresion', labelMotivo = 'Motivo de la reimpresion', mensaje, onClose, onConfirmar }) {
  const [motivo, setMotivo] = useState('')
  const [enviando, setEnviando] = useState(false)
  const confirmar = async () => {
    setEnviando(true)
    await onConfirmar(motivo.trim())
    setEnviando(false)
  }
  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-box" onClick={e => e.stopPropagation()}>
        <div className="modal-head">
          <div>
            <div className="modal-titulo">{titulo}</div>
            <div className="modal-sub">{mensaje}</div>
          </div>
          <button className="modal-close" onClick={onClose}>✕</button>
        </div>
        <div className="modal-body">
          <label className="dim-label">{labelMotivo}</label>
          <textarea className="inp" rows={3} style={{resize:'vertical'}} value={motivo}
            onChange={e => setMotivo(e.target.value)} autoFocus />
        </div>
        <div className="modal-foot">
          <button className="btn-sec" onClick={onClose}>Cancelar</button>
          <button className="btn-principal" disabled={!motivo.trim() || enviando} onClick={confirmar}>
            {enviando ? 'Enviando...' : 'Enviar'}
          </button>
        </div>
      </div>
    </div>
  )
}

// ── MODAL: NUEVA TARIMA (peso opcional) ──────────────────
export function ModalNuevaTarima({ onClose, onConfirmar }) {
  const [peso, setPeso] = useState('')
  const [tipo, setTipo] = useState('tarima')
  const [enviando, setEnviando] = useState(false)

  const confirmar = async () => {
    if (enviando) return  // evita doble clic mientras la peticion esta en camino
    setEnviando(true)
    try { await onConfirmar(parseFloat(peso) || 0, tipo) }
    finally { setEnviando(false) }
  }

  return (
    <Modal titulo="Agrupar mercancia" sub="Se crea vacia; despues le asignas productos" onClose={onClose}
      footer={<>
        <button className="btn-sec" onClick={onClose} disabled={enviando}>Cancelar</button>
        <button className="btn-principal" onClick={confirmar} disabled={enviando}>
          {enviando ? 'Creando...' : 'Crear'}
        </button>
      </>}>
      <label className="dim-label">Tipo de bulto</label>
      <div className="cm-toggle" style={{marginBottom:14}}>
        <span className={'cm-pill' + (tipo === 'tarima' ? ' on' : '')} onClick={() => !enviando && setTipo('tarima')}>Tarima</span>
        <span className={'cm-pill' + (tipo === 'caja' ? ' on' : '')} onClick={() => !enviando && setTipo('caja')}>Caja</span>
      </div>
      <label className="dim-label">Peso en kg (opcional)</label>
      <input className="inp" type="number" min="0" step="0.1" placeholder="0"
        value={peso} onChange={e => setPeso(e.target.value)} disabled={enviando} autoFocus />
    </Modal>
  )
}

// ── MODAL: ASIGNAR PRODUCTOS A TARIMA (cantidad por SKU) ──
export function ModalAsignar({ tarimasAbiertas, productos, idTarimaPre, onClose, onConfirmar }) {
  const [idTarima, setIdTarima] = useState(idTarimaPre || (tarimasAbiertas[0]?.id_tarima ?? ''))
  const [cants, setCants] = useState(() => {
    const init = {}
    productos.forEach(p => { init[p.id_producto] = p.cantidad_pendiente })
    return init
  })

  const confirmar = () => {
    const asignaciones = productos
      .map(p => ({ id_producto: p.id_producto, cantidad: parseInt(cants[p.id_producto]) || 0 }))
      .filter(a => a.cantidad > 0)
    if (!idTarima) return
    if (!asignaciones.length) return
    onConfirmar(idTarima, asignaciones)
  }

  return (
    <Modal titulo="Asignar a carga agrupada" sub={`${productos.length} producto(s) seleccionado(s)`} onClose={onClose}
      footer={<>
        <button className="btn-sec" onClick={onClose}>Cancelar</button>
        <button className="btn-principal" onClick={confirmar}>Confirmar</button>
      </>}>
      <label className="dim-label">Carga agrupada destino</label>
      <select className="inp" style={{marginBottom: 14}} value={idTarima} onChange={e => setIdTarima(e.target.value)}>
        {tarimasAbiertas.map(t => (
          <option key={t.id_tarima} value={t.id_tarima}>{t.tipo_bulto === 'caja' ? 'Caja' : 'Tarima'} {t.numero_tarima}</option>
        ))}
      </select>
      <label className="dim-label">Cantidad por producto</label>
      {productos.map(p => (
        <div key={p.id_producto} style={{display:'flex',alignItems:'center',gap:10,padding:'8px 0',borderBottom:'1px solid var(--border)'}}>
          <div style={{flex:1,minWidth:0}}>
            <div style={{fontSize:11,color:'var(--amarillo)'}}>{p.clave}</div>
            <div style={{fontSize:12,color:'var(--text2)',overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}}>{p.descripcion}</div>
            <div style={{fontSize:10,color:'var(--text3)'}}>Disponible: {p.cantidad_pendiente}</div>
          </div>
          <input type="number" min="1" max={p.cantidad_pendiente}
            className="inp" style={{width:70,textAlign:'right',padding:'7px 8px'}}
            value={cants[p.id_producto]}
            onChange={e => setCants({ ...cants, [p.id_producto]: e.target.value })} />
        </div>
      ))}
    </Modal>
  )
}

// ── MODAL: CERRAR TARIMA (dimensiones opcionales) ────────
export function ModalCerrarTarima({ onClose, onConfirmar }) {
  const [largo, setLargo] = useState('')
  const [ancho, setAncho] = useState('')
  const [alto, setAlto] = useState('')
  return (
    <Modal titulo="Cerrar bulto" sub="Dimensiones fisicas opcionales" onClose={onClose}
      footer={<>
        <button className="btn-sec" onClick={onClose}>Cancelar</button>
        <button className="btn-principal" onClick={() => onConfirmar({
          largo_cm: parseFloat(largo) || 0, ancho_cm: parseFloat(ancho) || 0, alto_cm: parseFloat(alto) || 0
        })}>Cerrar bulto</button>
      </>}>
      <div className="dim-grid">
        <div><label className="dim-label">Largo (cm)</label>
          <input className="inp" type="number" min="0" step="0.5" placeholder="0" value={largo} onChange={e => setLargo(e.target.value)} /></div>
        <div><label className="dim-label">Ancho (cm)</label>
          <input className="inp" type="number" min="0" step="0.5" placeholder="0" value={ancho} onChange={e => setAncho(e.target.value)} /></div>
        <div><label className="dim-label">Alto (cm)</label>
          <input className="inp" type="number" min="0" step="0.5" placeholder="0" value={alto} onChange={e => setAlto(e.target.value)} /></div>
      </div>
    </Modal>
  )
}

// ── MODAL: EXTENSION DE SKU ────────────────────────────────
export function ModalExtension({ producto, onClose, onConfirmar }) {
  return (
    <Modal titulo="Extension de SKU" sub={`Clave: ${producto.clave}`} onClose={onClose}
      footer={<>
        <button className="btn-sec" onClick={onClose}>Cancelar</button>
        <button className="btn-principal" onClick={() => onConfirmar(producto.cantidad_total)}>
          Crear extension ({producto.cantidad_total})
        </button>
      </>}>
      <p style={{fontSize:12,color:'var(--text3)',marginBottom:14,lineHeight:1.5}}>
        Para productos con 2+ empaques fisicos separados. Se creara una extension
        con la misma cantidad que el SKU original ({producto.cantidad_total}).
      </p>
    </Modal>
  )
}

// ── SUCURSALES RAIKER ─────────────────────────────────────
export const SUCURSALES_RAIKER = [
  'ACAYUCAN','APIZACO','ATLIXCO','BOCA','BOTICARIA','BOULEVARD','CANCUN','CARDEL',
  'CARDENAS','CBA. AVENIDA','CBA. ESQUINA','CD. ISLA','COATZA','COSAMALOAPAN',
  'DIAZ MIRON','EMILIANO ZAPATA','GUADALAJARA','IZUCAR','LAS CHOAPAS','LOMA BONITA',
  'MALIBRAN','MARTINEZ','MERIDA CANEK','MERIDA CENTRO','OAXACA','ORIZABA','PACHUCA',
  'PAPANTLA','PEROTE','PUEBLA','SALINA CRUZ','SAN ANDRES','TECAMACHALCO',
  'TEHUACAN AVE','TEHUACAN BLVD.','TEJERIA','TENOSIQUE','TEXMELUCAN','TIERRA BLANCA',
  'TIZAYUCA','TLALNEPANTLA','TUXPAN','TUXTEPEC','VER NORTE','VILLAHERMOSA',
  'XALAPA','XALAPA 2'
]

// ── MODAL: SUCURSAL RAIKER ────────────────────────────────
export function ModalSucursal({ actual, onClose, onConfirmar }) {
  const [valor, setValor] = useState(actual || '')
  return (
    <Modal titulo="Sucursal Raiker" sub="Selecciona la sucursal de destino" onClose={onClose}
      footer={<>
        <button className="btn-sec" onClick={onClose}>Cancelar</button>
        <button className="btn-principal" disabled={!valor} onClick={() => onConfirmar(valor)}>Guardar</button>
      </>}>
      <select className="inp" value={valor} onChange={e => setValor(e.target.value)} autoFocus>
        <option value="">-- Selecciona sucursal --</option>
        {SUCURSALES_RAIKER.map(s => <option key={s} value={s}>{s}</option>)}
      </select>
    </Modal>
  )
}

// ── MODAL: CLIENTE Y DIRECCION ────────────────────────────
export function ModalCliente({ nombre, direccion, onClose, onConfirmar }) {
  const [n, setN] = useState(nombre || '')
  const [d, setD] = useState(direccion || '')
  return (
    <Modal titulo="Cliente y direccion" onClose={onClose}
      footer={<>
        <button className="btn-sec" onClick={onClose}>Cancelar</button>
        <button className="btn-principal" onClick={() => onConfirmar(n, d)}>Guardar</button>
      </>}>
      <label className="dim-label">Nombre del cliente</label>
      <input className="inp" style={{marginBottom:12}} value={n} onChange={e => setN(e.target.value)} autoFocus />
      <label className="dim-label">Dirección</label>
      <textarea className="inp" rows={3} style={{resize:'vertical'}} value={d} onChange={e => setD(e.target.value)} />
    </Modal>
  )
}

// ── MODAL: FUSIONAR ENTREGAS ──────────────────────────────
export function ModalFusion({ onClose, onConfirmar }) {
  const [grupos, setGrupos] = useState(null)
  const [selEnt, setSelEnt] = useState(new Set())
  const [clienteActivo, setClienteActivo] = useState(null)

  useEffect(() => {
    api.candidatasFusion().then(setGrupos).catch(() => setGrupos([]))
  }, [])

  const toggle = (idEntrega, cliente) => {
    if (clienteActivo && clienteActivo !== cliente && selEnt.size === 0) setClienteActivo(cliente)
    if (clienteActivo && clienteActivo !== cliente) return // solo un cliente a la vez
    const n = new Set(selEnt)
    if (n.has(idEntrega)) { n.delete(idEntrega); if (n.size === 0) setClienteActivo(null) }
    else { n.add(idEntrega); setClienteActivo(cliente) }
    setSelEnt(n)
  }

  return (
    <Modal titulo="Fusionar entregas" sub="Selecciona 2+ entregas del mismo cliente" onClose={onClose}
      footer={<>
        <button className="btn-sec" onClick={onClose}>Cancelar</button>
        <button className="btn-principal" disabled={selEnt.size < 2} onClick={() => onConfirmar([...selEnt])}>
          Agrupar juntas
        </button>
      </>}>
      {!grupos ? <div className="cargando">Cargando...</div>
        : grupos.length === 0 ? <div className="vacio">No hay clientes con 2+ entregas pendientes.</div>
        : grupos.map(g => (
          <div key={g.cliente} className="fusion-grupo">
            <div className="fusion-cliente">{g.cliente}</div>
            {g.entregas.map(e => (
              <label key={e.id_entrega} className="fusion-fila"
                style={{ opacity: clienteActivo && clienteActivo !== g.cliente ? 0.4 : 1 }}>
                <input type="checkbox" checked={selEnt.has(e.id_entrega)}
                  disabled={clienteActivo && clienteActivo !== g.cliente}
                  onChange={() => toggle(e.id_entrega, g.cliente)} />
                <span className="ff-folio">{e.num_entrega}</span>
                <span className="ff-ov">{e.orden ? 'OV ' + e.orden : ''}</span>
              </label>
            ))}
          </div>
        ))}
    </Modal>
  )
}

// ── MODAL: ARMAR LISTA DE EMPAQUE PARCIAL ─────────────────
export function ModalPackingParcial({ datos, esJefe, onClose, onEnviar }) {
  const [selT, setSelT] = useState(() => new Set(datos.tarimas.map(t => t.id_tarima)))
  const [cant, setCant] = useState(() => Object.fromEntries(datos.sueltos.map(s => [s.id_producto, { sel: true, n: s.cantidad_envio }])))
  const [motivo, setMotivo] = useState('')
  const [enviando, setEnviando] = useState(false)

  const alternarT = id => setSelT(prev => { const n = new Set(prev); n.has(id) ? n.delete(id) : n.add(id); return n })
  const setSuelto = (id, cambio) => setCant(prev => ({ ...prev, [id]: { ...prev[id], ...cambio } }))

  const sueltosSel = datos.sueltos
    .filter(s => cant[s.id_producto]?.sel)
    .map(s => ({ id_producto: s.id_producto, cantidad: Math.max(0, Math.min(s.cantidad_envio, parseInt(cant[s.id_producto].n, 10) || 0)) }))
    .filter(s => s.cantidad > 0)
  const hayAlgo = selT.size + sueltosSel.length > 0
  const esTodo = selT.size === datos.tarimas.length &&
    datos.sueltos.every(s => sueltosSel.find(x => x.id_producto === s.id_producto)?.cantidad === s.cantidad_envio)
  const valido = hayAlgo && !esTodo && motivo.trim().length >= 5

  const enviar = async () => {
    if (!valido || enviando) return
    setEnviando(true)
    try { await onEnviar({ tarimas: [...selT], sueltos: sueltosSel, motivo: motivo.trim() }) }
    finally { setEnviando(false) }
  }

  return (
    <Modal titulo="Lista de empaque parcial"
      sub="Marca solo lo que realmente salio. Lo demas queda pendiente y se anota en la lista."
      onClose={onClose}
      footer={<>
        <button className="btn-sec" onClick={onClose} disabled={enviando}>Cancelar</button>
        <button className="btn-principal" onClick={enviar} disabled={!valido || enviando}>
          {enviando ? 'Enviando...' : esJefe ? 'Generar lista parcial' : 'Solicitar autorizacion'}
        </button>
      </>}>
      <div style={{maxHeight:'44vh',overflowY:'auto',marginBottom:12}}>
        {datos.tarimas.map(t => (
          <label key={t.id_tarima} className="parcial-fila">
            <input type="checkbox" checked={selT.has(t.id_tarima)} onChange={() => alternarT(t.id_tarima)} />
            <span className="parcial-main">
              <b>{t.tipo_bulto === 'caja' ? 'Caja' : 'Tarima'} {t.numero_tarima}</b>
              <span className="parcial-sub">{t.productos.map(p => `${p.clave} x${p.cantidad_asignada}`).join(', ')}</span>
            </span>
            <span className="parcial-pzas">{t.total_piezas} pzas</span>
          </label>
        ))}
        {datos.sueltos.map(s => (
          <div key={s.id_producto} className="parcial-fila">
            <input type="checkbox" checked={!!cant[s.id_producto]?.sel}
              onChange={e => setSuelto(s.id_producto, { sel: e.target.checked })} aria-label={`Incluir ${s.clave}`} />
            <span className="parcial-main">
              <b>{s.clave}</b>
              <span className="parcial-sub">{s.descripcion}</span>
            </span>
            <span className="parcial-pzas">
              <input className="inp parcial-num" type="number" min={1} max={s.cantidad_envio}
                value={cant[s.id_producto]?.n ?? ''} disabled={!cant[s.id_producto]?.sel}
                onChange={e => setSuelto(s.id_producto, { n: e.target.value })} aria-label={`Cantidad de ${s.clave}`} />
              <span className="parcial-sub"> de {s.cantidad_envio}</span>
            </span>
          </div>
        ))}
      </div>
      {!hayAlgo && <div className="parcial-aviso">Selecciona al menos un bulto o producto.</div>}
      {hayAlgo && esTodo && <div className="parcial-aviso">Marcaste todo el traslado: usa la lista de empaque normal.</div>}
      <label className="dim-label">Motivo de la lista parcial</label>
      <textarea className="inp" rows={2} style={{resize:'vertical'}} value={motivo}
        placeholder="Ej. El cliente recogio solo una parte; el resto sale el lunes"
        onChange={e => setMotivo(e.target.value)} disabled={enviando} />
      {!esJefe && (
        <div className="parcial-sub" style={{marginTop:8}}>
          Un Gerente debe autorizar esta lista antes de imprimirla.
        </div>
      )}
    </Modal>
  )
}

