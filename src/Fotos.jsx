// Evidencia fotografica de la preparacion: tomar/adjuntar varias fotos, ligarlas a una caja, verlas agrupadas y bajarlas en ZIP.
import { useEffect, useRef, useState } from 'react'
import * as api from './api'
import { Modal } from './compartido.jsx'
import { reducirFoto, fechaHora, quien } from './util'

function Miniatura({ f, onClick }) {
  const [url, setUrl] = useState('')
  useEffect(() => { let vivo = true; api.fotoUrl(f.id, true).then(u => vivo && setUrl(u)).catch(() => {}); return () => { vivo = false } }, [f.id])
  return (
    <button type="button" className="foto-mini" onClick={onClick} aria-label={'Ver foto ' + (f.nota || f.id)}>
      {url ? <img src={url} alt={f.nota || 'Foto de evidencia'} loading="lazy" /> : <span className="an-nota">...</span>}
    </button>
  )
}

function Visualizador({ fotos, inicio, nombres, onClose, onBorrar, puedeBorrar }) {
  const [i, setI] = useState(inicio)
  const [url, setUrl] = useState('')
  const f = fotos[i]
  useEffect(() => { let vivo = true; setUrl(''); if (f) api.fotoUrl(f.id, false).then(u => vivo && setUrl(u)).catch(() => {}); return () => { vivo = false } }, [f && f.id])
  useEffect(() => {
    const k = (e) => { if (e.key === 'ArrowRight') setI(x => Math.min(fotos.length - 1, x + 1)); if (e.key === 'ArrowLeft') setI(x => Math.max(0, x - 1)) }
    window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k)
  }, [fotos.length])
  if (!f) return null
  return (
    <Modal titulo={`Foto ${i + 1} de ${fotos.length}`} sub={[f.caja_numero ? 'Caja ' + f.caja_numero : 'General', fechaHora(f.en), quien(nombres, f.por)].join(' | ')} onClose={onClose}
      footer={<>
        {puedeBorrar(f) && <button className="btn-sec" onClick={async () => { await onBorrar(f); if (fotos.length <= 1) onClose(); else setI(x => Math.max(0, x - 1)) }}>Eliminar</button>}
        <button className="btn-sec" disabled={i === 0} onClick={() => setI(i - 1)}>Anterior</button>
        <button className="btn-principal" disabled={i >= fotos.length - 1} onClick={() => setI(i + 1)}>Siguiente</button>
      </>}>
      {f.nota && <p className="an-nota">{f.nota}</p>}
      {url ? <img src={url} alt={f.nota || 'Foto de evidencia'} className="foto-grande" /> : <div className="cargando">Abriendo foto...</div>}
    </Modal>
  )
}

// Galeria agrupada por caja. Solo lectura si no se pasan acciones.
export function GaleriaFotos({ d, toast, recargar, rol, usuario }) {
  const num = Object.fromEntries(d.cajas_detalle.map(c => [c.id, c.numero]))
  const fotos = (d.fotos || []).map(f => ({ ...f, caja_numero: num[f.caja_id] || 0 }))
  const [ver, setVer] = useState(null)
  if (!fotos.length) return null
  const grupos = []
  for (const f of fotos) {
    const k = f.caja_numero || 0
    let g = grupos.find(x => x.k === k)
    if (!g) { g = { k, fotos: [] }; grupos.push(g) }
    g.fotos.push(f)
  }
  grupos.sort((a, b) => (a.k || 999) - (b.k || 999))
  const orden = grupos.flatMap(g => g.fotos)
  const puedeBorrar = (f) => ['admin', 'gerente'].includes(rol) || (d.estatus === 'en_preparacion' && f.por === usuario)
  const borrar = async (f) => { try { await api.fotoBorrar(f.id); toast('Foto eliminada', 'ok'); await recargar() } catch (e) { toast(e.message, 'error') } }
  return (
    <div className="foto-galeria">
      {grupos.map(g => (
        <div key={g.k} className="foto-grupo">
          <div className="foto-grupo-cab"><b>{g.k ? 'Caja ' + g.k : 'General'}</b><span className="an-nota">{g.fotos.length} foto(s)</span></div>
          <div className="foto-tira">{g.fotos.map(f => <Miniatura key={f.id} f={f} onClick={() => setVer(orden.indexOf(f))} />)}</div>
        </div>
      ))}
      {ver !== null && <Visualizador fotos={orden} inicio={ver} nombres={d.nombres} onClose={() => setVer(null)} onBorrar={borrar} puedeBorrar={puedeBorrar} />}
    </div>
  )
}

