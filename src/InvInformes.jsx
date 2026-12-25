// Informes imprimibles del conteo, con el formato que daba la plataforma de Apps Script:
//  - "Para los dueños del almacén": dónde falló, por qué pasó, qué productos pesan más, cómo se contó y plan de acción.
//  - "Para la Dirección": la respuesta en una línea, la cifra que importa, qué se pide a la Dirección y qué falta resolver.
// Todo sale de cifras ya calculadas (reporte final, reporte, desempeño del equipo); no modifica nada. Se imprime o se guarda como PDF desde el navegador.
import { useEffect, useState } from 'react'
import * as api from './api'
import { nf } from './util'
import { fh, dinero as din } from './InvUI'
const dinero = (n) => (n < 0 ? '-' : '') + din(Math.abs(n || 0))

const inv = api.inv
const pct = (n) => n === null || n === undefined ? '—' : n + '%'
const semaforo = (p) => p === null || p === undefined ? '' : p >= 98 ? 'inf-ok' : p >= 95 ? 'inf-mid' : 'inf-mal'
const hoy = () => new Date().toLocaleString('es-MX', { dateStyle: 'long', timeStyle: 'short' })

function Kpi({ t, v, c }) { return <div className="inf-kpi"><div className="inf-kpi-v" style={c ? { color: c } : null}>{v}</div><div className="inf-kpi-t">{t}</div></div> }
function Sec({ n, t, children }) { return <section className="inf-sec"><h3>{n}. {t}</h3>{children}</section> }

function Portada({ r, quien }) {
  const c = r.conteo
  return (
    <>
      <div className="inf-marca">GRUPO CLER</div>
      <h2 className="inf-titulo">Informe de auditoría de inventario</h2>
      <div className="inf-sub">{c.nombre}</div>
      <div className="inf-sub">Generado: {hoy()} · Por: {quien}</div>
      <div className="inf-datos">
        {[['Conteo', c.id], ['Alcance', c.alcance], ['Estatus', c.estatus], ['Inicio', fh(c.fecha)], ['Cierre', c.fecha_cierre ? fh(c.fecha_cierre) : '—'], ['Ubicaciones contadas', `${r.avance.contadas} de ${r.avance.ubicaciones}`]].map(([k, v]) =>
          <div key={k}><div className="inf-dk">{k}</div><div className="inf-dv">{v}</div></div>)}
      </div>
    </>
  )
}

function Firmas({ firmas }) {
  const f = firmas && firmas.length ? firmas : [{ nombre: '', cargo: '' }, { nombre: '', cargo: '' }, { nombre: '', cargo: '' }]
  return (
    <section className="inf-sec inf-firmas">
      <h3>Observaciones y firmas</h3>
      <div className="inf-obs" />
      <div className="sub-pag">Recibido de conformidad:</div>
      <div className="inv-firmas-grid">{f.map((x, i) => <div key={i} className="inv-firma"><div className="inv-firma-linea" /><div>{x.nombre || ' '}</div><div className="sub-pag" style={{ margin: 0 }}>{x.cargo}</div></div>)}</div>
    </section>
  )
}

function Pie({ extra }) {
  return <div className="inf-pie">Informe generado por el Sistema de Almacén CLER el {hoy()}. Cifras de solo lectura: no modifica Odoo. Valores a costo estándar de Odoo al momento de generarlo.{extra ? ' ' + extra : ''}</div>
}

// producto -> cuantos explican ~80% del valor con diferencia
function pareto(top, total) {
  let acum = 0, k = 0
  const filas = top.map(x => { acum += Math.abs(x.valor); return { ...x, acum: total ? Math.min(100, acum * 100 / total) : 0 } })
  for (const f of filas) { k++; if (f.acum >= 80) break }
  return { filas, k: Math.min(k, filas.length) }
}

