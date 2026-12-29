import { useCallback, useEffect, useState } from 'react'
import { api, esAdmin } from './api.js'
import { pesos, nombrePeriodo, periodoActual, descargarBlob, useToast, Cargando, Vacio, Fallo, ErroresCarga, Segmentos } from './ui.jsx'

function SubirArchivo({ etiqueta, accion, alTerminar, ayuda }) {
  const avisar = useToast()
  const [archivo, setArchivo] = useState(null)
  const [error, setError] = useState(null)
  const [subiendo, setSubiendo] = useState(false)
  async function subir() {
    setError(null); setSubiendo(true)
    try { const r = await accion(archivo); avisar(`Carga lista: ${r.metas ?? r.codigos} registros.`); setArchivo(null); alTerminar() }
    catch (e) { setError(e) } finally { setSubiendo(false) }
  }
  return (
    <div>
      <div className="vt-archivo">
        <div className="cl-field"><label htmlFor={'f' + etiqueta}>{etiqueta}</label>
          <input id={'f' + etiqueta} className="cl-input" type="file" accept=".xlsx,.csv" onChange={e => { setArchivo(e.target.files[0] || null); setError(null) }} /></div>
        <button className="cl-btn cl-btn--primary" disabled={!archivo || subiendo} onClick={subir}>{subiendo ? 'Cargando...' : 'Cargar archivo'}</button>
      </div>
      {ayuda && <p className="vt-nota">{ayuda}</p>}
      <ErroresCarga error={error} />
    </div>
  )
}

function Metas() {
  const avisar = useToast()
  const [periodo, setPeriodo] = useState(periodoActual())
  const [lista, setLista] = useState(null)
  const [error, setError] = useState(null)
  const cargar = useCallback(() => { setLista(null); api.metas(periodo).then(setLista).catch(setError) }, [periodo])
  useEffect(cargar, [cargar])
  return (
    <div className="vt-stack">
      <div className="cl-card">
        <h2>Cargar metas</h2>
        <p className="vt-nota">Una fila por vendedor y mes. El nombre del vendedor debe ser igual al de Odoo. Si cargas una meta que ya existe, se actualiza.</p>
        <div className="vt-acciones" style={{ margin: '12px 0' }}>
          <button className="cl-btn" onClick={async () => { try { descargarBlob('plantilla_metas.xlsx', await api.metasPlantilla()) } catch (e) { avisar(e.message, 'error') } }}>Descargar plantilla</button>
        </div>
        <SubirArchivo etiqueta="Archivo de metas (.xlsx o .csv)" accion={api.metasCargar} alTerminar={cargar} />
      </div>
      <div className="cl-filters"><div className="cl-field"><label htmlFor="mp">Ver metas de</label><input id="mp" type="month" className="cl-input" value={periodo} onChange={e => e.target.value && setPeriodo(e.target.value)} /></div></div>
      {error && <Fallo error={error} />}
      {!lista && !error && <Cargando />}
      {lista && lista.length === 0 && <Vacio titulo="Sin metas" texto={`No hay metas cargadas para ${nombrePeriodo(periodo)}.`} />}
      {lista && lista.length > 0 && <div className="cl-tablewrap"><table className="cl-table"><thead><tr><th>Vendedor</th><th className="cl-num">Meta</th></tr></thead>
        <tbody>{lista.map(m => <tr key={m.vendedor}><td>{m.vendedor}</td><td className="cl-num">{pesos(m.meta)}</td></tr>)}</tbody></table></div>}
    </div>
  )
}

