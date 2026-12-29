import { useState, useEffect, useRef } from 'react'
import * as api from './api.js'
import { useNavigate } from 'react-router-dom'

// ── DASHBOARD ────────────────────────────────────────────
// Un solo color para toda fusion — la adyacencia fisica de filas ya distingue
// grupos entre si; el color solo indica "esta fusionada", no "cual grupo"
export const COLOR_FUSION = '#4A9FE0'

export function agruparPorFusion(entregas) {
  const emitidos = new Set()
  const resultado = []

  entregas.forEach(e => {
    if (emitidos.has(e.id_entrega)) return
    if (e.grupo_fusion) {
      const delGrupo = entregas.filter(x => x.grupo_fusion === e.grupo_fusion)
      delGrupo.forEach(x => { emitidos.add(x.id_entrega); resultado.push({ ...x, colorFusion: COLOR_FUSION }) })
    } else {
      emitidos.add(e.id_entrega)
      resultado.push(e)
    }
  })
  return resultado
}

export const MESES = ['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre']

export const FUENTE_LABEL = { odoo: 'Odoo', pdf: 'PDF importado', manual: 'Manual' }

export function agruparPorMes(entregas) {
  const grupos = []
  let claveActual = null
  entregas.forEach(e => {
    const fecha = e.fecha_creacion ? new Date(e.fecha_creacion) : null
    const clave = fecha ? `${MESES[fecha.getMonth()]} ${fecha.getFullYear()}` : 'Sin fecha'
    if (clave !== claveActual) {
      grupos.push({ mes: clave, filas: [] })
      claveActual = clave
    }
    grupos[grupos.length - 1].filas.push(e)
  })
  return grupos
}

