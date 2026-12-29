// Alta y edicion de personas en 3 pasos: Quien es -> Que hace (perfil) -> Revisar lo que vera.
import { useState, useMemo } from 'react'
import * as api from './api.js'
import { AREAS, menuDeAcceso, nombrePerfil, MODULOS, ROLES, PERFILES, nombreRol } from './navegacion.js'

const PASOS = ['Quién es', 'Qué hace', 'Revisar']
const norm = (t) => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim()

export function claveTemporal() {
  const l = 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKMNPQRSTUVWXYZ', n = '23456789'
  const al = (s, k) => Array.from(crypto.getRandomValues(new Uint32Array(k)), v => s[v % s.length]).join('')
  return al(l, 7) + al(n, 3)
}
export function usuarioSugerido(email, nombre) {
  const e = String(email || '').split('@')[0]
  if (e) return norm(e).replace(/[^a-z0-9._-]/g, '')
  return norm(nombre).split(/\s+/).filter(Boolean).slice(0, 2).join('.').replace(/[^a-z0-9.]/g, '')
}
const modsDePerfil = (p) => (p.modulos ? Object.keys(p.modulos).map(id => (MODULOS.find(m => m.id === id) || {}).nombre || id) : [])

function Vista({ modulos, admin }) {
  const grupos = menuDeAcceso(modulos, admin)
  if (!grupos.length) return <div className="wz-aviso">Con estos accesos la persona <b>no vería ningún módulo</b>. Vuelve al paso 2 y elige un perfil.</div>
  return (
    <div className="wz-vista" aria-label="Vista previa del menú">
      {grupos.map(g => (
        <div key={g.area.id} className="wz-vgrupo">
          <div className="wz-vtitulo">{g.area.nombre}</div>
          {g.items.map(i => (
            <div key={i.id} className="wz-vitem"><b>{i.nombre}</b><span>{i.para}</span>{i.rolDesc && <em>Como: {nombreRol(i.rol)}. {i.rolDesc}</em>}</div>
          ))}
        </div>
      ))}
    </div>
  )
}

