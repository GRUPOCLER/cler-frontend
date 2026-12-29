import { ActualizarDatos } from './Actualizar.jsx'
import { Link } from 'react-router-dom'
import { api, getUser, puede } from './api.js'
import InicioPerfil from './InicioPerfil.jsx'
import { useDatos, Cargando, Fallo, num, fechaMx, mesCorto, Semaforo, Termino, Encabezado, Rejilla, Kpi } from './ui.jsx'

const NOMBRE_ERP = { ODOO: 'Odoo', SAP: 'SAP', R1: 'Retail ONE' }

// Lista priorizada de lo que hay que atender hoy (gestion por excepcion).
function tareas(d) {
  const t = []
  const s = d.semaforo
  if (d.estrellas_en_riesgo?.length) t.push({ txt: `${num(d.estrellas_en_riesgo_total ?? d.estrellas_en_riesgo.length, 0)} ${(d.estrellas_en_riesgo_total ?? d.estrellas_en_riesgo.length) === 1 ? 'producto estrella (mucha venta y mucho margen) está' : 'productos estrella (mucha venta y mucho margen) están'} en riesgo de faltar: ${d.estrellas_en_riesgo.slice(0, 3).map(x => x.sku).join(', ')}${(d.estrellas_en_riesgo_total ?? d.estrellas_en_riesgo.length) > 3 ? '...' : ''}`, a: '/forecast/compras?estrellas=1', b: 'Ver estrellas' })
  if (s.sin_stock + s.en_seguridad > 0) t.push({ txt: `${s.sin_stock + s.en_seguridad} SKU sin stock o dentro del stock de seguridad`, a: '/forecast/compras', b: 'Ver compras' })
  const venc = d.cargas.filter(c => c.vencida)
  if (venc.length) t.push({ txt: venc.length === 1 ? `${NOMBRE_ERP[venc[0].erp]} ${venc[0].dias == null ? 'aún no tiene cargas' : `no se carga desde hace ${venc[0].dias} días`}` : `Cargas vencidas: ${venc.map(c => NOMBRE_ERP[c.erp] + (c.dias == null ? ' (nunca)' : ` (${c.dias} d)`)).join(', ')}`, a: '/forecast/cargas', b: 'Ir a cargas' })
  if (d.atipicas_pendientes) t.push({ txt: `${d.atipicas_pendientes} ${d.atipicas_pendientes === 1 ? 'venta atípica' : 'ventas atípicas'} por revisar (${d.atipicas_no_notificadas} sin aviso del canal)`, a: '/forecast/seguimiento', b: 'Revisar' })
  if (d.ajustes_pendientes && puede('planeacion', 'director')) t.push({ txt: d.ajustes_pendientes === 1 ? '1 ajuste al plan espera aprobación' : `${d.ajustes_pendientes} ajustes al plan esperan aprobación`, a: '/forecast/forecast?tab=ajustes', b: 'Resolver' })
  if (!d.ventas_perdidas_semana.cerrada) t.push({ txt: `Falta cerrar la captura de ventas perdidas de la semana ${d.ventas_perdidas_semana.semana}`, a: '/forecast/seguimiento?tab=perdidas', b: 'Capturar' })
  if (!d.forecast) t.push({ txt: 'Aún no hay forecast calculado', a: '/forecast/forecast', b: 'Calcular' })
  return t
}