function Duenos({ d, quien }) {
  const { r, rep, des } = d, real = r.real, v = r.valor
  const val = real || { valor_sistema: v.valor_sistema, valor_contado: v.valor_contado, diferencia: v.diferencia, top: [], abs_total: 0, puente: [] }
  const ex = rep.resumen
  const par = pareto(val.top || [], val.abs_total)
  const zonas = [...(rep.por_zona || []), ...(rep.por_bodega || [])].filter(g => g.contadas > 0).sort((a, b) => (a.exactitud ?? 101) - (b.exactitud ?? 101))
  const causas = r.movimientos ? r.movimientos.causas.categorias : null
  const personas = (des.personas || []).filter(p => p.persona !== '(sin dato)')
  const maxU = Math.max(1, ...personas.map(p => p.ubicaciones))
  return (
    <div className="inf-hoja">
      <Portada r={r} quien={quien} />
      <div className="inf-resumen"><b>Para los dueños del almacén.</b> Se contaron {nf(r.avance.contadas)} ubicaciones con {ex.exactitud_pieza_pct === null ? '—' : ex.exactitud_pieza_pct + '%'} de exactitud por pieza ({pct(ex.exactitud_ubicacion_pct)} de las ubicaciones cuadraron). La diferencia {real ? 'real' : 'del conteo'} es {dinero(val.diferencia)}
        {par.filas.length > 0 && <> y se concentra en pocos productos: {par.k} explican la mayor parte del valor</>}. Aquí está dónde falló, por qué pasó y qué hay que corregir, con responsables para dar seguimiento.</div>
      <div className="inf-kpis">
        <Kpi t={real ? 'Valor sistema (real)' : 'Valor sistema'} v={dinero(val.valor_sistema)} /><Kpi t={real ? 'Valor contado (real)' : 'Valor contado'} v={dinero(val.valor_contado)} />
        <Kpi t={real ? 'Diferencia real' : 'Diferencia'} v={dinero(val.diferencia)} c={val.diferencia < 0 ? '#b3261e' : '#8a5a00'} /><Kpi t="Exactitud por pieza" v={pct(ex.exactitud_pieza_pct)} />
      </div>

      <Sec n={1} t="Dónde falló">
        <p>Exactitud por zona y por bodega (ubicaciones que cuadraron entre las contadas). Verde ≥ 98%, ámbar ≥ 95%, rojo por debajo. Las más débiles van primero.</p>
        {zonas.length === 0 ? <p className="sub-pag">Sin datos por zona o bodega.</p> : (
          <table className="inf-tabla"><thead><tr><th>Zona / bodega</th><th>Contadas</th><th>Con diferencia</th><th>Exactitud</th></tr></thead>
            <tbody>{zonas.map((g, i) => <tr key={i}><td>{g.nombre}</td><td>{nf(g.contadas)}</td><td>{nf(g.con_diferencia)}</td><td><b className={semaforo(g.exactitud)}>{pct(g.exactitud)}</b></td></tr>)}</tbody></table>)}
      </Sec>

      <Sec n={2} t="Por qué pasó">
        {causas ? <>
          <p>De la diferencia según conteo, esto es lo que explican los movimientos de Odoo registrados mientras se contaba. «Sin explicar» es lo que requiere investigación.</p>
          <table className="inf-tabla"><thead><tr><th>Causa</th><th>Unidades</th><th>Valor</th></tr></thead><tbody>{causas.map(c => <tr key={c.clave}><td>{c.nombre}</td><td>{nf(c.unidades)}</td><td>{dinero(c.valor)}</td></tr>)}</tbody></table></>
          : <p className="sub-pag">Para ver las causas hay que incluir los movimientos de Odoo (casilla «Incluir movimientos de Odoo» en el Reporte final).</p>}
      </Sec>

      <Sec n={3} t="Qué productos pesan más">
        {par.filas.length === 0 ? <p className="sub-pag">No hay productos con diferencia.</p> : <>
          <p>{par.k} producto(s) explican cerca del 80% del valor con diferencia {real ? 'real' : ''}. Concentrar ahí la revisión da el mayor efecto con el menor esfuerzo.</p>
          <table className="inf-tabla"><thead><tr><th>Producto</th><th>Dif. (pzs)</th><th>Valor</th><th>% acum.</th><th /></tr></thead>
            <tbody>{par.filas.map((x, i) => <tr key={i}><td><b>{x.producto}</b><div className="inf-desc">{x.descripcion}</div></td><td>{nf(x.unidades)}</td><td style={{ color: x.valor < 0 ? '#b3261e' : '#8a5a00' }}>{dinero(x.valor)}</td><td>{x.acum.toFixed(0)}%</td>
              <td style={{ width: 120 }}><div className="inf-barra"><i style={{ width: Math.max(2, x.acum) + '%', background: x.valor < 0 ? '#b3261e' : '#8a5a00' }} /></div></td></tr>)}</tbody></table></>}
      </Sec>

      <Sec n={4} t="Cómo se contó">
        {personas.length === 0 ? <p className="sub-pag">Sin capturas registradas.</p> : <>
          <p>Ubicaciones capturadas por contador, con su ritmo y su exactitud contra el valor final.</p>
          <table className="inf-tabla"><thead><tr><th>Contador</th><th>Ubicaciones</th><th /><th>Ubic./hora</th><th>Exactitud</th><th>Errores</th></tr></thead>
            <tbody>{personas.map(p => <tr key={p.persona}><td>{p.persona}</td><td>{nf(p.ubicaciones)}</td><td style={{ width: 140 }}><div className="inf-barra"><i style={{ width: (p.ubicaciones * 100 / maxU) + '%', background: '#1f5fa8' }} /></div></td>
              <td>{p.ubic_hora ?? '—'}</td><td><b className={semaforo(p.exactitud_pct)}>{pct(p.exactitud_pct)}</b></td><td>{p.errores}</td></tr>)}</tbody></table>
          <p className="sub-pag">Equipo: {des.resumen.ubic_hora_equipo ?? '—'} ubic./h en {des.resumen.horas_activas} h activas · {des.resumen.reconteo_pct}% de las ubicaciones necesitaron reconteo. La exactitud compara cada captura con el valor final; lo que nadie recontó no cuenta como acierto.</p></>}
      </Sec>

      <Sec n={5} t="Plan de acción">
        <p>Los productos de mayor valor, con espacio para asignar responsable y fecha.</p>
        <table className="inf-tabla inf-plan"><thead><tr><th>Producto</th><th>Dif. (pzs)</th><th>Valor</th><th>Causa probable</th><th>Responsable</th><th>Fecha límite</th></tr></thead>
          <tbody>{(val.top || []).slice(0, 8).map((x, i) => <tr key={i}><td><b>{x.producto}</b><div className="inf-desc">{x.descripcion}</div></td><td>{nf(x.unidades)}</td><td>{dinero(x.valor)}</td><td /><td /><td /></tr>)}</tbody></table>
      </Sec>
      <Firmas firmas={r.firmas} />
      <Pie />
    </div>
  )
}