function Catalogo() {
  const [r, setR] = useState(null)
  const [error, setError] = useState(null)
  const cargar = useCallback(() => { api.catalogoResumen().then(setR).catch(setError) }, [])
  useEffect(cargar, [cargar])
  return (
    <div className="vt-stack">
      <div className="cl-card">
        <h2>Catálogo de categorías</h2>
        <p className="vt-nota">Columnas obligatorias: CODIGO, DESCRIPCION, TIPO, MARCA, DIVISION y GRUPO. Si un código viene repetido con categorías distintas, no se carga nada y te digo cuáles son. Los duplicados idénticos se juntan solos.</p>
        <div style={{ marginTop: 12 }}><SubirArchivo etiqueta="Catálogo (.xlsx o .csv)" accion={api.catalogoCargar} alTerminar={cargar} /></div>
      </div>
      {error && <Fallo error={error} />}
      {!r && !error && <Cargando />}
      {r && <div className="cl-card"><h2>{r.codigos.toLocaleString('es-MX')} códigos cargados</h2>
        {r.divisiones.map(d => <span key={d.division} className="cl-badge cl-badge--neutro vt-chip">{d.division}: {d.codigos.toLocaleString('es-MX')}</span>)}</div>}
    </div>
  )
}

const TIPOS = { cliente: 'Cliente (contiene el texto)', codigo: 'Código de producto', marca: 'Marca', division: 'División', grupo: 'Grupo', etiqueta: 'Etiqueta del cliente' }
const EFECTOS = { todo: 'Quitar monto y piezas', piezas: 'Quitar solo piezas (ej. flete)' }

