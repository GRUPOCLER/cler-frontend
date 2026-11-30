// Cargas masivas por CSV: plantilla descargable -> se llena en Excel -> se sube y actualiza los datos.
// Todo queda en la plataforma; no se escribe nada en Odoo.
import { useEffect, useState } from 'react'
import * as api from './api'

function csv(filas) {
  const esc = (v) => { const t = String(v ?? ''); return /[",\n;]/.test(t) ? '"' + t.replace(/"/g, '""') + '"' : t }
  return '﻿' + filas.map(f => f.map(esc).join(',')).join('\r\n') + '\r\n'
}
function bajar(nombre, filas) { api.descargar(nombre, 'text/csv;charset=utf-8', new TextEncoder().encode(csv(filas))) }

function Tarjeta({ titulo, texto, columnas, children }) {
  return (
    <section className="ov-panel">
      <h2 className="ov-h2">{titulo}</h2>
      <p>{texto}</p>
      <p className="an-nota">Columnas: {columnas}</p>
      {children}
    </section>
  )
}

function Cargador({ onSubir, etiqueta = 'Subir CSV', toast }) {
  const [arch, setArch] = useState(null)
  const [env, setEnv] = useState(false)
  const [res, setRes] = useState(null)
  const [err, setErr] = useState('')
  const [clave, setClave] = useState(0)
  const subir = async () => {
    setEnv(true); setErr(''); setRes(null)
    try { const r = await onSubir(arch); setRes(r); toast('Carga aplicada', 'ok'); setArch(null); setClave(k => k + 1) }
    catch (e) { setErr(e.message) } finally { setEnv(false) }
  }
  return (
    <div className="ov-form">
      <div className="ov-escaner-fila ov-adjuntar">
        <label className="an-campo ov-escaner-cod">{etiqueta}
          <input key={clave} type="file" className="inp" accept=".csv,text/csv" onChange={e => { setArch(e.target.files[0] || null); setRes(null); setErr('') }} />
        </label>
        <button className="btn-principal" disabled={!arch || env} onClick={subir}>{env ? 'Cargando...' : 'Cargar y actualizar'}</button>
      </div>
      {err && <div className="ov-aviso ov-aviso--mal" role="alert">{err}</div>}
      {res && (
        <div className="ov-aviso" role="status">
          {Object.entries(res).filter(([, v]) => typeof v === 'number').map(([k, v]) => <div key={k}>{k.replace(/_/g, ' ')}: <b>{v}</b></div>)}
          {(res.rechazadas || []).length > 0 && (
            <div className="an-tabla-wrap" style={{ marginTop: 8 }}>
              <table className="an-tabla"><thead><tr><th>Fila</th><th>SKU</th><th>Motivo</th></tr></thead>
                <tbody>{res.rechazadas.map((x, i) => <tr key={i}><td>{x.fila}</td><td>{x.sku}</td><td>{x.motivo}</td></tr>)}</tbody></table>
            </div>
          )}
        </div>
      )}
    </div>
  )
}

export default function Cargas({ toast }) {
  const jefeRef = api.esJefeEn('refacciones') || api.esAdmin()
  const jefeInv = api.nivelInv() >= 3 || api.esAdmin()
  const [bajando, setBajando] = useState(false)
  useEffect(() => { document.title = 'Cargas masivas' }, [])
  const plantillaNiveles = async () => {
    setBajando(true)
    try {
      const r = await api.acoNiveles()
      const reglas = new Map(r.reglas.map(x => [`${x.bodega}|${x.rack}|${x.nivel}`, x]))
      const filas = [['bodega', 'rack', 'nivel', 'alto_libre_cm', 'carga_max_kg', 'tarimas_max']]
      // una fila por cada nivel del plano, con lo ya capturado; lo demas se llena en Excel
      for (const p of r.plano) { const g = reglas.get(`${p.bodega}|${p.rack}|${p.nivel}`); filas.push([p.bodega, p.rack, p.nivel, g?.alto_libre_cm ?? '', g?.carga_max_kg ?? '', g?.tarimas_max ?? '']) }
      if (filas.length === 1) filas.push(['ALM-PT', '*', '*', '', '', '2'])
      bajar('plantilla_niveles_rack.csv', filas)
    } catch (e) { toast(e.message, 'error') } finally { setBajando(false) }
  }
  return (
    <div className="contenedor">
      <h1 className="ov-num" style={{ fontSize: 22 }}>Cargas masivas</h1>
      <p className="an-nota">Descarga la plantilla, termina de llenarla en Excel y súbela: los datos se actualizan al momento. Esto solo afecta a esta plataforma; no se escribe nada en Odoo ni en SAP.</p>

      {jefeInv && <>
        <Tarjeta titulo="Medidas de racks (acomodo)" texto="Altura libre, carga máxima y tarimas por nivel. La plantilla trae todos los niveles del plano con lo que ya está capturado. Si el rack o el nivel va vacío o con *, aplica a todos."
          columnas="bodega, rack, nivel, alto_libre_cm, carga_max_kg, tarimas_max">
          <div className="ov-acc"><button className="btn-sec" disabled={bajando} onClick={plantillaNiveles}>{bajando ? 'Preparando...' : 'Descargar plantilla'}</button></div>
          <Cargador toast={toast} onSubir={api.acoNivelesImportar} />
        </Tarjeta>
        <Tarjeta titulo="Clase de producto: ORO, PLATA, BRONCE (acomodo)" texto="Clase por SKU y, si la tienes, la rotación. Reemplaza la clase de los SKU que vengan en el archivo."
          columnas="sku, clase, rotacion (opcional)">
          <div className="ov-acc"><button className="btn-sec" onClick={() => bajar('plantilla_clases.csv', [['sku', 'clase', 'rotacion'], ['EJEMPLO-001', 'ORO', ''], ['EJEMPLO-002', 'PLATA', ''], ['EJEMPLO-003', 'BRONCE', '']])}>Descargar plantilla</button></div>
          <Cargador toast={toast} onSubir={api.acoClasesImportar} />
        </Tarjeta>
      </>}

      {jefeRef && (
        <Tarjeta titulo="Ubicación por SKU (Refacciones)" texto="Ubicación de cada producto para ordenar el surtido de fondo a frente (Z a A). Reemplaza la ubicación de los SKU que vengan."
          columnas="codigo, ubicacion">
          <div className="ov-acc"><button className="btn-sec" onClick={() => bajar('plantilla_ubicaciones_sku.csv', [['codigo', 'ubicacion'], ['EJEMPLO-001', 'A-03-02'], ['EJEMPLO-002', 'Z-14-03']])}>Descargar plantilla</button></div>
          <Cargador toast={toast} onSubir={api.catUbicacionesImportar} />
        </Tarjeta>
      )}
      {!jefeInv && !jefeRef && <div className="ov-aviso">Tu usuario no administra ningún módulo con cargas masivas.</div>}
    </div>
  )
}
