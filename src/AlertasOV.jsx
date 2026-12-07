// ============================================================
//  ALERTAS DE REFACCIONES (campana de la barra superior)
//  Se calculan en el servidor por usuario y cuadrilla: lo que le toca a cada quien.
//  Revisa cada 30 s (solo con la pestana visible) y avisa de las nuevas.
// ============================================================
import React, { useCallback, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import * as api from './api'
import { Modal, useSondeo } from './compartido'

const NIVEL = { urgente: ['Urgente', 'chip chip-mal'], atencion: ['Atención', 'chip chip-warn'], aviso: ['Aviso', 'chip'] }

export default function AlertasOV({ toast }) {
  const navigate = useNavigate()
  const [d, setD] = useState(null)
  const [abierto, setAbierto] = useState(false)
  const vistas = useRef(null)
  const cargar = useCallback(() => {
    api.ovAlertas().then(x => {
      if (!x) return
      const ids = new Set(x.alertas.map(a => a.id))
      if (vistas.current) {
        const nuevas = x.alertas.filter(a => !vistas.current.has(a.id) && a.nivel !== 'aviso')
        if (nuevas.length) toast(nuevas.length === 1 ? nuevas[0].titulo : `${nuevas[0].titulo} y ${nuevas.length - 1} alerta(s) más`, nuevas.some(a => a.nivel === 'urgente') ? 'error' : 'ok')
      }
      vistas.current = ids
      setD(x)
    }).catch(() => {})
  }, [toast])
  React.useEffect(() => { cargar() }, [cargar])
  useSondeo(cargar, 30000)
  if (!d) return null
  const n = d.alertas.length
  const peor = d.resumen.urgente ? 'urgente' : d.resumen.atencion ? 'atencion' : n ? 'aviso' : ''
  return (
    <>
      <button className={'alerta-btn' + (peor ? ' alerta-btn--' + peor : '')} onClick={() => setAbierto(true)} aria-label={`Alertas: ${n}`}>
        Alertas{n > 0 && <span className="alerta-n">{n}</span>}
      </button>
      {abierto && (
        <Modal titulo="Alertas de Refacciones" sub={n ? `Urgentes: ${d.resumen.urgente} | Atención: ${d.resumen.atencion} | Avisos: ${d.resumen.aviso}` : ''} onClose={() => setAbierto(false)} ancho="lg"
          footer={<button className="btn-sec" onClick={() => setAbierto(false)}>Cerrar</button>}>
          {n === 0 && <p className="sub-pag">Sin alertas por ahora. Todo lo que te toca va al corriente.</p>}
          <div className="alerta-lista">
            {d.alertas.map(a => (
              <button key={a.id} className={'alerta-item alerta-item--' + a.nivel} onClick={() => { setAbierto(false); navigate(a.ruta) }}>
                <span className="alerta-item-cab"><span className={NIVEL[a.nivel][1]}>{NIVEL[a.nivel][0]}</span><b>{a.titulo}</b></span>
                <span className="an-nota">{a.detalle}</span>
              </button>
            ))}
          </div>
        </Modal>
      )}
    </>
  )
}