function Direccion({ d, quien }) {
  const { r, rep, an } = d, real = r.real, v = r.valor
  const ex = rep.resumen
  const val = real || { valor_sistema: v.valor_sistema, valor_contado: v.valor_contado, diferencia: v.diferencia, faltante: v.faltante, sobrante: v.sobrante, faltante_u: 0, sobrante_u: 0, pct: v.valor_sistema ? v.diferencia * 100 / v.valor_sistema : 0, puente: [], top: [], productos: { total: 0, cuadran: 0, con_dif: 0 } }
  const sobra = val.diferencia >= 0
  const top = (val.top || []).slice(0, 8), maxV = Math.max(1, ...top.map(x => Math.abs(x.valor)))
  const orig = real ? real.puente[0].valor : v.diferencia
  const expl = Math.abs(orig) > 0.005 ? Math.max(0, Math.min(100, (1 - Math.abs(val.diferencia) / Math.abs(orig)) * 100)) : 100
  const n5 = top.slice(0, 5).length
  return (
    <div className="inf-hoja">
      <Portada r={r} quien={quien} />
      <div className="inf-resumen"><b>La respuesta en una línea.</b> En «{r.conteo.nombre}» el inventario {real ? 'real ' : ''}vale {dinero(val.valor_contado)} frente a {dinero(val.valor_sistema)} en el sistema: {sobra ? 'sobran' : 'faltan'} {dinero(Math.abs(val.diferencia))} ({Math.abs(val.pct || 0).toFixed(2)}% del valor del sistema).
        {real && <> Faltan {dinero(val.faltante)} ({nf(val.faltante_u)} pzs) y sobran {dinero(val.sobrante)} ({nf(val.sobrante_u)} pzs), producto por producto, ya con todos los ajustes aplicados.</>}</div>
      <div className="inf-kpis">
        <Kpi t={real ? 'Valor sistema (real)' : 'Valor sistema'} v={dinero(val.valor_sistema)} /><Kpi t={real ? 'Valor contado (real)' : 'Valor contado'} v={dinero(val.valor_contado)} />
        <Kpi t={real ? 'Diferencia real' : 'Diferencia'} v={dinero(val.diferencia)} c={sobra ? '#8a5a00' : '#b3261e'} />
        <Kpi t="Productos que cuadran" v={val.productos.total ? `${val.productos.cuadran} de ${val.productos.total}` : '—'} />
      </div>

      <Sec n={1} t="La cifra que importa">
        {real && real.hay_ajustes ? <p>El conteo, tal cual, dice {dinero(orig)} de diferencia. Después de sumar todo lo que ya sabemos —reconteo, movimientos de Odoo y material comprometido o en tránsito— la diferencia real es {dinero(val.diferencia)}.</p> : <p>La diferencia según el conteo es {dinero(orig)}. {real ? '' : 'Aún no se calcula la cifra real: falta incluir los ajustes en el Reporte final.'}</p>}
        {real && <table className="inf-tabla"><tbody>{real.puente.map(p => <tr key={p.clave} className={p.clave === 'real' ? 'inf-total' : ''}><td><b>{p.etiqueta}</b><div className="inf-desc">{p.detalle}</div></td><td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>{dinero(p.valor)}</td></tr>)}</tbody></table>}
      </Sec>

      <Sec n={2} t="Qué tanto ya está explicado">
        <div className="inf-explicado"><div className="inf-big">{expl.toFixed(0)}%</div><div>explicado. De los {dinero(orig)} que parecían diferencia, ya quedaron explicados {dinero(orig - val.diferencia)}. Lo que sigue pendiente de revisar es {dinero(val.diferencia)}.<div className="inf-desc">«Explicado» significa que existe un movimiento, reconteo o compromiso en Odoo que justifica la diferencia. Lo que queda es lo que requiere investigación en piso.</div></div></div>
      </Sec>

      <Sec n={3} t="Dónde se concentra">
        {r.clasificacion && r.clasificacion.disponible && r.clasificacion.por_division.length > 0 && <>
          <p>Por división de producto ({r.clasificacion.cobertura.clasificados} de {r.clasificacion.cobertura.total} productos clasificados):</p>
          <table className="inf-tabla"><thead><tr><th>División</th><th>Faltante</th><th>Sobrante</th><th>Compensado en la familia</th></tr></thead>
            <tbody>{r.clasificacion.por_division.slice(0, 8).map(g => <tr key={g.nombre}><td><b>{g.nombre}</b></td><td>{dinero(g.faltante)}</td><td>{dinero(g.sobrante)}</td><td>{dinero(g.compensado)}</td></tr>)}</tbody></table></>}
        {top.length === 0 ? <p className="sub-pag">No hay productos con diferencia.</p> : <>
          <p>{val.productos.con_dif} de {val.productos.total} productos siguen con diferencia. Rojo: falta. Ámbar: sobra.</p>
          <table className="inf-tabla">{<tbody>{top.map((x, i) => <tr key={i}><td style={{ width: 130 }}><b>{x.producto}</b></td><td><div className="inf-barra inf-barra-g"><i style={{ width: Math.max(2, Math.abs(x.valor) * 100 / maxV) + '%', background: x.valor < 0 ? '#b3261e' : '#8a5a00' }} /></div></td><td style={{ width: 120, textAlign: 'right', color: x.valor < 0 ? '#b3261e' : '#8a5a00' }}>{dinero(x.valor)}</td></tr>)}</tbody>}</table></>}
      </Sec>

      <Sec n={4} t="Qué se le pide a la Dirección">
        <ul className="inf-lista">
          {Math.abs(val.diferencia) > 0.005 && <li>Aprobar el ajuste de inventario por {dinero(Math.abs(val.diferencia))} neto ({sobra ? 'sobrante' : 'faltante'}), una vez resueltos los pendientes.</li>}
          {n5 > 0 && <li>Autorizar la investigación en piso de los {n5} productos de mayor valor.</li>}
          {r.otras_un.productos > 0 && <li>Instruir la entrega de mercancía de otras unidades de negocio.</li>}
          {Math.abs(val.diferencia) <= 0.005 && n5 === 0 && <li>Sin acciones: el inventario cuadra.</li>}
        </ul>
      </Sec>

      <Sec n={5} t="Qué falta resolver y qué sigue">
        <ul className="inf-lista">
          {!r.avance.completo && <li>Terminar de contar: faltan {nf(r.avance.ubicaciones - r.avance.contadas)} ubicaciones.</li>}
          {r.sin_costo.length > 0 && <li>Asignar costo a {r.sin_costo.length} producto(s) que hoy valen $0 en Odoo.</li>}
          {r.otras_un.productos > 0 && <li>Entregar a su unidad de negocio {r.otras_un.productos} producto(s) ({nf(r.otras_un.unidades)} pzs) que no están en Odoo y no se cuentan como sobrante.</li>}
          {real && !real.completos.movimientos && <li>Recalcular incluyendo los movimientos de Odoo para separar lo que fue venta o traslado de lo que es un faltante real.</li>}
          {n5 > 0 && <li>Investigar en piso los productos de la gráfica anterior, empezando por los de mayor valor.</li>}
          {(an.recomendaciones || []).slice(0, 3).map((x, i) => <li key={i}>{x.accion}</li>)}
        </ul>
      </Sec>
      <Firmas firmas={r.firmas} />
      <Pie extra="La versión completa trae el detalle de cada cifra." />
    </div>
  )
}

