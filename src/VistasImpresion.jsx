import { useState, useEffect, useRef } from 'react'
import { Routes, Route, Navigate, useNavigate, useLocation, useParams, useSearchParams } from 'react-router-dom'
import * as api from './api.js'
import Etiquetas from './Etiquetas.jsx'
import EtiquetasSueltas from './EtiquetasSueltas.jsx'
import ListaEmpaque from './ListaEmpaque.jsx'
import { ModalMotivoImpresion, ModalPackingParcial } from './modales.jsx'

// ── VISTA DE ETIQUETAS (imprimible) ──────────────────────
export function VistaEtiquetas({ toast }) {
  const { id: idEntrega, idTarima } = useParams()
  const navigate = useNavigate()
  const volver = () => navigate(`/entregas/${idEntrega}`)
  const [datos, setDatos] = useState(null)
  const [modalMotivo, setModalMotivo] = useState(null) // { fnMarcar, mensaje } | null

  const cargar = () => (idTarima
      ? api.obtenerEtiqueta(idEntrega, idTarima).then(d => [d])
      : api.obtenerTodasEtiquetas(idEntrega)).then(setDatos)
  useEffect(() => {
    cargar().catch(e => { toast(e.message, 'error'); volver() })
  }, [idEntrega, idTarima])

  // Tras registrar la impresion se recarga para que la hoja lleve el sello
  // (original / reimpresion, fecha y usuario) y recien entonces se imprime.
  const imprimirConSello = async () => { await cargar(); setTimeout(() => window.print(), 150) }

  const fnMarcar = (motivo) => idTarima
    ? api.marcarImpresaTarima(idEntrega, idTarima, motivo)
    : api.marcarImpresaLote(idEntrega, datos.map(d => d.id_tarima), motivo)

  const imprimir = async () => {
    try { await fnMarcar(null); await imprimirConSello() }
    catch (e) {
      if (/motivo/i.test(e.message)) setModalMotivo({ mensaje: e.message })
      else toast(e.message, 'error')
    }
  }

  const confirmarMotivo = async (motivo) => {
    try {
      await fnMarcar(motivo)
      setModalMotivo(null)
      await imprimirConSello()
    } catch (e2) {
      setModalMotivo(null)
      if (/[Ss]olicitud enviada/.test(e2.message)) toast('Solicitud de reimpresion enviada. Espera la autorizacion de un Gerente.', 'ok')
      else toast(e2.message, 'error')
    }
  }

  if (!datos) return <div className="cargando">Generando etiqueta(s)...</div>

  const yaImpresa = datos.some(d => (d.impresa_veces || 0) > 0)

  return (
    <div>
      <div className="contenedor" style={{marginBottom: 12}}>
        <div className="acciones" style={{marginLeft: 0}}>
          <button className="btn-sec" onClick={volver}>Volver</button>
          <button className="btn-principal" onClick={imprimir}>{yaImpresa ? 'Reimprimir' : 'Imprimir'}</button>
        </div>
      </div>
      <Etiquetas datos={datos} />
      {modalMotivo && (
        <ModalMotivoImpresion mensaje={modalMotivo.mensaje}
          onClose={() => setModalMotivo(null)} onConfirmar={confirmarMotivo} />
      )}
    </div>
  )
}

