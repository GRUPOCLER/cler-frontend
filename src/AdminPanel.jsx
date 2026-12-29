import { useState, useEffect } from 'react'
import * as api from './api.js'
import { Modal } from './compartido.jsx'
import { MODULOS, ROLES, PERFILES, nombreRol } from './modulos.js'
import Cargas from './Cargas.jsx'
import PersonaWizard from './Personas.jsx'
import { nombrePerfil } from './navegacion.js'
import { VERSION } from './recorrido.js'
import { confirmar } from './Confirmar.jsx'
import CsvBtn from './CsvBtn.jsx'

// Quien puede entrar a que, y con que rol (por modulo)
function ChipsAcceso({ u }) {
  if (u.es_admin) return <span className="chip chip-warn">Administrador (todo)</span>
  const mods = MODULOS.filter(m => u.modulos && u.modulos[m.id])
  if (mods.length === 0) return <span style={{fontSize:12,color:'var(--text3)'}}>Sin acceso: no verá ningún módulo</span>
  const perfil = nombrePerfil(u.modulos, false)
  return (
    <span style={{display:'flex',flexDirection:'column',gap:2}}>
      <span className="chip chip-raiker" style={{alignSelf:'flex-start'}}>{perfil}</span>
      <span style={{fontSize:11.5,color:'var(--text3)'}}>{mods.slice(0, 3).map(m => m.nombre).join(' · ')}{mods.length > 3 ? ` · +${mods.length - 3} más` : ''}</span>
    </span>
  )
}

