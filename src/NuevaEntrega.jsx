import { useState, useEffect, useRef } from 'react'
import * as api from './api.js'
import { ModalConfirmar } from './modales.jsx'

// ── NUEVA ENTREGA (unificada TAR / CS / MIX) ─────────────
export const SISTEMAS = [
  { cod: 'TAR', nombre: 'Carga agrupada', desc: 'Embarque agrupado en tarimas o cajas, con cierre por categoria.', color: 'var(--tar)' },
  { cod: 'CS',  nombre: 'Carga suelta', desc: 'Piezas individuales o cajas master con etiquetado unitario.',    color: 'var(--cs)' },
  { cod: 'MIX', nombre: 'OV mixta',     desc: 'Una orden con carga agrupada y carga suelta en el mismo embarque.', color: 'var(--mix)' },
]

export function NuevaEntrega({ toast, irDetalle }) {
  const [sistema, setSistema] = useState('CS')
  const [odoo, setOdoo] = useState({ activa: false, usuario: '' })
  const [ovs, setOvs] = useState(null)
  const [mostrarUsadas, setMostrarUsadas] = useState(false)
  const [modoOdoo, setModoOdoo] = useState('ovs') // 'ovs' | 'traspasos'
  const [traspasos, setTraspasos] = useState(null)
  const [mostrarUsadosTraspaso, setMostrarUsadosTraspaso] = useState(false)
  const [subiendo, setSubiendo] = useState(false)
  const [modalDuplicadoPdf, setModalDuplicadoPdf] = useState(null) // { mensaje, archivo } | null
  const [buscarTexto, setBuscarTexto] = useState('')
  const [resultadosBusqueda, setResultadosBusqueda] = useState(null)
  const fileRef = useRef()

  useEffect(() => {
    if (!buscarTexto.trim()) { setResultadosBusqueda(null); return }
    const t = setTimeout(() => {
      api.buscarEntregas(buscarTexto.trim()).then(setResultadosBusqueda).catch(() => setResultadosBusqueda([]))
    }, 400)
    return () => clearTimeout(t)
  }, [buscarTexto])

  useEffect(() => {
    api.odooSesion().then(s => {
      setOdoo(s)
      if (s.activa) {
        api.odooListarOVs().then(setOvs).catch(() => setOvs([]))
        api.odooListarTraspasos().then(setTraspasos).catch(() => setTraspasos([]))
      }
    })
  }, [])

  const importarOdoo = async (ov) => {
    if (ov.ya_importada) { irDetalle(ov.id_entrega_existente); return }
    try {
      toast('Cargando ' + ov.num_ov + ' desde Odoo...')
      const datos = await api.odooCargarEntrega(ov.picking_ids)
      const res = await api.crearEntrega({ ...datos, sistema, fuente: 'odoo' })
      toast(datos.productos.length + ' productos importados' + (datos.avisos && datos.avisos.length ? '. Revisa: ' + datos.avisos.slice(0, 3).join(' | ') : ''), datos.avisos && datos.avisos.length ? 'error' : 'ok')
      irDetalle(res.id_entrega)
    } catch (e) { toast(e.message, 'error') }
  }

  const importarTraspaso = async (t) => {
    if (t.ya_importada) { irDetalle(t.id_entrega_existente); return }
    try {
      toast('Cargando traspaso ' + t.folio + '...')
      const datos = await api.odooCargarTraspaso(t.id)
      const res = await api.crearEntrega({ ...datos, sistema, fuente: 'odoo' })
      toast(datos.productos.length + ' productos importados', 'ok')
      irDetalle(res.id_entrega)
    } catch (e) { toast(e.message, 'error') }
  }

  const intentarSubir = async (archivo, forzar) => {
    setSubiendo(true)
    try {
      const res = await api.subirPDF(archivo, sistema, '', forzar)
      toast(res.total + ' productos (' + (res.total_piezas || 0) + ' piezas) extraidos del PDF' + (res.avisos && res.avisos.length ? '. Revisa: ' + res.avisos.slice(0, 3).join(' | ') : ''), res.avisos && res.avisos.length ? 'error' : 'ok')
      irDetalle(res.id_entrega)
    } catch (e) {
      if (e.status === 409 && !forzar) {
        setModalDuplicadoPdf({ mensaje: e.message, archivo })
        return
      }
      toast(e.message, 'error')
    } finally {
      setSubiendo(false)
    }
  }

  const subirArchivo = async (archivo) => {
    if (!archivo || archivo.type !== 'application/pdf') {
      toast('Selecciona un archivo PDF', 'error'); return
    }
    await intentarSubir(archivo, false)
  }

  const confirmarSubidaDuplicada = async () => {
    const { archivo } = modalDuplicadoPdf
    setModalDuplicadoPdf(null)
    await intentarSubir(archivo, true)
  }

  return (
    <div className="contenedor">
      <div className="titulo-pag">Nueva entrega</div>
      <div className="sub-pag">Elige como va el embarque y de donde vienen los datos</div>

      <div className="panel">
        <div className="panel-titulo">Buscar movimiento</div>
        <input type="text" className="inp" placeholder="Folio, OV o traslado — filtra tu sistema y la lista de Odoo de abajo"
          value={buscarTexto} onChange={e => setBuscarTexto(e.target.value)} />
        {resultadosBusqueda && (
          resultadosBusqueda.length === 0 ? (
            <div className="vacio" style={{padding:'14px 4px 0'}}>Sin coincidencias en tu sistema — puedes continuar creando la entrega.</div>
          ) : (
            <div className="lista-scroll" style={{marginTop:12}}>
              {resultadosBusqueda.map(e => (
                <div key={e.id_entrega} className="fila-ov" onClick={() => irDetalle(e.id_entrega)}>
                  <span className="ov-num">{e.num_entrega}</span>
                  <span className="ov-cliente">{e.nombre_cliente || e.orden || '—'}</span>
                  <span className={'badge-sistema badge-' + e.sistema}>{e.sistema}</span>
                  <span className={'badge-estatus badge-' + e.estatus}>{e.estatus}</span>
                </div>
              ))}
            </div>
          )
        )}
      </div>

      <div className="selector-sistema">
        {SISTEMAS.map(s => (
          <button key={s.cod}
            className={'tarjeta-sistema' + (sistema === s.cod ? ' sel' : '')}
            style={{ '--c': s.color }}
            onClick={() => setSistema(s.cod)}>
            <div className="ts-codigo">{s.cod}</div>
            <div className="ts-nombre">{s.nombre}</div>
            <div className="ts-desc">{s.desc}</div>
          </button>
        ))}
      </div>

      <div className="panel">
        <div className="panel-titulo">
          Importar desde Odoo
          {odoo.activa
            ? <span className="chip chip-ok">Conectado · {odoo.usuario}</span>
            : <span className="chip chip-warn">Sin sesion</span>}
          {odoo.activa && (
            <button className="btn-quitar-mini" style={{marginLeft:'auto'}} onClick={() => {
              setOvs(null); setTraspasos(null)
              api.odooListarOVs().then(setOvs).catch(() => setOvs([]))
              api.odooListarTraspasos().then(setTraspasos).catch(() => setTraspasos([]))
            }}>Actualizar desde Odoo</button>
          )}
        </div>

        {odoo.activa && (
          <div className="topbar-nav" style={{marginBottom:14}}>
            <button className={'nav-btn' + (modoOdoo === 'ovs' ? ' activo' : '')} onClick={() => setModoOdoo('ovs')}>
              OVs {ovs ? `(${ovs.length})` : ''}
            </button>
            <button className={'nav-btn' + (modoOdoo === 'traspasos' ? ' activo' : '')} onClick={() => setModoOdoo('traspasos')}>
              Traspasos {traspasos ? `(${traspasos.length})` : ''}
            </button>
          </div>
        )}

        {!odoo.activa ? (
          <div className="vacio">
            Inicia sesion en <a href="https://ecor-b2b-35977843.dev.odoo.com" target="_blank"
              rel="noreferrer" style={{color:'var(--amarillo)'}}>Odoo</a> en
            otra pestana y recarga esta pagina. Solo movimientos Raiker y Korei.
          </div>
        ) : modoOdoo === 'ovs' ? (
          <>
            {ovs && ovs.some(o => o.ya_importada) && (
              <label style={{display:'flex',alignItems:'center',gap:6,fontSize:11,color:'var(--text3)',cursor:'pointer',marginBottom:10}}>
                <input type="checkbox" checked={mostrarUsadas} onChange={e => setMostrarUsadas(e.target.checked)} />
                Mostrar ya importadas
              </label>
            )}
            {!ovs ? <div className="cargando">Buscando OVs pendientes...</div>
              : ovs.length === 0 ? <div className="vacio">Sin OVs pendientes de Raiker o Korei.</div>
              : (() => {
                const termino = buscarTexto.trim().toLowerCase()
                // Al buscar algo especifico, se ignora el filtro de "ocultar ya importadas"
                // — si estas buscando una OV puntual, debe aparecer sin importar su estatus.
                let visibles = (mostrarUsadas || termino) ? ovs : ovs.filter(o => !o.ya_importada)
                if (termino) {
                  visibles = visibles.filter(o =>
                    (o.num_ov || '').toLowerCase().includes(termino) ||
                    (o.cliente || '').toLowerCase().includes(termino)
                  )
                }
                return visibles.length === 0 ? (
                  <div className="vacio">
                    {termino ? `Sin coincidencias en Odoo para "${buscarTexto}".` : 'Todas las OVs pendientes ya fueron importadas.'}
                  </div>
                ) : (
                  <div className="lista-scroll">
                    {visibles.map(ov => (
                      <div key={ov.num_ov} className={'fila-ov' + (ov.ya_importada ? ' fila-ov-usada' : '')}
                        onClick={() => importarOdoo(ov)}
                        title={ov.ya_importada ? `Ya importada como ${ov.sistema_existente} — clic para verla` : ''}>
                        <span className="ov-num">{ov.num_ov}</span>
                        <span className="ov-cliente">{ov.cliente}</span>
                        {ov.ya_importada ? (
                          <span className="chip chip-ok">Ya importada · {ov.sistema_existente}</span>
                        ) : (
                          <span className={'chip chip-' + ov.comercializador.toLowerCase()}>{ov.comercializador}</span>
                        )}
                        <span className="ov-fecha">{ov.fecha}</span>
                      </div>
                    ))}
                  </div>
                )
              })()}
          </>
        ) : (
          <>
            {traspasos && traspasos.some(t => t.ya_importada) && (
              <label style={{display:'flex',alignItems:'center',gap:6,fontSize:11,color:'var(--text3)',cursor:'pointer',marginBottom:10}}>
                <input type="checkbox" checked={mostrarUsadosTraspaso} onChange={e => setMostrarUsadosTraspaso(e.target.checked)} />
                Mostrar ya importados
              </label>
            )}
            {!traspasos ? <div className="cargando">Buscando traspasos pendientes...</div>
              : traspasos.length === 0 ? <div className="vacio">
                  Sin traspasos pendientes hacia los almacenes vigilados. Si esperabas ver alguno, revisa
                  Administracion → Almacenes de traspaso.
                </div>
              : (() => {
                const termino = buscarTexto.trim().toLowerCase()
                let visibles = (mostrarUsadosTraspaso || termino) ? traspasos : traspasos.filter(t => !t.ya_importada)
                if (termino) {
                  visibles = visibles.filter(t =>
                    (t.folio || '').toLowerCase().includes(termino) ||
                    (t.destino || '').toLowerCase().includes(termino) ||
                    (t.origen || '').toLowerCase().includes(termino) ||
                    (t.referencia || '').toLowerCase().includes(termino)
                  )
                }
                return visibles.length === 0 ? (
                  <div className="vacio">
                    {termino ? `Sin coincidencias en Odoo para "${buscarTexto}".` : 'Todos los traspasos pendientes ya fueron importados.'}
                  </div>
                ) : (
                  <div className="lista-scroll">
                    {visibles.map(t => (
                      <div key={t.id} className={'fila-ov' + (t.ya_importada ? ' fila-ov-usada' : '')}
                        onClick={() => importarTraspaso(t)}
                        title={t.ya_importada ? `Ya importado como ${t.sistema_existente} — clic para verlo` : ''}>
                        <span className="ov-num">{t.folio}</span>
                        <div className="ov-cliente" style={{lineHeight:1.35}}>
                          <div style={{fontWeight:700}}>Desde: {t.origen || '—'}</div>
                          <div style={{fontSize:11,color:'var(--text3)'}}>Para: {t.destino || '—'}</div>
                        </div>
                        {t.ya_importada ? (
                          <span className="chip chip-ok">Ya importado · {t.sistema_existente}</span>
                        ) : (
                          <span className="chip chip-warn">{t.estado}</span>
                        )}
                        <span className="ov-fecha">{t.fecha}</span>
                      </div>
                    ))}
                  </div>
                )
              })()}
          </>
        )}
      </div>

      <div className="panel">
        <div className="panel-titulo">Importar desde PDF</div>
        <div className="dropzone"
          onClick={() => fileRef.current.click()}
          onDragOver={e => { e.preventDefault(); e.currentTarget.classList.add('over') }}
          onDragLeave={e => e.currentTarget.classList.remove('over')}
          onDrop={e => {
            e.preventDefault(); e.currentTarget.classList.remove('over')
            subirArchivo(e.dataTransfer.files[0])
          }}>
          {subiendo ? 'Procesando PDF...'
            : 'Arrastra aqui el PDF de la entrega (ECOR u orden SAP Raiker) o haz clic para elegirlo'}
        </div>
        <input ref={fileRef} type="file" accept="application/pdf" hidden
          onChange={e => subirArchivo(e.target.files[0])} />
      </div>

      {modalDuplicadoPdf && (
        <ModalConfirmar titulo="Folio ya registrado"
          mensaje={modalDuplicadoPdf.mensaje + ' ¿Quieres registrarla de todas formas?'}
          textoConfirmar="Registrar de todas formas"
          onClose={() => setModalDuplicadoPdf(null)}
          onConfirmar={confirmarSubidaDuplicada} />
      )}
    </div>
  )
}

