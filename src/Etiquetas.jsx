import { usarTamanoPagina } from './compartido.jsx'
// ============================================================
//  ETIQUETA DE TARIMA — imprimible, 10x14cm
//  Replica el diseno del sistema Apps Script original
// ============================================================
import { useEffect } from 'react'
import { fmtKg, unirPorClave } from './formato'
import { textoSello } from './sello'


const MAX_PRODS_POR_PAGINA = 6

function chunk(arr, size) {
  if (!arr.length) return [[]]
  const out = []
  for (let i = 0; i < arr.length; i += size) out.push(arr.slice(i, i + size))
  return out
}

// OV en grande: ocupa todo el ancho (cm 10 - margenes) y se achica solo si es muy larga para que nunca se corte.
function tamanoOVGrande(txt) {
  const n = Math.max(String(txt || '').length, 1)
  return Math.max(24, Math.min(54, Math.floor(300 / (n * 0.64))))
}

function CabeceraOV({ d, numLabel, totalMostrado }) {
  const ov = String(d.num_entrega || d.barcode_entrega || '').trim()
  return (
    <>
      <div className="et-ov-top">
        <div className="et-ov-rem">
          <div className="et-label-sm">Remitente</div>
          <div className="et-remitente">{d.remitente}</div>
        </div>
        <div className="et-ov-caja">
          <div className="et-ov-caja-lbl">Caja</div>
          <div className="et-ov-caja-num">{numLabel}<span> / {totalMostrado}</span></div>
        </div>
      </div>
      <div className="et-ov-banner">
        <span className="et-ov-lbl">OV</span>
        <span className="et-ov-num" style={{ fontSize: tamanoOVGrande(ov) }}>{ov}</span>
      </div>
    </>
  )
}