// ── MODAL: CREAR / EDITAR USUARIO ────────────────────────
function ModalUsuario({ usuarioActual, esAdmin, onClose, onGuardado, toast, usuarios = [] }) {
  const editando = !!usuarioActual
  const soyGerente = !esAdmin
  const [tieneMfa, setTieneMfa] = useState(false)
  useEffect(() => { if (editando && esAdmin) api.mfaUsuarios().then(l => setTieneMfa((l || []).includes(usuarioActual.usuario))).catch(() => {}) }, [])
  const quitarMfa = async () => {
    if (!(await confirmar({ titulo: 'Quitar la verificación en dos pasos', mensaje: `${usuarioActual.nombre_display || usuarioActual.usuario} tendrá que configurarla de nuevo en su próximo inicio de sesión si es obligatoria; si no, entrará solo con su contraseña. Hazlo solo si la persona perdió su teléfono y comprobaste quién es.`, textoConfirmar: 'Quitar' }))) return
    try { await api.mfaReiniciar(usuarioActual.usuario); setTieneMfa(false); toast('Verificación en dos pasos quitada', 'ok') } catch (e) { toast(e.message, 'error') }
  }
  const [usuario, setUsuario] = useState(usuarioActual?.usuario || '')
  const [email, setEmail] = useState(usuarioActual?.email || '')
  const [nombre, setNombre] = useState(usuarioActual?.nombre_display || '')
  const [password, setPassword] = useState('')
  const [admin, setAdmin] = useState(!!usuarioActual?.es_admin)
  const [modulos, setModulos] = useState({ ...(usuarioActual?.modulos || {}) })
  const [activo, setActivo] = useState(usuarioActual ? usuarioActual.activo : true)
  const [guardando, setGuardando] = useState(false)

  const [perfil, setPerfil] = useState('')
  const [clave, setClave] = useState('')        // contraseña temporal generada (se muestra para entregarla)
  const aplicarPerfil = (id) => {
    setPerfil(id)
    const p = PERFILES.find(x => x.id === id)
    if (p) setModulos({ ...p.modulos })
  }
  const copiarDe = (u) => {
    const o = usuarios.find(x => x.usuario === u)
    if (o) { setModulos({ ...(o.modulos || {}) }); setAdmin(!!o.es_admin); setPerfil('') }
  }
  const generarClave = () => {
    const l = 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKMNPQRSTUVWXYZ', n = '23456789'
    const al = (s, k) => Array.from(crypto.getRandomValues(new Uint32Array(k)), v => s[v % s.length]).join('')
    const c = al(l, 7) + al(n, 3)
    setPassword(c); setClave(c)
  }
  const copiarClave = async () => { try { await navigator.clipboard.writeText(clave); toast('Contraseña copiada', 'ok') } catch { toast('Cópiala a mano', 'error') } }
  const setMod = (id, rol) => setModulos(m => {
    const n = { ...m }
    if (rol) n[id] = rol; else delete n[id]
    return n
  })

  const guardar = async () => {
    setGuardando(true)
    try {
      if (editando) {
        const body = { nombre_display: nombre, activo, email, es_admin: admin, modulos: admin ? {} : modulos }
        if (password) body.password = password
        await api.editarUsuario(usuario, body)
        toast('Usuario actualizado', 'ok')
      } else {
        await api.crearUsuario({ usuario, password, nombre_display: nombre, email,
          es_admin: admin, modulos: admin ? {} : modulos })
        toast('Usuario creado', 'ok')
      }
      onGuardado()
    } catch (e) { toast(e.message, 'error') }
    finally { setGuardando(false) }
  }

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-box" onClick={e => e.stopPropagation()}>
        <div className="modal-head">
          <div className="modal-titulo">{editando ? 'Editar usuario' : soyGerente ? 'Registrar operador' : 'Nuevo usuario'}</div>
          <button className="modal-close" onClick={onClose}>✕</button>
        </div>
        <div className="modal-body">
          <label className="dim-label">Usuario</label>
          <input className="inp" style={{marginBottom:12}} value={usuario}
            disabled={editando} onChange={e => setUsuario(e.target.value)} />

          <label className="dim-label">Correo electronico</label>
          <input className="inp" style={{marginBottom:12}} type="email" value={email}
            onChange={e => setEmail(e.target.value)} placeholder="nombre@grupocler.com.mx" />

          <label className="dim-label">Nombre para mostrar</label>
          <input className="inp" style={{marginBottom:12}} value={nombre} onChange={e => setNombre(e.target.value)} />

          <label className="dim-label">{editando ? 'Nueva contraseña (opcional)' : 'Contraseña inicial'}</label>
          <div className="adm-clave">
            <input className="inp" type={clave ? 'text' : 'password'} value={password} autoComplete="new-password"
              onChange={e => { setPassword(e.target.value); setClave('') }} placeholder={editando ? 'Dejar en blanco para no cambiar' : ''} />
            <button type="button" className="btn-sec" onClick={generarClave}>Generar</button>
            {clave && <button type="button" className="btn-sec" onClick={copiarClave}>Copiar</button>}
          </div>
          <p className="adm-ayuda">Entrégala a la persona; ella la cambia en Mi cuenta.</p>

          {soyGerente ? (
            <p style={{fontSize:12,color:'var(--text3)',lineHeight:1.5,marginBottom:12}}>
              La cuenta se crea como Operador en los módulos donde tú eres Gerente.
            </p>
          ) : (
            <>
              <label className="dim-label">Perfil</label>
              <div className="adm-perfiles" role="group" aria-label="Perfiles de acceso">
                {PERFILES.map(p => (
                  <button key={p.id} type="button" className={'adm-perfil' + (perfil === p.id ? ' on' : '')} aria-pressed={perfil === p.id}
                    onClick={() => aplicarPerfil(p.id)}>{p.nombre}</button>
                ))}
              </div>
              <div className="adm-fila">
                {usuarios.length > 0 && (
                  <select className="inp" value="" onChange={e => copiarDe(e.target.value)} aria-label="Copiar accesos de otro usuario">
                    <option value="">Copiar accesos de otro usuario…</option>
                    {usuarios.filter(x => x.usuario !== usuario).map(x => <option key={x.usuario} value={x.usuario}>{x.nombre_display || x.usuario}</option>)}
                  </select>
                )}
                <button type="button" className="btn-mini" onClick={() => { setModulos({}); setPerfil('') }}>Quitar todos</button>
              </div>
              <label className="dim-label">Acceso por módulo (ajusta lo que haga falta)</label>
              <div className="acc-matriz">
                {MODULOS.map(m => (
                  <div key={m.id} className="acc-fila">
                    <div>
                      <div className="acc-mod">{m.nombre}</div>
                      {!m.disponible && <div className="acc-nota">Aún sin pantallas en esta app</div>}
                    </div>
                    <select className="inp acc-sel" disabled={admin} value={admin ? '' : (modulos[m.id] || '')}
                      onChange={e => { setMod(m.id, e.target.value); setPerfil('') }}>
                      <option value="">{admin ? 'Todo (administrador)' : 'Sin acceso'}</option>
                      {!admin && m.roles.map(r => <option key={r} value={r}>{nombreRol(r)}</option>)}
                    </select>
                  </div>
                ))}
              </div>
              <label style={{display:'flex',alignItems:'center',gap:8,fontSize:13,cursor:'pointer',margin:'12px 0 4px'}}>
                <input type="checkbox" checked={admin} onChange={e => setAdmin(e.target.checked)} />
                Administrador: acceso total y gestión de usuarios
              </label>
            </>
          )}

          {editando && esAdmin && tieneMfa && (
            <div style={{marginTop:8,display:'flex',gap:8,alignItems:'center',flexWrap:'wrap',fontSize:13}}>
              Verificación en dos pasos: activa <button type="button" className="btn-mini" onClick={quitarMfa}>Quitar (perdió el teléfono)</button>
            </div>
          )}
          {editando && (
            <label style={{display:'flex',alignItems:'center',gap:8,fontSize:13,cursor:'pointer',marginTop:8}}>
              <input type="checkbox" checked={activo} onChange={e => setActivo(e.target.checked)} />
              Cuenta activa
            </label>
          )}
        </div>
        <div className="modal-foot">
          <button className="btn-sec" onClick={onClose}>Cancelar</button>
          <button className="btn-principal" disabled={guardando || !usuario || (!editando && !password)} onClick={guardar}>
            {guardando ? 'Guardando...' : 'Guardar'}
          </button>
        </div>
      </div>
    </div>
  )
}

