// Diagrama de Sankey del flujo de la diferencia: faltante/sobrante -> causa -> conclusion. SVG propio, sin librerias.
// Port de sankeySVG/sankeyDatos del Apps Script de auditoria; usa los renglones de movimientos del reporte final.
const G = [['ov', 'Salidas por OV', 'mov'], ['traslado', 'Traslados internos', 'mov'], ['entrada', 'Entradas / recepciones', 'mov'], ['ajuste', 'Ajustes de inventario', 'mov'],
  ['cruce', 'Compensación entre ubicaciones', 'mal'], ['ov_fuera', 'OV surtida de otra ubicación', 'mal'], ['sin', 'Sin explicar', 'sin']]
const COL = { f: '#c0392b', s: '#2e8b57', mov: '#1a5fb4', mal: '#8e5ea2', sin: '#d97706' }

export function datosSankey(mv) {
  if (!mv || !mv.diferencias) return null
  const usaValor = mv.diferencias.some(d => d.costo > 0), net = { f: {}, s: {} }
  mv.diferencias.forEach(d => {
    if (!d.diferencia) return
    const sg = d.diferencia < 0 ? -1 : 1, sd = sg < 0 ? 'f' : 's', fc = usaValor ? d.costo : 1
    G.forEach(([k]) => { const comp = k === 'sin' ? d.sin_explicar : d[k]; net[sd][k] = (net[sd][k] || 0) + (comp || 0) * sg * fc })
  })
  const nodes = [{ id: 'f', col: 0, label: 'Faltante', color: COL.f }, { id: 's', col: 0, label: 'Sobrante', color: COL.s }], links = [], grp = { mov: 0, mal: 0, sin: 0 }
  G.forEach(([k, label, g]) => {
    let tot = 0
    ;['f', 's'].forEach(sd => { const v = net[sd][k] || 0; if (v > 1e-9) { links.push({ s: sd, t: k, v }); tot += v } })
    nodes.push({ id: k, col: 1, label, color: COL[g] }); if (tot > 0) links.push({ s: k, t: 'g_' + g, v: tot, color: COL[g] }); grp[g] += tot
  })
  nodes.push({ id: 'g_mov', col: 2, label: 'Movimientos del sistema', color: COL.mov }, { id: 'g_mal', col: 2, label: 'Mal surtido / compensación', color: COL.mal }, { id: 'g_sin', col: 2, label: 'Sin explicar: revisar', color: COL.sin })
  return { nodes, links, usaValor, grp, truncado: mv.diferencias.length >= 2000 }
}

function layout(nodes0, links0, W, H) {
  const pad = 12, nw = 14, mxl = 130, mxr = 240, gap = 20, by = {}
  const nodes = nodes0.map(n => ({ ...n, out: [], in: [] })); nodes.forEach(n => { by[n.id] = n })
  const links = links0.filter(l => l.v > 1e-9 && by[l.s] && by[l.t]).map(l => ({ ...l, sn: by[l.s], tn: by[l.t] }))
  links.forEach(l => { l.sn.out.push(l); l.tn.in.push(l) })
  const ns = nodes.filter(n => n.out.length || n.in.length)
  ns.forEach(n => { n.v = Math.max(n.out.reduce((s, l) => s + l.v, 0), n.in.reduce((s, l) => s + l.v, 0)) })
  const cols = []; ns.forEach(n => { (cols[n.col] = cols[n.col] || []).push(n) }); const cs = cols.filter(Boolean)
  let k = Infinity; cs.forEach(cn => { const t = cn.reduce((s, n) => s + n.v, 0); if (t > 0) k = Math.min(k, (H - 2 * pad - gap * (cn.length - 1)) / t) })
  if (!isFinite(k) || !ns.length) return null
  cs.forEach((cn, ci) => {
    const fr = cs.length === 3 ? [0, .37, 1][ci] : ci / Math.max(1, cs.length - 1), x = mxl + (W - mxl - mxr - nw) * fr
    cn.forEach(n => { n.x = x; n.h = Math.max(n.v * k, 4) })
    const tot = cn.reduce((s, n) => s + n.h, 0) + gap * (cn.length - 1); let y = pad + (H - 2 * pad - tot) / 2; cn.forEach(n => { n.y = y; y += n.h + gap })
  })
  ns.forEach(n => {
    n.out.sort((a, b) => a.tn.y - b.tn.y); n.in.sort((a, b) => a.sn.y - b.sn.y); let o1 = 0, o2 = 0
    n.out.forEach(l => { l.th = l.v * k; l.y0 = n.y + o1; o1 += l.th }); n.in.forEach(l => { l.y1 = n.y + o2; o2 += l.v * k })
  })
  return { ns, links, last: cs.length - 1, nw }
}