function PaginaEtiqueta({ d, chunkProds, sub, subTotal }) {
  const esOV = d.doc_principal === 'OV'
  const numLabel = subTotal > 1 ? `${d.numero_tarima} (${sub}/${subTotal})` : d.numero_tarima
  const hayPesos = d.peso_neto_kg > 0 || d.peso_palet_kg > 0 || d.peso_bruto_kg > 0
  const tieneDims = d.largo_cm > 0 && d.ancho_cm > 0 && d.alto_cm > 0
  const totalMostrado = d.es_mix ? (d.total_bultos ?? d.total_tarimas) : d.total_tarimas
  const textoTotal = 'bultos'

  return (
    <div className={'et-pagina' + (esOV ? ' et-pagina--ov' : '')}>
      {esOV && <CabeceraOV d={d} numLabel={numLabel} totalMostrado={totalMostrado} />}
      {!esOV && <div className="et-head">
        <div>
          <div className="et-label-sm">Remitente</div>
          <div className="et-remitente">{d.remitente}</div>
        </div>
        <div style={{ textAlign: 'right' }}>
          <div className="et-label-sm">{d.tipo_bulto === 'caja' ? 'Caja' : 'Tarima'}</div>
          <div className="et-bulto-num">{numLabel}</div>
          <div className="et-bulto-de">de {totalMostrado} {textoTotal}</div>
        </div>
      </div>}

      <div className="et-destinatario">
        <div className="et-label-sm">Destinatario</div>
        <div className="et-cliente">{d.nombre_cliente || '-'}</div>
        {d.sucursal && <div className="et-sucursal">Suc: {d.sucursal}</div>}
        <div className="et-direccion">{d.direccion || '-'}</div>
        {d.referencia && !esOV && <div className="et-sucursal">Ref: {d.referencia}</div>}
      </div>

      {esOV ? (
        <div className="et-grid3 et-grid3--ov">
          <div>
            <div className="et-label-sm">Referencia</div>
            <div className="et-mono-bold">{d.referencia || '-'}</div>
          </div>
          <div>
            <div className="et-label-sm">Fecha de la OV</div>
            <div className="et-fecha">{(d.fecha_ov || '').substring(0, 10) || '-'}</div>
          </div>
          <div>
            <div className="et-label-sm">Fecha de entrega</div>
            <div className="et-fecha">{(d.fecha_entrega || '').substring(0, 10) || '-'}</div>
          </div>
        </div>
      ) : (
      <div className="et-grid3">
        <div>
          <div className="et-label-sm">N Entrega</div>
          <div className="et-mono-bold">{d.barcode_entrega || d.num_entrega}</div>
        </div>
        {d.orden && (
          <div>
            <div className="et-label-sm">OV</div>
            <div className="et-mono-bold">{d.orden}</div>
          </div>
        )}
        <div>
          <div className="et-label-sm">Fecha</div>
          <div className="et-fecha">{(d.fecha_entrega || '').substring(0, 10) || '-'}</div>
        </div>
      </div>
      )}

      {hayPesos && d.sin_palet && !esOV && (
        <div className="et-pesos" style={{ gridTemplateColumns: '1fr' }}>
          <div className="et-peso-box" style={{ borderRight: 'none' }}>
            <div className="et-peso-lbl">Peso</div>
            <div className="et-peso-val">{fmtKg(d.peso_neto_kg)}</div>
          </div>
        </div>
      )}
      {hayPesos && !d.sin_palet && (
        <div className="et-pesos" style={{ gridTemplateColumns: tieneDims ? 'repeat(4,1fr)' : 'repeat(3,1fr)' }}>
          <div className="et-peso-box">
            <div className="et-peso-lbl">Neto</div>
            <div className="et-peso-val">{fmtKg(d.peso_neto_kg)}</div>
          </div>
          <div className="et-peso-box">
            <div className="et-peso-lbl">Palet</div>
            <div className="et-peso-val">{fmtKg(d.peso_palet_kg)}</div>
          </div>
          <div className="et-peso-box" style={{ borderRight: tieneDims ? '1px solid #000' : 'none' }}>
            <div className="et-peso-lbl">Bruto</div>
            <div className="et-peso-val">{fmtKg(d.peso_bruto_kg)}</div>
          </div>
          {tieneDims && (
            <div className="et-peso-box" style={{ borderRight: 'none' }}>
              <div className="et-peso-lbl">Medidas</div>
              <div className="et-peso-val" style={{ fontSize: 8.5, fontFamily: 'monospace' }}>
                {d.largo_cm}x{d.ancho_cm}x{d.alto_cm}cm
              </div>
            </div>
          )}
        </div>
      )}

      {esOV && d.resumen_caja ? (
        <div className="et-resumen">
          <div className="et-resumen-caja">
            <div className="et-label-sm">Piezas en la caja</div>
            <div className="et-resumen-val">{d.resumen_caja.piezas}</div>
            <div className="et-resumen-sub">{d.resumen_caja.partidas} {d.resumen_caja.partidas === 1 ? 'partida' : 'partidas'}</div>
          </div>
          <div className="et-resumen-caja">
            <div className="et-label-sm">Peso</div>
            <div className="et-resumen-val">{d.peso_neto_kg > 0 ? fmtKg(d.peso_neto_kg) : '-'}</div>
            <div className="et-resumen-sub">{d.peso_neto_kg > 0 ? 'bruto de la caja' : 'sin pesar'}</div>
          </div>
        </div>
      ) : null}
      {esOV && (d.complemento_de || (d.complementos || []).length > 0) && (
        <div className="et-complemento">{d.complemento_de ? `Complemento de la OV ${d.complemento_de}` : `Con complemento: OV ${d.complementos.join(', ')}`}</div>
      )}
      {!(esOV && d.resumen_caja) && <div className="et-contenido">
        <div className="et-label-sm" style={{ marginBottom: 2 }}>Contenido</div>
        <table className="et-tabla">
          <thead>
            <tr>
              <th style={{ textAlign: 'left' }}>Clave</th>
              <th style={{ textAlign: 'left' }}>Descripción</th>
              <th style={{ textAlign: 'right' }}>Cant</th>
            </tr>
          </thead>
          <tbody>
            {chunkProds.length ? chunkProds.map((p, i) => (
              <tr key={p.clave + '-' + i}>
                <td className="et-td-clave">{p.clave}</td>
                <td className="et-td-desc">{p.descripcion}</td>
                <td className="et-td-cant">{p.cantidad_total}</td>
              </tr>
            )) : (
              <tr><td colSpan={3} style={{ fontSize: 8, color: '#888', padding: 4 }}>Sin productos</td></tr>
            )}
          </tbody>
        </table>
        {subTotal > 1 && <div className="et-parte">Parte {sub} de {subTotal}</div>}
      </div>}

      <div className={"et-footer" + (d.sin_palet ? " et-footer-2c" : "")}>
        <div className="et-bc-block">
          <div className="et-bc-lbl">{d.doc_principal === 'OV' ? 'OV' : 'Entrega'}</div>
          {d.barcode_entrega_url && <img src={d.barcode_entrega_url} className="et-bc-img" alt="bc-entrega" />}
          <div className="et-bc-txt">{d.barcode_entrega || d.num_entrega || '-'}</div>
        </div>
        <div className="et-bc-block et-bc-block-2">
          <div className="et-bc-lbl">{d.tipo_bulto === 'caja' ? 'Caja' : 'Tarima'}</div>
          {d.barcode_tarima_url && <img src={d.barcode_tarima_url} className="et-bc-img" alt="bc-tarima" />}
          <div className="et-bc-txt">{d.barcode_tarima || d.id_tarima || '-'}</div>
        </div>
        {(() => {
          const t = textoSello({ veces: d.impresa_veces, ultima: d.ultima_impresion_en, por: d.ultima_impresion_por, primera: d.primera_impresion_en })
          return t ? <div className={'et-sello' + (d.impresa_veces > 1 ? ' et-sello-re' : '')}>{t}</div> : null
        })()}
      </div>
    </div>
  )
}

export default function Etiquetas({ datos }) {
  usarTamanoPagina('@page { size: 10cm 14cm; margin: 0; }')
  // datos: array de objetos etiqueta (uno o varias tarimas)
  const paginas = []
  datos.forEach(d => {
    const grupos = d.doc_principal === 'OV' && d.resumen_caja ? [[]] : chunk(unirPorClave(d.productos, 'cantidad_total'), MAX_PRODS_POR_PAGINA)
    grupos.forEach((g, i) => {
      paginas.push(
        <PaginaEtiqueta
          key={d.id_tarima + '-' + i}
          d={d}
          chunkProds={g}
          sub={i + 1}
          subTotal={grupos.length}
        />
      )
    })
  })
  return <div className="et-wrap">{paginas}</div>
}