export default function PanelFotos({ d, toast, recargar, rol, puedeSubir }) {
  const [cajaId, setCajaId] = useState('')
  const [nota, setNota] = useState('')
  const [env, setEnv] = useState(false)
  const [prog, setProg] = useState('')
  const inp = useRef(null)
  const u = api.getUser() || {}; const usuario = u.usuario || u.sub || ''
  const abierta = d.cajas_detalle.find(c => c.estatus === 'abierta')
  const sinFoto = d.cajas_detalle.filter(c => c.piezas > 0 && !(d.fotos || []).some(f => f.caja_id === c.id))
  useEffect(() => { if (!cajaId && abierta) setCajaId(String(abierta.id)) }, [abierta && abierta.id])
  const elegir = async (lista) => {
    const arch = [...lista]
    if (!arch.length) return
    setEnv(true)
    try {
      setProg('Preparando fotos...')
      const chicas = await Promise.all(arch.map(a => reducirFoto(a)))
      setProg(`Subiendo ${chicas.length} foto(s)...`)
      await api.fotoSubir(d.id, chicas, cajaId, nota.trim())
      toast(`${chicas.length} foto(s) guardada(s)`, 'ok'); setNota(''); await recargar()
    } catch (e) { toast(e.message, 'error') } finally { setEnv(false); setProg(''); if (inp.current) inp.current.value = '' }
  }
  const bajarZip = async () => {
    try { const z = await api.fotosZip(d.id); if (z) api.descargar(`OV-${d.num_ov}-evidencia.zip`, 'application/zip', z) } catch (e) { toast(e.message, 'error') }
  }
  return (
    <section className="ov-panel" aria-labelledby="h-fotos">
      <div className="ov-lista-cab">
        <h2 className="ov-h2" id="h-fotos" style={{ margin: 0 }}>Evidencia fotográfica ({(d.fotos || []).length})</h2>
        {(d.fotos || []).length > 0 && <button className="btn-sec" onClick={bajarZip}>Descargar todas (ZIP)</button>}
      </div>
      {puedeSubir && (
        <div className="ov-escaner-fila ov-adjuntar">
          <label className="an-campo">Caja
            <select className="inp" value={cajaId} onChange={e => setCajaId(e.target.value)}>
              <option value="">General (toda la OV)</option>
              {d.cajas_detalle.map(c => <option key={c.id} value={c.id}>Caja {c.numero}{c.estatus === 'abierta' ? ' (abierta)' : ''}</option>)}
            </select>
          </label>
          <label className="an-campo ov-escaner-cod">Nota (opcional)
            <input className="inp" value={nota} onChange={e => setNota(e.target.value)} placeholder="Ej. caja cerrada, etiqueta visible" />
          </label>
          <input ref={inp} id="foto-camara" type="file" accept="image/*" capture="environment" multiple hidden onChange={e => elegir(e.target.files)} />
          <input id="foto-galeria" type="file" accept="image/*" multiple hidden onChange={e => elegir(e.target.files)} />
          <button className="btn-principal" disabled={env} onClick={() => document.getElementById('foto-camara').click()}>{env ? prog : 'Tomar foto'}</button>
          <button className="btn-sec" disabled={env} onClick={() => document.getElementById('foto-galeria').click()}>Elegir de la galería</button>
        </div>
      )}
      {puedeSubir && sinFoto.length > 0 && <div className="ov-aviso">Sin foto: {sinFoto.map(c => 'caja ' + c.numero).join(', ')}.</div>}
      {(d.fotos || []).length === 0 && <p className="an-nota">Todavía no hay fotos de esta OV.</p>}
      <GaleriaFotos d={d} toast={toast} recargar={recargar} rol={rol} usuario={usuario} />
    </section>
  )
}