export function Dashboard({ irDetalle, onFusionar }) {
  const navegar = useNavigate()
  const [stats, setStats] = useState(null)
  const [entregas, setEntregas] = useState(null)
  const [filtros, setFiltros] = useState({ estatus: '', sistema: '', fuente: '', desde: '', hasta: '', buscar: '' })
  const [buscarTexto, setBuscarTexto] = useState('')

  const cargar = () => {
    const params = new URLSearchParams({ limite: '200' })
    if (filtros.estatus) params.set('estatus', filtros.estatus)
    if (filtros.sistema) params.set('sistema', filtros.sistema)
    if (filtros.fuente)  params.set('fuente', filtros.fuente)
    if (filtros.desde)   params.set('fecha_desde', filtros.desde)
    if (filtros.hasta)   params.set('fecha_hasta', filtros.hasta)
    if (filtros.buscar)  params.set('buscar', filtros.buscar)
    api.listarEntregas(params.toString()).then(d => setEntregas(agruparPorFusion(d))).catch(() => setEntregas([]))
  }

  useEffect(() => {
    api.getDashboard().then(setStats).catch(() => setStats({}))
  }, [])

  useEffect(() => { cargar() }, [filtros])

  // Debounce: espera a que el usuario deje de escribir antes de buscar
  useEffect(() => {
    const t = setTimeout(() => actualizarFiltro('buscar', buscarTexto), 400)
    return () => clearTimeout(t)
  }, [buscarTexto])

  const actualizarFiltro = (campo, valor) => setFiltros(f => ({ ...f, [campo]: valor }))
  const hayFiltrosActivos = Object.values(filtros).some(v => v)
  const grupos = entregas ? agruparPorMes(entregas) : []

  return (
    <div className="contenedor">
      <div className="cg-cab" style={{ alignItems: 'center' }}>
        <div className="titulo-pag" style={{ margin: 0 }}>Embarques</div>
        <button className="btn-principal" onClick={() => navegar('/nueva')}>Nueva entrega</button>
      </div>

      <div className="stats">
        <div className="stat">
          <div className="stat-num">{stats ? stats.total_entregas ?? 0 : '—'}</div>
          <div className="stat-label">Entregas totales</div>
        </div>
        <div className="stat">
          <div className="stat-num">{stats ? stats.total_piezas ?? 0 : '—'}</div>
          <div className="stat-label">Piezas procesadas</div>
        </div>
        <div className="stat">
          <div className="stat-num">{stats ? stats.entregas_mes ?? 0 : '—'}</div>
          <div className="stat-label">Entregas este mes</div>
        </div>
      </div>

      <div className="panel panel-filtros">
        <div className="panel-titulo">
          <span className="filtros-icono">⚗</span> Filtros
          {hayFiltrosActivos && (
            <button className="btn-quitar-mini" style={{marginLeft:'auto'}}
              onClick={() => { setBuscarTexto(''); setFiltros({ estatus: '', sistema: '', fuente: '', desde: '', hasta: '', buscar: '' }) }}>
              Limpiar filtros
            </button>
          )}
        </div>
        <div className="filtros-toolbar">
          <div className="filtro-campo" style={{minWidth:220,flex:2}}>
            <label htmlFor="dash-f1">Buscar por folio, OV o traslado</label>
            <input id="dash-f1" type="text" placeholder="Ej. CS-2608..., S104773, REM SYG/INT/00032"
              value={buscarTexto} onChange={e => setBuscarTexto(e.target.value)} />
          </div>
          <div className="filtro-campo">
            <label htmlFor="dash-f2">Desde</label>
            <input id="dash-f2" type="date" value={filtros.desde} onChange={e => actualizarFiltro('desde', e.target.value)} />
          </div>
          <div className="filtro-campo">
            <label htmlFor="dash-f3">Hasta</label>
            <input id="dash-f3" type="date" value={filtros.hasta} onChange={e => actualizarFiltro('hasta', e.target.value)} />
          </div>
          <div className="filtro-campo">
            <label htmlFor="dash-f4">Estatus</label>
            <select id="dash-f4" value={filtros.estatus} onChange={e => actualizarFiltro('estatus', e.target.value)}>
              <option value="">Todos</option>
              <option value="pendiente">Pendiente</option>
              <option value="completada">Completada</option>
            </select>
          </div>
          <div className="filtro-campo">
            <label htmlFor="dash-f5">Sistema</label>
            <select id="dash-f5" value={filtros.sistema} onChange={e => actualizarFiltro('sistema', e.target.value)}>
              <option value="">Todos</option>
              <option value="TAR">Carga agrupada</option>
              <option value="CS">Carga suelta</option>
              <option value="MIX">Mixto</option>
            </select>
          </div>
          <div className="filtro-campo">
            <label htmlFor="dash-f6">Tipo de orden</label>
            <select id="dash-f6" value={filtros.fuente} onChange={e => actualizarFiltro('fuente', e.target.value)}>
              <option value="">Todos</option>
              <option value="odoo">Odoo</option>
              <option value="pdf">PDF importado</option>
              <option value="manual">Manual</option>
            </select>
          </div>
        </div>
      </div>

      <div className="panel">
        <div className="panel-titulo">
          Entregas
          {entregas && <span className="chip chip-ok">{entregas.length}</span>}
          <button className="btn-quitar-mini" style={{marginLeft:'auto'}} onClick={onFusionar}>
            Fusionar entregas
          </button>
        </div>
        {!entregas ? <div className="cargando">Cargando...</div>
          : entregas.length === 0 ? <div className="vacio">
              {hayFiltrosActivos ? 'Sin entregas con estos filtros.' : 'Sin entregas todavia. Crea la primera desde Nueva entrega.'}
            </div>
          : grupos.map(grupo => (
            <div key={grupo.mes} style={{marginBottom:18}}>
              <div className="mes-encabezado">{grupo.mes}</div>
              <table className="tabla">
                <thead><tr>
                  <th>Folio</th><th>Sistema</th><th>Cliente</th><th>Fecha</th><th>Origen</th><th>Estatus</th>
                </tr></thead>
                <tbody>
                  {grupo.filas.map((e, i) => {
                    const anterior = grupo.filas[i - 1]
                    const nuevoGrupo = e.grupo_fusion && anterior?.grupo_fusion && anterior.grupo_fusion !== e.grupo_fusion
                    return (
                    <tr key={e.id_entrega} onClick={() => irDetalle(e.id_entrega)}
                      style={{
                        ...(e.colorFusion ? {
                          background: e.colorFusion + '14',
                          borderLeft: '3px solid ' + e.colorFusion
                        } : {}),
                        ...(nuevoGrupo ? { borderTop: '2px solid var(--border2)' } : {})
                      }}>
                      <td>
                        <span style={{fontWeight:700}}>{e.num_entrega}</span>
                        {e.es_fusion && (
                          <span className="chip" style={{background:e.colorFusion+'22',color:e.colorFusion,marginLeft:6,cursor:'help'}}
                            title={'Fusionada con: ' + e.fusion_con.join(', ')}>
                            🔗 +{e.fusion_con.length}
                          </span>
                        )}
                      </td>
                      <td><span className={'badge-sistema badge-' + e.sistema}>{e.sistema}</span></td>
                      <td>{e.nombre_cliente || '—'}</td>
                      <td style={{fontSize:12,color:'var(--text3)'}}>
                        {api.formatearFecha(e.fecha_creacion, false)}</td>
                      <td style={{fontSize:12,color:'var(--text3)'}}>{FUENTE_LABEL[e.fuente] || e.fuente || '—'}</td>
                      <td><span className={'badge-estatus badge-' + e.estatus}>{e.estatus}</span></td>
                    </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          ))}
      </div>
    </div>
  )
}

