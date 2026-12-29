import { useEffect, useState } from 'react'
import { api } from './api.js'
import { pesos, pct, nombrePeriodo, Cargando, Vacio, Fallo, Tabla, Segmentos } from './ui.jsx'
import Sankey from './Sankey.jsx'

export default function Flujo({ periodo, vendedor, equipo }) {
  const [agrupar, setAgrupar] = useState('vendedor')
  const [datos, setDatos] = useState(null)
  const [error, setError] = useState(null)
  const [tabla, setTabla] = useState(false)

  useEffect(() => {
    let vivo = true
    setDatos(null); setError(null)
    api.flujo(periodo, vendedor || undefined, equipo || undefined, agrupar).then(d => vivo && setDatos(d)).catch(e => vivo && setError(e))
    return () => { vivo = false }
  }, [periodo, vendedor, equipo, agrupar])

  const selector = <Segmentos etiqueta="Primera columna" valor={agrupar} onChange={setAgrupar} opciones={[['vendedor', 'Por vendedor'], ['equipo', 'Por equipo de ventas']]} />
  if (error) return <Fallo error={error} />
  if (!datos) return <div className="vt-stack">{selector}<Cargando /></div>
  if (!datos.enlaces.length) return <Vacio titulo="Sin flujo para mostrar" texto={`No hay venta positiva en ${nombrePeriodo(periodo)}.`} />
  const n = Object.fromEntries(datos.nodos.map(x => [x.id, x]))
  const filas = datos.enlaces.map(l => ({ desde: n[l.source].nombre, hacia: n[l.target].nombre, nivel: datos.columnas[n[l.source].col] + ' a ' + datos.columnas[n[l.target].col], valor: l.valor, pct: l.valor / datos.total }))
  return (
    <div className="vt-stack">
      {selector}
      <div className="vt-row">
        <p className="vt-nota vt-grow">Venta sin IVA de {nombrePeriodo(periodo)}: {pesos(datos.total)}. El ancho de cada franja es proporcional al monto. Las marcas y vendedores menores se agrupan en "Otras marcas" y "Otros vendedores".
          {datos.omitido_negativo < 0 && ` No se dibujan ${pesos(Math.abs(datos.omitido_negativo))} de saldos negativos (notas de crédito mayores a la venta de su división).`}</p>
        <button className="cl-btn" onClick={() => setTabla(t => !t)} aria-pressed={tabla}>{tabla ? 'Ver diagrama' : 'Ver como tabla'}</button>
      </div>
      {tabla
        ? <Tabla etiqueta="flujo" filas={filas} columnas={[
          { k: 'nivel', t: 'Tramo' }, { k: 'desde', t: 'Desde' }, { k: 'hacia', t: 'Hacia' },
          { k: 'valor', t: 'Monto', num: true, f: f => pesos(f.valor) }, { k: 'pct', t: '% del total', num: true, f: f => pct(f.pct) }]} />
        : <Sankey nodos={datos.nodos} enlaces={datos.enlaces} columnas={datos.columnas} total={datos.total} />}
    </div>
  )
}