export default function Informes({ id, toast, quien }) {
  const [tipo, setTipo] = useState('duenos')
  const [d, setD] = useState(null)
  const [mov, setMov] = useState(true)
  useEffect(() => {
    setD(null)
    Promise.all([inv.get(`/conteos/${id}/final?actualizar_costos=false&movimientos_=${mov}&ajustado=true`), inv.get(`/conteos/${id}/reporte`),
      inv.get(`/conteos/${id}/desempeno`), inv.get(`/conteos/${id}/analisis?movimientos_=${mov}`)])
      .then(([r, rep, des, an]) => setD({ r, rep, des, an })).catch(e => toast(e.message, 'error'))
  }, [id, mov, toast])
  return (
    <>
      <div className="panel inv-no-print">
        <div className="panel-titulo">Informes para imprimir o guardar como PDF</div>
        <div className="sub-pag">Mismo formato que daba la plataforma anterior. Se arman con las cifras vigentes del conteo; las firmas salen de «Firmas del informe» en el Reporte final.</div>
        <div className="inv-fila" style={{ margin: '8px 0', flexWrap: 'wrap' }}>
          <div className="seg-ctl" role="tablist">{[['duenos', 'Para los dueños del almacén'], ['direccion', 'Para la Dirección']].map(([k, t]) => <button key={k} role="tab" aria-selected={tipo === k} className={'seg-btn' + (tipo === k ? ' on' : '')} onClick={() => setTipo(k)}>{t}</button>)}</div>
          <label className="inv-chk"><input type="checkbox" checked={mov} onChange={e => setMov(e.target.checked)} /> Incluir movimientos de Odoo (explica las causas)</label>
          <button className="btn-principal" disabled={!d} onClick={() => window.print()}>Imprimir / guardar PDF</button>
        </div>
      </div>
      {!d ? <div className="cargando">Armando informe...</div> : (
        <div className="inv-informe inf-doc">{tipo === 'duenos' ? <Duenos d={d} quien={quien} /> : <Direccion d={d} quien={quien} />}</div>)}
    </>
  )
}