export default function PersonaWizard({ persona, usuarios = [], onClose, onGuardado, toast }) {
  const editando = !!persona
  const [paso, setPaso] = useState(editando ? 2 : 1)
  const [nombre, setNombre] = useState(persona?.nombre_display || '')
  const [email, setEmail] = useState(persona?.email || '')
  const [usuario, setUsuario] = useState(persona?.usuario || '')
  const [usuarioTocado, setUsuarioTocado] = useState(editando)
  const [password, setPassword] = useState(editando ? '' : claveTemporal())
  const [verClave, setVerClave] = useState(false)
  const [admin, setAdmin] = useState(!!persona?.es_admin)
  const [modulos, setModulos] = useState({ ...(persona?.modulos || {}) })
  const [activo, setActivo] = useState(persona ? persona.activo : true)
  const [busca, setBusca] = useState('')
  const [guardando, setGuardando] = useState(false)
  const [listo, setListo] = useState(null)       // datos para entregar al terminar

  const perfilActual = nombrePerfil(modulos, admin)
  const elegir = (p) => { setAdmin(false); setModulos({ ...p.modulos }) }
  const setMod = (id, rol) => setModulos(m => { const n = { ...m }; if (rol) n[id] = rol; else delete n[id]; return n })
  const aEmail = (v) => { setEmail(v); if (!usuarioTocado) setUsuario(usuarioSugerido(v, nombre)) }
  const aNombre = (v) => { setNombre(v); if (!usuarioTocado && !email) setUsuario(usuarioSugerido('', v)) }

  const perfiles = useMemo(() => {
    const t = norm(busca)
    const ok = (p) => !t || norm(p.nombre + ' ' + p.desc + ' ' + modsDePerfil(p).join(' ')).includes(t)
    return [...AREAS.map(a => ({ id: a.id, nombre: a.nombre, lista: PERFILES.filter(p => p.area === a.id && ok(p)) })),
      { id: 'otros', nombre: 'Otros', lista: PERFILES.filter(p => p.area === 'otros' && ok(p)) }].filter(g => g.lista.length)
  }, [busca])

  const paso1Ok = !!usuario.trim() && (editando || password.length >= 6)
  const guardar = async () => {
    setGuardando(true)
    try {
      const comun = { nombre_display: nombre, email, es_admin: admin, modulos: admin ? {} : modulos }
      if (editando) { await api.editarUsuario(usuario, { ...comun, activo, ...(password ? { password } : {}) }); toast('Cambios guardados', 'ok') }
      else { await api.crearUsuario({ usuario, password, ...comun }); toast('Persona creada', 'ok') }
      setListo({ usuario, password, nombre: nombre || usuario, nueva: !editando })
    } catch (e) { toast(e.message, 'error') }
    finally { setGuardando(false) }
  }
  const mensaje = listo ? `Hola ${listo.nombre}, ya tienes acceso a la plataforma de Grupo CLER.\nEntra en: ${window.location.origin}\nUsuario: ${listo.usuario}\nContraseña temporal: ${listo.password}\nCámbiala en "Mi cuenta" la primera vez que entres.` : ''
  const copiar = async (t, ok) => { try { await navigator.clipboard.writeText(t); toast(ok, 'ok') } catch { toast('No se pudo copiar: selecciona el texto y cópialo a mano', 'error') } }

  if (listo) return (
    <div className="modal-overlay" onClick={() => onGuardado()}>
      <div className="modal-box" onClick={e => e.stopPropagation()} role="dialog" aria-modal="true" aria-label="Persona guardada">
        <div className="modal-head"><div className="modal-titulo">{listo.nueva ? 'Listo: ya puede entrar' : 'Cambios guardados'}</div></div>
        <div className="modal-body">
          {listo.password ? (<>
            <p className="wz-ayuda">Entrégale estos datos. La contraseña es temporal y no se vuelve a mostrar.</p>
            <pre className="wz-mensaje">{mensaje}</pre>
            <button type="button" className="btn-principal" onClick={() => copiar(mensaje, 'Mensaje copiado')}>Copiar mensaje</button>
          </>) : <p className="wz-ayuda">Los accesos de {listo.nombre} ya quedaron actualizados.</p>}
        </div>
        <div className="modal-foot"><button className="btn-sec" onClick={() => onGuardado()}>Cerrar</button></div>
      </div>
    </div>
  )

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-box modal-box--lg" onClick={e => e.stopPropagation()} role="dialog" aria-modal="true" aria-label={editando ? 'Editar persona' : 'Nueva persona'}>
        <div className="modal-head">
          <div className="modal-titulo">{editando ? `Editar a ${persona.nombre_display || persona.usuario}` : 'Nueva persona'}</div>
          <button className="modal-close" onClick={onClose} aria-label="Cerrar">✕</button>
        </div>
        <ol className="wz-pasos" aria-label="Pasos">
          {PASOS.map((n, i) => (
            <li key={n}><button type="button" className={'wz-paso' + (paso === i + 1 ? ' on' : '') + (paso > i + 1 ? ' hecho' : '')} aria-current={paso === i + 1 ? 'step' : undefined}
              disabled={i + 1 > 1 && !paso1Ok} onClick={() => setPaso(i + 1)}><span>{paso > i + 1 ? '✓' : i + 1}</span>{n}</button></li>
          ))}
        </ol>
        <div className="modal-body">
          {paso === 1 && (<>
            <p className="wz-ayuda">Con el correo y el nombre basta: el usuario se propone solo y la contraseña temporal ya está lista.</p>
            <label className="dim-label" htmlFor="wz-nombre">Nombre completo</label>
            <input id="wz-nombre" className="inp" value={nombre} onChange={e => aNombre(e.target.value)} placeholder="Ej. Ana López" autoFocus />
            <label className="dim-label" htmlFor="wz-email">Correo</label>
            <input id="wz-email" className="inp" type="email" value={email} onChange={e => aEmail(e.target.value)} placeholder="nombre@grupocler.com.mx" />
            <label className="dim-label" htmlFor="wz-usuario">Usuario para entrar</label>
            <input id="wz-usuario" className="inp" value={usuario} disabled={editando} onChange={e => { setUsuario(e.target.value); setUsuarioTocado(true) }} />
            <label className="dim-label" htmlFor="wz-clave">{editando ? 'Contraseña nueva (opcional)' : 'Contraseña temporal'}</label>
            <div className="adm-clave">
              <input id="wz-clave" className="inp" type={verClave ? 'text' : 'password'} value={password} autoComplete="new-password" onChange={e => setPassword(e.target.value)} placeholder={editando ? 'Déjala vacía para no cambiarla' : ''} />
              <button type="button" className="btn-sec" onClick={() => setVerClave(!verClave)}>{verClave ? 'Ocultar' : 'Ver'}</button>
              <button type="button" className="btn-sec" onClick={() => { setPassword(claveTemporal()); setVerClave(true) }}>Generar otra</button>
            </div>
            {editando && (
              <label className="wz-check"><input type="checkbox" checked={activo} onChange={e => setActivo(e.target.checked)} />Cuenta activa (si la desactivas, ya no puede entrar)</label>
            )}
          </>)}

          {paso === 2 && (<>
            <p className="wz-ayuda">Elige el puesto que más se parezca. Cada perfil ya trae los módulos y el rol correctos; si hace falta, ajustas abajo.</p>
            <div className="wz-busca"><input className="inp" type="search" value={busca} onChange={e => setBusca(e.target.value)} placeholder="Buscar perfil o módulo (ej. inventario, ventas)" aria-label="Buscar perfil" /></div>
            <button type="button" className={'wz-card wz-card--admin' + (admin ? ' on' : '')} aria-pressed={admin} onClick={() => setAdmin(!admin)}>
              <b>Administrador</b><span>Entra a todo y gestiona personas y permisos. Úsalo solo cuando sea necesario.</span>
            </button>
            {!admin && perfiles.map(g => (
              <section key={g.id} aria-label={g.nombre}>
                <div className="wz-area">{g.nombre}</div>
                <div className="wz-cards">
                  {g.lista.map(p => (
                    <button key={p.id} type="button" className={'wz-card' + (perfilActual === p.nombre ? ' on' : '')} aria-pressed={perfilActual === p.nombre} onClick={() => elegir(p)}>
                      <b>{p.nombre}</b><span>{p.desc}</span>
                      <em>{modsDePerfil(p).slice(0, 4).join(' · ')}{modsDePerfil(p).length > 4 ? ' · …' : ''}</em>
                    </button>
                  ))}
                </div>
              </section>
            ))}
            {!admin && perfiles.length === 0 && <div className="wz-aviso">Ningún perfil coincide con “{busca}”. Prueba con otra palabra o ajusta módulo por módulo abajo.</div>}
            {!admin && (
              <details className="wz-fino" open={perfilActual === 'Personalizado'}>
                <summary>Ajuste fino: módulo por módulo{perfilActual === 'Personalizado' ? ' (personalizado)' : ''}</summary>
                {usuarios.length > 0 && (
                  <select className="inp" value="" aria-label="Copiar accesos de otra persona" onChange={e => { const o = usuarios.find(x => x.usuario === e.target.value); if (o) { setModulos({ ...(o.modulos || {}) }); setAdmin(!!o.es_admin) } }}>
                    <option value="">Copiar los accesos de otra persona…</option>
                    {usuarios.filter(x => x.usuario !== usuario).map(x => <option key={x.usuario} value={x.usuario}>{x.nombre_display || x.usuario} ({nombrePerfil(x.modulos, x.es_admin)})</option>)}
                  </select>
                )}
                <div className="acc-matriz">
                  {MODULOS.filter(m => m.disponible).map(m => (
                    <div key={m.id} className="acc-fila">
                      <div><div className="acc-mod">{m.nombre}</div><div className="acc-nota">{modulos[m.id] ? (ROLES[modulos[m.id]]?.desc || '') : m.desc}</div></div>
                      <select className="inp acc-sel" value={modulos[m.id] || ''} aria-label={'Acceso a ' + m.nombre} onChange={e => setMod(m.id, e.target.value)}>
                        <option value="">Sin acceso</option>
                        {m.roles.map(r => <option key={r} value={r}>{nombreRol(r)}</option>)}
                      </select>
                    </div>
                  ))}
                </div>
              </details>
            )}
          </>)}

          {paso === 3 && (<>
            <div className="wz-resumen"><b>{nombre || usuario}</b><span>{usuario}{email ? ' · ' + email : ''}</span><span className="chip chip-raiker">{perfilActual}</span></div>
            <p className="wz-ayuda">Esto es lo que verá al entrar:</p>
            <Vista modulos={modulos} admin={admin} />
            {!editando && <p className="wz-ayuda">Al guardar te mostraré el mensaje con su usuario y contraseña temporal para que se lo envíes.</p>}
          </>)}
        </div>
        <div className="modal-foot">
          {paso > 1 && <button className="btn-sec" onClick={() => setPaso(paso - 1)}>Atrás</button>}
          <span style={{ flex: 1 }} />
          <button className="btn-sec" onClick={onClose}>Cancelar</button>
          {paso < 3
            ? <button className="btn-principal" disabled={paso === 1 && !paso1Ok} onClick={() => setPaso(paso + 1)}>Siguiente</button>
            : <button className="btn-principal" disabled={guardando} onClick={guardar}>{guardando ? 'Guardando…' : editando ? 'Guardar cambios' : 'Crear persona'}</button>}
        </div>
      </div>
    </div>
  )
}