export default function Sankey({ mv, fmtV, fmtU }) {
  const d = datosSankey(mv); if (!d) return <div className="sub-pag">El diagrama necesita los movimientos de Odoo: marca «Incluir movimientos de Odoo».</div>
  const W = 900, H = 410, L = layout(d.nodes, d.links, W, H); if (!L) return <div className="sub-pag">No hay diferencia que graficar.</div>
  const fm = d.usaValor ? fmtV : x => fmtU(Math.round(x * 100) / 100) + ' uds'
  const tot = d.grp.mov + d.grp.mal + d.grp.sin, pc = x => tot ? Math.round(x * 1000 / tot) / 10 + '%' : '0%'
  const halo = { paintOrder: 'stroke', stroke: 'var(--card, #fff)', strokeWidth: 3, strokeLinejoin: 'round' }
  return (
    <>
      <svg viewBox={`0 0 ${W} ${H}`} width="100%" role="img" aria-label="Diagrama de Sankey de la diferencia" style={{ font: '12px system-ui, sans-serif', maxHeight: H * 1.1 }}>
        {L.links.map((l, i) => { const x0 = l.sn.x + L.nw, x1 = l.tn.x, c = (x1 - x0) / 2, t = l.th
          return <path key={i} fill={l.color || l.sn.color} fillOpacity=".42" d={`M${x0},${l.y0} C${x0 + c},${l.y0} ${x1 - c},${l.y1} ${x1},${l.y1} L${x1},${l.y1 + t} C${x1 - c},${l.y1 + t} ${x0 + c},${l.y0 + t} ${x0},${l.y0 + t} Z`}><title>{`${l.sn.label} → ${l.tn.label}: ${fm(l.v)}`}</title></path> })}
        {L.ns.map(n => { const ci = n.col, ex = ci === 0 || ci === L.last, lx = ci === 0 ? n.x - 7 : n.x + L.nw + 7, cy = n.y + n.h / 2, anc = ci === 0 ? 'end' : 'start'
          return <g key={n.id}><rect x={n.x} y={n.y} width={L.nw} height={n.h} rx="2" fill={n.color} />
            {ex ? <><text x={lx} y={cy - 2} textAnchor={anc} style={{ fill: 'var(--tx, #14202b)', fontWeight: 600, ...halo }}>{n.label}</text><text x={lx} y={cy + 13} textAnchor={anc} style={{ fill: 'var(--tx, #14202b)', opacity: .85, fontSize: 11, ...halo }}>{fm(n.v)}</text></>
              : <text x={lx} y={cy + 4} textAnchor="start" style={{ fill: 'var(--tx, #14202b)', ...halo }}><tspan style={{ fontWeight: 600 }}>{n.label}</tspan><tspan dx="6" style={{ opacity: .85 }}>{fm(n.v)}</tspan></text>}</g> })}
      </svg>
      <div className="sub-pag">Medido en {d.usaValor ? 'pesos (costo de Odoo)' : 'unidades (no hay costos cargados)'}. De lo que no cuadra ({fm(tot)}): movimientos del sistema <b>{pc(d.grp.mov)}</b>, mal surtido o compensación entre ubicaciones <b>{pc(d.grp.mal)}</b>, sin explicar <b>{pc(d.grp.sin)}</b>.{d.truncado ? ' Se muestran los 2,000 renglones con más impacto.' : ''}</div>
    </>
  )
}
