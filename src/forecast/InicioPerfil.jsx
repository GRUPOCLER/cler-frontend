// Resumen de inicio segun el perfil: lo primero que cada quien necesita saber al entrar.
import { Link } from 'react-router-dom'
import { api } from './api.js'
import { useDatos, Semaforo, EstadoPolitica, Kpi, num, pesosCorto, mesCorto } from './ui.jsx'
import { BADGE, CORTO } from './Cumplimiento.jsx'

const pc = (v) => v == null ? '-' : Math.round(v * 100) + ' %'
const TITULO = { compras: 'Estado de la compra', canal: 'Tus canales', direccion: 'La empresa, de un vistazo', planeacion: 'Panorama general' }

// Cumplimiento: cuanto del plan se vendio (pesos), con tendencia de los ultimos meses
function Cumplimiento({ c, rezagados }) {
  if (!c) return null
  if (!c.disponible) return <section className="cl-card ip-card"><h3>Cumplimiento del plan</h3><p className="cl-muted">{c.motivo}</p></section>
  const t = c.total
  const meses = (c.tendencia || []).slice(-3)
  const tope = Math.max(1.2, ...meses.map(m => m.cumpl_m || 0))
  return (
    <section className="cl-card ip-card">
      <div className="ip-cab"><h3>Cumplimiento del plan</h3><Link to="/forecast/reportes?tab=cumplimiento" className="ip-ver">Ver detalle</Link></div>
      <div className="ip-gran">
        <div>
          <div className="ip-pct">{pc(t.cumpl_m)}</div>
          <span className={'cl-badge ' + (BADGE[t.estado] || '')} title={t.estado_txt}>{CORTO[t.estado] || t.estado}</span>
        </div>
        <ul className="ip-datos">
          <li><span>Pesos</span><strong>{pesosCorto(t.real_m)}</strong> de {pesosCorto(t.plan_m)}</li>
          <li><span>Piezas</span><strong>{num(t.real_q, 0)}</strong> de {num(t.plan_q, 0)} ({pc(t.cumpl_q)})</li>
        </ul>
      </div>
      {meses.length > 1 && (
        <div className="ip-meses" role="img" aria-label="Cumplimiento en pesos de los últimos meses">
          {meses.map(m => (
            <div key={m.periodo} className="ip-mes">
              <div className="ip-pista"><i style={{ height: Math.min(100, ((m.cumpl_m || 0) / tope) * 100) + '%' }} className={m.cumpl_m >= 0.95 ? 'ok' : 'bajo'} /><b style={{ bottom: (1 / tope) * 100 + '%' }} /></div>
              <span>{mesCorto(m.periodo)}</span><strong>{pc(m.cumpl_m)}</strong>
            </div>
          ))}
        </div>
      )}
      {rezagados?.length > 1 && (
        <div className="ip-rez"><span className="vt-sec">Más por debajo del plan</span>
          {rezagados.filter(r => r.cumpl_m != null && r.cumpl_m < 0.95).slice(0, 3).map(r => <span key={r.canal} className="ip-chip">{r.canal} · {pc(r.cumpl_m)}</span>)}
        </div>
      )}
    </section>
  )
}

// Productos que mi canal vende y estan por quebrar
function Quiebre({ q, titulo }) {
  if (!q) return null
  return (
    <section className="cl-card ip-card">
      <div className="ip-cab"><h3>{titulo}</h3><Link to="/forecast/proyeccion" className="ip-ver">Ver stock proyectado</Link></div>
      {q.items.length === 0 ? <p className="cl-muted">Ninguno de los productos que se venden aquí está en riesgo de quiebre.</p> : <>
        <p className="vt-nota">{q.total} {q.total === 1 ? 'producto' : 'productos'} con stock en riesgo. Primero los que más se venden.</p>
        <ul className="ip-lista">
          {q.items.map(i => (
            <li key={i.sku}>
              <Semaforo valor={i.semaforo} />
              <span className="vt-grow"><strong>{i.sku}</strong> {i.descripcion}{i.estrella && <span className="cl-badge cl-badge--tar vt-estrella">Estrella</span>}
                <br /><span className="vt-nota">Disponible {num(i.disponible)} · en camino {num(i.en_camino)} · vendido en 12 meses {num(i.vendido_12m, 0)}</span></span>
            </li>
          ))}
        </ul>
      </>}
    </section>
  )
}