export default function Tablero() {
  const { datos: d, error, cargando, reintentar } = useDatos(() => api.tablero(), [])
  if (error) return <Fallo error={error} onReintentar={reintentar} />
  if (cargando && !d) return <Cargando />
  const s = d.semaforo
  const lista = tareas(d)
  const ocultaStock = d.restringido || getUser()?.rol === 'compras'   // el stock ya va en su resumen o no es de su alcance
  const nombre = (getUser()?.nombre || '').split(' ')[0]
  return (
    <div className="vt-stack">
      <Encabezado titulo={`Hola${nombre ? ', ' + nombre : ''}`} sub={d.forecast ? `Forecast vigente calculado el ${fechaMx(d.forecast.fecha)} con historia hasta ${mesCorto(d.forecast.ultimo_mes_cerrado)}.` : 'Aún no hay forecast calculado.'} />
      <InicioPerfil />
      <div className="vt-heroe">
        <span className="vt-heroe__sup">Qué atender hoy</span>
        {lista.length === 0 ? <p className="vt-heroe__t">Todo al día: sin alertas de stock, cargas ni revisiones pendientes.</p> : (
          <ul className="vt-tareas">{lista.map((t, i) => <li key={i}><span className="vt-num">{i + 1}</span><span className="vt-grow">{t.txt}</span><Link to={t.a} className="cl-btn">{t.b}</Link></li>)}</ul>)}
      </div>
      <div className="cl-kpis">
        {!ocultaStock && <>
        <Kpi etiqueta="Sin stock" valor={num(s.sin_stock, 0)} nota="SKU con demanda en el plan" a="/forecast/compras" alerta />
        <Kpi etiqueta={<Termino id="ss">En stock de seguridad</Termino>} valor={num(s.en_seguridad, 0)} nota="Reponer con urgencia" a="/forecast/compras" alerta />
        <Kpi etiqueta={<Termino id="reorden">Por reordenar</Termino>} valor={num(s.reordenar, 0)} nota="Bajo el punto de reorden" a="/forecast/compras" />
        </>}
        <Kpi etiqueta={<Termino id="atipica">Atípicas por revisar</Termino>} valor={num(d.atipicas_pendientes, 0)} nota={`${d.atipicas_no_notificadas} sin aviso previo`} a="/forecast/seguimiento" />
        <Kpi etiqueta="Ajustes por aprobar" valor={num(d.ajustes_pendientes, 0)} a="/forecast/forecast?tab=ajustes" />
        <Kpi etiqueta="Eventos abiertos" valor={num(d.eventos_abiertos, 0)} nota="Licitaciones, Full, gobierno" a="/forecast/seguimiento?tab=eventos" />
      </div>
      <Rejilla>
        <section className="cl-card">
          <h3 style={{ marginTop: 0 }}>Datos al día</h3>
          <ActualizarDatos plano sinTitulo />
          {d.cargas.map(c => (
            <div key={c.erp} className="vt-alerta">
              <span className={'cl-badge ' + (c.vencida ? 'cl-badge--error' : 'cl-badge--completado')}>{c.vencida ? 'Vencida' : 'Al día'}</span>
              <span className="vt-grow"><strong>{NOMBRE_ERP[c.erp]}</strong> · último corte {fechaMx(c.ultimo_corte)}{c.dias != null ? ` (hace ${c.dias} días)` : ''}</span>
            </div>
          ))}
          <div className="vt-alerta">
            <span className={'cl-badge ' + (d.ventas_perdidas_semana.cerrada ? 'cl-badge--completado' : 'cl-badge--pendiente')}>{d.ventas_perdidas_semana.cerrada ? 'Cerrada' : 'Sin cerrar'}</span>
            <span className="vt-grow"><strong>Ventas perdidas</strong> · semana {d.ventas_perdidas_semana.semana}</span>
          </div>
        </section>
        {!ocultaStock && <section className="cl-card">
            <h3 style={{ marginTop: 0 }}>Reposición urgente de <Termino id="ss">stock de seguridad</Termino></h3>
            {d.restringido ? <p className="cl-muted">El stock y las compras son de toda la empresa; tu usuario ve solo lo de tus canales (cumplimiento, ajustes y atípicas).</p> : d.urgentes.length === 0 ? <p className="cl-muted">Ningún SKU por debajo de su stock de seguridad.</p> : d.urgentes.map(f => (
              <div key={f.sku} className="vt-alerta">
                <Semaforo valor={f.semaforo} />
                <span className="vt-grow"><strong>{f.sku}</strong> {f.descripcion}<br /><span className="vt-nota">Disponible {num(f.disponible)} · stock de seguridad {num(f.stock_seguridad)} · en camino {num(f.en_camino)}</span></span>
                <strong>{num(f.linea_urgente)} urgentes</strong>
              </div>
            ))}
          </section>}
      </Rejilla>
    </div>
  )
}
