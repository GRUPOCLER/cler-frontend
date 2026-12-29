import { useEffect, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import * as api from './api.js'
import Icono from './Iconos.jsx'
import { nombreArea, ordenArea } from './navegacion.js'

// Estructura del menu. 'ver' decide si el elemento aparece; el servidor sigue siendo quien autoriza.
function armarMenu(user, pendientes, pendCatalogo) {
  const p = (ruta) => ruta
  const secciones = []
  if (api.tieneModulo('embarques')) secciones.push({
    grupo: nombreArea('embarques'), id: 'embarques', nombre: 'Embarques', icono: 'embarques', ruta: '/embarques',
    hijos: api.esJefeEn('embarques') ? [
      { nombre: 'Entregas', icono: 'lista', ruta: '/embarques', prefijo: true, tambien: ['/nueva', '/entregas'] },
      { nombre: 'Análisis', icono: 'analisis', ruta: '/analisis', exacta: true },
      { nombre: 'Autorizaciones', icono: 'candado', ruta: '/reimpresiones', exacta: true, aviso: pendientes },
    ] : [],
  })
  if (api.tieneModulo('inventario')) secciones.push({
    grupo: nombreArea('inventario'), id: 'inventario', nombre: 'Inventario y Operaciones', icono: 'inventario', ruta: '/inventario',
    hijos: api.nivelInv() >= 2 ? [
      { nombre: 'Mapa y existencias', icono: 'inventario', ruta: '/inventario', excluye: ['/inventario/conteos', '/inventario/admin', '/inventario/movimientos-odoo'] },
      { nombre: 'Conteos', icono: 'ok', ruta: '/inventario/conteos', prefijo: true },
      ...(api.nivelInv() >= 3 ? [{ nombre: 'Movimientos Odoo', icono: 'analisis', ruta: '/inventario/movimientos-odoo', exacta: true }] : []),
    ] : [],
  })
  const rr = api.rolEn('rehab')
  if (api.tieneModulo('inventario') || rr === 'admin' || rr === 'almacen') secciones.push({
    grupo: nombreArea('recepcion'), id: 'recepcion', nombre: 'Recepción y acomodo', icono: 'recepcion', ruta: '/acomodo', hijos: [],
  })
  if (api.tieneModulo('rehab')) secciones.push({ grupo: nombreArea('rehab'), id: 'rehab', nombre: 'Rehabilitados', icono: 'rehab', ruta: '/rehabilitados', hijos: [] })
  if (api.tieneModulo('comercial')) {
    const rc = api.rolEn('comercial'); const gerencia = rc === 'admin' || rc === 'comercial' || rc === 'gerente_comercial'
    secciones.push({ grupo: nombreArea('comercial'), id: 'comercial', nombre: 'Ventas de rehabilitados', icono: 'comercial', ruta: '/comercial',
      hijos: gerencia ? [
        { nombre: 'Ofertas y precios', icono: 'lista', ruta: '/comercial', exacta: true, sinTab: true },
        { nombre: 'Cotizador de rehabilitados', icono: 'calculadora', ruta: '/comercial?tab=cotizador', tab: 'cotizador' },
      ] : [] })
  }
  if (api.tieneModulo('refacciones')) secciones.push({
    grupo: nombreArea('refacciones'), id: 'refacciones', nombre: 'Refacciones', icono: 'refacciones', ruta: '/ov',
    hijos: [],
  })
  if (api.tieneModulo('catalogo')) secciones.push({ grupo: nombreArea('catalogo'), id: 'catalogo', nombre: 'Catálogo de Pesos y Medidas', icono: 'catalogo', ruta: '/catalogo', hijos: [], aviso: pendCatalogo })
  if (api.tieneModulo('calculadora')) secciones.push({ grupo: nombreArea('calculadora'), id: 'calculadora', nombre: 'Cálculo de unidad', icono: 'calculadora', ruta: '/calculadora', hijos: [] })
  if (api.tieneModulo('portal_ov')) secciones.push({ grupo: nombreArea('portal_ov'), id: 'portal_ov', nombre: 'Seguimiento de OV y guías', icono: 'portal', ruta: '/portal', hijos: [] })
  if (api.tieneModulo('mesa_ecom')) secciones.push({ grupo: nombreArea('mesa_ecom'), id: 'mesa_ecom', nombre: 'Mesa E-commerce', icono: 'lista', ruta: '/mesa-ecommerce', hijos: [] })
  if (api.tieneModulo('compras_syg')) secciones.push({ grupo: nombreArea('compras_syg'), id: 'compras_syg', nombre: 'Reporte para Compras', icono: 'analisis', ruta: '/compras-syg', hijos: [] })
  if (api.tieneModulo('ventas')) secciones.push({ grupo: nombreArea('ventas'), id: 'ventas', nombre: 'Reporte de ventas', icono: 'analisis', ruta: '/ventas', prefijo: true, hijos: [] })
  if (api.tieneModulo('forecast')) secciones.push({ grupo: nombreArea('forecast'), id: 'forecast', nombre: 'Forecast', icono: 'analisis', ruta: '/forecast', prefijo: true, hijos: [] })
  secciones.sort((a, b) => ordenArea(a.id) - ordenArea(b.id))   // sort estable: conserva el orden dentro de cada area
  const admin = []
  if (user?.es_admin || api.esGerenteAlguno()) {
    admin.push({ nombre: 'Administración', icono: 'admin', ruta: '/admin', prefijo: true, tambien: ['/cargas'] })
  }
  return { secciones, admin, p }
}

function activo(it, pathname, search) {
  const tabUrl = new URLSearchParams(search || '').get('tab')
  if (it.tab) return pathname === '/comercial' && tabUrl === it.tab
  if (it.sinTab) return pathname === '/comercial' && !tabUrl
  if (it.excluye && it.excluye.some(x => pathname.startsWith(x))) return false
  if ((it.tambien || []).some(x => pathname.startsWith(x))) return true
  if (it.exacta) return pathname === it.ruta
  if (it.prefijo) return pathname.startsWith(typeof it.prefijo === 'string' ? it.prefijo : it.ruta.split('?')[0])
  return pathname === it.ruta || pathname.startsWith(it.ruta + '/')
}

export default function Menu({ user, seccion, pendientes = 0, pendientesCatalogo = 0, colapsado, setColapsado, movilAbierto, cerrarMovil }) {
  const { pathname, search } = useLocation()
  const navigate = useNavigate()
  const { secciones, admin } = armarMenu(user, pendientes, pendientesCatalogo)
  const [abiertos, setAbiertos] = useState(() => new Set([seccion]))
  useEffect(() => { setAbiertos(a => (a.has(seccion) ? a : new Set([...a, seccion]))) }, [seccion])
  const ir = (ruta) => { navigate(ruta); cerrarMovil() }
  const alternar = (id) => setAbiertos(a => { const n = new Set(a); n.has(id) ? n.delete(id) : n.add(id); return n })

  const Item = ({ it, hijo }) => {
    const on = activo(it, pathname, search)
    return (
      <button type="button" className={'lat-item' + (hijo ? ' lat-hijo' : '') + (on ? ' on' : '')}
        title={it.nombre} aria-current={on ? 'page' : undefined} onClick={() => ir(it.ruta)}>
        <Icono n={it.icono} size={hijo ? 17 : 20} />
        <span className="lat-txt">{it.nombre}</span>
        {it.aviso > 0 && <span className="lat-badge" aria-label={it.aviso + ' pendientes'}>{it.aviso}</span>}
      </button>
    )
  }

  return (
    <>
      {movilAbierto && <div className="lat-velo" onClick={cerrarMovil} aria-hidden="true" />}
      <aside className={'lateral' + (colapsado ? ' colapsado' : '') + (movilAbierto ? ' movil-abierto' : '')} aria-label="Menú principal" data-tour="menu">
        <div className="lat-cab">
          <button type="button" className="lat-marca" onClick={() => ir('/')} title="Ir al inicio">
            <span className="cl-logo" aria-hidden="true"></span><span className="lat-txt">GRUPO CLER</span>
          </button>
          <button type="button" className="lat-cerrar" onClick={cerrarMovil} aria-label="Cerrar menú"><Icono n="cerrar" /></button>
        </div>
        <nav className="lat-nav">
          <Item it={{ nombre: 'Inicio', icono: 'inicio', ruta: '/', exacta: true }} />
          {secciones.map((s, i) => {
            const on = seccion === s.id
            const abierto = abiertos.has(s.id) && s.hijos.length > 0 && !colapsado
            return (
              <div key={s.id} className="lat-bloque">
                {(i === 0 || secciones[i - 1].grupo !== s.grupo) && <div className="lat-grupo lat-txt">{s.grupo}</div>}
                <div className={'lat-fila' + (on ? ' on' : '')}>
                  <button type="button" className={'lat-item' + (on ? ' on' : '')} title={s.nombre}
                    aria-current={on && !s.hijos.length ? 'page' : undefined}
                    onClick={() => { ir(s.ruta); if (s.hijos.length) setAbiertos(a => new Set([...a, s.id])) }}>
                    <Icono n={s.icono} />
                    <span className="lat-txt">{s.nombre}</span>
                    {s.aviso > 0 && <span className="lat-badge" title="Productos por registrar" aria-label={s.aviso + ' productos por registrar'}>{s.aviso}</span>}
                  </button>
                  {s.hijos.length > 0 && !colapsado && (
                    <button type="button" className={'lat-flecha' + (abierto ? ' abierto' : '')} aria-expanded={abierto}
                      aria-label={(abierto ? 'Contraer ' : 'Desplegar ') + s.nombre} onClick={() => alternar(s.id)}>
                      <Icono n="flecha" size={16} />
                    </button>
                  )}
                </div>
                {abierto && <div className="lat-sub">{s.hijos.map(h => <Item key={h.ruta} it={h} hijo />)}</div>}
              </div>
            )
          })}
          {admin.length > 0 && <div className="lat-grupo lat-txt">Administración</div>}
          {admin.map(a => <Item key={a.ruta} it={a} />)}
        </nav>
        <button type="button" className="lat-colapsar" onClick={() => setColapsado(!colapsado)}
          title={colapsado ? 'Expandir menú' : 'Contraer menú'} aria-label={colapsado ? 'Expandir menú' : 'Contraer menú'}>
          <Icono n="colapsar" className={colapsado ? 'gira' : ''} /><span className="lat-txt">Contraer menú</span>
        </button>
      </aside>
    </>
  )
}

// Destinos planos para el buscador de la barra superior: modulos y sus secciones, solo los que el usuario puede abrir.
export function destinosMenu(user) {
  const { secciones, admin } = armarMenu(user, 0, 0)
  const out = []
  secciones.forEach(s => { out.push({ nombre: s.nombre, ruta: s.ruta, grupo: s.grupo }); (s.hijos || []).forEach(h => out.push({ nombre: h.nombre, ruta: h.ruta, grupo: s.nombre })) })
  admin.forEach(a => out.push({ nombre: a.nombre, ruta: a.ruta, grupo: 'Administración' }))
  return out
}