// Compras: cuantos productos hay en cada estado y que ordenar primero
function Compras({ c }) {
  if (!c) return null
  const n = (k) => c.conteo[k]?.n || 0
  return (
    <section className="cl-card ip-card ip-ancha">
      <div className="ip-cab"><h3>Compra sugerida</h3><Link to="/forecast/compras" className="ip-ver">Ir a compras</Link></div>
      <div className="cl-kpis">
        <Kpi etiqueta="Quiebre: ordenar ya" valor={num(n('quiebre'), 0)} nota={pesosCorto(c.conteo.quiebre?.monto || 0)} alerta />
        <Kpi etiqueta="Urge anticipar" valor={num(n('urge_anticipar'), 0)} nota="adelantar embarque" alerta />
        <Kpi etiqueta="Crítico" valor={num(n('critico'), 0)} nota={pesosCorto(c.conteo.critico?.monto || 0)} />
        <Kpi etiqueta="Por ordenar" valor={num(n('ordenar'), 0)} nota={pesosCorto(c.conteo.ordenar?.monto || 0)} />
        <Kpi etiqueta="Total a comprar" valor={pesosCorto(c.monto_a_comprar)} nota="según la política sugerida" />
      </div>
      {c.primeros.length > 0 && <>
        <span className="vt-sec">Lo primero que hay que ordenar</span>
        <ul className="ip-lista">
          {c.primeros.map(i => (
            <li key={i.sku}>
              <EstadoPolitica valor={i.estado} />
              <span className="vt-grow"><strong>{i.sku}</strong> {i.descripcion}{i.estrella && <span className="cl-badge cl-badge--tar vt-estrella">Estrella</span>}
                <br /><span className="vt-nota">Existencia {num(i.disponible)} · en camino {num(i.en_camino)}</span></span>
              <span className="ip-comprar"><strong>{num(i.comprar, 0)} pzas</strong><span className="vt-nota">{pesosCorto(i.valor)}</span></span>
            </li>
          ))}
        </ul>
      </>}
    </section>
  )
}

export default function InicioPerfil() {
  const { datos: d } = useDatos(() => api.miResumen(), [])
  if (!d) return null
  const p = d.pendientes
  return (
    <section className="ip" aria-label="Resumen de inicio">
      <div className="ip-tit"><span className="vt-sec">{TITULO[d.perfil]}</span><span className="vt-nota">{d.alcance.replace('Tus canales: ', '')}</span></div>
      <div className="ip-rejilla">
        {d.perfil === 'compras' && <Compras c={d.compras} />}
        {d.cumplimiento && <Cumplimiento c={d.cumplimiento} rezagados={d.perfil !== 'canal' ? d.cumplimiento.rezagados : null} />}
        {d.quiebre && <Quiebre q={d.quiebre} titulo={d.perfil === 'canal' ? 'Lo que vendes y está por quebrar' : 'Productos en riesgo de quiebre'} />}
        {d.perfil === 'planeacion' && <Compras c={d.compras} />}
      </div>
      {(p.ajustes_pendientes > 0 || p.atipicas_pendientes > 0) && (
        <div className="ip-pend">
          {p.ajustes_pendientes > 0 && <Link to="/forecast/forecast?tab=ajustes" className="ip-chip ip-chip--a">{p.ajustes_pendientes} {p.ajustes_pendientes === 1 ? 'ajuste' : 'ajustes'} por resolver</Link>}
          {p.atipicas_pendientes > 0 && <Link to="/forecast/seguimiento" className="ip-chip ip-chip--a">{p.atipicas_pendientes} {p.atipicas_pendientes === 1 ? 'venta atípica' : 'ventas atípicas'} por revisar</Link>}
        </div>
      )}
    </section>
  )
}
