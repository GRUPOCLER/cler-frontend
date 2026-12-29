import { pesos, num, pct, Tabla, descargarCsv, Kpi } from './ui.jsx'
import { Delta } from './Graficas.jsx'

export const DIMENSIONES = [['vendedor', 'Vendedor'], ['equipo', 'Equipo de ventas'], ['mes', 'Mes'], ['codigo', 'Código'], ['cliente', 'Cliente'], ['tipo', 'Tipo'], ['marca', 'Marca'], ['division', 'División'], ['grupo', 'Grupo']]
const MESES = ['ENERO', 'FEBRERO', 'MARZO', 'ABRIL', 'MAYO', 'JUNIO', 'JULIO', 'AGOSTO', 'SEPTIEMBRE', 'OCTUBRE', 'NOVIEMBRE', 'DICIEMBRE']
const nombreDe = (agrupar, clave) => agrupar === 'mes' ? MESES[+clave - 1] : clave

// El YTD "de siempre": unidades y venta de dos anios completos, el mismo tramo del anio anterior y el tramo de este anio, con pareto e incrementos.
export default function AcumuladoDetalle({ datos }) {
  const [a2, a1, a0] = datos.anios, t = datos.total
  const etq = [`${a2} completo`, `${a1} completo`, `${a1} al corte`, `${a0} al corte`]
  const nombreCol = DIMENSIONES.find(d => d[0] === datos.agrupar)[1]
  const cols = [
    { k: 'clave', t: nombreCol, v: f => nombreDe(datos.agrupar, f.clave) },
    ...etq.map((e, i) => ({ k: 'u' + i, t: 'Unid. ' + e, num: true, v: f => f.u[i], f: f => num(f.u[i]) })),
    ...etq.map((e, i) => ({ k: 'v' + i, t: 'Venta ' + e, num: true, v: f => f.v[i], f: f => pesos(f.v[i]) })),
    { k: 'tv', t: 'Total venta', num: true, v: f => f.total_v, f: f => pesos(f.total_v) },
    { k: 'pc', t: '% del total', num: true, v: f => f.pct ?? 0, f: f => pct(f.pct) },
    { k: 'pa', t: '% acumulado', num: true, v: f => f.pct_acum ?? 0, f: f => pct(f.pct_acum) },
    { k: 'ic', t: `Incremento ${a2}-${a1}`, v: f => f.inc_completo ?? -9, f: f => <Delta v={f.inc_completo} base="Sin base" /> },
    { k: 'iy', t: `Incremento ${a1}-${a0} al corte`, v: f => f.inc_ytd ?? -9, f: f => <Delta v={f.inc_ytd} base="Sin base" /> },
  ]
  const csv = [{ t: nombreCol, v: f => nombreDe(datos.agrupar, f.clave) },
    ...etq.map((e, i) => ({ t: 'Unidades ' + e, v: f => f.u[i] })), ...etq.map((e, i) => ({ t: 'Venta ' + e, v: f => f.v[i] })),
    { t: 'Total unidades', v: f => f.total_u }, { t: 'Total venta', v: f => f.total_v }, { t: '% individual', v: f => f.pct }, { t: '% acumulado', v: f => f.pct_acum },
    { t: `% incremento venta ${a2}-${a1}`, v: f => f.inc_completo }, { t: `% incremento venta ${a1}-${a0} al corte`, v: f => f.inc_ytd }]
  return (
    <div className="vt-stack">
      <div className="cl-kpis">
        <Kpi t={`Venta ${a0} al corte`} v={pesos(t.v[3])} nota={<Delta v={t.inc_ytd} base="Sin año anterior" />} />
        <Kpi t={`Venta ${a1} al corte`} v={pesos(t.v[2])} nota={`${num(t.u[2])} unidades`} />
        <Kpi t={`Venta ${a1} completo`} v={pesos(t.v[1])} nota={<Delta v={t.inc_completo} base="Sin base" />} />
        <Kpi t={`Unidades ${a0} al corte`} v={num(t.u[3])} nota="Sin conceptos marcados como solo monto (flete)" />
      </div>
      <div className="vt-row"><button className="cl-btn" onClick={() => descargarCsv(`ytd_por_${datos.agrupar}_${datos.corte}.csv`, csv, datos.filas)}>Exportar CSV ({datos.filas.length} filas)</button></div>
      <Tabla columnas={cols} filas={datos.filas} tope={50} etiqueta={'ytd' + datos.agrupar} vacio="Sin ventas en los periodos." />
      <p className="vt-nota">{datos.criterio} Cada vista sale de las mismas facturas, así que el total es el mismo sin importar cómo se agrupe.</p>
    </div>
  )
}
