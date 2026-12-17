import { useCallback, useEffect, useMemo, useState } from 'react'
import * as api from './api'
import { nf } from './util'

const com = api.com
const Err = ({ t }) => t ? <div className="ov-aviso ov-aviso--mal" role="alert">{t}</div> : null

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

export default function GuiasLista({ gerencia }) {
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
        <div className="sub-pag">Abre el número de guía para ver el rastreo oficial de la paquetería.</div>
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