// ── QUIEN PUEDE QUE (resumen por modulo) ─────────────────
function PanelPermisos({ usuarios }) {
  if (!usuarios) return <div className="cargando">Cargando...</div>
  return (
    <>
      {MODULOS.map(m => {
        const gente = usuarios.filter(u => u.activo && (u.es_admin || (u.modulos && u.modulos[m.id])))
        return (
          <div className="panel" key={m.id}>
            <div className="panel-titulo">{m.nombre}<span className="chip chip-ok">{gente.length}</span></div>
            <p style={{fontSize:12,color:'var(--text3)',marginBottom:10,lineHeight:1.5}}>{m.desc}</p>
            <div className="acc-roles">
              {m.roles.map(r => (
                <div key={r}><b>{nombreRol(r)}</b>: {ROLES[r].desc}</div>
              ))}
            </div>
            {gente.length === 0 ? <div className="vacio">Nadie tiene acceso todavía.</div> : (
              <table className="tabla">
                <thead><tr><th>Usuario</th><th>Nombre</th><th>Rol en el módulo</th></tr></thead>
                <tbody>
                  {gente.map(u => (
                    <tr key={u.usuario}>
                      <td style={{fontWeight:700}}>{u.usuario}</td>
                      <td>{u.nombre_display || '—'}</td>
                      <td><span className={'chip ' + (u.es_admin ? 'chip-warn' : 'chip-raiker')}>{u.es_admin ? 'Administrador' : nombreRol(u.modulos[m.id])}</span></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        )
      })}
    </>
  )
}

// ── ALMACENES DE TRASPASO (busca en Odoo, agrega/quita) ──

const PEDIR_A_SISTEMAS = `Para que la plataforma de Grupo CLER pueda mandar avisos, alertas y notificaciones por correo necesito de Sistemas:

1. Un buzón dedicado, por ejemplo avisos@grupocler.com.mx (de preferencia un buzón de servicio, no el de una persona).
2. Servidor de salida (SMTP): por ejemplo smtp.office365.com o smtp.gmail.com.
3. Puerto y tipo de cifrado: normalmente 587 con STARTTLS, o 465 con SSL.
4. Usuario y contraseña de ese buzón. Si el correo es Microsoft 365 o Google, una contraseña de aplicación y que esté permitido el envío SMTP autenticado para ese buzón.
5. Confirmar que el servidor permite enviar desde la dirección elegida y, si hay filtros, que los correos de la plataforma no caigan en spam (SPF/DKIM del dominio).`

// Correo de avisos: el administrador captura aqui los datos del buzón que envia alertas, avisos y notificaciones
function PanelCorreo({ toast }) {
  const [f, setF] = useState(null)
  const [err, setErr] = useState('')
  const [guardando, setGuardando] = useState(false)
  const [destino, setDestino] = useState('')
  const [probando, setProbando] = useState(false)
  const [res, setRes] = useState(null)
  const [env, setEnv] = useState([])
  const cargar = () => { api.correo.config().then(c => setF({ ...c, clave: '' })).catch(e => setErr(e.message)); api.correo.envios().then(setEnv).catch(() => {}) }
  useEffect(() => { cargar() }, [])
  if (err) return <div className="sub-pag" role="alert">{err}</div>
  if (!f) return <div className="cargando">Cargando...</div>
  const set = (k) => (e) => setF({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value })
  const guardar = async () => {
    setGuardando(true); setRes(null)
    try { const c = await api.correo.guardar({ ...f, puerto: Number(f.puerto) || 587 }); setF({ ...c, clave: '' }); toast('Configuración de correo guardada', 'ok') } catch (e) { toast(e.message, 'error') } finally { setGuardando(false) }
  }
  const probar = async () => {
    setProbando(true); setRes(null)
    try { const r = await api.correo.probar(destino); setRes(r); api.correo.envios().then(setEnv).catch(() => {}) } catch (e) { setRes({ ok: false, error: e.message }) } finally { setProbando(false) }
  }
  const copiar = async () => { try { await navigator.clipboard.writeText(PEDIR_A_SISTEMAS); toast('Texto copiado: pégalo en tu mensaje a Sistemas', 'ok') } catch { toast('No se pudo copiar; selecciona el texto manualmente', 'error') } }
  const fila = { display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(240px,1fr))', gap: 12, marginBottom: 12 }
  return (
    <div className="panel">
      <div className="panel-titulo">Correo de avisos</div>
      <p className="wz-ayuda">Buzón desde el que la plataforma enviará alertas, avisos y notificaciones. La contraseña se guarda cifrada y no vuelve a mostrarse. Hasta que lo actives y la prueba salga bien, no se envía ningún correo.</p>
      <details style={{ marginBottom: 16 }}>
        <summary style={{ cursor: 'pointer', minHeight: 36, display: 'flex', alignItems: 'center', fontWeight: 600 }}>Qué pedirle a Sistemas</summary>
        <pre style={{ whiteSpace: 'pre-wrap', fontFamily: 'inherit', background: 'var(--surface-sunken, #f4f6f9)', padding: 12, borderRadius: 8, margin: '8px 0' }}>{PEDIR_A_SISTEMAS}</pre>
        <button type="button" className="btn-sec" onClick={copiar}>Copiar texto</button>
      </details>
      <div style={fila}>
        <div><label className="dim-label" htmlFor="co-srv">Servidor de salida (SMTP)</label><input id="co-srv" className="inp" value={f.servidor} onChange={set('servidor')} placeholder="smtp.office365.com" autoComplete="off" /></div>
        <div><label className="dim-label" htmlFor="co-pto">Puerto</label><input id="co-pto" className="inp" type="number" min="1" max="65535" value={f.puerto} onChange={set('puerto')} /></div>
        <div><label className="dim-label" htmlFor="co-seg">Cifrado</label>
          <select id="co-seg" className="inp" value={f.seguridad} onChange={set('seguridad')}><option value="starttls">STARTTLS (puerto 587)</option><option value="ssl">SSL (puerto 465)</option><option value="ninguna">Ninguno (solo red interna, sin contraseña)</option></select></div>
      </div>
      <div style={fila}>
        <div><label className="dim-label" htmlFor="co-usr">Usuario del buzón</label><input id="co-usr" className="inp" value={f.usuario} onChange={set('usuario')} placeholder="avisos@grupocler.com.mx" autoComplete="off" /></div>
        <div><label className="dim-label" htmlFor="co-clv">Contraseña {f.tiene_clave ? '(ya hay una guardada; déjala vacía para conservarla)' : ''}</label><input id="co-clv" className="inp" type="password" value={f.clave} onChange={set('clave')} autoComplete="new-password" /></div>
      </div>
      <div style={fila}>
        <div><label className="dim-label" htmlFor="co-rem">Correo remitente</label><input id="co-rem" className="inp" type="email" value={f.remitente_correo} onChange={set('remitente_correo')} placeholder="avisos@grupocler.com.mx" /></div>
        <div><label className="dim-label" htmlFor="co-nom">Nombre del remitente</label><input id="co-nom" className="inp" value={f.remitente_nombre} onChange={set('remitente_nombre')} /></div>
        <div><label className="dim-label" htmlFor="co-resp">Responder a (opcional)</label><input id="co-resp" className="inp" type="email" value={f.responder_a} onChange={set('responder_a')} /></div>
      </div>
      <label style={{ display: 'inline-flex', alignItems: 'center', gap: 8, minHeight: 36, marginBottom: 12 }}><input type="checkbox" checked={!!f.activo} onChange={set('activo')} style={{ width: 18, height: 18 }} /> Correo de avisos activo</label>
      <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
        <button type="button" className="btn-principal" disabled={guardando} onClick={guardar}>{guardando ? 'Guardando...' : 'Guardar'}</button>
        {f.actualizado_por && <span style={{ fontSize: 12, color: 'var(--ink-3)' }}>Última modificación: {f.actualizado_por}, {fechaDMA(f.actualizado)}</span>}
      </div>
      <div className="panel-titulo" style={{ marginTop: 24 }}>Probar el envío</div>
      <p className="wz-ayuda">Guarda primero y manda un correo de prueba. Si falla, aquí aparece el motivo para pasárselo a Sistemas.</p>
      <div style={{ display: 'flex', gap: 8, alignItems: 'flex-end', flexWrap: 'wrap' }}>
        <div style={{ flex: '1 1 260px' }}><label className="dim-label" htmlFor="co-dest">Enviar prueba a</label><input id="co-dest" className="inp" type="email" value={destino} onChange={e => setDestino(e.target.value)} placeholder="tu.correo@grupocler.com.mx" /></div>
        <button type="button" className="btn-sec" disabled={probando || !destino} onClick={probar}>{probando ? 'Enviando...' : 'Enviar prueba'}</button>
      </div>
      {res && <p role="status" style={{ marginTop: 12, color: res.ok ? 'var(--ok, #1a7f4b)' : 'var(--error, #b42318)' }}>{res.ok ? 'Listo: el correo salió. Revisa la bandeja de entrada (y el spam).' : 'No se pudo enviar: ' + res.error}</p>}
      {env.length > 0 && <>
        <div className="panel-titulo" style={{ marginTop: 24 }}>Últimos envíos</div>
        <table className="tabla"><thead><tr><th scope="col">Fecha</th><th scope="col">Para</th><th scope="col">Asunto</th><th scope="col">Resultado</th></tr></thead>
          <tbody>{env.map((x, i) => <tr key={i}><td>{fechaDMA(x.fecha)}</td><td>{x.destino}</td><td>{x.asunto}</td><td>{x.ok ? 'Enviado' : 'Falló: ' + (x.error || '')}</td></tr>)}</tbody></table>
      </>}
    </div>
  )
}

// Registro de induccion: evidencia de que cada persona vio la visita guiada (ISO 9001:2015, 7.2 competencia y 7.3 toma de conciencia)
const fechaDMA = (iso) => { if (!iso) return ''; const d = new Date(iso.endsWith('Z') ? iso : iso + 'Z'); return String(d.getDate()).padStart(2, '0') + '/' + String(d.getMonth() + 1).padStart(2, '0') + '/' + d.getFullYear() }
function PanelInduccion({ toast }) {
  const [d, setD] = useState(null)
  const [err, setErr] = useState('')
  const cargar = () => api.induccion.registro(VERSION).then(setD).catch(e => setErr(e.message))
  useEffect(() => { cargar() }, [])
  const reiniciar = async (p) => {
    if (!(await confirmar({ titulo: 'Repetir la visita guiada', mensaje: `${p.nombre} volverá a ver la visita guiada la próxima vez que entre. El registro anterior se conserva como evidencia.`, textoConfirmar: 'Reiniciar' }))) return
    try { await api.induccion.reiniciar(p.usuario); toast(`${p.nombre} verá la visita de nuevo`, 'ok'); cargar() } catch (e) { toast(e.message, 'error') }
  }
  if (err) return <div className="sub-pag" role="alert">{err}</div>
  if (!d) return <div className="cargando">Cargando...</div>
  const filas = d.personas.map(p => [p.usuario, p.nombre, p.version_vista || 'Sin visita', fechaDMA(p.fecha), p.resultado || '', p.modulos_vistos, p.pendiente ? 'Pendiente' : 'Al día'])
  return (
    <div className="panel">
      <div className="panel-titulo">Inducción a la plataforma<span style={{ marginLeft: 'auto' }}><CsvBtn nombre="induccion-plataforma" cols={['Usuario', 'Nombre', 'Versión vista', 'Fecha', 'Resultado', 'Módulos con guía vista', 'Estado']} filas={filas} /></span></div>
      <p className="wz-ayuda">Versión vigente de la visita guiada: <b>{d.vigente}</b>. {d.pendientes === 0 ? 'Todas las personas activas están al día.' : `${d.pendientes} ${d.pendientes === 1 ? 'persona está pendiente' : 'personas están pendientes'}: la verán al entrar.`} Este registro sirve como evidencia de inducción y toma de conciencia para el SGC.</p>
      <table className="tabla">
        <thead><tr><th scope="col">Persona</th><th scope="col">Versión vista</th><th scope="col">Fecha</th><th scope="col">Resultado</th><th scope="col">Guías de módulo</th><th scope="col">Estado</th><th scope="col"><span className="sr-only">Acciones</span></th></tr></thead>
        <tbody>{d.personas.map(p => (
          <tr key={p.usuario}>
            <td><b>{p.nombre}</b><div style={{ fontSize: 12, color: 'var(--ink-3)' }}>{p.usuario}</div></td>
            <td>{p.version_vista || 'Sin visita'}</td><td>{fechaDMA(p.fecha)}</td><td>{p.resultado === 'omitida' ? 'La omitió' : p.resultado === 'completada' ? 'La completó' : ''}</td>
            <td>{p.modulos_vistos}</td>
            <td className="ind-estado"><span className={'chip ' + (p.pendiente ? 'chip-warn' : 'chip-ok')}>{p.pendiente ? 'Pendiente' : 'Al día'}</span></td>
            <td><button type="button" className="btn-mini" onClick={() => reiniciar(p)}>Repetir visita</button></td>
          </tr>))}</tbody>
      </table>
    </div>
  )
}

function PanelAlmacenes({ toast }) {
  const [configurados, setConfigurados] = useState(null)
  const [busqueda, setBusqueda] = useState('')
  const [resultados, setResultados] = useState(null)
  const [buscando, setBuscando] = useState(false)
  const [tipoNuevo, setTipoNuevo] = useState('destino') // que tipo de vigilancia agregar
  const [porQuitar, setPorQuitar] = useState(null)  // almacen pendiente de confirmar

  const cargarConfigurados = () => api.listarAlmacenesConfigurados().then(setConfigurados).catch(e => toast(e.message, 'error'))

  useEffect(() => { cargarConfigurados() }, [])

  const buscar = async () => {
    setBuscando(true)
    try { setResultados(await api.buscarAlmacenesOdoo(busqueda)) }
    catch (e) { toast(e.message, 'error') }
    finally { setBuscando(false) }
  }

  const agregar = async (a) => {
    try {
      await api.agregarAlmacen({
        odoo_warehouse_id: a.id, odoo_location_id: a.location_id,
        nombre: a.nombre, codigo: a.codigo, tipo: tipoNuevo
      })
      toast(`Almacen agregado como ${tipoNuevo}: ${a.nombre}`, 'ok')
      cargarConfigurados()
    } catch (e) { toast(e.message, 'error') }
  }

  const toggleActivo = async (a) => {
    try { await api.editarAlmacen(a.id, { activo: !a.activo }); cargarConfigurados() }
    catch (e) { toast(e.message, 'error') }
  }

  const quitar = (a) => setPorQuitar(a)
  const confirmarQuitar = async () => {
    const a = porQuitar
    setPorQuitar(null)
    try { await api.quitarAlmacen(a.id); toast('Almacen quitado', 'ok'); cargarConfigurados() }
    catch (e) { toast(e.message, 'error') }
  }

  const idsYaConfiguradosComoTipo = new Set((configurados || []).map(a => a.odoo_warehouse_id + '|' + (a.tipo || 'destino')))

  return (
    <>
      {porQuitar && (
        <Modal titulo="Quitar almacen" onClose={() => setPorQuitar(null)}
          footer={<>
            <button className="btn-sec" onClick={() => setPorQuitar(null)}>Cancelar</button>
            <button className="btn-principal" style={{background:'var(--danger-fill)',borderColor:'var(--danger-fill)',color:'var(--on-danger)'}}
              onClick={confirmarQuitar}>Quitar almacen</button>
          </>}>
          <p style={{fontSize:13,color:'var(--text2)',lineHeight:1.5}}>
            Se dejara de vigilar "{porQuitar.nombre}". Puedes volver a agregarlo despues.
          </p>
        </Modal>
      )}
      <div className="panel">
        <div className="panel-titulo">
          Almacenes vigilados<span className="chip chip-ok">{configurados ? configurados.length : '…'}</span>
        </div>
        <p style={{fontSize:12,color:'var(--text3)',marginBottom:12,lineHeight:1.5}}>
          <b>Destino</b>: aparecen traspasos que LLEGAN a este almacen. <b>Origen</b>: aparecen traspasos que SALEN de este almacen, sin importar a donde vayan.
        </p>
        {!configurados ? <div className="cargando">Cargando...</div>
          : configurados.length === 0 ? <div className="vacio">Ninguno configurado todavia — busca abajo y agrega.</div>
          : (
          <table className="tabla">
            <thead><tr><th>Nombre</th><th>Codigo</th><th>Tipo</th><th>Estatus</th><th>Agrego</th><th><span className="sr-only">Acciones</span></th></tr></thead>
            <tbody>
              {configurados.map(a => (
                <tr key={a.id}>
                  <td style={{fontWeight:700}}>{a.nombre}</td>
                  <td>{a.codigo}</td>
                  <td><span className={'chip ' + (a.tipo === 'origen' ? 'chip-korei' : 'chip-raiker')}>{a.tipo === 'origen' ? 'Origen' : 'Destino'}</span></td>
                  <td><span className={a.activo ? 'chip chip-ok' : 'chip chip-warn'}>{a.activo ? 'activo' : 'pausado'}</span></td>
                  <td style={{fontSize:12,color:'var(--text3)'}}>{a.agregado_por}</td>
                  <td style={{display:'flex',gap:6}}>
                    <button className="btn-quitar-mini" onClick={() => toggleActivo(a)}>{a.activo ? 'Pausar' : 'Activar'}</button>
                    <button className="btn-quitar-mini" onClick={() => quitar(a)}>Quitar</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      <div className="panel">
        <div className="panel-titulo">Buscar almacen en Odoo</div>
        <label className="dim-label">Vigilar como</label>
        <div className="cm-toggle" style={{marginBottom:14}}>
          <span className={'cm-pill' + (tipoNuevo === 'destino' ? ' on' : '')} onClick={() => setTipoNuevo('destino')}>Destino</span>
          <span className={'cm-pill' + (tipoNuevo === 'origen' ? ' on' : '')} onClick={() => setTipoNuevo('origen')}>Origen</span>
        </div>
        <div style={{display:'flex',gap:8,marginBottom:12}}>
          <input type="text" className="inp" placeholder="Ej. CEDIS, Expo, Meli, ALM-PT..."
            value={busqueda} onChange={e => setBusqueda(e.target.value)}
            onKeyDown={e => e.key === 'Enter' && buscar()} />
          <button className="btn-principal" onClick={buscar} disabled={buscando}>{buscando ? 'Buscando...' : 'Buscar'}</button>
        </div>
        {resultados && (
          resultados.length === 0 ? <div className="vacio">Sin resultados.</div> : (
            <div className="lista-scroll">
              {resultados.map(a => (
                <div key={a.id} className="fila-ov">
                  <span className="ov-num">{a.codigo}</span>
                  <span className="ov-cliente">{a.nombre}</span>
                  {idsYaConfiguradosComoTipo.has(a.id + '|' + tipoNuevo) ? (
                    <span className="chip chip-ok">Ya agregado como {tipoNuevo}</span>
                  ) : (
                    <button className="btn-mini btn-mini-primario" onClick={() => agregar(a)}>+ Agregar como {tipoNuevo}</button>
                  )}
                </div>
              ))}
            </div>
          )
        )}
      </div>
    </>
  )
}

// ── PANEL DE ADMINISTRACION (solo Admin: usuarios + bitacora) ───
// ── MODAL: ALMACENES AUTORIZADOS DEL USUARIO ─────────────
function ModalAlmacenesUsuario({ usuario, onClose, toast }) {
  const [asignados, setAsignados] = useState(null)
  const [busqueda, setBusqueda] = useState('')
  const [resultados, setResultados] = useState(null)
  const [buscando, setBuscando] = useState(false)

  const cargarAsignados = () => api.listarAlmacenesUsuario(usuario).then(setAsignados).catch(e => toast(e.message, 'error'))

  useEffect(() => { cargarAsignados() }, [])

  const buscar = async () => {
    setBuscando(true)
    try { setResultados(await api.buscarAlmacenesOdoo(busqueda)) }
    catch (e) { toast(e.message, 'error') }
    finally { setBuscando(false) }
  }

  const agregar = async (a) => {
    try {
      await api.agregarAlmacenUsuario(usuario, { odoo_warehouse_id: a.id, nombre: a.nombre, codigo: a.codigo })
      toast('Almacen asignado', 'ok')
      cargarAsignados()
    } catch (e) { toast(e.message, 'error') }
  }

  const quitar = async (a) => {
    try { await api.quitarAlmacenUsuario(a.id); toast('Almacen quitado', 'ok'); cargarAsignados() }
    catch (e) { toast(e.message, 'error') }
  }

  const idsYaAsignados = new Set((asignados || []).map(a => a.odoo_warehouse_id))

  return (
    <Modal titulo="Almacenes autorizados" sub={`Usuario: ${usuario}`} onClose={onClose}
      footer={<button className="btn-sec" onClick={onClose}>Cerrar</button>}>
      <div style={{fontSize:11,color:'var(--text3)',marginBottom:14,lineHeight:1.5}}>
        Si no asignas ninguno, este usuario ve todas las OVs de Odoo sin restriccion.
        En cuanto agregues al menos uno, solo vera OVs de esos almacenes.
      </div>

      <div className="panel-titulo" style={{fontSize:12}}>
        Asignados<span className="chip chip-ok">{asignados ? asignados.length : '…'}</span>
      </div>
      {!asignados ? <div className="cargando">Cargando...</div>
        : asignados.length === 0 ? <div className="vacio">Ninguno — sin restriccion.</div>
        : (
        <div style={{display:'flex',flexDirection:'column',gap:6,marginBottom:16}}>
          {asignados.map(a => (
            <div key={a.id} style={{display:'flex',alignItems:'center',gap:10,padding:'6px 10px',background:'var(--bg3)',borderRadius:6}}>
              <span style={{fontWeight:700,fontSize:12,flex:1}}>{a.nombre}</span>
              <span style={{fontSize:11,color:'var(--text3)'}}>{a.codigo}</span>
              <button className="btn-quitar-mini" onClick={() => quitar(a)}>Quitar</button>
            </div>
          ))}
        </div>
      )}

      <div className="panel-titulo" style={{fontSize:12,marginTop:6}}>Buscar almacen en Odoo</div>
      <div style={{display:'flex',gap:8,marginBottom:12}}>
        <input type="text" className="inp" placeholder="Ej. MAY-MAQ, CDIS..."
          value={busqueda} onChange={e => setBusqueda(e.target.value)}
          onKeyDown={e => e.key === 'Enter' && buscar()} />
        <button className="btn-principal" onClick={buscar} disabled={buscando}>{buscando ? '...' : 'Buscar'}</button>
      </div>
      {resultados && (
        resultados.length === 0 ? <div className="vacio">Sin resultados.</div> : (
          <div className="lista-scroll">
            {resultados.map(a => (
              <div key={a.id} className="fila-ov">
                <span className="ov-num">{a.codigo}</span>
                <span className="ov-cliente">{a.nombre}</span>
                {idsYaAsignados.has(a.id) ? (
                  <span className="chip chip-ok">Ya asignado</span>
                ) : (
                  <button className="btn-mini btn-mini-primario" onClick={() => agregar(a)}>+ Agregar</button>
                )}
              </div>
            ))}
          </div>
        )
      )}
    </Modal>
  )
}

export default function AdminPanel({ toast, esAdmin, tabInicial }) {
  const [tab, setTab] = useState(tabInicial || (esAdmin ? 'usuarios' : 'operadores'))
  const [usuarios, setUsuarios] = useState(null)
  const [logs, setLogs] = useState(null)
  const [modalUsuario, setModalUsuario] = useState(undefined)
  const [buscar, setBuscar] = useState('')
  const [fModulo, setFModulo] = useState('')
  const [modalAlmacenesUsuario, setModalAlmacenesUsuario] = useState(null) // nombre de usuario | null

  const cargarUsuarios = () => api.listarUsuarios().then(setUsuarios).catch(e => toast(e.message, 'error'))
  const cargarLogs     = () => api.verLogs().then(setLogs).catch(e => toast(e.message, 'error'))

  useEffect(() => {
    if ((tab === 'usuarios' || tab === 'permisos') && !usuarios) cargarUsuarios()
    if (tab === 'logs' && !logs) cargarLogs()
  }, [tab])

  // Un Gerente registra operadores (sin ver listas) y hace cargas masivas
  if (!esAdmin) {
    return (
      <div className="contenedor">
        <div className="titulo-pag">Administración</div>
        <div className="topbar-nav" style={{marginBottom:20}}>
          <button className={'nav-btn' + (tab === 'operadores' ? ' activo' : '')} onClick={() => setTab('operadores')}>Registrar operador</button>
          <button className={'nav-btn' + (tab === 'cargas' ? ' activo' : '')} onClick={() => setTab('cargas')}>Cargas masivas</button>
        </div>
        {tab === 'cargas' ? <Cargas toast={toast} /> : (
          <div className="panel">
            <button className="btn-principal" onClick={() => setModalUsuario(null)}>+ Registrar operador</button>
          </div>
        )}
        {modalUsuario !== undefined && (
          <ModalUsuario usuarioActual={modalUsuario} esAdmin={esAdmin} toast={toast}
            onClose={() => setModalUsuario(undefined)}
            onGuardado={() => setModalUsuario(undefined)} />
        )}
      </div>
    )
  }

  return (
    <div className="contenedor">
      <div className="titulo-pag">Administración</div>

      <div className="topbar-nav" style={{marginBottom:20}}>
        <button className={'nav-btn' + (tab === 'usuarios' ? ' activo' : '')} onClick={() => setTab('usuarios')}>Personas y accesos</button>
        <button className={'nav-btn' + (tab === 'permisos' ? ' activo' : '')} onClick={() => setTab('permisos')}>Quién puede qué</button>
        <button className={'nav-btn' + (tab === 'almacenes' ? ' activo' : '')} onClick={() => setTab('almacenes')}>Almacenes de traspaso</button>
        <button className={'nav-btn' + (tab === 'cargas' ? ' activo' : '')} onClick={() => setTab('cargas')}>Cargas masivas</button>
        <button className={'nav-btn' + (tab === 'induccion' ? ' activo' : '')} onClick={() => setTab('induccion')}>Inducción</button>
        <button className={'nav-btn' + (tab === 'correo' ? ' activo' : '')} onClick={() => setTab('correo')}>Correo de avisos</button>
        <button className={'nav-btn' + (tab === 'logs' ? ' activo' : '')} onClick={() => setTab('logs')}>Bitácora</button>
      </div>

      {tab === 'induccion' && <PanelInduccion toast={toast} />}
      {tab === 'correo' && <PanelCorreo toast={toast} />}
      {tab === 'almacenes' && <PanelAlmacenes toast={toast} />}
      {tab === 'cargas' && <Cargas toast={toast} />}
      {tab === 'permisos' && <PanelPermisos usuarios={usuarios} />}

      {tab === 'usuarios' && (
        <div className="panel">
          <div className="panel-titulo">
            Personas y accesos
            {usuarios && <span className="chip chip-ok">{usuarios.length}</span>}
            <button className="btn-mini btn-mini-primario" style={{marginLeft:'auto'}} onClick={() => setModalUsuario(null)}>
              + Nueva persona
            </button>
          </div>
          <p className="wz-ayuda">Aquí das de alta a las personas y decides qué módulos ven. Elige un perfil (por ejemplo “Jefe de almacén”) y el sistema asigna los permisos correctos.</p>
          <div className="adm-fila">
            <input className="inp" value={buscar} onChange={e => setBuscar(e.target.value)} placeholder="Buscar por usuario, nombre o correo" aria-label="Buscar usuario" />
            <select className="inp" value={fModulo} onChange={e => setFModulo(e.target.value)} aria-label="Filtrar por módulo">
              <option value="">Todos los módulos</option>
              {MODULOS.map(m => <option key={m.id} value={m.id}>{m.nombre}</option>)}
            </select>
          </div>
          {!usuarios ? <div className="cargando">Cargando...</div>
            : usuarios.length === 0 ? <div className="vacio">Sin usuarios.</div>
            : (
            <table className="tabla">
              <thead><tr><th>Usuario</th><th>Nombre</th><th>Perfil y módulos</th><th>Estatus</th><th>Último acceso</th><th><span className="sr-only">Acciones</span></th></tr></thead>
              <tbody>
                {usuarios.filter(u => {
                  const t = buscar.trim().toLowerCase()
                  return (!t || [u.usuario, u.nombre_display, u.email].some(x => (x || '').toLowerCase().includes(t))) && (!fModulo || u.es_admin || (u.modulos || {})[fModulo])
                }).map(u => (
                  <tr key={u.usuario} onClick={() => setModalUsuario(u)}>
                    <td style={{fontWeight:700}}>{u.usuario}</td>
                    <td>{u.nombre_display || '—'}</td>
                    <td><ChipsAcceso u={u} /></td>
                    <td><span className={u.activo ? 'chip chip-ok' : 'chip chip-warn'}>{u.activo ? 'activo' : 'inactivo'}</span></td>
                    <td style={{fontSize:11,color:'var(--text3)'}}>{u.ultimo_acceso ? api.formatearFecha(u.ultimo_acceso) : '—'}</td>
                    <td style={{display:'flex',gap:6}}>
                      <button className="btn-quitar-mini" onClick={e => { e.stopPropagation(); setModalUsuario(u) }}>Editar</button>
                      <button className="btn-quitar-mini" onClick={e => { e.stopPropagation(); setModalAlmacenesUsuario(u.usuario) }}>Almacenes</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      {tab === 'logs' && (
        <div className="panel">
          <div className="panel-titulo">Bitacora reciente{logs && <span className="chip chip-ok">{logs.length}</span>}</div>
          {!logs ? <div className="cargando">Cargando...</div>
            : logs.length === 0 ? <div className="vacio">Sin registros.</div>
            : (
            <table className="tabla">
              <thead><tr><th>Fecha</th><th>Usuario</th><th>Accion</th><th>Detalle</th><th>Resultado</th></tr></thead>
              <tbody>
                {logs.map(l => (
                  <tr key={l.id}>
                    <td style={{fontSize:11,color:'var(--text3)'}}>{api.formatearFecha(l.fecha)}</td>
                    <td style={{}}>{l.usuario}</td>
                    <td>{l.accion}</td>
                    <td style={{color:'var(--text2)'}}>{l.detalle}</td>
                    <td><span className={l.exito ? 'chip chip-ok' : 'chip chip-warn'}>{l.exito ? 'ok' : 'error'}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      {modalUsuario !== undefined && (
        <PersonaWizard persona={modalUsuario} toast={toast} usuarios={usuarios || []}
          onClose={() => setModalUsuario(undefined)}
          onGuardado={() => { setModalUsuario(undefined); cargarUsuarios() }} />
      )}
      {modalAlmacenesUsuario && (
        <ModalAlmacenesUsuario usuario={modalAlmacenesUsuario} toast={toast}
          onClose={() => setModalAlmacenesUsuario(null)} />
      )}
    </div>
  )
}
