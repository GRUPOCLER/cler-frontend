import { useEffect, useState } from 'react'
import * as api from './api.js'

// Alta del segundo factor: QR para la app autenticadora (Microsoft Authenticator, Google Authenticator...), clave manual y confirmacion con un codigo.
// reto: pase de enrolamiento cuando el acceso lo exige y aun no hay sesion. alTerminar(codigosRecuperacion, sesion)
export default function QrMfa({ reto, alTerminar, alCancelar }) {
  const [d, setD] = useState(null)
  const [qr, setQr] = useState('')
  const [codigo, setCodigo] = useState('')
  const [error, setError] = useState('')
  const [cargando, setCargando] = useState(false)
  useEffect(() => { api.mfaIniciar(reto).then(setD).catch(e => setError(e.message)) }, [])
  useEffect(() => { if (d) import('qrcode').then(m => m.toDataURL(d.uri, { margin: 1, width: 192 })).then(setQr).catch(() => setQr('')) }, [d])
  const confirmar = async (e) => {
    e.preventDefault(); setError(''); setCargando(true)
    try { const r = await api.mfaActivar(codigo, reto); alTerminar(r.codigos, r.sesion) } catch (err) { setError(err.message) } finally { setCargando(false) }
  }
  if (!d) return error ? <p className="login-error" role="alert">{error}</p> : <p>Preparando...</p>
  return (
    <form onSubmit={confirmar} className="mfa-alta">
      <ol style={{ paddingLeft: 18, margin: '0 0 12px', lineHeight: '22px' }}>
        <li>Abre Microsoft Authenticator o Google Authenticator en tu teléfono.</li>
        <li>Agrega una cuenta y escanea este código.</li>
        <li>Escribe aquí el código de 6 dígitos que muestra la app.</li>
      </ol>
      <div style={{ display: 'flex', gap: 16, alignItems: 'center', flexWrap: 'wrap', marginBottom: 12 }}>
        {qr ? <img src={qr} width="192" height="192" alt="Código QR para la app autenticadora" style={{ background: '#fff', border: '1px solid var(--border)', borderRadius: 8 }} /> : null}
        <div style={{ minWidth: 0 }}>
          <div style={{ fontSize: 12, color: 'var(--ink-3)' }}>¿No puedes escanear? Escribe esta clave en la app:</div>
          <code style={{ display: 'block', overflowWrap: 'anywhere', userSelect: 'all', fontSize: 14, margin: '4px 0' }}>{d.secreto.match(/.{1,4}/g).join(' ')}</code>
        </div>
      </div>
      <label className="dim-label" htmlFor="mfa-cod">Código de 6 dígitos</label>
      <input id="mfa-cod" className="inp" inputMode="numeric" autoComplete="one-time-code" maxLength={7} value={codigo} onChange={e => setCodigo(e.target.value)} autoFocus />
      {error && <p className="login-error" role="alert">{error}</p>}
      <div style={{ display: 'flex', gap: 8, marginTop: 12 }}>
        <button className="btn-principal" disabled={cargando || codigo.replace(/\D/g, '').length !== 6}>{cargando ? 'Verificando...' : 'Activar'}</button>
        {alCancelar && <button type="button" className="btn-sec" onClick={alCancelar}>Cancelar</button>}
      </div>
    </form>
  )
}

// Codigos de un solo uso por si se pierde el teléfono: se muestran una sola vez
export function CodigosRecuperacion({ codigos, alContinuar }) {
  const copiar = () => { try { navigator.clipboard.writeText(codigos.join('\n')) } catch { /* el usuario puede seleccionarlos */ } }
  return (
    <div>
      <p style={{ marginTop: 0 }}><b>Guarda estos códigos de recuperación.</b> Cada uno sirve una sola vez si pierdes el teléfono. No se vuelven a mostrar.</p>
      <ul style={{ listStyle: 'none', padding: 12, margin: '0 0 12px', background: 'var(--surface-sunken, #f4f6f9)', borderRadius: 8, columns: 2, fontFamily: 'monospace', fontSize: 15, userSelect: 'all' }}>{codigos.map(c => <li key={c}>{c}</li>)}</ul>
      <div style={{ display: 'flex', gap: 8 }}>
        <button type="button" className="btn-sec" onClick={copiar}>Copiar</button>
        <button type="button" className="btn-principal" onClick={alContinuar}>Ya los guardé</button>
      </div>
    </div>
  )
}