function Reglas() {
  const avisar = useToast()
  const vacio = { vendedor: '', tipo: 'cliente', valor: '', efecto: 'todo', nota: '' }
  const [form, setForm] = useState(vacio)
  const [lista, setLista] = useState(null)
  const [error, setError] = useState(null)
  const cargar = useCallback(() => { api.reglas().then(setLista).catch(setError) }, [])
  useEffect(cargar, [cargar])
  async function crear(e) {
    e.preventDefault()
    try { await api.reglaCrear({ ...form, vendedor: form.vendedor.trim() || '*' }); avisar('Regla creada.'); setForm(vacio); cargar() } catch (err) { avisar(err.message, 'error') }
  }
  async function alternar(r) { try { await api.reglaActiva(r.id, !r.activa); cargar() } catch (err) { avisar(err.message, 'error') } }
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value })
  return (
    <div className="vt-stack">
      <form className="cl-card" onSubmit={crear}>
        <h2>Nueva regla de exclusión</h2>
        <div className="cl-formgrid">
          <div className="cl-field"><label htmlFor="rv">Vendedor</label><input id="rv" className="cl-input" value={form.vendedor} onChange={set('vendedor')} placeholder="Vacío = todos" /></div>
          <div className="cl-field"><label htmlFor="rt">Qué excluir</label><select id="rt" className="cl-input" value={form.tipo} onChange={set('tipo')}>{Object.entries(TIPOS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></div>
          <div className="cl-field"><label htmlFor="rval">Valor</label><input id="rval" className="cl-input" value={form.valor} onChange={set('valor')} /></div>
          <div className="cl-field"><label htmlFor="re">Efecto</label><select id="re" className="cl-input" value={form.efecto} onChange={set('efecto')}>{Object.entries(EFECTOS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></div>
          <div className="cl-field"><label htmlFor="rn">Nota</label><input id="rn" className="cl-input" value={form.nota} onChange={set('nota')} placeholder="Para qué sirve" /></div>
        </div>
        <div className="vt-acciones" style={{ marginTop: 12 }}><button className="cl-btn cl-btn--primary" disabled={!form.valor.trim()}>Guardar regla</button></div>
      </form>
      {error && <Fallo error={error} />}
      {!lista && !error && <Cargando />}
      {lista && lista.length === 0 && <Vacio titulo="Sin reglas" texto="Aún no hay exclusiones. Por ejemplo: cliente Raiker para todos, o código FB1 solo en piezas." />}
      {lista && lista.length > 0 && <div className="cl-tablewrap"><table className="cl-table"><thead><tr><th>Vendedor</th><th>Excluye</th><th>Efecto</th><th>Nota</th><th>Estado</th><th /></tr></thead>
        <tbody>{lista.map(r => <tr key={r.id} className={r.activa ? '' : 'is-done'}>
          <td>{r.vendedor === '*' ? 'Todos' : r.vendedor}</td><td>{TIPOS[r.tipo]}: <b>{r.valor}</b></td><td>{EFECTOS[r.efecto]}</td><td>{r.nota}</td>
          <td><span className={'cl-badge ' + (r.activa ? 'cl-badge--completado' : 'cl-badge--neutro')}>{r.activa ? 'Activa' : 'Desactivada'}</span></td>
          <td><button className="cl-btn" onClick={() => alternar(r)}>{r.activa ? 'Desactivar' : 'Activar'}</button></td></tr>)}</tbody></table></div>}
    </div>
  )
}

function Usuarios() {
  const avisar = useToast()
  const vacio = { usuario: '', nombre: '', email: '', rol: 'vendedor', vendedor_odoo: '', password: '', activo: true }
  const [form, setForm] = useState(vacio)
  const [lista, setLista] = useState(null)
  const [error, setError] = useState(null)
  const cargar = useCallback(() => { api.usuarios().then(setLista).catch(setError) }, [])
  useEffect(cargar, [cargar])
  async function guardar(e) {
    e.preventDefault()
    try { await api.usuarioGuardar(form); avisar('Usuario guardado.'); setForm(vacio); cargar() } catch (err) { avisar(err.message, 'error') }
  }
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value })
  return (
    <div className="vt-stack">
      <form className="cl-card" onSubmit={guardar}>
        <h2>{lista?.some(u => u.usuario === form.usuario.trim().toLowerCase()) ? 'Editar usuario' : 'Nuevo usuario'}</h2>
        <div className="cl-formgrid">
          <div className="cl-field"><label htmlFor="uu">Usuario</label><input id="uu" className="cl-input" value={form.usuario} onChange={set('usuario')} /></div>
          <div className="cl-field"><label htmlFor="un">Nombre</label><input id="un" className="cl-input" value={form.nombre} onChange={set('nombre')} /></div>
          <div className="cl-field"><label htmlFor="ue">Correo</label><input id="ue" className="cl-input" value={form.email} onChange={set('email')} /></div>
          <div className="cl-field"><label htmlFor="ur">Rol</label><select id="ur" className="cl-input" value={form.rol} onChange={set('rol')}><option value="vendedor">Vendedor (ve lo suyo)</option><option value="jefe">Jefe comercial (ve todo y administra metas y reglas)</option><option value="admin">Administrador</option></select></div>
          {form.rol === 'vendedor' && <div className="cl-field"><label htmlFor="uo">Nombre en Odoo</label><input id="uo" className="cl-input" value={form.vendedor_odoo} onChange={set('vendedor_odoo')} /><span className="cl-help">Tal cual aparece como vendedor en las facturas.</span></div>}
          <div className="cl-field"><label htmlFor="up">Contraseña</label><input id="up" className="cl-input" type="password" value={form.password} onChange={set('password')} autoComplete="new-password" /><span className="cl-help">Mínimo 8 caracteres. Déjala vacía para no cambiarla.</span></div>
        </div>
        <div className="vt-acciones" style={{ marginTop: 12 }}><button className="cl-btn cl-btn--primary" disabled={!form.usuario.trim()}>Guardar usuario</button></div>
      </form>
      {error && <Fallo error={error} />}
      {!lista && !error && <Cargando />}
      {lista && <div className="cl-tablewrap"><table className="cl-table"><thead><tr><th>Usuario</th><th>Nombre</th><th>Rol</th><th>Vendedor en Odoo</th><th>Estado</th><th /></tr></thead>
        <tbody>{lista.map(u => <tr key={u.usuario}><td>{u.usuario}</td><td>{u.nombre}</td><td>{u.rol}</td><td>{u.vendedor_odoo}</td>
          <td><span className={'cl-badge ' + (u.activo ? 'cl-badge--completado' : 'cl-badge--neutro')}>{u.activo ? 'Activo' : 'Inactivo'}</span></td>
          <td><button className="cl-btn" onClick={() => setForm({ ...vacio, ...u, password: '' })}>Editar</button></td></tr>)}</tbody></table></div>}
    </div>
  )
}

function Conexion() {
  const [e, setE] = useState(null)
  const [error, setError] = useState(null)
  const probar = () => { setE(null); setError(null); api.odooEstado().then(setE).catch(setError) }
  useEffect(probar, [])
  return (
    <div className="cl-card">
      <h2>Conexión a Odoo</h2>
      {error && <p className="cl-error">{error.message}</p>}
      {!e && !error && <Cargando />}
      {e && <ul style={{ margin: '0 0 12px 18px' }}>
        <li>Variables: {e.configurado ? <span className="cl-badge cl-badge--completado">Completas</span> : <span className="cl-badge cl-badge--error">Faltan: {e.faltan.join(', ')}</span>}</li>
        <li>Versión de Odoo: {e.version || 'sin respuesta'}</li>
        <li>Inicio de sesión: {e.login_ok ? <span className="cl-badge cl-badge--completado">Correcto</span> : <span className="cl-badge cl-badge--error">Sin acceso</span>}</li>
        {e.error && <li className="cl-error">{e.error}</li>}
      </ul>}
      <button className="cl-btn" onClick={probar}>Probar de nuevo</button>
      <p className="vt-nota" style={{ marginTop: 8 }}>Este sistema solo lee de Odoo; nunca escribe.</p>
    </div>
  )
}

function FilaEquiv({ e, vendedores, equipos, alGuardar, pendiente }) {
  const avisar = useToast()
  const [v, setV] = useState(e.vendedor || '')
  const [q, setQ] = useState(e.equipo || '')
  const [bus, setBus] = useState(false)
  async function guardar(vend, eq) {
    setBus(true)
    try { await api.equivalenciaGuardar(e.origen, vend, eq); avisar(vend ? 'Equivalencia guardada.' : 'Equivalencia quitada.'); alGuardar() } catch (err) { avisar(err.message, 'error') } finally { setBus(false) }
  }
  return (
    <tr>
      <td>{e.origen}</td>
      {pendiente && <td className="cl-num">{pesos(e.monto)}</td>}
      <td><input className="cl-input" list="dl-vend" aria-label={'Vendedor para ' + e.origen} value={v} onChange={x => setV(x.target.value)} placeholder="Vendedor con el que se reporta" /></td>
      <td><input className="cl-input" list="dl-eq" aria-label={'Equipo para ' + e.origen} value={q} onChange={x => setQ(x.target.value)} placeholder="Equipo o canal" /></td>
      <td className="vt-acciones">
        <button className="cl-btn cl-btn--primary" disabled={bus || !v.trim()} onClick={() => guardar(v, q)}>Guardar</button>
        {!pendiente && <button className="cl-btn" disabled={bus} onClick={() => guardar('', '')}>Quitar</button>}
      </td>
    </tr>
  )
}

function FilaCliente({ c, alGuardar }) {
  const avisar = useToast()
  const [v, setV] = useState(c.asignado?.vendedor || '')
  const [q, setQ] = useState(c.asignado?.equipo || '')
  const [bus, setBus] = useState(false)
  const cambio = v !== (c.asignado?.vendedor || '') || q !== (c.asignado?.equipo || '')
  async function guardar(vend, eq) {
    setBus(true)
    try { await api.clienteAsignar(c.cliente, vend, eq); avisar(vend ? 'Cliente asignado.' : 'Asignación quitada.'); alGuardar() } catch (err) { avisar(err.message, 'error') } finally { setBus(false) }
  }
  return (
    <tr>
      <td>{c.cliente}{c.interco && <> <span className="cl-badge cl-badge--neutro">Intercompañía</span></>}</td>
      <td className="cl-num">{pesos(c.monto)}</td>
      <td>{c.vendedor_archivo}{c.varios_vendedores && <span className="vt-nota"> (y otros)</span>}</td>
      <td><input className="cl-input" list="dl-vend" aria-label={'Vendedor para ' + c.cliente} value={v} onChange={x => setV(x.target.value)} placeholder="Vendedor" /></td>
      <td><input className="cl-input" list="dl-eq" aria-label={'Equipo para ' + c.cliente} value={q} onChange={x => setQ(x.target.value)} placeholder="Equipo (opcional)" /></td>
      <td className="vt-acciones">
        <button className="cl-btn cl-btn--primary" disabled={bus || !v.trim() || !cambio} onClick={() => guardar(v, q)}>Guardar</button>
        {c.asignado && <button className="cl-btn" disabled={bus} onClick={() => guardar('', '')}>Quitar</button>}
      </td>
    </tr>
  )
}

function Cartera({ listas }) {
  const avisar = useToast()
  const [d, setD] = useState(null)
  const [error, setError] = useState(null)
  const [ver, setVer] = useState('pend')
  const [bus, setBus] = useState('')
  const [tope, setTope] = useState(25)
  const [sug, setSug] = useState(null)
  const [sel, setSel] = useState({})
  const [trabajando, setTrabajando] = useState('')
  const [arch, setArch] = useState(null)
  const cargar = useCallback(() => { api.clientes().then(setD).catch(setError) }, [])
  useEffect(cargar, [cargar])
  async function sugerir() {
    setTrabajando('sug'); setError(null)
    try { const r = await api.clientesSugerir(); setSug(r); setSel(Object.fromEntries(r.sugerencias.map((x, i) => [i, x.tipo === 'exacta']))) } catch (e) { setError(e) } finally { setTrabajando('') }
  }
  async function aplicar() {
    const items = sug.sugerencias.filter((_, i) => sel[i]).map(x => ({ cliente: x.cliente, vendedor: x.vendedor, equipo: '', origen: 'odoo' }))
    if (!items.length) return
    try { const r = await api.clientesLote(items); avisar(`${r.guardados} clientes asignados.`); setSug(null); cargar() } catch (e) { avisar(e.message, 'error') }
  }
  async function plantilla() { try { descargarBlob('plantilla_clientes_vendedor.xlsx', await api.clientesPlantilla()) } catch (e) { avisar(e.message, 'error') } }
  async function subir() {
    setTrabajando('subir'); setError(null)
    try { const r = await api.clientesCargar(arch); avisar(`${r.guardados} clientes asignados.` + (r.no_estan_en_ventas.length ? ` ${r.no_estan_en_ventas.length} no aparecen en las ventas cargadas.` : '')); setArch(null); cargar() } catch (e) { setError(e) } finally { setTrabajando('') }
  }
  if (error && !d) return <Fallo error={error} onReintentar={cargar} />
  if (!d) return <Cargando />
  if (d.total === 0) return null
  const t = bus.trim().toLowerCase()
  const lista = d.clientes.filter(c => (ver === 'todos' || !c.asignado) && (!t || c.cliente.toLowerCase().includes(t) || c.vendedor_archivo.toLowerCase().includes(t)))
  const nSel = sug ? Object.values(sel).filter(Boolean).length : 0
  return (
    <section className="vt-stack">
      <h2>Asignar ventas por cliente</h2>
      <p className="vt-nota">Las ventas de cada cliente se le reportan al vendedor que le asignes aquí; esto manda sobre el nombre de vendedor que trae el archivo. {d.sin_asignar === 0 ? 'Todos los clientes tienen vendedor.' : `Faltan ${d.sin_asignar.toLocaleString('es-MX')} de ${d.total.toLocaleString('es-MX')} clientes por asignar (${pesos(d.monto_sin_asignar)}); mientras tanto se usa el vendedor del archivo.`}</p>
      <div className="vt-acciones" style={{ flexWrap: 'wrap' }}>
        <button className="cl-btn cl-btn--primary" disabled={trabajando === 'sug'} onClick={sugerir}>{trabajando === 'sug' ? 'Buscando en Odoo...' : 'Sugerir desde Odoo'}</button>
        <button className="cl-btn" onClick={plantilla}>Descargar plantilla de clientes</button>
        <div className="cl-field"><label htmlFor="fcl">Subir plantilla llena</label><input id="fcl" className="cl-input" type="file" accept=".xlsx,.csv" onChange={e => setArch(e.target.files[0] || null)} /></div>
        <button className="cl-btn" disabled={!arch || trabajando === 'subir'} onClick={subir}>{trabajando === 'subir' ? 'Cargando...' : 'Cargar clientes'}</button>
      </div>
      <ErroresCarga error={error} />

      {sug && <div className="cl-card vt-stack">
        <h3>Coincidencias con los clientes de Odoo</h3>
        {sug.sugerencias.length === 0
          ? <p className="vt-nota">No encontré coincidencias. {sug.sin_coincidencia} clientes no se parecen a ninguno de Odoo con vendedor; asígnalos a mano o con la plantilla.</p>
          : <>
            <p className="vt-nota">Se toma el vendedor que cada cliente tiene en Odoo. "Exacta" es el mismo nombre; "Parecida" puede ser otro cliente, revísala antes de aplicar. {sug.sin_coincidencia > 0 && `${sug.sin_coincidencia} más no tienen coincidencia.`}</p>
            <div className="cl-tablewrap"><table className="cl-table"><thead><tr><th>Usar</th><th>Cliente en el otro ERP</th><th className="cl-num">Venta</th><th>Cliente en Odoo</th><th>Vendedor en Odoo</th><th>Coincidencia</th></tr></thead>
              <tbody>{sug.sugerencias.map((x, i) => <tr key={x.cliente}>
                <td><input type="checkbox" aria-label={'Usar ' + x.cliente} checked={!!sel[i]} onChange={e => setSel({ ...sel, [i]: e.target.checked })} /></td>
                <td>{x.cliente}</td><td className="cl-num">{pesos(x.monto)}</td><td>{x.tipo === 'exacta' ? <span className="cl-muted">Mismo nombre</span> : x.cliente_odoo}</td><td>{x.vendedor}</td>
                <td><span className={'cl-badge ' + (x.tipo === 'exacta' ? 'cl-badge--completado' : 'cl-badge--neutro')}>{x.tipo === 'exacta' ? 'Exacta' : `Parecida ${Math.round(x.similitud * 100)}%`}</span></td></tr>)}</tbody></table></div>
            <div className="vt-acciones"><button className="cl-btn cl-btn--primary" disabled={!nSel} onClick={aplicar}>Aplicar {nSel} seleccionadas</button><button className="cl-btn" onClick={() => setSug(null)}>Cerrar</button></div>
          </>}
      </div>}

      <div className="cl-filters">
        <div className="cl-field"><label htmlFor="bc">Buscar cliente o vendedor</label><input id="bc" className="cl-input" value={bus} onChange={e => { setBus(e.target.value); setTope(25) }} /></div>
        <Segmentos etiqueta="Mostrar" valor={ver} onChange={v => { setVer(v); setTope(25) }} opciones={[['pend', 'Sin asignar'], ['todos', 'Todos']]} />
      </div>
      {lista.length === 0 ? <Vacio titulo="Nada que mostrar" texto={ver === 'pend' ? 'No hay clientes sin asignar con ese filtro.' : 'Sin resultados.'} /> :
        <div className="cl-tablewrap"><table className="cl-table"><thead><tr><th>Cliente</th><th className="cl-num">Venta</th><th>Vendedor en el archivo</th><th>Vendedor asignado</th><th>Equipo</th><th /></tr></thead>
          <tbody>{lista.slice(0, tope).map(c => <FilaCliente key={c.cliente + (c.asignado?.vendedor || '')} c={c} alGuardar={cargar} />)}</tbody></table></div>}
      {lista.length > tope && <div><button className="cl-btn" onClick={() => setTope(x => x + 50)}>Mostrar más ({lista.length - tope} restantes)</button></div>}
    </section>
  )
}

function OtroErp() {
  const avisar = useToast()
  const [archivo, setArchivo] = useState(null)
  const [subiendo, setSubiendo] = useState(false)
  const [error, setError] = useState(null)
  const [ultimo, setUltimo] = useState(null)
  const [res, setRes] = useState(null)
  const [eq, setEq] = useState(null)
  const [listas, setListas] = useState({ vendedores: [], equipos: [] })
  const [borrar, setBorrar] = useState(null)
  const cargar = useCallback(() => {
    api.importarResumen().then(setRes).catch(setError)
    api.equivalencias().then(setEq).catch(setError)
  }, [])
  useEffect(() => { cargar(); api.filtros().then(setListas).catch(() => {}) }, [cargar])
  async function subir() {
    setError(null); setSubiendo(true)
    try { const r = await api.importarVentas(archivo); setUltimo(r); setArchivo(null); avisar(`Carga lista: ${r.lineas.toLocaleString('es-MX')} líneas.`); cargar() }
    catch (e) { setError(e) } finally { setSubiendo(false) }
  }
  async function quitar(c) {
    try { const r = await api.importarBorrar(c.sociedad, c.periodo); avisar(`Se borraron ${r.borradas} líneas.`); setBorrar(null); cargar() } catch (e) { avisar(e.message, 'error') }
  }
  const pend = eq?.pendientes || []
  return (
    <div className="vt-stack">
      <section className="cl-card vt-stack">
        <h2>Cargar ventas de otro ERP</h2>
        <p className="vt-nota">Excel o CSV a nivel línea de factura. Se suma a lo de Odoo en todos los reportes. Si vuelves a subir el mismo mes de la misma sociedad, lo reemplaza (no se duplica). Las ventas intercompañías se guardan aparte y solo cuentan si activas "Contar" en los filtros.</p>
        <p className="vt-nota">Columnas requeridas: SOCIEDAD, COD_FACT, COD_CLIENTE, NOMBRE DE CLIENTE, FECHA DE FACTURA, COD_ARTICULO, CANTIDAD, PRECIO TOTAL DE ARTICULO, NOM_EMPLEADO. Opcionales: TOTAL COSTO, FABRICANTE, GRUPO, Tipo Cliente, Estado, Ciudad, DESCRIPCION. Las notas de crédito van como líneas en negativo.</p>
        <div className="vt-archivo">
          <div className="cl-field"><label htmlFor="fx">Archivo</label><input id="fx" className="cl-input" type="file" accept=".xlsx,.csv" onChange={e => { setArchivo(e.target.files[0] || null); setError(null) }} /></div>
          <button className="cl-btn cl-btn--primary" disabled={!archivo || subiendo} onClick={subir}>{subiendo ? 'Cargando...' : 'Cargar archivo'}</button>
          <button className="cl-btn" onClick={async () => { try { descargarBlob('plantilla_ventas_otro_erp.xlsx', await api.ventasPlantilla()) } catch (e) { avisar(e.message, 'error') } }}>Descargar plantilla</button>
        </div>
        <ErroresCarga error={error} />
        {ultimo && <div className="vt-stack" style={{ gap: 8 }}>
          <p><strong>{ultimo.lineas.toLocaleString('es-MX')} líneas por {pesos(ultimo.monto)}.</strong> {ultimo.reemplazadas ? `Reemplazó ${ultimo.reemplazadas.toLocaleString('es-MX')} líneas anteriores.` : 'Primera carga de estos meses.'}</p>
          {ultimo.pendientes.length > 0 && <p className="cl-error">Hay {ultimo.pendientes.length} nombres de vendedor sin asignar: sus ventas salen como "SIN ASIGNAR" hasta que los asignes abajo.</p>}
        </div>}
      </section>

      {res && res.cargas.length > 0 && <section className="vt-stack">
        <h2>Lo que está cargado</h2>
        <div className="cl-tablewrap"><table className="cl-table"><thead><tr><th>Sociedad</th><th>Mes</th><th className="cl-num">Líneas</th><th className="cl-num">Venta sin IVA</th><th className="cl-num">De la cual intercompañías</th><th className="cl-num">Costo</th><th /></tr></thead>
          <tbody>{res.cargas.map(c => <tr key={c.sociedad + c.periodo}><td>{c.sociedad.toUpperCase()}</td><td>{nombrePeriodo(c.periodo)}</td><td className="cl-num">{c.lineas.toLocaleString('es-MX')}</td><td className="cl-num">{pesos(c.monto)}</td><td className="cl-num">{pesos(c.interco)}</td><td className="cl-num">{pesos(c.costo)}</td>
            <td>{borrar === c.sociedad + c.periodo
              ? <span className="vt-acciones"><button className="cl-btn cl-btn--primary" onClick={() => quitar(c)}>Sí, borrar</button><button className="cl-btn" onClick={() => setBorrar(null)}>Cancelar</button></span>
              : <button className="cl-btn" onClick={() => setBorrar(c.sociedad + c.periodo)}>Borrar</button>}</td></tr>)}</tbody></table></div>
      </section>}

      <datalist id="dl-vend">{listas.vendedores.map(v => <option key={v.nombre} value={v.nombre} />)}</datalist>
      <datalist id="dl-eq">{listas.equipos.map(x => <option key={x} value={x} />)}</datalist>

      <Cartera listas={listas} />

      {pend.length > 0 && <section className="vt-stack">
        <h2>Vendedores por asignar ({pend.length})</h2>
        <p className="vt-nota">Para los clientes sin asignar arriba, escribe con qué vendedor y equipo se reporta cada nombre del otro ERP. Puede ser una persona de Odoo, o un canal como "Telemarketing" o "Energía y Potencia". Los de mayor venta van primero.</p>
        <div className="cl-tablewrap"><table className="cl-table"><thead><tr><th>Nombre en el otro ERP</th><th className="cl-num">Venta</th><th>Vendedor</th><th>Equipo o canal</th><th /></tr></thead>
          <tbody>{pend.map(p => <FilaEquiv key={p.origen} e={p} pendiente vendedores={listas.vendedores} equipos={listas.equipos} alGuardar={cargar} />)}</tbody></table></div>
      </section>}

      {eq && eq.equivalencias.length > 0 && <section className="vt-stack">
        <h2>Equivalencias guardadas ({eq.equivalencias.length})</h2>
        <div className="cl-tablewrap"><table className="cl-table"><thead><tr><th>Nombre en el otro ERP</th><th>Vendedor</th><th>Equipo o canal</th><th /></tr></thead>
          <tbody>{eq.equivalencias.map(e => <FilaEquiv key={e.origen} e={e} vendedores={listas.vendedores} equipos={listas.equipos} alGuardar={cargar} />)}</tbody></table></div>
      </section>}
      {res && res.cargas.length === 0 && !ultimo && <Vacio titulo="Todavía no hay ventas cargadas" texto="Sube el Excel del otro ERP para empezar." />}
    </div>
  )
}

export default function Admin() {
  const pestanas = [['metas', 'Metas'], ['catalogo', 'Catálogo'], ['reglas', 'Reglas de exclusión'], ['erp', 'Otro ERP'], ...(esAdmin() ? [['usuarios', 'Usuarios']] : []), ['odoo', 'Conexión a Odoo']]
  const [tab, setTab] = useState('metas')
  return (
    <div className="vt-stack">
      <div className="cl-pagehead"><h1>Administración</h1></div>
      <div className="cl-tabs" role="tablist">{pestanas.map(([k, t]) => <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)}>{t}</button>)}</div>
      {tab === 'metas' && <Metas />}{tab === 'catalogo' && <Catalogo />}{tab === 'reglas' && <Reglas />}{tab === 'erp' && <OtroErp />}{tab === 'usuarios' && <Usuarios />}{tab === 'odoo' && <Conexion />}
    </div>
  )
}