// ── VISTA DE ETIQUETAS SUELTAS (por SKU, carga suelta) ───
export function VistaEtiquetasSueltas({ toast }) {
  const { id: idEntrega } = useParams()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const skusMaster = (searchParams.get('master') || '').split(',').filter(Boolean)
  const idsSolo = (searchParams.get('solo') || '').split(',').filter(Boolean)
  const motivoParcial = searchParams.get('motivo') || ''
  const volver = () => navigate(`/entregas/${idEntrega}`)
  const [datos, setDatos] = useState(null)
  const [modalMotivo, setModalMotivo] = useState(null)
  const [formato, setFormatoEt] = useState(() => {
    try { return localStorage.getItem('cler_formato_sueltas') === 'grande' ? 'grande' : 'chica' } catch { return 'chica' }
  })
  const cambiarFormato = (f) => {
    setFormatoEt(f)
    try { localStorage.setItem('cler_formato_sueltas', f) } catch {}
  }

  const cargar = () => api.obtenerEtiquetasSueltas(idEntrega, skusMaster, idsSolo, motivoParcial).then(setDatos)
  useEffect(() => {
    cargar().catch(e => { toast(e.message, 'error'); volver() })
  }, [idEntrega])
  const imprimirConSello = async () => { await cargar(); setTimeout(() => window.print(), 150) }

  if (!datos) return <div className="cargando">Generando etiquetas...</div>

  const yaImpresa = datos.some(d => (d.impresa_veces || 0) > 0)

  const imprimir = async () => {
    try { await api.marcarImpresaSueltas(idEntrega, null); await imprimirConSello() }
    catch (e) {
      if (/motivo/i.test(e.message)) setModalMotivo({ mensaje: e.message })
      else toast(e.message, 'error')
    }
  }

  const confirmarMotivo = async (motivo) => {
    try {
      await api.marcarImpresaSueltas(idEntrega, motivo)
      setModalMotivo(null)
      await imprimirConSello()
    } catch (e2) {
      setModalMotivo(null)
      if (/[Ss]olicitud enviada/.test(e2.message)) toast('Solicitud de reimpresion enviada. Espera la autorizacion de un Gerente.', 'ok')
      else toast(e2.message, 'error')
    }
  }

  return (
    <div>
      <div className="contenedor" style={{marginBottom: 12}}>
        <div className="acciones" style={{marginLeft: 0}}>
          <button className="btn-sec" onClick={volver}>Volver</button>
          <button className="btn-principal" onClick={imprimir}>{yaImpresa ? 'Reimprimir' : 'Imprimir'}</button>
          <select value={formato} onChange={e => cambiarFormato(e.target.value)} style={{marginLeft:8}}>
            <option value="chica">Etiqueta fisica: chica (4x2")</option>
            <option value="grande">Etiqueta fisica: grande (3 por hoja)</option>
          </select>
        </div>
      </div>
      <EtiquetasSueltas datos={datos} formato={formato} />
      {modalMotivo && (
        <ModalMotivoImpresion mensaje={modalMotivo.mensaje}
          onClose={() => setModalMotivo(null)} onConfirmar={confirmarMotivo} />
      )}
    </div>
  )
}

export const ESTATUS_PARCIAL = { pendiente: 'Pendiente de autorizar', aprobada: 'Autorizada', usada: 'Impresa', rechazada: 'Rechazada' }

// ── VISTA DE LISTA DE EMPAQUE (imprimible) ────────────────
export function VistaPacking({ toast }) {
  const { id: idEntrega, sid } = useParams()
  const navigate = useNavigate()
  const volver = () => navigate(`/entregas/${idEntrega}`)
  const [datos, setDatos] = useState(null)
  const [modalMotivo, setModalMotivo] = useState(null)
  const [modalParcial, setModalParcial] = useState(false)
  const [parciales, setParciales] = useState([])
  const miRol = api.rolEn('embarques')
  const esJefe = miRol === 'admin' || miRol === 'gerente'
  const esParcial = !!sid

  const cargarParciales = () => {
    if (esParcial) return
    api.listarPackingParciales(idEntrega).then(setParciales).catch(() => setParciales([]))
  }

  useEffect(() => {
    setDatos(null)
    const carga = esParcial ? api.obtenerPackingParcial(idEntrega, sid) : api.obtenerPacking(idEntrega)
    carga.then(setDatos).catch(e => { toast(e.message, 'error'); volver() })
    cargarParciales()
  }, [idEntrega, sid])

  const imprimirConSello = async () => {
    const d = await (esParcial ? api.obtenerPackingParcial(idEntrega, sid) : api.obtenerPacking(idEntrega))
    setDatos(d)
    setTimeout(() => window.print(), 150)
  }

  if (!datos) return <div className="cargando">Generando lista de empaque...</div>

  const yaImpresa = esParcial ? datos.parcial?.estatus === 'usada' : (datos.entrega?.packing_impreso_veces || 0) > 0

  const imprimir = async () => {
    try {
      if (esParcial) await api.marcarImpresoPackingParcial(idEntrega, sid)
      else await api.marcarImpresoPacking(idEntrega, null)
      await imprimirConSello()
    } catch (e) {
      if (!esParcial && /motivo/i.test(e.message)) setModalMotivo({ mensaje: e.message })
      else toast(e.message, 'error')
    }
  }

  const confirmarMotivo = async (motivo) => {
    try {
      await api.marcarImpresoPacking(idEntrega, motivo)
      setModalMotivo(null)
      await imprimirConSello()
    } catch (e2) {
      setModalMotivo(null)
      if (/[Ss]olicitud enviada/.test(e2.message)) toast('Solicitud de reimpresion enviada. Espera la autorizacion de un Gerente.', 'ok')
      else toast(e2.message, 'error')
    }
  }

  const enviarParcial = async (body) => {
    try {
      const r = await api.solicitarPackingParcial(idEntrega, body)
      setModalParcial(false)
      if (r.estatus === 'aprobada') {
        toast('Lista parcial generada', 'ok')
        navigate(`/entregas/${idEntrega}/packing/parcial/${r.id}`)
      } else {
        toast('Solicitud enviada. Un Gerente debe autorizar la lista parcial.', 'ok')
        cargarParciales()
      }
    } catch (e) { toast(e.message, 'error') }
  }

  return (
    <div>
      <div className="contenedor" style={{marginBottom: 12}}>
        <div className="acciones" style={{marginLeft: 0}}>
          <button className="btn-sec" onClick={volver}>Volver</button>
          {esParcial && <button className="btn-sec" onClick={() => navigate(`/entregas/${idEntrega}/packing`)}>Ver lista completa</button>}
          {!esParcial && <button className="btn-sec" onClick={() => setModalParcial(true)}>Lista parcial</button>}
          <button className="btn-principal" onClick={imprimir}>{yaImpresa ? 'Reimprimir' : 'Imprimir'}</button>
        </div>
        {!esParcial && parciales.length > 0 && (
          <div className="parcial-lista">
            <div className="dim-label">Listas parciales de esta entrega</div>
            {parciales.map(p => (
              <div key={p.id} className="parcial-fila">
                <span className="parcial-main">
                  <b>{ESTATUS_PARCIAL[p.estatus] || p.estatus}</b>
                  <span className="parcial-sub">{p.resumen} — {p.solicitado_por}: {p.motivo}</span>
                  {p.estatus === 'rechazada' && p.comentario_resolucion &&
                    <span className="parcial-sub">Motivo del rechazo: {p.comentario_resolucion}</span>}
                </span>
                {(p.estatus === 'aprobada' || p.estatus === 'usada') && (
                  <button className="btn-mini" onClick={() => navigate(`/entregas/${idEntrega}/packing/parcial/${p.id}`)}>
                    {p.estatus === 'usada' && !esJefe ? 'Ver' : 'Abrir'}
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
      <ListaEmpaque datos={datos} />
      {modalMotivo && (
        <ModalMotivoImpresion mensaje={modalMotivo.mensaje}
          onClose={() => setModalMotivo(null)} onConfirmar={confirmarMotivo} />
      )}
      {modalParcial && (
        <ModalPackingParcial datos={datos} esJefe={esJefe}
          onClose={() => setModalParcial(false)} onEnviar={enviarParcial} />
      )}
    </div>
  )
}

